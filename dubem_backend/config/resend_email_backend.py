import base64

import requests
from django.conf import settings
from django.core.mail.backends.base import BaseEmailBackend


class ResendAPIEmailBackend(BaseEmailBackend):
    api_url = "https://api.resend.com/emails"

    def send_messages(self, email_messages):
        sent = 0
        for message in email_messages:
            if not message.recipients():
                continue

            payload = {
                "from": settings.RESEND_FROM_EMAIL or message.from_email or settings.DEFAULT_FROM_EMAIL,
                "to": message.to,
                "subject": message.subject,
            }
            if message.content_subtype == "html":
                payload["html"] = message.body
            else:
                payload["text"] = message.body

            if message.cc:
                payload["cc"] = message.cc
            if message.bcc:
                payload["bcc"] = message.bcc
            if message.reply_to:
                payload["reply_to"] = message.reply_to
            if message.extra_headers:
                payload["headers"] = message.extra_headers

            for content, mimetype in getattr(message, "alternatives", []):
                if mimetype == "text/html":
                    payload["html"] = content
                elif mimetype == "text/plain":
                    payload["text"] = content

            if message.attachments:
                payload["attachments"] = [
                    self._serialize_attachment(attachment)
                    for attachment in message.attachments
                ]

            try:
                response = requests.post(
                    self.api_url,
                    json=payload,
                    headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}"},
                    timeout=30,
                )
                response.raise_for_status()
            except requests.RequestException:
                if not self.fail_silently:
                    raise
                continue
            sent += 1
        return sent

    @staticmethod
    def _serialize_attachment(attachment):
        if not isinstance(attachment, tuple):
            raise TypeError("Resend attachments must use Django's filename/content/mimetype format.")

        filename, content, mimetype = (*attachment, None)[:3]
        if isinstance(content, str):
            content = content.encode()
        if not isinstance(content, bytes):
            raise TypeError("Resend attachment content must be text or bytes.")

        result = {
            "filename": filename,
            "content": base64.b64encode(content).decode("ascii"),
        }
        if mimetype:
            result["content_type"] = mimetype
        return result
