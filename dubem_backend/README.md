# Dubem backend (Django + DRF)

Built to Dubem PRD v1.2. The JSON field names match what the React app already uses.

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
With Docker + PostgreSQL: `docker compose up --build`.
Without email credentials, messages print in the terminal. To send through Postmark, set
`POSTMARK_SMTP_USERNAME` and `POSTMARK_SMTP_PASSWORD` in the backend `.env` to the SMTP Token
Access Key and Secret Key. A Server API Token can also be used for both values. Set
`DEFAULT_FROM_EMAIL` to a sender signature/domain verified in Postmark, and configure SPF, DKIM,
and DMARC for that domain. Do not put these credentials in React environment variables.

The application form accepts a required PDF/DOC/DOCX CV (maximum 5 MB), an optional cover note,
and an optional cover-note document. Files are stored under the private backend `MEDIA_ROOT` and
served only through authenticated, permission-checked download endpoints. The default local
storage is for development; configure private persistent object storage before production.

## Connect the React app
Copy `frontend-swap/jobs.js` over `src/api/jobs.js` and set `VITE_API_URL=http://localhost:8000`. Nothing else changes.

## Admin and email verification
Open the React admin dashboard on the frontend at `http://localhost:5173/admin` (or `http://127.0.0.1:5173/admin`). It uses the authenticated `/api/admin/` endpoints; Django remains the source of truth. The separate Django admin site is at `http://localhost:8000/admin/`. Set `VITE_API_URL` to the backend origin and, if needed, `VITE_DJANGO_ADMIN_URL` to its admin URL. For production, the frontend host must serve its SPA entry point for client-side routes such as `/admin`.

For the Vercel frontend, set `VITE_API_URL` to the public HTTPS origin of the deployed Django backend (do not include `/api`) and redeploy. In Django production settings, set both `FRONTEND_URL` and `CORS_ORIGINS` to `https://dubem-iota.vercel.app`. Never use `localhost` as the production API URL.

Create admin users with `python manage.py createsuperuser`; public signup only creates seeker or organization accounts. Those admin accounts can sign in to the React dashboard with the same credentials.

New seeker and organization accounts are signed in immediately, but their email remains unverified until they use the verification link. Verification emails continue to be sent, and verification-gated actions stay protected. Without SMTP credentials, the link is printed in the Django terminal; configure Postmark when your sender domain is ready.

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
| POST `/api/auth/signup/` `login/` `logout/` `resend/` `password-reset/` `password-reset/confirm/` · GET/PATCH/DELETE `/api/auth/me/` | | accounts |
| GET `/api/auth/verify/?token=` | email link | verifies, redirects to `/signup?status=verified\|expired` |
| GET `/api/admin/queue/` · POST `/api/admin/jobs/<slug>/approve\|reject/` | admin | moderation (reject needs `reason`) |
| GET `/api/admin/analytics/?days=` · `/api/admin/orgs/` · POST `/api/admin/orgs/<slug>/verify\|unverify\|suspend\|unsuspend/` | admin | analytics, org verification |

Auth header: `Authorization: Token <token>` (returned by signup/login).

## Scheduled jobs (cron)
```
*/10 * * * *  python manage.py send_alerts --frequency instant
0 7 * * *     python manage.py send_alerts --frequency daily
0 3 * * *     python manage.py purge_unverified
```
`python manage.py whatsapp_digest --days 1` prints a copy-paste digest (manual fallback).
Set `WHATSAPP_WEBHOOK_URL` to auto-post on approval; failures are logged in `DistributionLog` and never block a listing.

## Not built yet (PRD phase 2b/3)
Telegram post, per-org distribution settings, report review screen (reports are in Django admin), logo upload.
