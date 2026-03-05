# Cloud-Native Multi-Tenant Property Management SaaS

Production-oriented SaaS starter for landlords, tenants, and administrators with strict tenant isolation, role-based authorization, and a public property marketplace.

## Showcase Screenshot

![NyumbaHub Public Homepage](docs/screenshots/nyumbahub-home.png)

## Stack

- Frontend: `Next.js` (`apps/web`)
- Backend: `Express + TypeScript` (`apps/api`)
- Database: `PostgreSQL`
- Auth: `JWT` + role-based access (`admin`, `landlord`, `tenant`)
- Uploads: secure file upload endpoint (property images / payment proof links)
- DevOps: Docker, GitHub Actions CI

## Multi-Tenant Model

- A **landlord is a tenant boundary** in SaaS terms.
- Every tenant-scoped resource includes `landlord_id`.
- API routes enforce RBAC and ownership checks before data access.
- Landlords can only access their own properties, tenants, leases, payments, complaints, notices, and messages.
- Tenants can only access records tied to their landlord and own account.

## Features Implemented

### Public Website

- Browse public vacant properties
- Filter by location, property type, and rent range
- View property details
- Submit rental applications

### Landlord Dashboard APIs

- Profile and payment details management
- Create/list properties
- Add property images
- Create/list tenants
- Assign tenants with lease records
- Track occupancy and rent schedules
- Create/update monthly payment records (`paid`, `pending`, `overdue`)
- Dashboard analytics (vacancy, active leases, gross income)
- Complaint handling and status updates
- View tenant move-out notices
- Messaging with tenants

### Tenant Dashboard APIs

- View active lease and property details
- View monthly payment history
- Upload payment proof URL
- Submit maintenance complaints
- Submit move-out notices
- Messaging with landlord

### Admin Dashboard APIs

- View all users
- Suspend/reactivate accounts
- Track reset-password requests in logs
- Platform usage metrics
- System audit logs

## Project Structure

```text
apps/
  api/      # Express API + migration scripts + tenant-isolated routes
  web/      # Next.js public site + auth + role dashboard
docker-compose.yml
.github/workflows/ci.yml
```

## Local Setup

1. Start PostgreSQL:
   - `docker compose up -d postgres`
2. API setup:
   - `cd apps/api`
   - `copy .env.example .env` (Windows) or `cp .env.example .env`
   - `npm install`
   - `npm run db:migrate`
   - `npm run db:seed`
   - `npm run dev`
3. Web setup:
   - `cd apps/web`
   - `copy .env.example .env.local` (Windows) or `cp .env.example .env.local`
   - `npm install`
   - `npm run dev`

Public site: `http://localhost:3000`  
API health: `http://localhost:4000/health`

Default seeded admin:

- Email: `admin@propertysaas.com`
- Password: `Admin@12345`

Demo accounts for local testing:

- Landlord: `landlord1@propertysaas.com` / `Landlord@123`
- Tenant: `tenant.l1.01@propertysaas.com` / `Tenant@12345`

## Docker Full Stack

Run all services:

```bash
docker compose up --build
```

Then run migration and seed (inside API container):

```bash
docker compose exec api npm run db:migrate
docker compose exec api npm run db:seed
```

## API Base Routes

- Public: `/api/public/*`
- Auth: `/api/auth/*`
- Landlord: `/api/landlord/*` (JWT + landlord role)
- Tenant: `/api/tenant/*` (JWT + tenant role)
- Admin: `/api/admin/*` (JWT + admin role)
- File upload: `/api/files/upload` (JWT required)

## Production Hardening Next Steps

- Add refresh tokens + secure cookie strategy
- Add object storage (S3/R2/GCS) for uploads
- Add background jobs for email reminders and overdue checks
- Add OpenTelemetry traces and metrics shipping
- Add integration tests and contract tests
- Add infrastructure-as-code (Terraform) for cloud deployment

## Publication Notes

- `.env` and local runtime files are excluded from version control via `.gitignore`.
- This repository is published under a custom **All Rights Reserved** license.

## Rent Reminder Scheduler

The API now includes an automated reminder cycle that:

- creates missing current-month payment records for active leases
- marks current-month pending payments as overdue once due day passes
- sends email reminders for upcoming/overdue rent
- avoids duplicate reminders within 24 hours using `reminder_logs`

### Config

Set these in `apps/api/.env`:

- `REMINDER_ENABLED=true`
- `REMINDER_CRON_MS=3600000`
- `REMINDER_LOOKAHEAD_DAYS=3`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`

If SMTP is not configured, emails are simulated to logs for development.

### Manual Trigger

Admin can force a cycle with:

- `POST /api/admin/reminders/run`
