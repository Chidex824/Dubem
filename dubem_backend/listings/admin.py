from django.contrib import admin
from django.conf import settings
from django.db import transaction
from django.utils import timezone

from .distribution import distribute
from .models import Application, DistributionLog, Listing, Organization, PostingType, Report, SavedJob
from .tasks import (
    distribute_listing_task,
    send_application_status_update_task,
    send_listing_approved_task,
)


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
        if not l.share_whatsapp or not settings.WHATSAPP_WEBHOOK_URL:
            distribute(l)
        else:
            distribution_log = DistributionLog.objects.create(
                listing=l,
                platform="whatsapp",
                status="pending",
            )
            transaction.on_commit(
                lambda log_id=distribution_log.pk: distribute_listing_task.delay(log_id),
                robust=True,
            )
        transaction.on_commit(
            lambda listing_id=l.pk: send_listing_approved_task.delay(listing_id),
            robust=True,
        )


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
                lambda application_id=obj.pk: send_application_status_update_task.delay(application_id),
                robust=True,
            )
