import base64
from unittest.mock import patch

from django.core.mail import EmailMessage
from django.core.mail import EmailMultiAlternatives
from django.test import SimpleTestCase, override_settings
import requests

from config.email_backend import GmailAPIEmailBackend
from config.resend_email_backend import ResendAPIEmailBackend


class GmailAPIEmailBackendTests(SimpleTestCase):
    @override_settings(
        GOOGLE_CLIENT_ID="client-id",
        GOOGLE_CLIENT_SECRET="client-secret",
        GOOGLE_REFRESH_TOKEN="refresh-token",
    )
    @patch("config.email_backend.AuthorizedSession")
    @patch("config.email_backend.Credentials")
    def test_sends_message_through_gmail_api(self, credentials, authorized_session):
        response = authorized_session.return_value.post.return_value
        message = EmailMessage(
            subject="Confirm your Dubem email",
            body="Please verify your email.",
            from_email="Dubem <sender@example.com>",
            to=["person@example.com"],
        )

        sent = GmailAPIEmailBackend().send_messages([message])

        self.assertEqual(sent, 1)
        credentials.assert_called_once()
        authorized_session.assert_called_once_with(credentials.return_value)
        args, kwargs = authorized_session.return_value.post.call_args
        self.assertEqual(args[0], "https://gmail.googleapis.com/gmail/v1/users/me/messages/send")
        payload = base64.urlsafe_b64decode(kwargs["json"]["raw"])
        self.assertIn(b"Subject: Confirm your Dubem email", payload)
        self.assertIn(b"Please verify your email.", payload)
        response.raise_for_status.assert_called_once_with()


class ResendAPIEmailBackendTests(SimpleTestCase):
    @override_settings(
        RESEND_API_KEY="re_test",
        RESEND_FROM_EMAIL="Dubem <no-reply@example.com>",
    )
    @patch("config.resend_email_backend.requests.post")
    def test_sends_plain_and_html_email_through_resend(self, post):
        message = EmailMultiAlternatives(
            subject="Confirm your Dubem email",
            body="Please verify your email.",
            from_email="ignored@example.com",
            to=["person@example.com"],
            cc=["copy@example.com"],
            reply_to=["support@example.com"],
            headers={"List-Unsubscribe": "<https://example.com/unsubscribe>"},
        )
        message.attach_alternative("<p>Please verify your email.</p>", "text/html")

        sent = ResendAPIEmailBackend().send_messages([message])

        self.assertEqual(sent, 1)
        args, kwargs = post.call_args
        self.assertEqual(args[0], "https://api.resend.com/emails")
        self.assertEqual(kwargs["headers"]["Authorization"], "Bearer re_test")
        self.assertEqual(kwargs["json"]["from"], "Dubem <no-reply@example.com>")
        self.assertEqual(kwargs["json"]["to"], ["person@example.com"])
        self.assertEqual(kwargs["json"]["text"], "Please verify your email.")
        self.assertEqual(kwargs["json"]["html"], "<p>Please verify your email.</p>")
        self.assertEqual(kwargs["json"]["cc"], ["copy@example.com"])
        self.assertEqual(kwargs["json"]["reply_to"], ["support@example.com"])
        self.assertEqual(kwargs["json"]["headers"], {"List-Unsubscribe": "<https://example.com/unsubscribe>"})
        post.return_value.raise_for_status.assert_called_once_with()

    @override_settings(RESEND_API_KEY="re_test", RESEND_FROM_EMAIL="no-reply@example.com")
    @patch("config.resend_email_backend.requests.post")
    def test_serializes_attachments_and_skips_failures_when_requested(self, post):
        message = EmailMessage(
            subject="Report",
            body="Attached.",
            to=["person@example.com"],
            attachments=[("report.txt", "hello", "text/plain")],
        )
        sent = ResendAPIEmailBackend().send_messages([message])
        self.assertEqual(sent, 1)
        self.assertEqual(post.call_args.kwargs["json"]["attachments"], [
            {"filename": "report.txt", "content": base64.b64encode(b"hello").decode("ascii"), "content_type": "text/plain"}
        ])

        post.side_effect = requests.ConnectionError("network unavailable")
        sent = ResendAPIEmailBackend(fail_silently=True).send_messages([message])
        self.assertEqual(sent, 0)
