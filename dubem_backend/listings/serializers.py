from django.utils import timezone
from rest_framework import serializers

from .models import Application, Listing, Organization, PostingType, Report, validate_application_file

HTTPS_OR_MAILTO = ("https://", "http://", "mailto:")


class ListingSerializer(serializers.ModelSerializer):
    """Public shape. Field names match what the React app already uses (src/api/jobs.js)."""
    org = serializers.CharField(source="organization.name")
    orgSlug = serializers.CharField(source="organization.slug")
    verified = serializers.BooleanField(source="organization.verified")
    type = serializers.CharField(source="posting_type.slug")
    mode = serializers.CharField(source="work_mode")
    employmentType = serializers.CharField(source="employment_type")
    postedAt = serializers.DateTimeField(source="posted_at")
    closesAt = serializers.DateField(source="closes_at")
    applyUrl = serializers.CharField(source="apply_url")
    isOpen = serializers.BooleanField(source="is_open")
    applicationMethod = serializers.CharField(source="application_method")
    pay = serializers.SerializerMethodField()
    payCurrency = serializers.CharField(source="pay_currency")

    def get_pay(self, listing):
        if listing.pay and listing.pay_currency:
            return f"{listing.pay_currency} {listing.pay}"
        return listing.pay

    class Meta:
        model = Listing
        fields = ["slug", "title", "org", "orgSlug", "verified", "type", "mode", "country", "city", "employmentType",
                  "pay", "payCurrency", "postedAt", "closesAt", "applyUrl", "summary", "responsibilities", "requirements",
                  "details", "isOpen", "applicationMethod"]


class OwnerListingSerializer(ListingSerializer):
    """Adds moderation state for the owning organization and for admins."""
    status = serializers.CharField()
    rejectionReason = serializers.CharField(source="rejection_reason")
    flags = serializers.ListField(child=serializers.CharField())
    createdAt = serializers.DateTimeField(source="created_at")
    orgEmail = serializers.CharField(source="organization.owner.email")
    shareWhatsapp = serializers.BooleanField(source="share_whatsapp")

    class Meta(ListingSerializer.Meta):
        fields = ListingSerializer.Meta.fields + ["status", "rejectionReason", "flags", "createdAt", "orgEmail", "shareWhatsapp"]


class ListingWriteSerializer(serializers.ModelSerializer):
    type = serializers.SlugRelatedField(source="posting_type", slug_field="slug", queryset=PostingType.objects.all())
    mode = serializers.ChoiceField(source="work_mode", choices=Listing.MODES)
    payCurrency = serializers.RegexField(
        r"^[A-Z]{3}$", source="pay_currency", max_length=3, required=False, allow_blank=True,
    )
    applicationMethod = serializers.ChoiceField(
        source="application_method", choices=Listing.APPLICATION_METHODS, required=False,
    )
    employmentType = serializers.CharField(source="employment_type", required=False, allow_blank=True)
    closesAt = serializers.DateField(source="closes_at", required=False, allow_null=True)
    applyUrl = serializers.CharField(source="apply_url", max_length=300, required=False, allow_blank=True)
    shareWhatsapp = serializers.BooleanField(source="share_whatsapp", required=False)
    description = serializers.CharField(source="summary")

    class Meta:
        model = Listing
        fields = ["title", "type", "mode", "country", "city", "employmentType", "pay", "closesAt",
                  "payCurrency", "applicationMethod", "applyUrl",
                  "description", "responsibilities", "requirements", "details", "shareWhatsapp"]

    def validate_applyUrl(self, v):
        v = v.strip()
        if not v:
            return v
        if not v.lower().startswith(HTTPS_OR_MAILTO):
            raise serializers.ValidationError("Use a link starting with https:// or an email as mailto:you@org.com")
        return v

    def validate_closesAt(self, v):
        if v and v < timezone.localdate():
            raise serializers.ValidationError("The closing date is in the past.")
        return v

    def validate(self, d):
        if d.get("work_mode") != "remote" and not d.get("country") and not self.partial:
            raise serializers.ValidationError({"country": "Country is required unless the role is fully remote."})
        if "pay" in d and d.get("pay") and not d.get("pay_currency"):
            country = d.get("country", getattr(self.instance, "country", ""))
            if country in ("Remote", "Remote-Global"):
                d["pay_currency"] = "USD"
            else:
                raise serializers.ValidationError({"payCurrency": "Choose a currency for the salary or stipend."})
        method = d.get("application_method", getattr(self.instance, "application_method", Listing.EXTERNAL))
        apply_url = d.get("apply_url", getattr(self.instance, "apply_url", ""))
        if method == Listing.EXTERNAL and not apply_url:
            raise serializers.ValidationError({"applyUrl": "Provide an application link for external applications."})
        if method == Listing.IN_APP:
            d["apply_url"] = ""
        return d


class ApplicationCreateSerializer(serializers.Serializer):
    cover_note = serializers.CharField(required=False, allow_blank=True, max_length=5000)
    cv_file = serializers.FileField()
    cover_note_file = serializers.FileField(required=False)

    def validate_cv_file(self, upload):
        validate_application_file(upload)
        return upload

    def validate_cover_note_file(self, upload):
        validate_application_file(upload)
        return upload


class ApplicationSerializer(serializers.ModelSerializer):
    listingSlug = serializers.CharField(source="listing.slug", read_only=True)
    listingTitle = serializers.CharField(source="listing.title", read_only=True)
    organizationName = serializers.CharField(source="listing.organization.name", read_only=True)
    applicantName = serializers.CharField(source="applicant.name", read_only=True)
    applicantEmail = serializers.EmailField(source="applicant.email", read_only=True)
    coverNote = serializers.CharField(source="cover_note", read_only=True)
    hasCv = serializers.SerializerMethodField()
    hasCoverNoteFile = serializers.SerializerMethodField()
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)
    updatedAt = serializers.DateTimeField(source="updated_at", read_only=True)

    class Meta:
        model = Application
        fields = [
            "id", "listingSlug", "listingTitle", "organizationName", "applicantName", "applicantEmail",
            "coverNote", "status", "hasCv", "hasCoverNoteFile", "createdAt", "updatedAt",
        ]
        read_only_fields = fields

    def get_hasCv(self, application):
        return bool(application.cv_file)

    def get_hasCoverNoteFile(self, application):
        return bool(application.cover_note_file)


class OrgSerializer(serializers.ModelSerializer):
    class Meta:
        model = Organization
        fields = [
            "name", "slug", "company_email", "company_email_verified", "company_email_verified_at",
            "website", "country", "state_province", "city", "address", "description", "logo_url",
            "verified", "suspended",
        ]
        read_only_fields = ["slug", "company_email_verified", "company_email_verified_at", "verified", "suspended"]

    def validate_company_email(self, value):
        return value.strip().lower()

    def update(self, instance, validated_data):
        company_email = validated_data.get("company_email")
        if company_email is not None and company_email.lower() != instance.company_email.lower():
            instance.company_email_verified = False
            instance.company_email_verified_at = None
        return super().update(instance, validated_data)


class ReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = Report
        fields = ["reason", "note"]
