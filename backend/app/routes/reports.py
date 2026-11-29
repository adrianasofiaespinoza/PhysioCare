from flask import Blueprint, jsonify
from sqlalchemy import func

from ..extensions import db
from ..models import Appointment, Physiotherapist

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
