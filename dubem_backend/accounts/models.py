from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.contrib.auth.models import PermissionsMixin
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create(self, email, password, **extra):
        if not email:
            raise ValueError("Email is required")
        user = self.model(email=self.normalize_email(email).lower(), **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        return self._create(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.update(is_staff=True, is_superuser=True, email_verified=True)
        return self._create(email, password, **extra)


class User(AbstractBaseUser, PermissionsMixin):
    SEEKER, ORG = "seeker", "org"
    ACCOUNT_TYPES = [(SEEKER, "Seeker"), (ORG, "Organization")]
    EXPERIENCE_LEVELS = [
        ("entry", "Student / Entry-level"),
        ("mid", "Mid-level"),
        ("senior", "Senior"),
        ("lead", "Lead"),
    ]
    AVAILABILITY_CHOICES = [
        ("actively_looking", "Actively looking"),
        ("open_to_offers", "Open to offers"),
        ("not_looking", "Not looking"),
    ]

    email = models.EmailField(unique=True)
    name = models.CharField(max_length=120)
    account_type = models.CharField(max_length=10, choices=ACCOUNT_TYPES, default=SEEKER)
    email_verified = models.BooleanField(default=False)
    email_verified_at = models.DateTimeField(null=True, blank=True)
    headline = models.CharField(max_length=140, blank=True)
    bio = models.TextField(max_length=1000, blank=True)
    skills = models.JSONField(default=list, blank=True)
    experience_level = models.CharField(max_length=20, choices=EXPERIENCE_LEVELS, blank=True)
    country = models.CharField(max_length=100, blank=True)
    city = models.CharField(max_length=100, blank=True)
    preferred_work_mode = models.CharField(max_length=20, blank=True)
    preferred_types = models.JSONField(default=list, blank=True)
    availability = models.CharField(
        max_length=20, choices=AVAILABILITY_CHOICES, default="actively_looking", blank=True,
    )
    phone = models.CharField(max_length=40, blank=True)
    website_url = models.URLField(blank=True)
    linkedin_url = models.URLField(blank=True)
    github_url = models.URLField(blank=True)
    profile_cv_key = models.CharField(max_length=255, blank=True)
    profile_cv_filename = models.CharField(max_length=255, blank=True)
    profile_cv_uploaded_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()
    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["name"]

    def __str__(self):
        return self.email

    @property
    def role(self):
        """The four roles the frontend understands (guest is "no user")."""
        if self.is_staff:
            return "admin"
        return self.account_type
