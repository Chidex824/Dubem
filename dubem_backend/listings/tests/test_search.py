from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from listings.models import Listing, Organization, PostingType
from listings.search import index_listing, listing_to_doc, region_for_country, search_listings, suggest_listings

User = get_user_model()


class ElasticsearchListingSearchTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            email="org@example.com",
            password="StrongPassword123",
            name="Org Owner",
            account_type="org",
            email_verified=True,
        )
        self.org = Organization.objects.create(
            owner=self.user,
            name="Acme Africa",
            slug="acme-africa",
            verified=True,
            company_email="hr@acme.example",
            company_email_verified=True,
        )
        self.job_type, _ = PostingType.objects.get_or_create(slug="job", defaults={"name": "Job"})
        self.intern_type, _ = PostingType.objects.get_or_create(slug="internship", defaults={"name": "Internship"})

        self.listing_ng = Listing.objects.create(
            organization=self.org,
            posting_type=self.job_type,
            title="Senior Python Engineer",
            work_mode="remote",
            country="Nigeria",
            city="Lagos",
            summary="Build search APIs with Django and Elasticsearch.",
            status=Listing.APPROVED,
        )
        self.listing_uk = Listing.objects.create(
            organization=self.org,
            posting_type=self.intern_type,
            title="Product Design Intern",
            work_mode="hybrid",
            country="United Kingdom",
            city="London",
            summary="Design accessible interfaces.",
            status=Listing.APPROVED,
        )
        self.listing_pending = Listing.objects.create(
            organization=self.org,
            posting_type=self.job_type,
            title="Unapproved Role",
            work_mode="onsite",
            country="Nigeria",
            city="Abuja",
            summary="Pending moderation.",
            status=Listing.PENDING,
        )

    def test_region_and_document_mapping(self):
        self.assertEqual(region_for_country("Nigeria"), "Africa")
        self.assertEqual(region_for_country("United Kingdom"), "Europe")
        self.assertEqual(region_for_country("Remote"), "Remote-Global")
        self.assertEqual(region_for_country(""), "Remote-Global")

        doc = listing_to_doc(self.listing_ng)
        self.assertEqual(doc["title"], "Senior Python Engineer")
        self.assertEqual(doc["organization_name"], "Acme Africa")
        self.assertEqual(doc["region"], "Africa")
        self.assertEqual(doc["type"], "job")
        self.assertEqual(doc["mode"], "remote")

    @override_settings(ELASTICSEARCH_URL="")
    def test_jobs_api_orm_fallback_when_es_unconfigured(self):
        res = self.client.get("/api/jobs/", {"q": "Python", "region": "Africa", "type": "job"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 1)
        self.assertEqual(res.data["results"][0]["slug"], self.listing_ng.slug)

        suggest_res = self.client.get("/api/jobs/suggest/", {"q": "Prod"})
        self.assertEqual(suggest_res.status_code, 200)
        self.assertEqual(len(suggest_res.data["results"]), 1)
        self.assertEqual(suggest_res.data["results"][0]["slug"], self.listing_uk.slug)

    @override_settings(ELASTICSEARCH_URL="http://localhost:9200", ELASTICSEARCH_INDEX="dubem_test")
    @patch("listings.search.get_es_client")
    def test_search_listings_uses_elasticsearch_and_preserves_order(self, mock_get_client):
        mock_es = MagicMock()
        mock_es.search.return_value = {
            "hits": {
                "total": {"value": 2},
                "hits": [
                    {"_id": str(self.listing_uk.pk)},
                    {"_id": str(self.listing_ng.pk)},
                ],
            }
        }
        mock_get_client.return_value = mock_es

        res = self.client.get("/api/jobs/", {"q": "Engineer", "type": "job,internship"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 2)
        self.assertEqual(
            [item["slug"] for item in res.data["results"]],
            [self.listing_uk.slug, self.listing_ng.slug],
        )
        mock_es.search.assert_called_once()
        call_kwargs = mock_es.search.call_args.kwargs
        self.assertEqual(call_kwargs["index"], "dubem_test")

    @override_settings(ELASTICSEARCH_URL="http://localhost:9200", ELASTICSEARCH_INDEX="dubem_test")
    @patch("listings.search.get_es_client")
    def test_suggest_listings_uses_elasticsearch(self, mock_get_client):
        mock_es = MagicMock()
        mock_es.search.return_value = {
            "hits": {
                "hits": [
                    {
                        "_source": {
                            "slug": self.listing_ng.slug,
                            "title": self.listing_ng.title,
                            "organization_name": "Acme Africa",
                            "city": "Lagos",
                            "country": "Nigeria",
                            "type": "job",
                        }
                    }
                ]
            }
        }
        mock_get_client.return_value = mock_es

        res = self.client.get("/api/jobs/suggest/", {"q": "Pyth"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["results"][0]["title"], "Senior Python Engineer")
        self.assertEqual(res.data["results"][0]["location"], "Lagos, Nigeria")

    @override_settings(ELASTICSEARCH_URL="http://localhost:9200", ELASTICSEARCH_INDEX="dubem_test")
    @patch("listings.search.get_es_client")
    def test_search_falls_back_to_orm_on_es_error(self, mock_get_client):
        mock_es = MagicMock()
        mock_es.search.side_effect = RuntimeError("Connection refused")
        mock_get_client.return_value = mock_es

        self.assertIsNone(search_listings({"q": "Python"}))
        self.assertIsNone(suggest_listings("Python"))

        res = self.client.get("/api/jobs/", {"q": "Python"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 1)
        self.assertEqual(res.data["results"][0]["slug"], self.listing_ng.slug)

    @override_settings(ELASTICSEARCH_URL="http://localhost:9200", ELASTICSEARCH_INDEX="dubem_test")
    @patch("listings.search.get_es_client")
    def test_index_listing_indexes_approved_and_deletes_unapproved(self, mock_get_client):
        mock_es = MagicMock()
        mock_es.indices.exists.return_value = True
        mock_get_client.return_value = mock_es

        self.assertTrue(index_listing(self.listing_ng))
        mock_es.index.assert_called_once()

        self.assertTrue(index_listing(self.listing_pending))
        mock_es.delete.assert_called_once_with(
            index="dubem_test", id=str(self.listing_pending.pk), ignore=[404]
        )
