# Dubem backend (Django + DRF)

Built to Dubem PRD v1.2. The JSON field names match what the Next.js app already uses.

## Run locally
```bash
cd backend
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                  # optional, defaults work
python manage.py migrate                              # also seeds the 4 posting types
python manage.py createsuperuser                      # this is your admin account
python manage.py runserver                            # http://localhost:8000
python manage.py test                                 # 39 tests
```
With Docker: `docker compose up --build` starts PostgreSQL, Redis, Django, and the Celery worker.
When running Django directly, start a Redis server separately; queued login alerts, application
emails, and WhatsApp distribution require it.
Without a configured email provider, messages print in the terminal. To send verification,
password-reset, sign-in alert, application, and job-update emails through Gmail, enable the Gmail
API in Google Cloud and configure `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
`GOOGLE_REFRESH_TOKEN`, and `DEFAULT_FROM_EMAIL` in the backend environment. The refresh token
must have the `https://www.googleapis.com/auth/gmail.send` scope, and the sender address must be
the authorized Gmail account or a configured send-as alias. Keep the client secret and refresh
token in Google Secret Manager for production; do not put them in frontend environment variables.

Alternatively, set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` to use Resend for all Django email.
The sender must use a domain verified in Resend. Resend takes precedence over Gmail when its API
key is set. Keep the API key only in backend environment secrets.

Google sign-in uses a Google OAuth web client ID. Set `GOOGLE_CLIENT_ID` in Django and
`NEXT_PUBLIC_GOOGLE_CLIENT_ID` in the Next.js/Vercel environment to the same web client ID. New users who
sign in with Google get seeker accounts; organizations should use the standard organization
signup flow. Google sign-in confirms the email address with Google's verified ID token.

In Google Cloud Console, enable the Gmail API and create a Web application OAuth client. Add the
Next.js app's development and production origins as authorized JavaScript origins. To obtain the
Gmail refresh token, authorize the sender account for the `gmail.send` scope using that OAuth
client (for example, through Google's OAuth 2.0 Playground with your own client credentials).
If using the Playground, add `https://developers.google.com/oauthplayground` as an authorized
redirect URI on the OAuth client.
Store the resulting refresh token and client secret only in backend secrets. For an external
OAuth consent screen, Google may require app verification for Gmail scopes; test-mode refresh
tokens can expire, so complete the consent-screen publishing steps before production use.

The application form accepts a required PDF/DOC/DOCX CV (maximum 5 MB), an optional cover note,
and an optional cover-note document. Application files use local `MEDIA_ROOT` in development and
the private Neon bucket when its credentials are configured. They are served only through
authenticated, permission-checked download endpoints.

Seeker profile CVs and application uploads use the private `dubem-private-files` Neon Object Storage bucket. In the
Neon Console, open **Connect > Storage** for the same branch used by the Django service, then copy its S3 credentials
and endpoint into that service's environment. With the Neon CLI, `neon env pull` retrieves the branch's
`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, and `AWS_REGION` into a local env file; copy those
values to the server's environment settings. Set `AWS_S3_BUCKET=dubem-private-files`. These are server-only
secrets/configuration. Profile CV uploads accept PDF/DOC/DOCX files up to 5 MB and can only be viewed by their
owning seeker.

## Connect the Next.js app
Set `NEXT_PUBLIC_API_URL=http://localhost:8000` in the frontend's local environment. In production,
set it to the public HTTPS origin of the Django service (origin only, no `/api`) in Vercel and
redeploy. Also set `NEXT_PUBLIC_DJANGO_ADMIN_URL` if the admin link needs a non-default URL.

## Render deployment
Create a Render Web Service from this repository using Docker. Set the **Root Directory** to
`dubem_backend` and the Dockerfile path to `Dockerfile`. The container starts Django and applies
database migrations when Render starts it.

Set these Render environment variables:
`DEBUG=0`, `SECRET_KEY`, `ALLOWED_HOSTS=<your-service>.onrender.com`,
`FRONTEND_URL=https://dubem-iota.vercel.app`,
`CORS_ORIGINS=https://dubem-iota.vercel.app,https://www.dubem-iota.vercel.app`, and Neon
`DATABASE_URL` with SSL enabled.
Create a Render Redis instance and set its internal connection URL as `REDIS_URL` on both the
web service and a Render **Background Worker**. Set `CELERY_RESULT_BACKEND` on both services to
the Redis URL with database index `/1` (the broker uses `/0`). Create the worker from this repository
with Root Directory `dubem_backend`, the same Dockerfile, and Docker Command
`celery -A config worker --loglevel=info`. Give it the same database, Django, email, and storage
environment variables as the web service. The worker does not need an HTTP port.
For private profile and application CV storage, also set `AWS_ACCESS_KEY_ID`,
`AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, and
`AWS_S3_BUCKET=dubem-private-files`. Get the first four values from the Neon Storage connection
details for the production branch; keep all credentials in Render's environment settings, not in
the frontend or source control. Set `GOOGLE_CLIENT_ID` for Google sign-in; Gmail API
delivery additionally requires `GOOGLE_CLIENT_SECRET` and `GOOGLE_REFRESH_TOKEN`. To send email
through Resend, set `RESEND_API_KEY` and `RESEND_FROM_EMAIL` to a sender on a verified Resend
domain.

After deployment, set Vercel's `NEXT_PUBLIC_API_URL` to the Render HTTPS origin (origin only, no
`/api`) and redeploy the frontend. The backend CORS origin and email `FRONTEND_URL` must match the
frontend URL above.

## Frontend feature areas
Feature code is grouped under `src/features/auth`, `src/features/seeker`,
`src/features/organizations`, and `src/features/jobs`. The `/account/*` pages are seeker-only;
`/organization/*` pages use APIs scoped to the signed-in organization's own listings,
applications, profile, and analytics. Public jobs remain available to everyone.

## Admin and email verification
Open the Next.js admin dashboard at `http://localhost:3000/admin`. It uses authenticated
`/api/admin/` endpoints to review full submissions, approve or reject them, and view analytics;
Django remains the source of truth. Approval publishes a listing to the public site and returns the
WhatsApp delivery status (`pending` until the worker finishes). The separate Django admin site is at
`http://localhost:8000/admin/`. Configure `NEXT_PUBLIC_API_URL` and, if needed,
`NEXT_PUBLIC_DJANGO_ADMIN_URL` in the frontend environment.

For the Vercel frontend, set `NEXT_PUBLIC_API_URL` to the public HTTPS origin of the deployed
Django backend (do not include `/api`) and redeploy. Never use `localhost` as the production API URL.

Create admin users with `python manage.py createsuperuser`; public signup only creates seeker or organization accounts. Those admin accounts can sign in to the Next.js dashboard with the same credentials.

New seeker and organization accounts are signed in immediately, but their email remains unverified until they use the verification link. Verification emails continue to be sent, and verification-gated actions stay protected. Without Gmail API credentials, the link is printed in the Django terminal. Google sign-in is available on `/login`; Google-created accounts are seekers and are email-verified by Google.

## API
| Method & path | Who | What |
|---|---|---|
| GET `/api/jobs/` `?q=&type=&mode=&country=&days=&page=` | anyone | approved, open listings (paginated) |
| GET `/api/jobs/<slug>/` | anyone | detail; closed stay reachable; pending only for owner/admin |
| POST `/api/jobs/` | verified org | create, goes to the moderation queue |
| PATCH `/api/jobs/<slug>/` · POST `.../close/` | owner (admin can edit) | edit (back to queue) / close |
| POST `/api/jobs/<slug>/apply/` | verified seeker | submit an in-app application with CV |
| GET `/api/applications/` · PATCH `/api/applications/<id>/` | applicant / listing owner | view applications / update applicant status |
| GET `/api/applications/<id>/files/<cv\|cover-note>/` | applicant / listing owner | authorized document download |
| POST `/api/jobs/<slug>/report/` | anyone | report a listing |
| GET `/api/my/jobs/` · `/api/my/stats/` · `/api/orgs/me/` | org | own listings, own analytics, profile |
| GET `/api/saved/` · PUT/DELETE `/api/saved/<slug>/` | verified user | saved jobs |
| GET/POST `/api/alerts/` · PATCH/DELETE `/api/alerts/<id>/` | verified user | saved-search alerts |
| GET `/api/alerts/unsubscribe/<token>/` | anyone | one-click unsubscribe |
| POST `/api/events/` `{slug,type:view\|apply_click,source}` | anyone | analytics |
| POST `/api/auth/signup/` `login/` `google/` `logout/` `resend/` `password-reset/` `password-reset/confirm/` · GET/PATCH/DELETE `/api/auth/me/` · GET/PUT/DELETE `/api/auth/profile-cv/` and GET `/api/auth/profile-cv/file/` | | accounts |
| GET `/api/auth/verify/?token=` | email link | verifies, redirects to `/verify-email?status=verified\|expired` |
| GET `/api/admin/queue/` · POST `/api/admin/jobs/<slug>/approve\|reject/` | admin | moderation (reject needs `reason`); approval returns `distribution.whatsapp` (`pending`, `ok`, `skipped`, or `failed`) |
| GET `/api/admin/analytics/?days=` · `/api/admin/orgs/` · POST `/api/admin/orgs/<slug>/verify\|unverify\|suspend\|unsuspend/` | admin | analytics, org verification |

Auth header: `Authorization: Token <token>` (returned by signup/login).

## Scheduled jobs (cron)
```
*/10 * * * *  python manage.py send_alerts --frequency instant
0 7 * * *     python manage.py send_alerts --frequency daily
0 3 * * *     python manage.py purge_unverified
```
`python manage.py whatsapp_digest --days 1` prints a copy-paste digest (manual fallback).
Set `WHATSAPP_WEBHOOK_URL` to auto-post on approval; organizations must request WhatsApp sharing for the listing. Failures are logged in `DistributionLog` and never block publication on the website. Telegram posting is not implemented.

## Not built yet (PRD phase 2b/3)
Telegram post, per-org distribution settings, report review screen (reports are in Django admin), logo upload.
