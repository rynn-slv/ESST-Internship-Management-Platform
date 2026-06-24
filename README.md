# ESST Internship Portal

**Academic Demonstration Version — Final-Year Project (Projet de Fin d'Études)**

A web platform for managing the full lifecycle of student internships and
final-year projects: registration and account provisioning, topic proposal and
supervision, team (binôme) formation, internship tracking, document and
milestone management, internal messaging, notifications, and administrative
oversight.

> ⚠️ This repository is provided **for academic evaluation only**. It is
> proprietary software — see [`LICENSE`](./LICENSE) and [`NOTICE`](./NOTICE).

---

## Overview

The portal serves four kinds of users, each with a dedicated dashboard:

| Role        | Responsibilities (high level)                                              |
|-------------|----------------------------------------------------------------------------|
| **Student** | Propose/select topics, form teams, track internship, submit documents      |
| **Teacher** | Supervise topics and students, review documents and milestones             |
| **Company** | Publish topics/offers, review applications, follow supervised internships  |
| **Admin**   | Manage users, departments (filières), deadlines, archives, audit logs, stats |

Core domain areas include topics & supervision, internships & conventions,
teams & invitations, documents & mini-presentations, deadlines & reminders,
messaging, notifications, and auditing.

## Tech Stack

- **Framework:** Next.js 15 (App Router) · React 19 · TypeScript
- **Database/ORM:** MySQL · Prisma
- **Auth:** NextAuth (Auth.js v5) with credentials + role-based access
- **UI:** Tailwind CSS v4 · lucide-react · recharts · sonner
- **Data fetching:** SWR
- **Validation:** Zod · React Hook Form
- **Email:** Nodemailer (SMTP)
- **Files:** Vercel Blob · PDFKit (document generation)
- **Deployment:** Vercel (with scheduled cron jobs)

## Project Structure

```
src/
├── app/                 # Next.js App Router (routes, pages, API endpoints)
│   ├── (public)/        #   Unauthenticated pages (login, register, …)
│   ├── (dashboard)/     #   Role-based dashboards (admin/teacher/student/company)
│   └── api/             #   Server-side REST endpoints (route handlers)
├── components/          # Reusable UI components (ui/, layout/, messages/, …)
├── lib/
│   ├── services/        # Server-side business logic (one module per domain)
│   ├── validations/     # Zod schemas
│   ├── contexts/        # React contexts (sidebar, polling, breadcrumb)
│   ├── i18n/            # Internationalization (EN / FR)
│   └── swr/             # Client data-fetching helpers
├── types/               # Shared TypeScript types
└── middleware.ts        # Route protection / auth middleware

prisma/                  # Database schema and migrations
scripts/                 # Maintenance utilities (e.g. demo data seeding)
```

All business logic lives in **server-side** modules (`src/app/api/**` and
`src/lib/services/**`); it is never shipped to the browser. The client bundle is
minified by Next.js in production builds.

## Getting Started

### Prerequisites

- Node.js 20+ and npm
- A MySQL database

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
#    then edit .env and fill in real values (see .env.example for the full list)

# 3. Generate the Prisma client and apply the schema
npx prisma generate
npx prisma migrate deploy      # or: npx prisma db push (development)

# 4. (Optional) seed demo accounts for manual testing
npx tsx scripts/seed-data.ts

# 5. Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Build & Run (production)

```bash
npm run build      # runs `prisma generate` then `next build`
npm run start
```

## Configuration

All configuration is provided through **environment variables** — no secrets are
committed to source. provide
values for your database, SMTP server, authentication secrets, and application
URL. Generate strong secrets with, e.g., `openssl rand -base64 48`.

## Security Notes

- Passwords are hashed with bcrypt; sessions and CSRF are handled by Auth.js.
- Role-based access control is enforced in middleware and API handlers.
- Security headers (HSTS, X-Content-Type-Options, X-Frame-Options, Referrer
  and Permissions policies) are configured in `next.config.ts`.
- Sensitive endpoints (cron jobs) are guarded by a shared `CRON_SECRET`.
- Secrets are never logged or returned to clients.

## License

Proprietary — All Rights Reserved. See [`LICENSE`](./LICENSE). Provided solely
for academic evaluation.
