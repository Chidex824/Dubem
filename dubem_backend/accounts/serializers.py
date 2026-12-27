from django.contrib.auth import password_validation
from rest_framework import serializers

from .models import User


def user_payload(user):
    org = getattr(user, "organization", None)
    return {
        "id": user.pk,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "emailVerified": user.email_verified,
        "hasCv": bool(user.profile_cv_key),
        "profile": {
            "headline": user.headline,
            "bio": user.bio,
            "skills": user.skills or [],
            "experienceLevel": user.experience_level,
            "country": user.country,
            "city": user.city,
            "preferredWorkMode": user.preferred_work_mode,
            "preferredTypes": user.preferred_types or [],
            "availability": user.availability,
            "phone": user.phone,
            "websiteUrl": user.website_url,
            "linkedinUrl": user.linkedin_url,
            "githubUrl": user.github_url,
        },
        "organization": {
            "name": org.name, "slug": org.slug, "verified": org.verified,
            "country": org.country,
            "companyEmail": org.company_email,
            "companyEmailVerified": org.company_email_verified,
        } if org else None,
    }


class SignupSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    hiring = serializers.BooleanField(default=False)
    organization = serializers.CharField(max_length=160, required=False, allow_blank=True)
    company_email = serializers.EmailField(required=False, allow_blank=True)
    website = serializers.URLField(required=False, allow_blank=True)
    country = serializers.CharField(max_length=100, required=False, allow_blank=True)
    state_province = serializers.CharField(max_length=100, required=False, allow_blank=True)
    city = serializers.CharField(max_length=100, required=False, allow_blank=True)
    address = serializers.CharField(max_length=255, required=False, allow_blank=True)
    terms = serializers.BooleanField()

    def validate_email(self, value):
        value = value.lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_terms(self, value):
        if not value:
            raise serializers.ValidationError("You must accept the terms.")
        return value

    def validate(self, data):
        if data.get("hiring"):
            required_fields = {
                "organization": "Organization name",
                "company_email": "Company email",
                "country": "Country",
                "state_province": "State or province",
                "city": "City",
                "address": "Street address",
            }
            missing = {
                field: f"{label} is required when signing up as an organization."
                for field, label in required_fields.items()
                if not data.get(field, "").strip()
            }
            if missing:
                raise serializers.ValidationError(missing)
        password_validation.validate_password(data["password"], User(email=data["email"], name=data["name"]))
        return data


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(trim_whitespace=False)


class GoogleLoginSerializer(serializers.Serializer):
    credential = serializers.CharField(trim_whitespace=True)


class ResetConfirmSerializer(serializers.Serializer):
    token = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False)


class ProfileUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120, required=False)
    headline = serializers.CharField(max_length=140, required=False, allow_blank=True)
    bio = serializers.CharField(max_length=1000, required=False, allow_blank=True)
    skills = serializers.ListField(
        child=serializers.CharField(max_length=50),
        max_length=25,
        required=False,
    )
    experienceLevel = serializers.ChoiceField(
        choices=[c[0] for c in User.EXPERIENCE_LEVELS] + [""],
        required=False,
        allow_blank=True,
    )
    country = serializers.CharField(max_length=100, required=False, allow_blank=True)
    city = serializers.CharField(max_length=100, required=False, allow_blank=True)
    preferredWorkMode = serializers.ChoiceField(
        choices=["remote", "hybrid", "onsite", ""],
        required=False,
        allow_blank=True,
    )
    preferredTypes = serializers.ListField(
        child=serializers.ChoiceField(choices=["job", "internship", "fellowship", "volunteer"]),
        max_length=4,
        required=False,
    )
    availability = serializers.ChoiceField(
        choices=[c[0] for c in User.AVAILABILITY_CHOICES] + [""],
        required=False,
        allow_blank=True,
    )
    phone = serializers.CharField(max_length=40, required=False, allow_blank=True)
    websiteUrl = serializers.URLField(max_length=200, required=False, allow_blank=True)
    linkedinUrl = serializers.URLField(max_length=200, required=False, allow_blank=True)
    githubUrl = serializers.URLField(max_length=200, required=False, allow_blank=True)

    def validate_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Name cannot be empty.")
        return cleaned

    def validate_skills(self, value):
        seen = set()
        cleaned = []
        for item in value:
            skill = item.strip()
            if skill and skill.lower() not in seen:
                seen.add(skill.lower())
                cleaned.append(skill)
        return cleaned

    def validate_preferredTypes(self, value):
        return list(dict.fromkeys(value))


class ChangePasswordSerializer(serializers.Serializer):
    currentPassword = serializers.CharField(trim_whitespace=False)
    newPassword = serializers.CharField(trim_whitespace=False)
