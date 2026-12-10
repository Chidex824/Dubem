import base64

from django.conf import settings
from django.core.mail.backends.base import BaseEmailBackend
from google.auth.transport.requests import AuthorizedSession
from google.oauth2.credentials import Credentials


class GmailAPIEmailBackend(BaseEmailBackend):
    def send_messages(self, email_messages):
        messages = list(email_messages)
        if not messages:
            return 0

        credentials = Credentials(
            token=None,
            refresh_token=settings.GOOGLE_REFRESH_TOKEN,
            token_uri="https://oauth2.googleapis.com/token",
            client_id=settings.GOOGLE_CLIENT_ID,
            client_secret=settings.GOOGLE_CLIENT_SECRET,
            scopes=["https://www.googleapis.com/auth/gmail.send"],
        )
        session = AuthorizedSession(credentials)
        sent = 0
        for message in messages:
            raw = base64.urlsafe_b64encode(message.message().as_bytes()).decode("ascii")
            response = session.post(
                "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
                json={"raw": raw},
                timeout=30,
            )
            response.raise_for_status()
            sent += 1
        return sent
