from django.core.management.base import BaseCommand

from listings.models import Listing
from listings.search import is_elasticsearch_configured, reindex_all_listings


class Command(BaseCommand):
    help = "Create/update the Elasticsearch listings index and bulk-index approved listings."

    def handle(self, *args, **options):
        if not is_elasticsearch_configured():
            self.stderr.write(self.style.WARNING("ELASTICSEARCH_URL is not configured; nothing indexed."))
            return
        qs = Listing.objects.filter(status=Listing.APPROVED).select_related("organization", "posting_type")
        count = reindex_all_listings(qs)
        self.stdout.write(self.style.SUCCESS(f"Indexed {count} approved listing(s) into Elasticsearch."))
