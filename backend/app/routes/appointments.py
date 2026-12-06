from flask import Blueprint, jsonify, request
from marshmallow import EXCLUDE, ValidationError

from ..extensions import db
from ..models import Appointment
from ..schemas import AppointmentSchema
from . import _crud
from .cascades import delete_appointment_children

bp = Blueprint("appointments", __name__)


@bp.get("/appointments")
def list_appointments():
    return _crud.list_all(Appointment, AppointmentSchema, "appointments")


@bp.get("/appointments/plan/<int:plan_id>")
def appointments_by_plan(plan_id):
    appointments = db.session.scalars(
        db.select(Appointment).filter_by(plan_id=plan_id).order_by(Appointment.app_date, Appointment.app_time)
    ).all()
    return jsonify({"appointments": AppointmentSchema(many=True).dump(appointments)}), 200


def _room_taken(payload, exclude_id=None) -> bool:
    """True if another appointment already uses the room at the same date and time."""
    room_id = payload.get("room_id")
    if not room_id or not payload.get("app_date") or not payload.get("app_time"):
        return False
    try:
        data = AppointmentSchema().load(payload, partial=True, unknown=EXCLUDE)
    except ValidationError:
        return False  # the normal validation reports the error
    query = db.select(Appointment.appointment_id).filter_by(
        room_id=room_id, app_date=data["app_date"], app_time=data["app_time"]
    )
    if exclude_id is not None:
        query = query.where(Appointment.appointment_id != exclude_id)
    return db.session.scalars(query).first() is not None


ROOM_TAKEN = {"error": "The room is already booked at that date and time"}


@bp.post("/appointment")
def create_appointment():
    payload = request.get_json(silent=True) or {}
    if _room_taken(payload):
        return jsonify(ROOM_TAKEN), 409
    return _crud.create(Appointment, AppointmentSchema, payload)


@bp.put("/appointment/<int:appointment_id>")
def update_appointment(appointment_id):
    payload = request.get_json(silent=True) or {}
    current = db.session.get(Appointment, appointment_id)
    if current is not None:
        merged = {
            "room_id": current.room_id,
            "app_date": current.app_date.isoformat(),
            "app_time": current.app_time.isoformat(),
            **payload,
        }
        if _room_taken(merged, exclude_id=appointment_id):
            return jsonify(ROOM_TAKEN), 409
    return _crud.update(Appointment, AppointmentSchema, appointment_id, payload, "Appointment")


@bp.delete("/appointment/<int:appointment_id>")
def delete_appointment(appointment_id):
    return _crud.delete_with(
        db.session.get(Appointment, appointment_id),
        "Appointment",
        appointment_id,
        lambda: delete_appointment_children([appointment_id]),
    )
