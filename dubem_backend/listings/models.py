import re
import secrets
import uuid
from pathlib import Path

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models, transaction
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver
from django.utils import timezone
from django.utils.text import slugify


class Organization(models.Model):
    owner = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="organization")
    name = models.CharField(max_length=160)
    slug = models.SlugField(max_length=80, unique=True)
    company_email = models.EmailField(blank=True)
    company_email_verified = models.BooleanField(default=False)
    company_email_verified_at = models.DateTimeField(null=True, blank=True)
    website = models.URLField(blank=True)
    country = models.CharField(max_length=100, blank=True)
    state_province = models.CharField(max_length=100, blank=True)
    city = models.CharField(max_length=100, blank=True)
    address = models.CharField(max_length=255, blank=True)
    description = models.TextField(blank=True)
    logo_url = models.URLField(blank=True)
    verified = models.BooleanField(default=False)    # shows the "Verified" badge
    suspended = models.BooleanField(default=False)   # cannot post while suspended
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class PostingType(models.Model):
    """Admin-managed (PRD AD-3). `schema` documents the optional type-specific fields kept in Listing.details."""
    name = models.CharField(max_length=60)
    slug = models.SlugField(unique=True)
    schema = models.JSONField(default=dict, blank=True)

    def __str__(self):
        return self.name


# Phrases that send a listing to the top of the admin's attention (shown as checks in the queue).
FEE_RE = re.compile(r"(registration|application|processing|training)\s+fee|pay\s+(a|to|us)|send\s+money|deposit|western union|bitcoin|gift card", re.I)
PERSONAL_MAIL = ("gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "icloud.com", "proton.me")
APPLICATION_FILE_EXTENSIONS = {".pdf", ".doc", ".docx"}


def validate_application_file(upload):
    extension = Path(upload.name).suffix.lower()
    if extension not in APPLICATION_FILE_EXTENSIONS:
        raise ValidationError("Upload a PDF, DOC, or DOCX file.")
    if upload.size > settings.APPLICATION_MAX_FILE_SIZE:
        raise ValidationError("Each application file must be 5 MB or smaller.")
    signature = upload.read(8)
    upload.seek(0)
    valid_signatures = {
        ".pdf": signature.startswith(b"%PDF-"),
        ".doc": signature.startswith(bytes.fromhex("D0CF11E0A1B11AE1")),
        ".docx": signature.startswith(b"PK\x03\x04"),
    }
    if not valid_signatures[extension]:
        raise ValidationError("The uploaded file does not match its file type.")


def application_upload_path(instance, filename):
    extension = Path(filename).suffix.lower()
    return f"applications/{uuid.uuid4().hex}{extension}"


class Listing(models.Model):
    PENDING, APPROVED, REJECTED, CLOSED = "pending", "approved", "rejected", "closed"
    STATUSES = [(PENDING, "Pending"), (APPROVED, "Approved"), (REJECTED, "Rejected"), (CLOSED, "Closed")]
    MODES = [("remote", "Remote"), ("hybrid", "Hybrid"), ("onsite", "Onsite")]
    EXTERNAL, IN_APP = "external", "in_app"
    APPLICATION_METHODS = [(EXTERNAL, "External link"), (IN_APP, "Apply on Dubem")]

    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="listings")
    posting_type = models.ForeignKey(PostingType, on_delete=models.PROTECT, related_name="listings")
    slug = models.SlugField(max_length=120, unique=True)
    title = models.CharField(max_length=160)
    work_mode = models.CharField(max_length=10, choices=MODES, default="onsite")
    country = models.CharField(max_length=80, blank=True, help_text='Use "Remote" for global remote roles')
    city = models.CharField(max_length=80, blank=True)
    employment_type = models.CharField(max_length=40, blank=True)
    pay = models.CharField(max_length=80, blank=True)
    pay_currency = models.CharField(max_length=3, blank=True)
    summary = models.TextField()
    responsibilities = models.JSONField(default=list, blank=True)
    requirements = models.JSONField(default=list, blank=True)
    details = models.JSONField(default=dict, blank=True)
    application_method = models.CharField(max_length=10, choices=APPLICATION_METHODS, default=EXTERNAL)
    apply_url = models.CharField(max_length=300, blank=True)  # https link or mailto:
    closes_at = models.DateField(null=True, blank=True)
    share_whatsapp = models.BooleanField(default=True)

    status = models.CharField(max_length=10, choices=STATUSES, default=PENDING, db_index=True)
    rejection_reason = models.CharField(max_length=300, blank=True)
    flags = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    posted_at = models.DateTimeField(null=True, blank=True)  # set on approval

    class Meta:
        ordering = ["-posted_at", "-created_at"]

    def __str__(self):
        return self.title

    @property
    def is_open(self):
        return self.status == self.APPROVED and (not self.closes_at or self.closes_at >= timezone.localdate())

    def compute_flags(self):
        text = " ".join([self.title, self.summary, " ".join(map(str, self.responsibilities)), " ".join(map(str, self.requirements))])
        flags = []
        if FEE_RE.search(text):
            flags.append("Asks for a fee")
        if self.apply_url.lower().startswith("mailto:") and self.apply_url.lower().split("@")[-1] in PERSONAL_MAIL:
            flags.append("Personal email only")
        if not self.organization.verified:
            flags.append("Unverified organization")
        return flags

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(f"{self.title}-{self.organization.name}")[:100]
            self.slug = f"{base}-{secrets.token_hex(2)}"
        super().save(*args, **kwargs)


class Application(models.Model):
    SUBMITTED = "submitted"
    UNDER_REVIEW = "under_review"
    SHORTLISTED = "shortlisted"
    REJECTED = "rejected"
    HIRED = "hired"
    STATUSES = [
        (SUBMITTED, "Submitted"),
        (UNDER_REVIEW, "Under review"),
        (SHORTLISTED, "Shortlisted"),
        (REJECTED, "Not selected"),
        (HIRED, "Hired"),
    ]

    listing = models.ForeignKey(Listing, on_delete=models.CASCADE, related_name="applications")
    applicant = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="applications")
    cover_note = models.TextField(blank=True, max_length=5000)
    cv_file = models.FileField(upload_to=application_upload_path, validators=[validate_application_file])
    cover_note_file = models.FileField(
        upload_to=application_upload_path, blank=True, validators=[validate_application_file],
    )
    status = models.CharField(max_length=20, choices=STATUSES, default=SUBMITTED)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["listing", "applicant"], name="unique_listing_applicant"),
        ]

    def __str__(self):
        return f"{self.applicant.email} — {self.listing.title}"


@receiver(post_delete, sender=Application)
def remove_application_documents(sender, instance, **kwargs):
    for field in (instance.cv_file, instance.cover_note_file):
        if field:
            field.storage.delete(field.name)


class SavedJob(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="saved_jobs")
    listing = models.ForeignKey(Listing, on_delete=models.CASCADE, related_name="saves")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("user", "listing")
        ordering = ["-created_at"]


class Report(models.Model):
    OPEN, REVIEWED, DISMISSED = "open", "reviewed", "dismissed"
    listing = models.ForeignKey(Listing, on_delete=models.CASCADE, related_name="reports")
    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    reason = models.CharField(max_length=40)
    note = models.TextField(blank=True)
    status = models.CharField(max_length=10, default=OPEN)
    created_at = models.DateTimeField(auto_now_add=True)


class DistributionLog(models.Model):
    listing = models.ForeignKey(Listing, on_delete=models.CASCADE, related_name="distribution")
    platform = models.CharField(max_length=30)
    status = models.CharField(max_length=10)  # ok | failed | skipped
    error = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


@receiver(post_save, sender=Listing)
def sync_listing_to_elasticsearch(sender, instance, **kwargs):
    from .search import index_listing, is_elasticsearch_configured

    if not is_elasticsearch_configured():
        return
    transaction.on_commit(lambda listing=instance: index_listing(listing), robust=True)


@receiver(post_delete, sender=Listing)
def remove_listing_from_elasticsearch(sender, instance, **kwargs):
    from .search import delete_listing_from_index, is_elasticsearch_configured

    if not is_elasticsearch_configured():
        return
    listing_id = instance.pk
    transaction.on_commit(lambda pk=listing_id: delete_listing_from_index(pk), robust=True)
