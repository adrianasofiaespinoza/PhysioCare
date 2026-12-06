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
from app.clinic import get_settings
from app.extensions import db
from app.models import (
    Appointment,
    Billing,
    ExerciseTemplate,
    Patient,
    Physiotherapist,
    PlanMilestone,
    PlanTask,
    Room,
    SessionExercise,
    SessionMeasurement,
    TemplateExercise,
    TherapySession,
    TreatmentPlan,
    WaitlistEntry,
)
from app.scheduling import generate_appointments

THERAPISTS = [
    ("Laura", "Medina", "Sports", "LIC-1001", "F"),
    ("Diego", "Paredes", "Neurological", "LIC-1002", "M"),
    ("Sofía", "Andrade", "Geriatric", "LIC-1003", "F"),
    ("Mateo", "Ruiz", "Orthopedic", "LIC-1004", "M"),
]

# first name, last name, birth date, gender, address, months since registration
PATIENTS = [
    ("Carlos", "Vega", date(1985, 3, 12), "M", "Av. Amazonas", 5),
    ("María", "Torres", date(1992, 7, 25), "F", "Calle Sucre", 5),
    ("Jorge", "Ramírez", date(1958, 11, 3), "M", "Av. Colón", 4),
    ("Ana", "Salazar", date(2001, 1, 18), "F", "Calle Bolívar", 4),
    ("Pedro", "Castillo", date(1974, 5, 30), "M", "Av. 6 de Diciembre", 3),
    ("Lucía", "Herrera", date(1966, 9, 9), "F", "Calle Olmedo", 3),
    ("Andrés", "Mora", date(1990, 2, 14), "M", "Av. Patria", 2),
    ("Elena", "Cruz", date(1987, 6, 2), "F", "Calle García Moreno", 2),
    ("Javier", "Ortiz", date(1979, 12, 21), "M", "Av. Shyris", 1),
    ("Valeria", "Pinto", date(1998, 4, 8), "F", "Calle Venezuela", 1),
    ("Daniel", "Rivas", date(1983, 8, 17), "M", "Av. América", 0),
    ("Paula", "García", date(1995, 10, 29), "F", "Calle Guayaquil", 0),
]

# patient, therapist, diagnosis, frequency, phase, status, weeks since start, weeks of treatment, hour
PLANS = [
    (0, 0, "ACL knee rehabilitation", "2 times/week", "Strengthening", "Active", 3, 8, 9),
    (2, 3, "Post-surgery hip mobility", "3 times/week", "Mobility", "Active", 2, 6, 11),
    (4, 1, "Stroke motor recovery", "weekly", "Recovery", "Active", 4, 10, 10),
    (5, 2, "Chronic neck pain", "2 times/week", "Mobility", "Paused", 6, 8, 14),
    (1, 0, "Ankle sprain", "2 times/week", "Return to sport", "Completed", 14, 6, 12),
    (3, 3, "Lower back pain", "weekly", "Recovery", "Completed", 18, 8, 13),
]

# Goal, body area, milestones (title, first week, last week) and home tasks (text, done) of each plan.
# The milestone named like the plan's phase is the current one.
PLAN_DETAILS = {
    "ACL knee rehabilitation": (
        "Run 5 km without knee pain",
        "knee",
        [
            ("Post-op control", 1, 1),
            ("Initial mobility", 2, 3),
            ("Strengthening", 4, 5),
            ("Return to running", 6, 7),
            ("Discharge and prevention", 8, 8),
        ],
        [
            ("Home exercises 3-4 days a week", True),
            ("Ice for 15 minutes after each session", True),
            ("Write down the daily pain level", False),
            ("Walk 20-30 minutes, 3 times a week", False),
        ],
    ),
    "Post-surgery hip mobility": (
        "Walk without a cane",
        "hip",
        [("Pain control", 1, 1), ("Mobility", 2, 3), ("Strength and balance", 4, 5), ("Independent walking", 6, 6)],
        [
            ("Hip mobility routine every morning", True),
            ("Use a raised seat at home", True),
            ("Short walks with the cane twice a day", False),
        ],
    ),
    "Stroke motor recovery": (
        "Climb stairs independently",
        None,
        [
            ("Initial assessment", 1, 1),
            ("Motor control", 2, 4),
            ("Recovery", 5, 7),
            ("Gait training", 8, 9),
            ("Home program", 10, 10),
        ],
        [("Hand dexterity exercises daily", True), ("Supervised standing practice", False)],
    ),
    "Chronic neck pain": (
        "Work at the computer without neck pain",
        "neck",
        [("Pain relief", 1, 2), ("Mobility", 3, 6), ("Posture and strength", 7, 8)],
        [
            ("Neck stretches every 2 hours at work", True),
            ("Adjust the screen to eye level", True),
            ("Heat for 10 minutes in the evening", False),
        ],
    ),
    "Ankle sprain": (
        "Play football again",
        "ankle",
        [("Pain and swelling control", 1, 2), ("Mobility and balance", 3, 4), ("Return to sport", 5, 6)],
        [("Balance board 10 minutes a day", True), ("Calf raises, 3 sets of 15", True)],
    ),
    "Lower back pain": (
        "Work a full day without back pain",
        "lower_back",
        [("Pain relief", 1, 2), ("Core stability", 3, 5), ("Recovery", 6, 8)],
        [("Core routine 4 days a week", True), ("Lift objects bending the knees", True)],
    ),
}

ROOMS = ["Room 1", "Room 2", "Gym"]

TEMPLATES = [
    (
        "Knee strengthening",
        "Progressive quadriceps and hip work after knee injuries.",
        [("Knee flexion-extension", 3, "15 reps"), ("Quadriceps sets", 3, "12 reps"), ("Glute bridge", 3, "15 reps")],
    ),
    (
        "Spine stability",
        "Core control for low back pain.",
        [("Bird dog", 3, "10 reps"), ("Dead bug", 3, "10 reps"), ("Side plank", 3, "30 s")],
    ),
    (
        "Shoulder mobility",
        "Range of motion after shoulder injuries.",
        [("Pendulum", 3, "30 s"), ("Wall slides", 3, "12 reps"), ("External rotation", 3, "12 reps")],
    ),
]

WAITLIST = [(10, "Knee injury", "high", 0), (11, "Low back pain", "medium", 1), (6, "Shoulder injury", "low", 3)]

TECHNIQUES = [
    "Manual therapy and guided mobility exercises.",
    "Strengthening and neuromuscular control work. Load increased progressively.",
    "Joint mobilization, stretching and home exercise review.",
    "Balance and proprioception training with functional exercises.",
]

OBSERVATIONS = [
    "Good tolerance to exercise, no increase in pain.",
    "Range of motion improving. Keep progressing strength and load control.",
    "Less pain at rest. Patient follows the home exercise plan.",
    "Stable compared with the last session; repeat the same load next time.",
]

MOVEMENT_BY_DIAGNOSIS = {
    "knee": "Knee flexion",
    "hip": "Hip flexion",
    "neck": "Cervical rotation",
    "ankle": "Ankle dorsiflexion",
}


def demo_email(first: str, last: str) -> str:
    name = unicodedata.normalize("NFKD", f"{first}.{last}".lower()).encode("ascii", "ignore").decode()
    return f"{name}@example.com"


def months_ago(today: date, months: int) -> date:
    year, month = today.year, today.month - months
    while month < 1:
        year, month = year - 1, month + 12
    return date(year, month, min(today.day, 28))


def working_day(day: date, step: int = 1) -> date:
    """``day`` itself if it is a weekday, otherwise the next (step=1) or previous (step=-1) weekday."""
    while day.weekday() >= 5:
        day += timedelta(days=step)
    return day


def movement_for(diagnosis: str) -> str | None:
    return next((m for key, m in MOVEMENT_BY_DIAGNOSIS.items() if key in diagnosis.lower()), None)


def seed(reset: bool = False) -> None:
    if reset:
        db.drop_all()
        db.create_all()
    elif db.session.scalar(db.select(db.func.count(Patient.patient_id))):
        print("Database already has data; use --reset to start over.")
        return

    today = date.today()
    settings = get_settings()
    settings.description = "Physiotherapy and rehabilitation clinic (demo data)."
    settings.address = "Av. Example 123"
    settings.city = "Quito"
    settings.phone = "0990000000"
    settings.email = "contact@example.com"
    settings.user_name = "Laura Medina"
    settings.user_role = "Physiotherapist"

    rooms = [Room(name=name, active=True) for name in ROOMS]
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
            gender=gender,
        )
        for i, (first, last, specialization, license_no, gender) in enumerate(THERAPISTS)
    ]
    patients = [
        Patient(
            first_name=first,
            last_name=last,
            birth_date=birth,
            gender=gender,
            phone_number=f"098000{i:04d}",
            email=demo_email(first, last),
            address=address,
            registered_on=months_ago(today, months),
        )
        for i, (first, last, birth, gender, address, months) in enumerate(PATIENTS)
    ]
    db.session.add_all(rooms + therapists + patients)
    db.session.flush()

    for name, description, exercises in TEMPLATES:
        db.session.add(
            ExerciseTemplate(
                name=name,
                description=description,
                exercises=[
                    TemplateExercise(position=i, name=n, sets=sets, reps=reps)
                    for i, (n, sets, reps) in enumerate(exercises)
                ],
            )
        )

    for patient_index, reason, priority, days in WAITLIST:
        db.session.add(
            WaitlistEntry(
                patient_id=patients[patient_index].patient_id,
                reason=reason,
                priority=priority,
                created_on=today - timedelta(days=days),
            )
        )

    plans = []
    for patient_index, therapist_index, diagnosis, frequency, phase, status, started, weeks, hour in PLANS:
        # Plans start on a Monday, so weekly plans fall on a working day.
        start = today - timedelta(weeks=started, days=today.weekday())
        plan = TreatmentPlan(
            patient_id=patients[patient_index].patient_id,
            therapist_id=therapists[therapist_index].therapist_id,
            diagnosis=diagnosis,
            start_date=start,
            end_date=start + timedelta(weeks=weeks),
            frequency=frequency,
            plan_status=status,
            phase=phase,
        )
        goal, body_area, milestones, tasks = PLAN_DETAILS[diagnosis]
        plan.goal, plan.body_area = goal, body_area
        plan.milestones = [
            PlanMilestone(position=i, title=title, start_week=first, end_week=last)
            for i, (title, first, last) in enumerate(milestones)
        ]
        # Completed plans have every task done.
        plan.tasks = [
            PlanTask(position=i, text=text, done=done or status == "Completed") for i, (text, done) in enumerate(tasks)
        ]
        db.session.add(plan)
        db.session.flush()
        generate_appointments(plan)
        # Spread the plans over the day instead of booking every plan at opening time.
        for appointment in plan.appointments:
            appointment.app_time = time(hour, 0)
        plans.append(plan)
    db.session.flush()

    # Independent appointments: evaluations this week and follow-ups in past months.
    for i, patient in enumerate(patients[6:]):
        db.session.add(
            Appointment(
                patient_id=patient.patient_id,
                therapist_id=therapists[i % len(therapists)].therapist_id,
                app_date=working_day(today + timedelta(days=i % 4)),
                app_time=time(15 + i % 3, 0),
                app_status="scheduled",
                notes="Initial evaluation",
            )
        )
        db.session.add(
            Appointment(
                patient_id=patient.patient_id,
                therapist_id=therapists[(i + 1) % len(therapists)].therapist_id,
                app_date=working_day(today - timedelta(days=20 + 9 * i), step=-1),
                app_time=time(16, 0),
                app_status="completed",
                notes="Follow-up",
            )
        )
    db.session.flush()

    appointments = db.session.scalars(db.select(Appointment).order_by(Appointment.app_date, Appointment.app_time)).all()
    plan_by_id = {plan.plan_id: plan for plan in plans}
    sessions_per_plan: dict[int, int] = {}
    booked_rooms: set[tuple] = set()
    for i, appointment in enumerate(appointments):
        # Rotate the rooms without booking the same room twice at the same time.
        for offset in range(len(rooms)):
            room = rooms[(i + offset) % len(rooms)]
            slot = (appointment.app_date, appointment.app_time, room.room_id)
            if slot not in booked_rooms:
                booked_rooms.add(slot)
                appointment.room_id = room.room_id
                break
        plan = plan_by_id.get(appointment.plan_id)
        if plan is not None and plan.plan_status == "Paused" and appointment.app_date >= today - timedelta(weeks=2):
            appointment.app_status = "cancelled"
            continue
        if appointment.app_date >= today:
            continue
        if i % 9 == 4:
            appointment.app_status = "no-show"
            continue

        appointment.app_status = "completed"
        number = sessions_per_plan.get(appointment.plan_id, 0) + 1
        sessions_per_plan[appointment.plan_id] = number
        pain_after = max(1, 7 - number // 2)
        movement = movement_for(plan.diagnosis) if plan else None
        session = TherapySession(
            appointment_id=appointment.appointment_id,
            session_date=appointment.app_date,
            techniques=TECHNIQUES[number % len(TECHNIQUES)],
            pain_before=min(10, pain_after + 2),
            pain_level=pain_after,
            duration_min=45,
            progress_notes=OBSERVATIONS[number % len(OBSERVATIONS)]
            if number > 1
            else "Initial assessment and baseline measurements.",
            measurements=[SessionMeasurement(position=0, movement=movement, degrees=min(130, 85 + 4 * number))]
            if movement
            else [],
            exercises=[
                SessionExercise(position=0, name="Quadriceps sets", sets=3, reps="12 reps", done=True),
                SessionExercise(position=1, name="Single-leg balance", sets=3, reps="30 s", done=number % 3 != 0),
            ],
        )
        db.session.add(session)
        paid = appointment.app_date < today - timedelta(days=10) or i % 3 != 0
        db.session.add(
            Billing(
                appointment_id=appointment.appointment_id,
                amount=Decimal("35.00"),
                payment_date=appointment.app_date,
                due_date=appointment.app_date + timedelta(days=15),
                concept=f"{plan.diagnosis} session" if plan else appointment.notes,
                method=("Card", "Cash", "Transfer", "Insurance")[i % 4],
                payment_status="Paid" if paid else ("In process" if i % 4 == 3 else "Pending"),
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
