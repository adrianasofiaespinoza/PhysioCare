"""Fill the database with fictitious demo data.

Usage:
    python seed.py           # adds demo data only if the database is empty
    python seed.py --reset   # deletes everything first

All names, phone numbers and emails are made up (emails use example.com).
"""

from __future__ import annotations

import argparse
import unicodedata
from datetime import date, time, timedelta
from decimal import Decimal

from app import create_app
from app.extensions import db
from app.models import Appointment, Billing, Patient, Physiotherapist, TherapySession, TreatmentPlan
from app.scheduling import generate_appointments

THERAPISTS = [
    ("Laura", "Medina", "Sports", "LIC-1001"),
    ("Diego", "Paredes", "Neurological", "LIC-1002"),
    ("Sofía", "Andrade", "Geriatric", "LIC-1003"),
]

PATIENTS = [
    ("Carlos", "Vega", date(1985, 3, 12), "M", "Av. Amazonas"),
    ("María", "Torres", date(1992, 7, 25), "F", "Calle Sucre"),
    ("Jorge", "Ramírez", date(1958, 11, 3), "M", "Av. Colón"),
    ("Ana", "Salazar", date(2001, 1, 18), "F", "Calle Bolívar"),
    ("Pedro", "Castillo", date(1974, 5, 30), "M", "Av. 6 de Diciembre"),
    ("Lucía", "Herrera", date(1966, 9, 9), "F", "Calle Olmedo"),
]

PLANS = [
    (0, 0, "Knee ligament rehabilitation", "2 times/week"),
    (2, 2, "Post-surgery hip mobility", "3 times/week"),
    (4, 1, "Stroke motor recovery", "weekly"),
]


def demo_email(first: str, last: str) -> str:
    name = unicodedata.normalize("NFKD", f"{first}.{last}".lower()).encode("ascii", "ignore").decode()
    return f"{name}@example.com"


def seed(reset: bool = False) -> None:
    if reset:
        db.drop_all()
        db.create_all()
    elif db.session.scalar(db.select(db.func.count(Patient.patient_id))):
        print("Database already has data; use --reset to start over.")
        return

    today = date.today()
    therapists = [
        Physiotherapist(
            first_name=first,
            last_name=last,
            specialization=specialization,
            phone_number=f"099000000{i}",
            email=demo_email(first, last),
            hire_date=today - timedelta(days=400 * (i + 1)),
            license_no=license_no,
            active=True,
        )
        for i, (first, last, specialization, license_no) in enumerate(THERAPISTS)
    ]
    patients = [
        Patient(
            first_name=first,
            last_name=last,
            birth_date=birth,
            gender=gender,
            phone_number=f"098000000{i}",
            email=demo_email(first, last),
            address=address,
        )
        for i, (first, last, birth, gender, address) in enumerate(PATIENTS)
    ]
    db.session.add_all(therapists + patients)
    db.session.flush()

    # Treatment plans that started three weeks ago and run for five more weeks.
    for patient_index, therapist_index, diagnosis, frequency in PLANS:
        plan = TreatmentPlan(
            patient_id=patients[patient_index].patient_id,
            therapist_id=therapists[therapist_index].therapist_id,
            diagnosis=diagnosis,
            start_date=today - timedelta(weeks=3),
            end_date=today + timedelta(weeks=5),
            frequency=frequency,
            plan_status="Active",
        )
        db.session.add(plan)
        db.session.flush()
        generate_appointments(plan)

    # A few independent appointments (not part of a plan).
    for i, patient in enumerate(patients[1::2]):
        db.session.add(
            Appointment(
                patient_id=patient.patient_id,
                therapist_id=therapists[i % len(therapists)].therapist_id,
                plan_id=None,
                app_date=today + timedelta(days=i + 1),
                app_time=time(15, 0),
                app_status="scheduled",
                notes="Initial evaluation",
            )
        )
    db.session.flush()

    # Past appointments are completed, documented and billed.
    past = db.session.scalars(db.select(Appointment).where(Appointment.app_date < today)).all()
    for i, appointment in enumerate(past):
        appointment.app_status = "completed"
        db.session.add(
            TherapySession(
                appointment_id=appointment.appointment_id,
                session_date=appointment.app_date,
                techniques="Manual therapy and guided exercises",
                pain_level=max(2, 7 - i // 2),
                progress_notes="Range of motion improving",
            )
        )
        db.session.add(
            Billing(
                appointment_id=appointment.appointment_id,
                amount=Decimal("35.00"),
                payment_date=appointment.app_date,
                method="Card" if i % 2 else "Cash",
                payment_status="Paid",
                notes="Session payment",
            )
        )

    db.session.commit()
    total = db.session.scalar(db.select(db.func.count(Appointment.appointment_id)))
    print(f"Seeded {len(therapists)} therapists, {len(patients)} patients and {total} appointments.")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reset", action="store_true", help="delete all data before seeding")
    args = parser.parse_args()
    with create_app().app_context():
        seed(reset=args.reset)


if __name__ == "__main__":
    main()
