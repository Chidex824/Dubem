from django.conf import settings
from django.core.mail import send_mail

from .tokens import make_reset_token, make_verify_token


def send_verification_email(user, request=None):
    token = make_verify_token(user)
    base = (request.build_absolute_uri("/api/auth/verify/") if request else f"{settings.FRONTEND_URL}/api/auth/verify/")
    if user.account_type == user.ORG:
        organization = user.organization
        link = f"{base}?token={token}&kind=company&role=org"
        send_mail(
            "Verify your organization's email for Dubem",
            f"Hi {user.name},\n\nVerify {organization.company_email} to confirm you can receive email "
            f"for {organization.name}:\n{link}\n\nThe link expires in 48 hours. This verifies the "
            "organization email only; it does not replace Dubem's organization review.\n\nDubem",
            settings.DEFAULT_FROM_EMAIL, [organization.company_email],
        )
    else:
        link = f"{base}?token={token}&kind=account&role=seeker"
        send_mail(
            "Verify your email for Dubem",
            f"Hi {user.name},\n\nVerify your email to activate applying, saving jobs, and alerts:\n"
            f"{link}\n\nThe link expires in 48 hours. If you did not sign up, ignore this email.\n\n"
            "Dubem\nReminder: a real employer never asks you to pay to get a job.",
            settings.DEFAULT_FROM_EMAIL, [user.email],
        )


def send_reset_email(user):
    link = f"{settings.FRONTEND_URL}/reset-password?token={make_reset_token(user)}"
    send_mail(
        "Reset your Dubem password",
        f"Hi {user.name},\n\nChoose a new password here (valid for 2 hours):\n{link}\n\n"
        "If you did not ask for this, you can ignore this email.\n\nDubem",
        settings.DEFAULT_FROM_EMAIL, [user.email],
    )


def send_login_alert_email(user):
    send_mail(
        "New sign-in to your Dubem account",
        f"Hi {user.name},\n\nA successful sign-in to your Dubem account just occurred.\n\n"
        "If this was not you, reset your password immediately from the sign-in page.\n\nDubem",
        settings.DEFAULT_FROM_EMAIL, [user.email],
    )
