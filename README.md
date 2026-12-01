# PhysioCare — Physiotherapy Clinic Management System

[![CI](https://github.com/adrianasofiaespinoza/PhysioCare/actions/workflows/ci.yml/badge.svg)](https://github.com/adrianasofiaespinoza/PhysioCare/actions/workflows/ci.yml)

A full-stack web application to manage a physiotherapy clinic: patients, physiotherapists, treatment plans, appointments, therapy sessions and billing.

**Live demo:** https://physiocare-hk8u.onrender.com — runs on Render's free plan, so the first load after a period of inactivity can take up to a minute. The demo resets to fictitious data on every restart.

![PhysioCare dashboard](docs/dashboard.png)

## Why

Small and medium physiotherapy clinics often keep records on paper or in scattered spreadsheets, which leads to lost clinical information, scheduling conflicts and slow administrative work. PhysioCare keeps patients, schedules, clinical follow-up and payments in one place.

I built this project on my own: database design, REST API and web interface.

## Features

- **Dashboard** with totals, revenue chart, appointments per therapist and recent appointments.
- **Patients**: create, edit and delete patients; a patient profile shows their appointments, treatment plans, medical history and payments.
- **Staff**: manage physiotherapists and their specialization.
- **Treatment plans** with **automatic appointment scheduling** (see below).
- **Appointments**: daily schedule view, appointments linked to a plan or independent, status tracking.
- **Therapy sessions**: techniques used, pain level and progress notes for each appointment.
- **Billing**: payments per appointment with amount, method and status.

| Treatment plans | Daily schedule |
|---|---|
| ![Treatment plans](docs/treatment-plans.png) | ![Appointments generated from a plan](docs/appointments.png) |

### Automatic appointment scheduling

When a treatment plan is created, the API reads its frequency and books its appointments between the start and end dates:

| Frequency | Appointments |
|---|---|
| `2 times/week` … `7 times/week` (also `3x/week`, `2 veces por semana`) | fixed weekdays, e.g. 2 → Mon/Thu, 3 → Mon/Wed/Fri |
| `weekly`, `1 time/week`, `semanal` | the plan's start weekday |
| `biweekly`, `every 2 weeks`, `quincenal` | every 14 days from the start date |
| `daily`, `diario` | Monday to Friday |

Each appointment gets the therapist's first free hour between 09:00 and 17:00, and the response summarizes the result:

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
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Radix UI, Recharts |
| Backend | Python, Flask, Flask-SQLAlchemy, Marshmallow |
| Database | SQLite by default, MySQL supported (`DATABASE_URL`) |
| Quality | pytest, Ruff, ESLint, TypeScript strict mode, GitHub Actions |
| Deployment | Docker (single service), Render |

## Data model

![Entity-relationship diagram](docs/er-diagram.png)

*Entity-relationship diagram from the original database design (the current code uses integer ids).*

A patient and a physiotherapist share treatment plans and appointments; an appointment can belong to a plan, has at most one therapy session and can have billing records.

## API

| Resource | Endpoints |
|---|---|
| Patients | `GET /patients`, `POST /patient`, `PUT /patient/<id>`, `DELETE /patient/<id>` |
| Physiotherapists | `GET /physiotherapists`, `POST /physiotherapist`, `PUT /physiotherapist/<id>`, `DELETE /physiotherapist/<id>` |
| Treatment plans | `GET /treatment_plans`, `POST /treatment_plans`, `PUT /treatment_plans/<id>`, `DELETE /treatment_plans/<id>` |
| Appointments | `GET /appointments`, `GET /appointments/plan/<plan_id>`, `POST /appointment`, `PUT /appointment/<id>`, `DELETE /appointment/<id>` |
| Therapy sessions | `GET /therapy_sessions`, `POST /therapy_session`, `PUT /therapy_session/<id>`, `DELETE /therapy_session/<id>` |
| Billing | `GET /billings`, `POST /billing`, `PUT /billing/<id>`, `DELETE /billing/<id>` |
| Per patient | `GET /appointments/patient/<id>`, `GET /treatment_plans/patient/<id>`, `GET /medical_history/patient/<id>`, `GET /billings/patient/<id>` |
| Reports | `GET /reports/appointments_by_therapist`, `GET /reports/appointments` |

`PUT` requests are partial: only the fields sent are updated. Deleting a patient or a physiotherapist also deletes their appointments, plans, sessions and billing records.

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

By default the data is stored in a local SQLite file. To use MySQL, set `DATABASE_URL` (see `backend/.env.example`), for example `mysql+pymysql://user:password@localhost:3306/PhysioCare`.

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

The backend tests cover the CRUD endpoints, validation, cascading deletes, the reports and the appointment scheduling rules. CI runs all of these checks and builds the Docker image on every push and pull request.

## Project structure

```
backend/
  app/
    __init__.py       application factory and configuration
    models.py         SQLAlchemy models
    schemas.py        Marshmallow validation and serialization
    scheduling.py     automatic appointment generation
    routes/           one blueprint per resource
  seed.py             fictitious demo data
  tests/              pytest suite
frontend/
  src/app/            React views (dashboard, patients, appointments, ...)
  src/services/api.ts API base URL
Dockerfile            builds the frontend and serves it with the API
render.yaml           Render deployment
docs/                 screenshots and ER diagram
```
