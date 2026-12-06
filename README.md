# PhysioCare — Physiotherapy Clinic Management System

[![CI](https://github.com/adrianasofiaespinoza/PhysioCare/actions/workflows/ci.yml/badge.svg)](https://github.com/adrianasofiaespinoza/PhysioCare/actions/workflows/ci.yml)

A full-stack web application to manage a physiotherapy clinic: patients, physiotherapists, treatment plans, appointments, therapy sessions and billing.

**Live demo:** https://physiocare-hk8u.onrender.com — runs on Render's free plan, so the first load after a period of inactivity can take up to a minute. The demo resets to fictitious data on every restart.

![PhysioCare home screen](docs/home.png)

## Why

Small and medium physiotherapy clinics often keep records on paper or in scattered spreadsheets, which leads to lost clinical information, scheduling conflicts and slow administrative work. PhysioCare keeps patients, schedules, clinical follow-up and payments in one place.

I built this project on my own: database design, REST API and web interface.

## Features

- **Home**: summary cards (active patients, appointments booked today, active plans, sessions this month), today's (or upcoming) appointments with quick actions, a week calendar and a shortcut to create a treatment plan.
- **Patients**: search, filters and sorting; a patient profile with their appointments, treatment plans, sessions and invoices.
- **Patient overview**: the patient's recovery at a glance: plan week, pain since the start, treatment goal, a body map with the areas in treatment and recovered, treatment milestones, range-of-motion progress, pain trend, the latest physiotherapist notes and prescribed exercises, home tasks that can be checked off, upcoming sessions and payments.
- **Agenda**: day, week and month views filtered by physiotherapist and room, color-coded by therapist. Clicking a free slot creates an appointment, and the API rejects double-booking a room. Includes upcoming reminders and a waitlist with priorities.
- **Treatment plans** with **automatic appointment scheduling** (see below), goal, body area, milestones by week, home tasks, phases, progress (completed vs. total sessions), next session, and statuses In progress, Paused, Completed and Cancelled. Reusable exercise templates.
- **Therapy sessions**: pain before and after (0–10), duration, range-of-motion measurements compared with the first one recorded, exercises (also loaded from a template) and observations.
- **Billing**: invoices with number, concept, due date, method (including insurance) and status (Paid, Pending, In process), a revenue trend and outstanding payments grouped by age.
- **Reports**: patients, appointments, attendance, discharge rate and revenue for a date range, compared with the previous period of the same length, with charts and CSV export.
- **Staff**: physiotherapists with their specialization, upcoming appointments and active plans; they can be marked inactive to keep their history.
- **Settings**: clinic profile, the profile shown in the top bar (name, role and avatar; there are no user accounts), opening hours and working days (used by the scheduler) and treatment rooms.
- **Avatars**: patients, physiotherapists and the user get an illustrated avatar generated in the browser from their name.

| Agenda | Treatment plans |
|---|---|
| ![Weekly agenda](docs/agenda.png) | ![Treatment plans](docs/treatments.png) |

| Therapy session | Reports |
|---|---|
| ![Therapy session detail](docs/sessions.png) | ![Reports](docs/reports.png) |

![Patient overview](docs/patient-overview.png)

More screens: [patients](docs/patients.png), [billing](docs/billing.png), [settings](docs/settings.png).

### Automatic appointment scheduling

When a treatment plan is created, the API reads its frequency and books its appointments between the start and end dates:

| Frequency | Appointments |
|---|---|
| `2 times/week` … `7 times/week` (also `3x/week`, `2 veces por semana`) | fixed weekdays, e.g. 2 → Mon/Thu, 3 → Mon/Wed/Fri |
| `weekly`, `1 time/week`, `semanal` | the plan's start weekday |
| `biweekly`, `every 2 weeks`, `quincenal` | every 14 days from the start date |
| `daily`, `diario` | Monday to Friday |

Each appointment gets the therapist's first free hour within the clinic's opening hours, set in **Settings** (09:00–18:00, Monday to Friday by default). Dates that fall on a closed day, or without a free hour, are counted as failed. The response summarizes the result:

```json
"appointments_generated": {
  "status": "success",
  "message": "Successfully generated 9 appointments",
  "count": 9,
  "failed": 0,
  "total_dates": 9
}
```

If the frequency is not recognized, the plan is saved without appointments (`"status": "skipped"`). Deleting a plan keeps its appointments as independent ones.

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Radix UI, Recharts, lucide-react, DiceBear |
| Backend | Python, Flask, Flask-SQLAlchemy, Marshmallow |
| Database | SQLite by default, MySQL supported (`DATABASE_URL`) |
| Quality | pytest, Ruff, ESLint, TypeScript strict mode, GitHub Actions |
| Deployment | Docker (single service), Render |

## Data model

![Entity-relationship diagram](docs/er-diagram.png)

*Entity-relationship diagram from the original database design (the current code uses integer ids).*

A patient and a physiotherapist share treatment plans and appointments; an appointment can belong to a plan and to a room, has at most one therapy session (with its measurements and exercises) and can have billing records. Newer tables (rooms, waitlist, exercise templates, clinic settings) are not in the original diagram.

## API

| Resource | Endpoints |
|---|---|
| Patients | `GET /patients`, `POST /patient`, `PUT /patient/<id>`, `DELETE /patient/<id>` |
| Physiotherapists | `GET /physiotherapists`, `POST /physiotherapist`, `PUT /physiotherapist/<id>`, `DELETE /physiotherapist/<id>` |
| Treatment plans | `GET /treatment_plans`, `POST /treatment_plans`, `PUT /treatment_plans/<id>`, `DELETE /treatment_plans/<id>`, `PUT /plan_task/<id>` (check off a home task) |
| Appointments | `GET /appointments`, `GET /appointments/plan/<plan_id>`, `POST /appointment`, `PUT /appointment/<id>`, `DELETE /appointment/<id>` |
| Therapy sessions | `GET /therapy_sessions`, `POST /therapy_session`, `PUT /therapy_session/<id>`, `DELETE /therapy_session/<id>` |
| Billing | `GET /billings`, `POST /billing`, `PUT /billing/<id>`, `DELETE /billing/<id>` |
| Per patient | `GET /appointments/patient/<id>`, `GET /treatment_plans/patient/<id>`, `GET /medical_history/patient/<id>`, `GET /billings/patient/<id>` |
| Rooms | `GET /rooms`, `POST /room`, `PUT /room/<id>`, `DELETE /room/<id>` |
| Waitlist | `GET /waitlist`, `POST /waitlist`, `PUT /waitlist/<id>`, `DELETE /waitlist/<id>` |
| Exercise templates | `GET /exercise_templates`, `POST /exercise_template`, `PUT /exercise_template/<id>`, `DELETE /exercise_template/<id>` |
| Clinic settings | `GET /settings`, `PUT /settings` |
| Reports | `GET /reports/summary?start=YYYY-MM-DD&end=YYYY-MM-DD`, `GET /reports/appointments_by_therapist`, `GET /reports/appointments` |

`PUT` requests are partial: only the fields sent are updated (sending a session's `measurements` or `exercises`, or a plan's `milestones` or `tasks`, replaces that list). Deleting a patient or a physiotherapist also deletes their appointments, plans, sessions and billing records.

## Run it locally

Requirements: Python 3.11+ and Node.js 20+.

**Backend** (API on http://127.0.0.1:5000):

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
python seed.py                     # optional: fictitious demo data
python run.py
```

By default the data is stored in a local SQLite file. There are no migrations: after pulling changes to the models, recreate the database with `python seed.py --reset`. To use MySQL, set `DATABASE_URL` (see `backend/.env.example`), for example `mysql+pymysql://user:password@localhost:3306/PhysioCare`.

**Frontend** (http://localhost:5173), in another terminal:

```bash
cd frontend
npm ci
npm run dev
```

The frontend calls `http://127.0.0.1:5000` unless `VITE_API_URL` is set.

**Everything in one container:**

```bash
docker build -t physiocare .
docker run -p 8000:8000 physiocare   # http://localhost:8000
```

The container starts with fresh fictitious demo data every time.

## Tests and quality checks

```bash
cd backend && pytest && ruff check . && ruff format --check .
cd frontend && npm run lint && npm run typecheck && npm run build
```

The backend tests cover the CRUD endpoints, validation, cascading deletes, room conflicts, the waitlist, plan milestones and home tasks, exercise templates, sessions with measurements, clinic settings, the reports and the appointment scheduling rules. CI runs all of these checks and builds the Docker image on every push and pull request.

## Project structure

```
backend/
  app/
    __init__.py       application factory and configuration
    models.py         SQLAlchemy models
    schemas.py        Marshmallow validation and serialization
    scheduling.py     automatic appointment generation
    clinic.py         clinic settings (opening hours)
    routes/           one blueprint per resource
  seed.py             fictitious demo data
  tests/              pytest suite
frontend/
  src/app/pages/      one screen per section (home, patients, agenda, ...)
  src/app/components/ shared UI, forms, layout and status badges
  src/app/data.tsx    shared data loading
  src/app/lib/        formatting helpers and avatar generation
  src/services/api.ts API client and types
Dockerfile            builds the frontend and serves it with the API
render.yaml           Render deployment
docs/                 screenshots and ER diagram
```

## Credits

Avatars: [Notionists](https://heyzoish.gumroad.com/l/notionists) by Zoish (CC0 1.0), rendered with [DiceBear](https://www.dicebear.com/).
