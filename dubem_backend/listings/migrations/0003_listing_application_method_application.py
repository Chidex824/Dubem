import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models
import listings.models


class Migration(migrations.Migration):

    dependencies = [
        ("listings", "0002_seed_posting_types"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name="listing",
            name="application_method",
            field=models.CharField(
                choices=[("external", "External link"), ("in_app", "Apply on Dubem")],
                default="external",
                max_length=10,
            ),
        ),
        migrations.AlterField(
            model_name="listing",
            name="apply_url",
            field=models.CharField(blank=True, max_length=300),
        ),
        migrations.CreateModel(
            name="Application",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("cover_note", models.TextField(blank=True, max_length=5000)),
                ("cv_file", models.FileField(upload_to=listings.models.application_upload_path, validators=[listings.models.validate_application_file])),
                ("cover_note_file", models.FileField(blank=True, upload_to=listings.models.application_upload_path, validators=[listings.models.validate_application_file])),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("submitted", "Submitted"),
                            ("under_review", "Under review"),
                            ("shortlisted", "Shortlisted"),
                            ("rejected", "Not selected"),
                            ("hired", "Hired"),
                        ],
                        default="submitted",
                        max_length=20,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "applicant",
                    models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="applications", to=settings.AUTH_USER_MODEL),
                ),
                (
                    "listing",
                    models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="applications", to="listings.listing"),
                ),
            ],
            options={"ordering": ["-created_at"]},
        ),
        migrations.AddConstraint(
            model_name="application",
            constraint=models.UniqueConstraint(fields=("listing", "applicant"), name="unique_listing_applicant"),
        ),
    ]
