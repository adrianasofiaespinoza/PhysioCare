from flask import Blueprint, request

from ..extensions import db
from ..models import Appointment
from ..schemas import AppointmentSchema
from . import _crud
from .cascades import delete_appointment_children

bp = Blueprint("appointments", __name__)


@bp.get("/appointments")
def list_appointments():
    return _crud.list_all(Appointment, AppointmentSchema, "appointments")


@bp.post("/appointment")
def create_appointment():
    return _crud.create(Appointment, AppointmentSchema, request.get_json(silent=True))


@bp.put("/appointment/<int:appointment_id>")
def update_appointment(appointment_id):
    return _crud.update(Appointment, AppointmentSchema, appointment_id, request.get_json(silent=True), "Appointment")


@bp.delete("/appointment/<int:appointment_id>")
def delete_appointment(appointment_id):
    return _crud.delete_with(
        db.session.get(Appointment, appointment_id),
        "Appointment",
        appointment_id,
        lambda: delete_appointment_children([appointment_id]),
    )
