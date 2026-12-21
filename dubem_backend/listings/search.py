import logging
from datetime import timedelta

from django.conf import settings
from django.utils import timezone

logger = logging.getLogger(__name__)

REGION_COUNTRIES = {
    "Africa": [
        "Nigeria", "Ghana", "Kenya", "South Africa", "Egypt", "Ethiopia", "Uganda",
        "Tanzania", "Rwanda", "Senegal", "Cameroon", "Morocco", "Côte d'Ivoire",
        "Zambia", "Zimbabwe", "Botswana", "Namibia", "Tunisia", "Algeria",
    ],
    "Europe": [
        "United Kingdom", "Germany", "France", "Ireland", "Netherlands", "Spain",
        "Italy", "Portugal", "Sweden", "Norway", "Denmark", "Belgium", "Switzerland", "Poland",
    ],
    "North America": ["United States", "Canada", "Mexico"],
    "Asia": [
        "India", "China", "Singapore", "United Arab Emirates", "Japan",
        "Pakistan", "Philippines", "Malaysia", "Indonesia",
    ],
}

COUNTRY_TO_REGION = {
    country.lower(): region
    for region, countries in REGION_COUNTRIES.items()
    for country in countries
}

LISTING_INDEX_BODY = {
    "mappings": {
        "properties": {
            "slug": {"type": "keyword"},
            "title": {
                "type": "text",
                "fields": {
                    "keyword": {"type": "keyword"},
                    "suggest": {"type": "search_as_you_type"},
                },
            },
            "organization_name": {
                "type": "text",
                "fields": {
                    "keyword": {"type": "keyword"},
                    "suggest": {"type": "search_as_you_type"},
                },
            },
            "organization_slug": {"type": "keyword"},
            "verified": {"type": "boolean"},
            "type": {"type": "keyword"},
            "mode": {"type": "keyword"},
            "country": {
                "type": "text",
                "fields": {"keyword": {"type": "keyword"}},
            },
            "city": {
                "type": "text",
                "fields": {"keyword": {"type": "keyword"}},
            },
            "region": {"type": "keyword"},
            "employment_type": {"type": "keyword"},
            "summary": {"type": "text"},
            "responsibilities": {"type": "text"},
            "requirements": {"type": "text"},
            "status": {"type": "keyword"},
            "posted_at": {"type": "date"},
            "closes_at": {"type": "date"},
        }
    }
}


def region_for_country(country):
    if not country or country.strip().lower() == "remote":
        return "Remote-Global"
    return COUNTRY_TO_REGION.get(country.strip().lower(), "Remote-Global")


def is_elasticsearch_configured():
    return bool(getattr(settings, "ELASTICSEARCH_URL", ""))


def get_es_client():
    if not is_elasticsearch_configured():
        return None
    from elasticsearch import Elasticsearch

    kwargs = {
        "verify_certs": getattr(settings, "ELASTICSEARCH_VERIFY_CERTS", True),
        "request_timeout": 5,
    }
    api_key = getattr(settings, "ELASTICSEARCH_API_KEY", "")
    username = getattr(settings, "ELASTICSEARCH_USERNAME", "")
    password = getattr(settings, "ELASTICSEARCH_PASSWORD", "")
    if api_key:
        kwargs["api_key"] = api_key
    elif username and password:
        kwargs["basic_auth"] = (username, password)
    return Elasticsearch(settings.ELASTICSEARCH_URL, **kwargs)


def get_index_name():
    return getattr(settings, "ELASTICSEARCH_INDEX", "dubem_listings")


def ensure_index(client=None, index_name=None):
    client = client or get_es_client()
    if client is None:
        return False
    index_name = index_name or get_index_name()
    if not client.indices.exists(index=index_name):
        client.indices.create(index=index_name, **LISTING_INDEX_BODY)
    return True


def listing_to_doc(listing):
    return {
        "slug": listing.slug,
        "title": listing.title,
        "organization_name": listing.organization.name,
        "organization_slug": listing.organization.slug,
        "verified": listing.organization.verified,
        "type": listing.posting_type.slug,
        "mode": listing.work_mode,
        "country": listing.country or "",
        "city": listing.city or "",
        "region": region_for_country(listing.country),
        "employment_type": listing.employment_type or "",
        "summary": listing.summary or "",
        "responsibilities": [str(item) for item in (listing.responsibilities or [])],
        "requirements": [str(item) for item in (listing.requirements or [])],
        "status": listing.status,
        "posted_at": listing.posted_at.isoformat() if listing.posted_at else None,
        "closes_at": listing.closes_at.isoformat() if listing.closes_at else None,
    }


def index_listing(listing):
    client = get_es_client()
    if client is None:
        return False
    try:
        index_name = get_index_name()
        ensure_index(client, index_name)
        if listing.status == listing.APPROVED:
            client.index(index=index_name, id=str(listing.pk), document=listing_to_doc(listing))
        else:
            client.delete(index=index_name, id=str(listing.pk), ignore=[404])
        return True
    except Exception as exc:
        logger.warning("Elasticsearch index_listing failed for %s: %s", listing.pk, exc)
        return False


def delete_listing_from_index(listing_id):
    client = get_es_client()
    if client is None:
        return False
    try:
        client.delete(index=get_index_name(), id=str(listing_id), ignore=[404])
        return True
    except Exception as exc:
        logger.warning("Elasticsearch delete_listing failed for %s: %s", listing_id, exc)
        return False


def reindex_all_listings(queryset):
    from elasticsearch.helpers import bulk

    client = get_es_client()
    if client is None:
        return 0
    index_name = get_index_name()
    ensure_index(client, index_name)
    actions = [
        {
            "_index": index_name,
            "_id": str(listing.pk),
            "_source": listing_to_doc(listing),
        }
        for listing in queryset.iterator(chunk_size=200)
    ]
    if not actions:
        return 0
    success_count, _ = bulk(client, actions, refresh=True)
    return success_count


def _build_filters(params):
    today_iso = timezone.localdate().isoformat()
    filters = [
        {"term": {"status": "approved"}},
        {
            "bool": {
                "should": [
                    {"bool": {"must_not": {"exists": {"field": "closes_at"}}}},
                    {"range": {"closes_at": {"gte": today_iso}}},
                ],
                "minimum_should_match": 1,
            }
        },
    ]

    types = [t.strip() for t in (params.get("type") or "").split(",") if t.strip()]
    if types:
        filters.append({"terms": {"type": types}})

    modes = [m.strip() for m in (params.get("mode") or "").split(",") if m.strip()]
    if modes:
        filters.append({"terms": {"mode": modes}})

    region = (params.get("region") or "").strip()
    if region:
        filters.append({"term": {"region": region}})

    country = (params.get("country") or "").strip()
    if country:
        filters.append({"match": {"country": {"query": country, "operator": "and"}}})

    days = (params.get("days") or "").strip()
    if days.isdigit():
        cutoff = (timezone.now() - timedelta(days=int(days))).isoformat()
        filters.append({"range": {"posted_at": {"gte": cutoff}}})

    return filters


def search_listings(params, page=1, page_size=50):
    """Query Elasticsearch for matching approved, open listing IDs.

    Returns ``(ids, total_hits)`` or ``None`` if Elasticsearch is disabled or unavailable.
    """
    client = get_es_client()
    if client is None:
        return None

    q = (params.get("q") or "").strip()
    filters = _build_filters(params)
    must = []
    if q:
        must.append(
            {
                "bool": {
                    "should": [
                        {
                            "multi_match": {
                                "query": q,
                                "fields": [
                                    "title^3",
                                    "organization_name^2",
                                    "city^1.5",
                                    "country^1.5",
                                    "summary",
                                    "responsibilities",
                                    "requirements",
                                ],
                                "type": "best_fields",
                                "fuzziness": "AUTO",
                            }
                        },
                        {
                            "multi_match": {
                                "query": q,
                                "fields": ["title.suggest^3", "organization_name.suggest^2"],
                                "type": "bool_prefix",
                            }
                        },
                    ],
                    "minimum_should_match": 1,
                }
            }
        )

    sort = ["_score", {"posted_at": {"order": "desc", "missing": "_last"}}] if q else [
        {"posted_at": {"order": "desc", "missing": "_last"}}
    ]
    offset = max(0, (page - 1) * page_size)

    try:
        response = client.search(
            index=get_index_name(),
            query={"bool": {"must": must, "filter": filters}},
            sort=sort,
            from_=offset,
            size=page_size,
            _source=False,
            track_total_hits=True,
        )
        hits = response.get("hits", {})
        total_raw = hits.get("total", 0)
        total = total_raw.get("value", 0) if isinstance(total_raw, dict) else int(total_raw)
        ids = [int(hit["_id"]) for hit in hits.get("hits", [])]
        return ids, total
    except Exception as exc:
        logger.warning("Elasticsearch search_listings failed, falling back to ORM: %s", exc)
        return None


def suggest_listings(q, limit=6):
    """Return lightweight autocomplete suggestions from Elasticsearch, or None on fallback."""
    client = get_es_client()
    if client is None:
        return None
    q = (q or "").strip()
    if not q:
        return []

    filters = _build_filters({})
    try:
        response = client.search(
            index=get_index_name(),
            query={
                "bool": {
                    "must": [
                        {
                            "multi_match": {
                                "query": q,
                                "fields": ["title.suggest^3", "organization_name.suggest^2"],
                                "type": "bool_prefix",
                            }
                        }
                    ],
                    "filter": filters,
                }
            },
            size=limit,
            _source=["slug", "title", "organization_name", "city", "country", "type"],
        )
        results = []
        for hit in response.get("hits", {}).get("hits", []):
            src = hit.get("_source", {})
            country = src.get("country") or ""
            city = src.get("city") or ""
            location = "Remote-Global" if (not country or country == "Remote") else (f"{city}, {country}" if city else country)
            results.append(
                {
                    "slug": src.get("slug", ""),
                    "title": src.get("title", ""),
                    "org": src.get("organization_name", ""),
                    "location": location,
                    "type": src.get("type", ""),
                }
            )
        return results
    except Exception as exc:
        logger.warning("Elasticsearch suggest_listings failed, falling back to ORM: %s", exc)
        return None
