from celery import shared_task

from .distribution import distribute
from .emails import (
    send_application_received,
    send_application_status_update,
    send_listing_approved,
    send_listing_submitted,
)
from .models import Application, DistributionLog, Listing


@shared_task
def send_listing_submitted_task(listing_id):
    listing = Listing.objects.select_related("organization__owner").get(pk=listing_id)
    send_listing_submitted(listing)


@shared_task
def send_listing_approved_task(listing_id):
    listing = Listing.objects.select_related("organization__owner").get(pk=listing_id)
    send_listing_approved(listing)


@shared_task
def send_application_received_task(application_id):
    application = Application.objects.select_related(
        "listing__organization__owner", "applicant",
    ).get(pk=application_id)
    send_application_received(application)


@shared_task
def send_application_status_update_task(application_id):
    application = Application.objects.select_related(
        "listing__organization", "applicant",
    ).get(pk=application_id)
    send_application_status_update(application)


@shared_task
def distribute_listing_task(distribution_log_id):
    distribution_log = DistributionLog.objects.select_related(
        "listing__organization", "listing__posting_type",
    ).get(pk=distribution_log_id)
    if distribution_log.status != "pending":
        return
    distribute(distribution_log.listing, distribution_log)
