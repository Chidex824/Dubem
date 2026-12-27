import logging
import mimetypes
import uuid
from pathlib import Path

from botocore.exceptions import BotoCoreError, ClientError
from django.conf import settings
from django.contrib.auth import authenticate, password_validation
from django.core import signing
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.http import FileResponse, Http404, HttpResponseRedirect
from django.utils import timezone
from django.utils.text import get_valid_filename
from django.utils.http import content_disposition_header
from django.utils.text import slugify
from google.auth.exceptions import GoogleAuthError
from google.auth.transport.requests import Request as GoogleAuthRequest
from google.oauth2 import id_token
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from listings.models import Organization, validate_application_file

from .emails import send_reset_email, send_verification_email
from .models import User
from .storage import StorageNotConfigured, get_profile_file_storage
from .tasks import send_login_alert_email_task
from .serializers import (
    ChangePasswordSerializer,
    GoogleLoginSerializer,
    LoginSerializer,
    ProfileUpdateSerializer,
    ResetConfirmSerializer,
    SignupSerializer,
    user_payload,
)
from .tokens import read_reset_token, read_verify_token

log = logging.getLogger(__name__)


def _unique_org_slug(name):
    base = slugify(name)[:60] or "org"
    slug, n = base, 2
    while Organization.objects.filter(slug=slug).exists():
        slug, n = f"{base}-{n}", n + 1
    return slug


class SignupView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "signup"

    @transaction.atomic
    def post(self, request):
        s = SignupSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        user = User.objects.create_user(
            d["email"], d["password"], name=d["name"],
            account_type=User.ORG if d["hiring"] else User.SEEKER,
        )
        if d["hiring"]:
            Organization.objects.create(
                owner=user, name=d["organization"].strip(), slug=_unique_org_slug(d["organization"]),
                company_email=d.get("company_email", "").strip(),
                website=d.get("website", ""),
                country=d.get("country", "").strip(),
                state_province=d.get("state_province", "").strip(),
                city=d.get("city", "").strip(),
                address=d.get("address", "").strip(),
            )
        send_verification_email(user, request)
        token, _ = Token.objects.get_or_create(user=user)
        return Response({"token": token.key, "user": user_payload(user)}, status=status.HTTP_201_CREATED)


class VerifyView(APIView):
    """GET is the link in the email: verify, then send the browser to the React verification page."""
    permission_classes = [AllowAny]

    def _verify(self, token):
        try:
            user, kind = read_verify_token(token or "")
        except (signing.BadSignature, User.DoesNotExist):
            return None
        if kind == "company":
            organization = user.organization
            if not organization.company_email_verified:
                organization.company_email_verified = True
                organization.company_email_verified_at = timezone.now()
                organization.save(update_fields=["company_email_verified", "company_email_verified_at"])
        elif not user.email_verified:
            user.email_verified, user.email_verified_at = True, timezone.now()
            user.save(update_fields=["email_verified", "email_verified_at"])
        return user, kind

    def get(self, request):
        result = self._verify(request.query_params.get("token"))
        status_name = "verified" if result else "expired"
        requested_role = request.query_params.get("role")
        role = (
            "org" if result and result[0].account_type == User.ORG
            else requested_role if requested_role in ("org", "seeker")
            else "seeker"
        )
        kind = result[1] if result else ("company" if request.query_params.get("kind") == "company" else "account")
        return HttpResponseRedirect(
            f"{settings.FRONTEND_URL}/verify-email?status={status_name}&role={role}&kind={kind}"
        )

    def post(self, request):
        result = self._verify(request.data.get("token"))
        if not result:
            return Response({"detail": "This link is invalid or has expired."}, status=400)
        return Response({"user": user_payload(result[0])})


class ResendView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "resend"

    def post(self, request):
        # Same answer whether or not the address exists, so this cannot be used to probe accounts.
        email = (request.data.get("email") or (request.user.email if request.user.is_authenticated else "")).strip().lower()
        user = User.objects.filter(email=email, is_active=True).first()
        if user:
            needs_verification = (
                not getattr(user, "organization", None).company_email_verified
                if user.account_type == User.ORG and getattr(user, "organization", None)
                else user.account_type == User.SEEKER and not user.email_verified
            )
            if needs_verification:
                send_verification_email(user, request)
        return Response({"detail": "If that account needs verifying, a new email is on its way."})


class ProfileCVView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def _ensure_seeker(self, request):
        if request.user.is_staff or request.user.account_type != User.SEEKER:
            return Response({"detail": "Only seeker accounts can manage a profile CV."}, status=403)
        return None

    def get(self, request):
        denied = self._ensure_seeker(request)
        if denied:
            return denied
        user = request.user
        return Response({
            "hasCv": bool(user.profile_cv_key),
            "filename": user.profile_cv_filename,
            "uploadedAt": user.profile_cv_uploaded_at,
        })

    def put(self, request):
        denied = self._ensure_seeker(request)
        if denied:
            return denied

        upload = request.FILES.get("cv_file")
        if not upload:
            return Response({"cv_file": "Choose a CV file to upload."}, status=400)
        try:
            validate_application_file(upload)
        except DjangoValidationError as exc:
            return Response({"cv_file": exc.messages}, status=400)

        try:
            storage = get_profile_file_storage()
        except StorageNotConfigured as exc:
            return Response({"detail": str(exc)}, status=503)

        filename = get_valid_filename(Path(upload.name).name)[:255]
        extension = Path(filename).suffix.lower()
        key = f"profile-cvs/{request.user.pk}/{uuid.uuid4().hex}{extension}"
        old_key = request.user.profile_cv_key
        try:
            storage.put_object(
                Bucket=settings.AWS_S3_BUCKET,
                Key=key,
                Body=upload.file,
                ContentType=mimetypes.guess_type(filename)[0] or "application/octet-stream",
                ContentDisposition="attachment",
            )
            request.user.profile_cv_key = key
            request.user.profile_cv_filename = filename
            request.user.profile_cv_uploaded_at = timezone.now()
            request.user.save(update_fields=["profile_cv_key", "profile_cv_filename", "profile_cv_uploaded_at"])
        except (BotoCoreError, ClientError):
            log.exception("Could not save profile CV for user %s", request.user.pk)
            return Response({"detail": "Could not store your CV. Please try again."}, status=502)
        except Exception:
            try:
                storage.delete_object(Bucket=settings.AWS_S3_BUCKET, Key=key)
            except (BotoCoreError, ClientError):
                log.exception("Could not clean up an incomplete profile CV upload for user %s", request.user.pk)
            raise

        if old_key:
            try:
                storage.delete_object(Bucket=settings.AWS_S3_BUCKET, Key=old_key)
            except (BotoCoreError, ClientError):
                log.exception("Could not remove the previous profile CV for user %s", request.user.pk)

        return Response({
            "hasCv": True,
            "filename": request.user.profile_cv_filename,
            "uploadedAt": request.user.profile_cv_uploaded_at,
        })

    def delete(self, request):
        denied = self._ensure_seeker(request)
        if denied:
            return denied
        user = request.user
        old_key = user.profile_cv_key
        if not old_key:
            return Response(status=204)
        try:
            storage = get_profile_file_storage()
        except StorageNotConfigured as exc:
            return Response({"detail": str(exc)}, status=503)
        user.profile_cv_key = ""
        user.profile_cv_filename = ""
        user.profile_cv_uploaded_at = None
        user.save(update_fields=["profile_cv_key", "profile_cv_filename", "profile_cv_uploaded_at"])
        try:
            storage.delete_object(Bucket=settings.AWS_S3_BUCKET, Key=old_key)
        except (BotoCoreError, ClientError):
            log.exception("Could not delete profile CV object for user %s", user.pk)
            return Response({"detail": "CV record was removed, but the stored file could not be cleaned up."}, status=502)
        return Response(status=204)


class ProfileCVFileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        if user.is_staff or user.account_type != User.SEEKER or not user.profile_cv_key:
            raise Http404
        try:
            storage = get_profile_file_storage()
            result = storage.get_object(Bucket=settings.AWS_S3_BUCKET, Key=user.profile_cv_key)
        except StorageNotConfigured as exc:
            return Response({"detail": str(exc)}, status=503)
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") in ("NoSuchKey", "NotFound"):
                raise Http404
            log.exception("Could not fetch profile CV for user %s", user.pk)
            return Response({"detail": "Could not download your CV. Please try again."}, status=502)
        except BotoCoreError:
            log.exception("Could not fetch profile CV for user %s", user.pk)
            return Response({"detail": "Could not download your CV. Please try again."}, status=502)

        response = FileResponse(result["Body"], as_attachment=True, filename=user.profile_cv_filename)
        response["X-Content-Type-Options"] = "nosniff"
        response["Cache-Control"] = "private, no-store"
        response["Content-Disposition"] = content_disposition_header(True, user.profile_cv_filename)
        return response


class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "login"

    def post(self, request):
        s = LoginSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = authenticate(request, username=s.validated_data["email"].lower(), password=s.validated_data["password"])
        if not user:
            return Response({"detail": "Email or password is incorrect."}, status=400)
        token, _ = Token.objects.get_or_create(user=user)
        transaction.on_commit(
            lambda user_id=user.pk: send_login_alert_email_task.delay(user_id),
            robust=True,
        )
        return Response({"token": token.key, "user": user_payload(user)})


class GoogleLoginView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "login"

    def post(self, request):
        if not settings.GOOGLE_CLIENT_ID:
            return Response(
                {"detail": "Google sign-in is not configured on this server."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        serializer = GoogleLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            google_user = id_token.verify_oauth2_token(
                serializer.validated_data["credential"],
                GoogleAuthRequest(),
                settings.GOOGLE_CLIENT_ID,
            )
        except (ValueError, GoogleAuthError):
            return Response(
                {"detail": "Google sign-in could not be verified."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        email = (google_user.get("email") or "").strip().lower()
        if not email or not google_user.get("sub") or google_user.get("email_verified") is not True:
            return Response(
                {"detail": "Google must provide a verified email address."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.filter(email__iexact=email).first()
        if user is None:
            name = (google_user.get("name") or email.split("@", 1)[0]).strip()[:120]
            try:
                with transaction.atomic():
                    user = User.objects.create_user(
                        email=email,
                        password=None,
                        name=name,
                        email_verified=True,
                        email_verified_at=timezone.now(),
                    )
            except IntegrityError:
                user = User.objects.get(email__iexact=email)

        if not user.is_active:
            return Response(
                {"detail": "This account is inactive."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if not user.email_verified:
            user.email_verified = True
            user.email_verified_at = timezone.now()
            user.save(update_fields=["email_verified", "email_verified_at"])

        token, _ = Token.objects.get_or_create(user=user)
        transaction.on_commit(
            lambda user_id=user.pk: send_login_alert_email_task.delay(user_id),
            robust=True,
        )
        return Response({"token": token.key, "user": user_payload(user)})


class LogoutView(APIView):
    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        return Response(status=204)


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    FIELD_MAP = {
        "name": "name",
        "headline": "headline",
        "bio": "bio",
        "skills": "skills",
        "experienceLevel": "experience_level",
        "country": "country",
        "city": "city",
        "preferredWorkMode": "preferred_work_mode",
        "preferredTypes": "preferred_types",
        "availability": "availability",
        "phone": "phone",
        "websiteUrl": "website_url",
        "linkedinUrl": "linkedin_url",
        "githubUrl": "github_url",
    }

    def get(self, request):
        return Response(user_payload(request.user))

    def patch(self, request):
        serializer = ProfileUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        update_fields = []
        for api_field, model_field in self.FIELD_MAP.items():
            if api_field in serializer.validated_data:
                value = serializer.validated_data[api_field]
                if isinstance(value, str):
                    value = value.strip()
                setattr(request.user, model_field, value)
                update_fields.append(model_field)
        if update_fields:
            request.user.save(update_fields=update_fields)
        return Response(user_payload(request.user))

    def delete(self, request):
        """Delete personal data on request (PRD section 9)."""
        request.user.delete()
        return Response(status=204)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user
        if user.has_usable_password() and not user.check_password(serializer.validated_data["currentPassword"]):
            return Response({"currentPassword": ["Current password is incorrect."]}, status=400)
        try:
            password_validation.validate_password(serializer.validated_data["newPassword"], user)
        except DjangoValidationError as exc:
            return Response({"newPassword": list(exc.messages)}, status=400)
        user.set_password(serializer.validated_data["newPassword"])
        user.save(update_fields=["password"])
        return Response({"detail": "Password updated."})


class PasswordResetView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "reset"

    def post(self, request):
        user = User.objects.filter(email=(request.data.get("email") or "").lower(), is_active=True).first()
        if user:
            send_reset_email(user)
        return Response({"detail": "If that email has an account, a reset link is on its way."})


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "reset"

    def post(self, request):
        s = ResetConfirmSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        try:
            user = read_reset_token(s.validated_data["token"])
        except signing.BadSignature:
            return Response({"detail": "This reset link is invalid or has expired."}, status=400)
        try:
            password_validation.validate_password(s.validated_data["password"], user)
        except DjangoValidationError as e:
            return Response({"password": list(e.messages)}, status=400)
        user.set_password(s.validated_data["password"])
        user.save(update_fields=["password"])
        Token.objects.filter(user=user).delete()
        return Response({"detail": "Password updated. Please sign in."})
