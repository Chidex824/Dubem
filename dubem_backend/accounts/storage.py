import boto3
from botocore.config import Config
from botocore.exceptions import ClientError
from django.conf import settings
from django.core.files import File
from django.core.files.storage import Storage


class StorageNotConfigured(Exception):
    def __init__(self, missing_settings):
        self.missing_settings = tuple(missing_settings)
        super().__init__(
            "Private CV storage is missing server settings: "
            + ", ".join(self.missing_settings)
            + "."
        )


def get_profile_file_storage():
    required = {
        "AWS_ACCESS_KEY_ID": settings.AWS_ACCESS_KEY_ID,
        "AWS_SECRET_ACCESS_KEY": settings.AWS_SECRET_ACCESS_KEY,
        "AWS_ENDPOINT_URL_S3": settings.AWS_ENDPOINT_URL_S3,
        "AWS_REGION": settings.AWS_REGION,
        "AWS_S3_BUCKET": settings.AWS_S3_BUCKET,
    }
    missing_settings = [name for name, value in required.items() if not value]
    if missing_settings:
        raise StorageNotConfigured(missing_settings)

    return boto3.client(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        endpoint_url=settings.AWS_ENDPOINT_URL_S3,
        region_name=settings.AWS_REGION,
        config=Config(s3={"addressing_style": "path"}, signature_version="s3v4"),
    )


class NeonPrivateStorage(Storage):
    def _open(self, name, mode="rb"):
        if mode != "rb":
            raise ValueError("Neon private files can only be opened in binary read mode.")
        result = get_profile_file_storage().get_object(Bucket=settings.AWS_S3_BUCKET, Key=name)
        return File(result["Body"], name=name)

    def _save(self, name, content):
        body = content.read()
        get_profile_file_storage().put_object(
            Bucket=settings.AWS_S3_BUCKET,
            Key=name,
            Body=body,
            ContentType=getattr(content, "content_type", None) or "application/octet-stream",
            ContentDisposition="attachment",
        )
        return name

    def delete(self, name):
        if name:
            get_profile_file_storage().delete_object(Bucket=settings.AWS_S3_BUCKET, Key=name)

    def exists(self, name):
        try:
            get_profile_file_storage().head_object(Bucket=settings.AWS_S3_BUCKET, Key=name)
            return True
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") in ("404", "NoSuchKey", "NotFound"):
                return False
            raise

    def url(self, name):
        raise ValueError("Private files must be downloaded through an authenticated API endpoint.")
