import os
from pathlib import Path

import dj_database_url

BASE_DIR = Path(__file__).resolve().parent.parent

def env(name, default=None):
    return os.environ.get(name, default)

def env_bool(name, default=False):
    return str(env(name, str(default))).lower() in ("1", "true", "yes")

DEBUG = env_bool("DEBUG", True)
SECRET_KEY = env("SECRET_KEY", "dev-only-insecure-key-change-me")
if not DEBUG and SECRET_KEY.startswith("dev-only"):
    
    raise RuntimeError("Set SECRET_KEY when DEBUG is off")
ALLOWED_HOSTS = [h for h in env("ALLOWED_HOSTS", "localhost,127.0.0.1,testserver").split(",") if h]

# Where the frontend lives. Used in links inside emails and for CORS.
FRONTEND_URL = env("FRONTEND_URL", "https://www.dubem-iota.vercel.app").rstrip("/")
CORS_ORIGINS = [origin.strip() for origin in env("CORS_ORIGINS", FRONTEND_URL).split(",") if origin.strip()]
CORS_ORIGINS.extend([
    "https://dubem-iota.vercel.app",
    "https://www.dubem-iota.vercel.app",
])
if DEBUG:
    CORS_ORIGINS.extend(["http://localhost:3000", "http://127.0.0.1:3000"])
CORS_ALLOWED_ORIGINS = list(dict.fromkeys(CORS_ORIGINS))
CSRF_TRUSTED_ORIGINS = CORS_ALLOWED_ORIGINS
CORS_ALLOW_ALL_ORIGINS = env_bool("CORS_ALLOW_ALL_ORIGINS", False)
INSTALLED_APPS = [
    "django.contrib.admin", "django.contrib.auth", "django.contrib.contenttypes",
    "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles",
    "rest_framework", "rest_framework.authtoken", "corsheaders",
    "accounts", "listings", "alerts", "analytics",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
TEMPLATES = [{
    "BACKEND": "django.template.backends.django.DjangoTemplates",
    "DIRS": [], "APP_DIRS": True,
    "OPTIONS": {"context_processors": [
        "django.template.context_processors.request",
        "django.contrib.auth.context_processors.auth",
        "django.contrib.messages.context_processors.messages",
    ]},
}]

# PostgreSQL in production/Docker via DATABASE_URL; SQLite for quick local work.
DATABASES = {"default": dj_database_url.config(default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}", conn_max_age=60)}

AUTH_USER_MODEL = "accounts.User"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 10}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en"
TIME_ZONE = "Africa/Lagos"
USE_TZ = True
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REDIS_URL = env("REDIS_URL", "redis://127.0.0.1:6379/0")
CELERY_BROKER_URL = REDIS_URL
CELERY_RESULT_BACKEND = env("CELERY_RESULT_BACKEND", "redis://127.0.0.1:6379/1")
CELERY_TASK_SERIALIZER = "json"
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_RESULT_SERIALIZER = "json"
CELERY_TIMEZONE = TIME_ZONE

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework.authentication.TokenAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticatedOrReadOnly"],
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.ScopedRateThrottle"],
    "DEFAULT_THROTTLE_RATES": {
        "signup": "10/hour", "resend": "5/hour", "login": "30/hour",
        "reset": "5/hour", "post": "20/day", "report": "20/hour", "event": "600/hour",
    },
}

GOOGLE_CLIENT_ID = env("GOOGLE_CLIENT_ID", "").strip()
GOOGLE_CLIENT_SECRET = env("GOOGLE_CLIENT_SECRET", "").strip()
GOOGLE_REFRESH_TOKEN = env("GOOGLE_REFRESH_TOKEN", "").strip()
GOOGLE_SENDER_EMAIL = env("GOOGLE_SENDER_EMAIL", "").strip()
RESEND_API_KEY = env("RESEND_API_KEY", "").strip()
RESEND_FROM_EMAIL = env("RESEND_FROM_EMAIL", "").strip()
AWS_ACCESS_KEY_ID = env("AWS_ACCESS_KEY_ID", "").strip()
AWS_SECRET_ACCESS_KEY = env("AWS_SECRET_ACCESS_KEY", "").strip()
AWS_ENDPOINT_URL_S3 = env("AWS_ENDPOINT_URL_S3", "").strip()
AWS_REGION = env("AWS_REGION", "").strip()
AWS_S3_BUCKET = env("AWS_S3_BUCKET", "dubem-private-files").strip()
if all((AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3, AWS_REGION, AWS_S3_BUCKET)):
    STORAGES = {
        "default": {"BACKEND": "accounts.storage.NeonPrivateStorage"},
        "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
    }
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL") or RESEND_FROM_EMAIL or (
    f"Dubem <{GOOGLE_SENDER_EMAIL}>"
    if GOOGLE_SENDER_EMAIL
    else "Dubem <no-reply@dubem.com>"
)

if bool(GOOGLE_CLIENT_SECRET) != bool(GOOGLE_REFRESH_TOKEN):
    raise RuntimeError("Set both GOOGLE_CLIENT_SECRET and GOOGLE_REFRESH_TOKEN to enable Gmail API email.")
if GOOGLE_CLIENT_SECRET and not GOOGLE_CLIENT_ID:
    raise RuntimeError("Set GOOGLE_CLIENT_ID to enable Gmail API email.")
if RESEND_API_KEY:
    EMAIL_BACKEND = "config.resend_email_backend.ResendAPIEmailBackend"
elif GOOGLE_CLIENT_SECRET:
    EMAIL_BACKEND = "config.email_backend.GmailAPIEmailBackend"
else:
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
APPLICATION_MAX_FILE_SIZE = 5 * 1024 * 1024
MEDIA_ROOT = Path(env("MEDIA_ROOT", str(BASE_DIR / "media")))

# Token lifetimes (seconds)
VERIFY_TOKEN_MAX_AGE = 60 * 60 * 24 * 2
RESET_TOKEN_MAX_AGE = 60 * 60 * 2
UNVERIFIED_ACCOUNT_DAYS = 7

# WhatsApp channel post on approval. Empty = disabled. A failure never blocks a listing.
WHATSAPP_WEBHOOK_URL = env("WHATSAPP_WEBHOOK_URL", "")
WHATSAPP_TOKEN = env("WHATSAPP_TOKEN", "")

# Elasticsearch configuration (optional; falls back to ORM search when unset/unreachable).
ELASTICSEARCH_URL = env("ELASTICSEARCH_URL", "").strip()
ELASTICSEARCH_API_KEY = env("ELASTICSEARCH_API_KEY", "").strip()
ELASTICSEARCH_USERNAME = env("ELASTICSEARCH_USERNAME", "").strip()
ELASTICSEARCH_PASSWORD = env("ELASTICSEARCH_PASSWORD", "").strip()
ELASTICSEARCH_INDEX = env("ELASTICSEARCH_INDEX", "dubem_listings").strip() or "dubem_listings"
ELASTICSEARCH_VERIFY_CERTS = env_bool("ELASTICSEARCH_VERIFY_CERTS", True)

if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_SSL_REDIRECT = env_bool("SECURE_SSL_REDIRECT", True)
    SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = True
