import base64
from unittest.mock import patch

from django.core.mail import EmailMessage
from django.test import SimpleTestCase, override_settings

from config.email_backend import GmailAPIEmailBackend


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
