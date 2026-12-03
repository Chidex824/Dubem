from django.conf import settings
from django.core.mail import send_mail


def send_listing_submitted(listing):
    send_mail(
        f"Listing received: {listing.title}",
        f"Hi {listing.organization.owner.name},\n\n"
        f'We received "{listing.title}" and it is waiting for review.\n'
        f"You can view your listings at {settings.FRONTEND_URL}/post.\n\nDubem",
        settings.DEFAULT_FROM_EMAIL, [listing.organization.owner.email],
    )


def send_listing_approved(listing):
    send_mail(
        f"Your listing is live: {listing.title}",
        f"Hi {listing.organization.owner.name},\n\n"
        f'"{listing.title}" has been approved and is now live:\n'
        f"{settings.FRONTEND_URL}/jobs/{listing.slug}\n\nDubem",
        settings.DEFAULT_FROM_EMAIL, [listing.organization.owner.email],
    )


def send_application_received(application):
    send_mail(
        f"New application: {application.listing.title}",
        f"Hi {application.listing.organization.owner.name},\n\n"
        f"{application.applicant.name} ({application.applicant.email}) applied for "
        f'"{application.listing.title}". Sign in to review the application:\n'
        f"{settings.FRONTEND_URL}/post\n\n"
        f"Application message:\n{application.cover_note or '(No message provided)'}\n\n"
        "Application documents are available in your Dubem account.\n\nDubem",
        settings.DEFAULT_FROM_EMAIL, [application.listing.organization.owner.email],
    )
    send_mail(
        f"Application received: {application.listing.title}",
        f"Hi {application.applicant.name},\n\n"
        f'Your application for "{application.listing.title}" at '
        f"{application.listing.organization.name} has been received.\n\n"
        f"You can review your applications from your Dubem account.\n\nDubem",
        settings.DEFAULT_FROM_EMAIL, [application.applicant.email],
    )


def send_application_status_update(application):
    send_mail(
        f"Application update: {application.listing.title}",
        f"Hi {application.applicant.name},\n\n"
        f'The status of your application for "{application.listing.title}" at '
        f"{application.listing.organization.name} is now: {application.get_status_display()}.\n\n"
        f"You can sign in to Dubem to review your applications.\n\nDubem",
        settings.DEFAULT_FROM_EMAIL, [application.applicant.email],
    )
