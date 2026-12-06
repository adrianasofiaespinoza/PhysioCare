from calendar import monthrange
from datetime import date, timedelta
from decimal import Decimal

from flask import Blueprint, jsonify, request
from sqlalchemy import func

from ..extensions import db
from ..models import Appointment, Billing, Patient, Physiotherapist, TreatmentPlan

MISSED_STATUSES = ("no-show", "no show", "missed")

bp = Blueprint("reports", __name__)


@bp.get("/reports/appointments_by_therapist")
def appointments_by_therapist():
    rows = db.session.execute(
        db.select(
            Physiotherapist.therapist_id,
            Physiotherapist.first_name,
            Physiotherapist.last_name,
            func.count(Appointment.appointment_id).label("total_appointments"),
        )
        .join(Appointment, Physiotherapist.therapist_id == Appointment.therapist_id)
        .group_by(Physiotherapist.therapist_id, Physiotherapist.first_name, Physiotherapist.last_name)
    ).all()
    report = [
        {
            "therapist_id": row.therapist_id,
            "first_name": row.first_name,
            "last_name": row.last_name,
            "total_appointments": row.total_appointments,
        }
        for row in rows
    ]
    return jsonify({"appointments_by_therapist": report})


@bp.get("/reports/appointments")
def appointments_report():
    appointments = db.session.scalars(db.select(Appointment)).all()
    report = [
        {
            "appointment_id": a.appointment_id,
            "patient_id": a.patient_id,
            "therapist_id": a.therapist_id,
            "app_date": a.app_date,
            "app_status": a.app_status,
        }
        for a in appointments
    ]
    return jsonify({"appointments_report": report})


def _parse_period(args) -> tuple[date, date] | None:
    """The ``start``/``end`` query parameters (ISO dates); default: the current month."""
    today = date.today()
    try:
        start = date.fromisoformat(args["start"]) if "start" in args else today.replace(day=1)
        end = date.fromisoformat(args["end"]) if "end" in args else _month_end(today)
    except ValueError:
        return None
    return (start, end) if start <= end else None


def _month_end(day: date) -> date:
    return date(day.year, day.month, monthrange(day.year, day.month)[1])


def _last_months(end: date, count: int) -> list[tuple[date, date]]:
    """``count`` calendar months ending with the month of ``end``, oldest first."""
    months = []
    year, month = end.year, end.month
    for _ in range(count):
        first = date(year, month, 1)
        months.append((first, _month_end(first)))
        year, month = (year, month - 1) if month > 1 else (year - 1, 12)
    return months[::-1]


def _period_totals(start: date, end: date) -> dict:
    appointments = db.session.scalars(db.select(Appointment).where(Appointment.app_date.between(start, end))).all()
    statuses = [a.app_status.lower() for a in appointments]
    attended = statuses.count("completed")
    missed = sum(1 for s in statuses if s in MISSED_STATUSES)
    revenue = db.session.scalar(
        db.select(func.coalesce(func.sum(Billing.amount), 0)).where(
            Billing.payment_date.between(start, end), func.lower(Billing.payment_status) == "paid"
        )
    )
    patients = db.session.scalar(
        db.select(func.count(Patient.patient_id)).where(
            (Patient.registered_on <= end) | Patient.registered_on.is_(None)
        )
    )
    return {
        "patients": patients,
        "new_patients": db.session.scalar(
            db.select(func.count(Patient.patient_id)).where(Patient.registered_on.between(start, end))
        ),
        "appointments": len(appointments),
        "attended": attended,
        "missed": missed,
        "attendance_rate": round(attended / (attended + missed), 3) if attended + missed else None,
        "revenue": f"{Decimal(revenue):.2f}",
    }


@bp.get("/reports/summary")
def summary():
    """Figures for the Reports screen: the period, the previous period of the same length,
    the last six months and the totals per therapist."""
    period = _parse_period(request.args)
    if period is None:
        return jsonify({"error": "Use ISO dates (YYYY-MM-DD) with start on or before end"}), 400
    start, end = period
    length = end - start
    previous_end = start - timedelta(days=1)

    plans = [p.plan_status for p in db.session.scalars(db.select(TreatmentPlan)).all()]
    finished = plans.count("Completed")
    ongoing = sum(1 for s in plans if s in ("Active", "Paused"))

    therapists = db.session.execute(
        db.select(
            Physiotherapist.therapist_id,
            Physiotherapist.first_name,
            Physiotherapist.last_name,
            func.count(Appointment.appointment_id).label("attended"),
        )
        .join(
            Appointment,
            (Physiotherapist.therapist_id == Appointment.therapist_id)
            & Appointment.app_date.between(start, end)
            & (func.lower(Appointment.app_status) == "completed"),
            isouter=True,
        )
        .group_by(Physiotherapist.therapist_id, Physiotherapist.first_name, Physiotherapist.last_name)
        .order_by(func.count(Appointment.appointment_id).desc())
    ).all()

    months = []
    for first, last in _last_months(end, 6):
        totals = _period_totals(first, last)
        months.append(
            {
                "month": first.strftime("%Y-%m"),
                "patients": totals["patients"],
                "appointments": totals["appointments"],
                "attended": totals["attended"],
                "revenue": totals["revenue"],
            }
        )

    return jsonify(
        {
            "start": start.isoformat(),
            "end": end.isoformat(),
            "current": _period_totals(start, end),
            "previous": _period_totals(previous_end - length, previous_end),
            "plans": {
                "completed": finished,
                "ongoing": ongoing,
                "discharge_rate": round(finished / (finished + ongoing), 3) if finished + ongoing else None,
            },
            "by_therapist": [
                {"therapist_id": t.therapist_id, "name": f"{t.first_name} {t.last_name}", "attended": t.attended}
                for t in therapists
            ],
            "months": months,
        }
    )
