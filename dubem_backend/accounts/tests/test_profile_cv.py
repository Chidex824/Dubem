import io
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APITestCase

from accounts.models import User
from accounts.storage import NeonPrivateStorage, StorageNotConfigured, get_profile_file_storage


class ProfileCVTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            "seeker@example.com",
            "correct-horse-battery",
            name="Ada Seeker",
            email_verified=True,
        )
        self.client.force_authenticate(self.user)

    @patch("accounts.views.get_profile_file_storage")
    def test_upload_download_and_delete_profile_cv(self, get_storage):
        storage = get_storage.return_value
        upload = SimpleUploadedFile("my-cv.pdf", b"%PDF-1.4 resume", content_type="application/pdf")

        response = self.client.put("/api/auth/profile-cv/", {"cv_file": upload}, format="multipart")

        self.assertEqual(response.status_code, 200, response.data)
        self.assertTrue(response.data["hasCv"])
        self.assertEqual(response.data["filename"], "my-cv.pdf")
        self.user.refresh_from_db()
        self.assertTrue(self.user.profile_cv_key.startswith(f"profile-cvs/{self.user.pk}/"))
        storage.put_object.assert_called_once()

        storage.get_object.return_value = {"Body": io.BytesIO(b"%PDF-1.4 resume")}
        response = self.client.get("/api/auth/profile-cv/file/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(b"".join(response.streaming_content), b"%PDF-1.4 resume")

        response = self.client.delete("/api/auth/profile-cv/")
        self.assertEqual(response.status_code, 204)
        self.user.refresh_from_db()
        self.assertFalse(self.user.profile_cv_key)
        storage.delete_object.assert_called_once()

    @patch(
        "accounts.views.get_profile_file_storage",
        side_effect=StorageNotConfigured(["AWS_ACCESS_KEY_ID", "AWS_ENDPOINT_URL_S3"]),
    )
    def test_upload_reports_missing_private_storage_configuration(self, _get_storage):
        upload = SimpleUploadedFile("my-cv.pdf", b"%PDF-1.4 resume", content_type="application/pdf")

        response = self.client.put("/api/auth/profile-cv/", {"cv_file": upload}, format="multipart")

        self.assertEqual(response.status_code, 503)
        self.assertIn("AWS_ACCESS_KEY_ID, AWS_ENDPOINT_URL_S3", response.data["detail"])

    @override_settings(
        AWS_ACCESS_KEY_ID="",
        AWS_SECRET_ACCESS_KEY="",
        AWS_ENDPOINT_URL_S3="",
        AWS_REGION="",
        AWS_S3_BUCKET="",
    )
    def test_storage_configuration_error_lists_missing_setting_names(self):
        with self.assertRaises(StorageNotConfigured) as raised:
            get_profile_file_storage()

        self.assertEqual(
            raised.exception.missing_settings,
            (
                "AWS_ACCESS_KEY_ID",
                "AWS_SECRET_ACCESS_KEY",
                "AWS_ENDPOINT_URL_S3",
                "AWS_REGION",
                "AWS_S3_BUCKET",
            ),
        )

    @patch("accounts.views.get_profile_file_storage")
    def test_rejects_invalid_cv_and_other_account_roles(self, get_storage):
        invalid = SimpleUploadedFile("resume.pdf", b"not a pdf", content_type="application/pdf")
        response = self.client.put("/api/auth/profile-cv/", {"cv_file": invalid}, format="multipart")
        self.assertEqual(response.status_code, 400)
        get_storage.assert_not_called()

        org_user = User.objects.create_user(
            "org@example.com",
            "correct-horse-battery",
            name="Organization",
            account_type=User.ORG,
            email_verified=True,
        )
        self.client.force_authenticate(org_user)
        response = self.client.get("/api/auth/profile-cv/")
        self.assertEqual(response.status_code, 403)


class NeonPrivateStorageTests(APITestCase):
    @patch("accounts.storage.get_profile_file_storage")
    def test_saves_opens_and_deletes_private_application_file(self, get_storage):
        client = get_storage.return_value
        client.get_object.return_value = {"Body": io.BytesIO(b"%PDF-1.4 resume")}
        storage = NeonPrivateStorage()
        upload = SimpleUploadedFile("resume.pdf", b"%PDF-1.4 resume", content_type="application/pdf")

        saved_name = storage._save("applications/resume.pdf", upload)
        opened_file = storage._open(saved_name)

        self.assertEqual(saved_name, "applications/resume.pdf")
        self.assertEqual(opened_file.read(), b"%PDF-1.4 resume")
        client.put_object.assert_called_once()
        storage.delete(saved_name)
        client.delete_object.assert_called_once()
