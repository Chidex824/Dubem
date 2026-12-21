from datetime import timedelta
from pathlib import Path

from django.conf import settings
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User

from .distribution import distribute
from .models import Application, DistributionLog, Listing, Organization, PostingType, Report, SavedJob
from .search import REGION_COUNTRIES, search_listings, suggest_listings
from .serializers import (ApplicationCreateSerializer, ApplicationSerializer, ListingSerializer,
                          ListingWriteSerializer, OrgSerializer, OwnerListingSerializer, ReportSerializer)
from .tasks import (
    distribute_listing_task,
    send_application_received_task,
    send_application_status_update_task,
    send_listing_approved_task,
    send_listing_submitted_task,
)


class BigPage(PageNumberPagination):
    page_size = 50
    page_size_query_param = "page_size"
    max_page_size = 200


class VerifiedUser(BasePermission):
    message = "Verify your email first. Check your inbox for the link."

    def has_permission(self, request, view):
        return bool(request.user.is_authenticated and request.user.email_verified)


class IsAdmin(BasePermission):
    def has_permission(self, request, view):
        return bool(request.user.is_authenticated and request.user.is_staff)


class IsOrgAccount(BasePermission):
    message = "Only organization accounts can post."

    def has_permission(self, request, view):
        u = request.user
        return bool(u.is_authenticated and hasattr(u, "organization"))


class VerifiedOrgEmail(BasePermission):
    message = "Verify your company's email before posting. Check the company inbox for the link."

    def has_permission(self, request, view):
        user = request.user
        organization = getattr(user, "organization", None)
        return bool(
            user.is_authenticated
            and user.account_type == User.ORG
            and organization
            and organization.company_email_verified
        )


def public_listings():
    today = timezone.localdate()
    return (Listing.objects.filter(status=Listing.APPROVED)
            .filter(Q(closes_at__isnull=True) | Q(closes_at__gte=today))
            .select_related("organization", "posting_type"))


def filter_listings(qs, p):
    if p.get("q"):
        q = p["q"].strip()
        if q:
            qs = qs.filter(
                Q(title__icontains=q)
                | Q(organization__name__icontains=q)
                | Q(summary__icontains=q)
                | Q(city__icontains=q)
                | Q(country__icontains=q)
            )
    if p.get("type"):
        types = [t.strip() for t in p["type"].split(",") if t.strip()]
        if types:
            qs = qs.filter(posting_type__slug__in=types)
    if p.get("mode"):
        modes = [m.strip() for m in p["mode"].split(",") if m.strip()]
        if modes:
            qs = qs.filter(work_mode__in=modes)
    if p.get("region"):
        region = p["region"].strip()
        if region == "Remote-Global":
            known_countries = [c for countries in REGION_COUNTRIES.values() for c in countries]
            qs = qs.filter(Q(country="") | Q(country__iexact="Remote") | ~Q(country__in=known_countries))
        elif region in REGION_COUNTRIES:
            qs = qs.filter(country__in=REGION_COUNTRIES[region])
    if p.get("country"):
        qs = qs.filter(country__iexact=p["country"])
    if p.get("days", "").isdigit():
        qs = qs.filter(posted_at__gte=timezone.now() - timedelta(days=int(p["days"])))
    return qs


class JobList(generics.ListCreateAPIView):
    pagination_class = BigPage

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsOrgAccount(), VerifiedOrgEmail()]
        return [AllowAny()]

    def get_throttles(self):
        if self.request.method == "POST":
            self.throttle_scope = "post"
            return super().get_throttles()
        return []

    def get_queryset(self):
        return filter_listings(public_listings(), self.request.query_params)

    def get_serializer_class(self):
        return ListingWriteSerializer if self.request.method == "POST" else ListingSerializer

    def _page_url(self, request, page_number):
        url = request.build_absolute_uri()
        from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

        parts = urlparse(url)
        query = parse_qs(parts.query, keep_blank_values=True)
        query["page"] = [str(page_number)]
        return urlunparse(parts._replace(query=urlencode(query, doseq=True)))

    def list(self, request, *args, **kwargs):
        paginator = self.paginator
        page_size = paginator.get_page_size(request) if paginator else BigPage.page_size
        try:
            page_num = max(1, int(request.query_params.get("page", 1)))
        except (TypeError, ValueError):
            page_num = 1

        es_result = search_listings(request.query_params, page=page_num, page_size=page_size)
        if es_result is None:
            return super().list(request, *args, **kwargs)

        ids, total = es_result
        by_id = {
            obj.pk: obj
            for obj in Listing.objects.filter(pk__in=ids).select_related("organization", "posting_type")
        }
        ordered = [by_id[pk] for pk in ids if pk in by_id]
        serializer = ListingSerializer(ordered, many=True)
        has_next = page_num * page_size < total
        has_prev = page_num > 1
        return Response(
            {
                "count": total,
                "next": self._page_url(request, page_num + 1) if has_next else None,
                "previous": self._page_url(request, page_num - 1) if has_prev else None,
                "results": serializer.data,
            }
        )


class JobSuggest(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        if not q:
            return Response({"results": []})

        suggestions = suggest_listings(q, limit=6)
        if suggestions is None:
            qs = (
                public_listings()
                .filter(Q(title__icontains=q) | Q(organization__name__icontains=q))
                .order_by("-posted_at", "-created_at")[:6]
            )
            suggestions = [
                {
                    "slug": item.slug,
                    "title": item.title,
                    "org": item.organization.name,
                    "location": "Remote-Global"
                    if (not item.country or item.country == "Remote")
                    else (f"{item.city}, {item.country}" if item.city else item.country),
                    "type": item.posting_type.slug,
                }
                for item in qs
            ]
        return Response({"results": suggestions})

    def create(self, request, *args, **kwargs):
        org = request.user.organization
        if org.suspended:
            return Response({"detail": "This organization is suspended and cannot post."}, status=403)
        s = ListingWriteSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        listing = Listing(organization=org, **s.validated_data)
        listing.flags = listing.compute_flags()
        listing.save()
        transaction.on_commit(
            lambda listing_id=listing.pk: send_listing_submitted_task.delay(listing_id),
            robust=True,
        )
        return Response(OwnerListingSerializer(listing).data, status=201)


class JobDetail(APIView):
    """Public for approved/closed listings (old shared links keep working). Owner and admin can also see their own pending ones."""
    permission_classes = [AllowAny]

    def get_object(self, request, slug):
        try:
            listing = Listing.objects.select_related("organization__owner", "posting_type").get(slug=slug)
        except Listing.DoesNotExist:
            raise Http404
        u = request.user
        privileged = u.is_authenticated and (u.is_staff or listing.organization.owner_id == u.pk)
        if listing.status in (Listing.PENDING, Listing.REJECTED) and not privileged:
            raise Http404
        return listing, privileged

    def get(self, request, slug):
        listing, privileged = self.get_object(request, slug)
        return Response((OwnerListingSerializer if privileged else ListingSerializer)(listing).data)

    def patch(self, request, slug):
        listing, privileged = self.get_object(request, slug)
        if not privileged:
            return Response({"detail": "Not allowed."}, status=403)
        s = ListingWriteSerializer(listing, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        if not request.user.is_staff:  # an edit by the organization goes back through moderation
            listing.status, listing.rejection_reason = Listing.PENDING, ""
        listing.flags = listing.compute_flags()
        listing.save()
        return Response(OwnerListingSerializer(listing).data)


class MyListings(generics.ListAPIView):
    permission_classes = [IsOrgAccount]
    serializer_class = OwnerListingSerializer

    def get_queryset(self):
        return self.request.user.organization.listings.select_related("organization__owner", "posting_type")


class IsVerifiedSeeker(BasePermission):
    message = "A verified seeker account is required to apply."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user.is_authenticated
            and user.email_verified
            and user.account_type == User.SEEKER
            and not user.is_staff
        )


class ApplyToJob(APIView):
    permission_classes = [IsVerifiedSeeker]
    parser_classes = [MultiPartParser, FormParser]
    throttle_scope = "post"

    def post(self, request, slug):
        try:
            listing = Listing.objects.select_related("organization__owner").get(
                slug=slug, status=Listing.APPROVED,
            )
        except Listing.DoesNotExist:
            raise Http404
        if not listing.is_open or listing.application_method != Listing.IN_APP:
            return Response({"detail": "This listing is not accepting applications through Dubem."}, status=400)
        if Application.objects.filter(listing=listing, applicant=request.user).exists():
            return Response({"detail": "You have already applied to this listing."}, status=409)

        serializer = ApplicationCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            with transaction.atomic():
                application = Application.objects.create(
                    listing=listing,
                    applicant=request.user,
                    **serializer.validated_data,
                )
        except IntegrityError:
            return Response({"detail": "You have already applied to this listing."}, status=409)

        transaction.on_commit(
            lambda application_id=application.pk: send_application_received_task.delay(application_id),
            robust=True,
        )
        return Response(ApplicationSerializer(application).data, status=status.HTTP_201_CREATED)


class ApplicationList(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        applications = Application.objects.select_related(
            "listing__organization", "applicant",
        )
        if request.user.is_staff:
            pass
        elif hasattr(request.user, "organization"):
            applications = applications.filter(listing__organization=request.user.organization)
        else:
            applications = applications.filter(applicant=request.user)
        return Response(ApplicationSerializer(applications, many=True).data)


class ApplicationDetail(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        application = self._get_for_owner(request, pk)
        if set(request.data.keys()) != {"status"}:
            return Response({"detail": "Only the application status can be updated."}, status=400)

        new_status = request.data.get("status")
        allowed_statuses = {
            Application.UNDER_REVIEW,
            Application.SHORTLISTED,
            Application.REJECTED,
            Application.HIRED,
        }
        if new_status not in allowed_statuses:
            return Response({"status": "Choose a valid application status."}, status=400)

        if application.status != new_status:
            application.status = new_status
            application.save(update_fields=["status", "updated_at"])
            transaction.on_commit(
                lambda application_id=application.pk: send_application_status_update_task.delay(application_id),
                robust=True,
            )
        return Response(ApplicationSerializer(application).data)

    @staticmethod
    def _get_for_owner(request, pk):
        application = get_object_or_404(
            Application.objects.select_related("listing__organization", "applicant"),
            pk=pk,
        )
        if not request.user.is_staff and application.listing.organization.owner_id != request.user.pk:
            raise Http404
        return application


class ApplicationDocument(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk, kind):
        application = get_object_or_404(
            Application.objects.select_related("listing__organization", "applicant"),
            pk=pk,
        )
        is_owner = application.listing.organization.owner_id == request.user.pk
        if not request.user.is_staff and not is_owner and application.applicant_id != request.user.pk:
            raise Http404

        document = {"cv": application.cv_file, "cover-note": application.cover_note_file}.get(kind)
        if document is None or not document:
            raise Http404
        response = FileResponse(
            document.open("rb"),
            as_attachment=True,
            filename=Path(document.name).name,
        )
        response["X-Content-Type-Options"] = "nosniff"
        response["Cache-Control"] = "private, no-store"
        return response


class CloseListing(APIView):
    permission_classes = [IsOrgAccount]

    def post(self, request, slug):
        try:
            listing = request.user.organization.listings.get(slug=slug)
        except Listing.DoesNotExist:
            raise Http404
        listing.status = Listing.CLOSED
        listing.save(update_fields=["status"])
        return Response(OwnerListingSerializer(listing).data)


class OrgMe(generics.RetrieveUpdateAPIView):
    permission_classes = [IsOrgAccount]
    serializer_class = OrgSerializer

    def get_object(self):
        return self.request.user.organization


class PostingTypes(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response([{"slug": t.slug, "name": t.name, "schema": t.schema} for t in PostingType.objects.all()])


# ---- saved jobs (verified seekers) -------------------------------------------------------------

class SavedList(generics.ListAPIView):
    permission_classes = [VerifiedUser]
    serializer_class = ListingSerializer

    def get_queryset(self):
        return Listing.objects.filter(saves__user=self.request.user, status__in=[Listing.APPROVED, Listing.CLOSED]) \
            .select_related("organization", "posting_type").order_by("-saves__created_at")

    pagination_class = None


class SavedToggle(APIView):
    permission_classes = [VerifiedUser]

    def _listing(self, slug):
        try:
            return Listing.objects.get(slug=slug, status=Listing.APPROVED)
        except Listing.DoesNotExist:
            raise Http404

    def put(self, request, slug):
        SavedJob.objects.get_or_create(user=request.user, listing=self._listing(slug))
        return Response({"saved": True})

    def delete(self, request, slug):
        SavedJob.objects.filter(user=request.user, listing__slug=slug).delete()
        return Response({"saved": False})


# ---- reports ---------------------------------------------------------------------------------

class ReportView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "report"

    def post(self, request, slug):
        try:
            listing = Listing.objects.get(slug=slug)
        except Listing.DoesNotExist:
            raise Http404
        s = ReportSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        Report.objects.create(listing=listing, reporter=request.user if request.user.is_authenticated else None, **s.validated_data)
        return Response({"detail": "Thanks. We will review this listing."}, status=201)


# ---- admin moderation ------------------------------------------------------------------------

class AdminQueue(generics.ListAPIView):
    permission_classes = [IsAdmin]
    serializer_class = OwnerListingSerializer
    pagination_class = None

    def get_queryset(self):
        st = self.request.query_params.get("status", Listing.PENDING)
        return Listing.objects.filter(status=st).select_related("organization__owner", "posting_type").order_by("created_at")


class AdminApprove(APIView):
    permission_classes = [IsAdmin]

    def post(self, request, slug):
        try:
            listing = Listing.objects.select_related("organization__owner", "posting_type").get(slug=slug)
        except Listing.DoesNotExist:
            raise Http404
        was_live = listing.status == Listing.APPROVED
        listing.status, listing.rejection_reason = Listing.APPROVED, ""
        if not listing.posted_at:
            listing.posted_at = timezone.now()
        listing.save()
        if not was_live:
            if not listing.share_whatsapp or not settings.WHATSAPP_WEBHOOK_URL:
                distribute(listing)
            else:
                distribution_log = DistributionLog.objects.create(
                    listing=listing,
                    platform="whatsapp",
                    status="pending",
                )
                transaction.on_commit(
                    lambda log_id=distribution_log.pk: distribute_listing_task.delay(log_id),
                    robust=True,
                )
            transaction.on_commit(
                lambda listing_id=listing.pk: send_listing_approved_task.delay(listing_id),
                robust=True,
            )
        response_data = OwnerListingSerializer(listing).data
        response_data["distribution"] = {
            "whatsapp": listing.distribution.filter(platform="whatsapp")
            .order_by("-created_at")
            .values_list("status", flat=True)
            .first()
        }
        return Response(response_data)


class AdminReject(APIView):
    permission_classes = [IsAdmin]

    def post(self, request, slug):
        reason = (request.data.get("reason") or "").strip()
        if not reason:
            return Response({"reason": "Give the organization a reason."}, status=400)
        try:
            listing = Listing.objects.select_related("organization__owner", "posting_type").get(slug=slug)
        except Listing.DoesNotExist:
            raise Http404
        listing.status, listing.rejection_reason = Listing.REJECTED, reason[:300]
        listing.save(update_fields=["status", "rejection_reason"])
        return Response(OwnerListingSerializer(listing).data)


class AdminOrgs(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        return Response([{**OrgSerializer(o).data, "email": o.owner.email, "listings": o.listings.count()}
                         for o in Organization.objects.select_related("owner")])


class AdminOrgAction(APIView):
    """POST /admin/orgs/<slug>/<verify|unverify|suspend|unsuspend>/ (PRD AD-2)."""
    permission_classes = [IsAdmin]
    ACTIONS = {"verify": ("verified", True), "unverify": ("verified", False),
               "suspend": ("suspended", True), "unsuspend": ("suspended", False)}

    def post(self, request, slug, action):
        if action not in self.ACTIONS:
            raise Http404
        try:
            org = Organization.objects.get(slug=slug)
        except Organization.DoesNotExist:
            raise Http404
        field, value = self.ACTIONS[action]
        setattr(org, field, value)
        org.save(update_fields=[field])
        return Response(OrgSerializer(org).data)
