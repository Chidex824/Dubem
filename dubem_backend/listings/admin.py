from django.contrib import admin
from django.db import transaction
from django.utils import timezone

from .distribution import distribute
from .emails import send_application_status_update, send_listing_approved
from .models import Application, DistributionLog, Listing, Organization, PostingType, Report, SavedJob


@admin.register(Organization)
class OrgAdmin(admin.ModelAdmin):
    list_display = ("name", "owner", "verified", "suspended", "created_at")
    list_filter = ("verified", "suspended")
    search_fields = ("name", "owner__email")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(PostingType)
class PostingTypeAdmin(admin.ModelAdmin):
    list_display = ("name", "slug")


@admin.action(description="Approve selected (goes live, posts to WhatsApp)")
def approve(modeladmin, request, qs):
    for l in qs.exclude(status="approved"):
        l.status, l.rejection_reason = "approved", ""
        l.posted_at = l.posted_at or timezone.now()
        l.save()
        distribute(l)
        transaction.on_commit(lambda listing=l: send_listing_approved(listing), robust=True)


@admin.action(description="Reject selected")
def reject(modeladmin, request, qs):
    qs.update(status="rejected")


@admin.register(Listing)
class ListingAdmin(admin.ModelAdmin):
    list_display = ("title", "organization", "posting_type", "status", "flags", "created_at")
    list_filter = ("status", "posting_type", "work_mode")
    search_fields = ("title", "organization__name")
    actions = [approve, reject]


admin.site.register([Report, SavedJob, DistributionLog])


@admin.register(Application)
class ApplicationAdmin(admin.ModelAdmin):
    list_display = ("listing", "applicant", "status", "created_at")
    list_filter = ("status", "created_at")
    search_fields = ("listing__title", "applicant__email", "applicant__name")

    def save_model(self, request, obj, form, change):
        previous_status = None
        if change:
            previous_status = Application.objects.get(pk=obj.pk).status
        super().save_model(request, obj, form, change)
        if previous_status and previous_status != obj.status:
            transaction.on_commit(
                lambda application=obj: send_application_status_update(application),
                robust=True,
            )
