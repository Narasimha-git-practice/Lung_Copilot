# API Documentation (Express REST API)

Base URL: `http://localhost:8000/api`

## Core Endpoints

- `GET /health` & `GET /api/health` — Service, MongoDB, and GridFS health check
- `GET /api/v1/auth/config` — Public portal auth config (self-registration & dev demo flags)
- `POST /api/v1/auth/register` — Account registration (creates & canonically links `Patient` chart for `patient` role)
- `POST /api/v1/auth/login` — JWT authentication
- `GET /api/v1/auth/me` & `PUT /api/v1/auth/profile` — Current user profile
- `GET /api/v1/auth/doctors` — Active doctor directory
- `GET / POST / PUT / DELETE /api/v1/patients` — Role-scoped clinical charts (doctor assigned/consulted, patient own chart only, admin read-only oversight)
- `GET / POST / DELETE /api/v1/scans` — Role-scoped chest X-ray uploads to GridFS + binary signature validation
- `GET /api/v1/scans/:id/image` & `GET /api/v1/scans/:id/heatmap` — Authenticated binary image streaming from GridFS (`Authorization: Bearer ...`)
- `GET / POST / PATCH /api/v1/examination-requests` — Consultation request workflow (`PENDING` → `ACCEPTED`/`REJECTED` → `COMPLETED`, plus `attach-scan`)
- `GET / POST / PUT / PATCH /api/v1/reports` — Doctor-authored reports (`DRAFT` → `FINALIZED`, explicit `release` control to patient)
- `GET / PATCH / DELETE /api/v1/notifications` — Role inbox notifications & unread counts
- `GET / POST / PUT / PATCH /api/v1/admin/*` — Admin dashboard stats, doctor management, audit logs, persisted settings, and dry-run identity link audit
- `GET / POST /api/v1/predictions/*` & `GET / POST /api/v1/vqa/*` — Modular Python AI proxy endpoints returning `not_configured` until connected
