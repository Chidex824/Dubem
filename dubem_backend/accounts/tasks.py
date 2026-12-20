from celery import shared_task

from .emails import send_login_alert_email
from .models import User


@shared_task
def send_login_alert_email_task(user_id):
    user = User.objects.get(pk=user_id)
    send_login_alert_email(user)
