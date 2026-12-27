from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

User = get_user_model()


class SeekerProfileTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email="seeker@example.com",
            password="StrongPassword123",
            name="Ada Lovelace",
            account_type=User.SEEKER,
            email_verified=True,
        )
        self.client.force_authenticate(user=self.user)

    def test_update_and_read_seeker_profile_fields(self):
        res = self.client.patch(
            "/api/auth/me/",
            {
                "name": "Ada Byron",
                "headline": "Backend Engineer",
                "bio": "Building reliable APIs.",
                "skills": ["Python", "Django", "python", "  PostgreSQL "],
                "experienceLevel": "mid",
                "country": "Nigeria",
                "city": "Lagos",
                "preferredWorkMode": "remote",
                "preferredTypes": ["job", "fellowship", "job"],
                "availability": "actively_looking",
                "phone": "+234 800 000 0000",
                "websiteUrl": "https://ada.dev",
                "linkedinUrl": "https://linkedin.com/in/ada",
                "githubUrl": "https://github.com/ada",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["name"], "Ada Byron")
        self.assertFalse(res.data["hasCv"])
        profile = res.data["profile"]
        self.assertEqual(profile["headline"], "Backend Engineer")
        self.assertEqual(profile["skills"], ["Python", "Django", "PostgreSQL"])
        self.assertEqual(profile["preferredTypes"], ["job", "fellowship"])
        self.assertEqual(profile["country"], "Nigeria")
        self.assertEqual(profile["websiteUrl"], "https://ada.dev")

    def test_invalid_url_rejected(self):
        res = self.client.patch("/api/auth/me/", {"websiteUrl": "not-a-url"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("websiteUrl", res.data)

    def test_change_password_success_and_wrong_current_password(self):
        bad = self.client.post(
            "/api/auth/password-change/",
            {"currentPassword": "WrongPassword999", "newPassword": "NewStrongPassword456"},
            format="json",
        )
        self.assertEqual(bad.status_code, 400)
        self.assertIn("currentPassword", bad.data)

        ok = self.client.post(
            "/api/auth/password-change/",
            {"currentPassword": "StrongPassword123", "newPassword": "NewStrongPassword456"},
            format="json",
        )
        self.assertEqual(ok.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("NewStrongPassword456"))
