from flask import Blueprint, jsonify, request

from ..extensions import db
from ..models import Appointment, Billing, Patient, TherapySession, TreatmentPlan
from ..schemas import AppointmentSchema, BillingSchema, PatientSchema, TreatmentPlanSchema
from . import _crud
from .cascades import delete_appointments_and_plans

bp = Blueprint("patients", __name__)


@bp.get("/patients")
def list_patients():
    return _crud.list_all(Patient, PatientSchema, "patients")


@bp.post("/patient")
def create_patient():
    return _crud.create(Patient, PatientSchema, request.get_json(silent=True))


@bp.put("/patient/<int:patient_id>")
def update_patient(patient_id):
    return _crud.update(Patient, PatientSchema, patient_id, request.get_json(silent=True), "Patient")


@bp.delete("/patient/<int:patient_id>")
def delete_patient(patient_id):
    return _crud.delete_with(
        db.session.get(Patient, patient_id),
        "Patient",
        patient_id,
        lambda: delete_appointments_and_plans(patient_id=patient_id),
    )


@bp.get("/appointments/patient/<int:patient_id>")
def appointments_by_patient(patient_id):
    appointments = db.session.scalars(db.select(Appointment).filter_by(patient_id=patient_id)).all()
    return jsonify({"appointments": AppointmentSchema(many=True).dump(appointments)}), 200


@bp.get("/treatment_plans/patient/<int:patient_id>")
def treatment_plans_by_patient(patient_id):
    plans = db.session.scalars(db.select(TreatmentPlan).filter_by(patient_id=patient_id)).all()
    return jsonify({"treatment_plans": TreatmentPlanSchema(many=True).dump(plans)}), 200


@bp.get("/billings/patient/<int:patient_id>")
def billings_by_patient(patient_id):
    ids = db.select(Appointment.appointment_id).filter_by(patient_id=patient_id)
    billings = db.session.scalars(db.select(Billing).where(Billing.appointment_id.in_(ids))).all()
    return jsonify({"billings": BillingSchema(many=True).dump(billings)}), 200


@bp.get("/medical_history/patient/<int:patient_id>")
def medical_history(patient_id):
    """One entry per appointment, with the therapist and the session notes if any."""
    history = []
    appointments = db.session.scalars(db.select(Appointment).filter_by(patient_id=patient_id)).all()
    for appointment in appointments:
        session = db.session.scalars(
            db.select(TherapySession).filter_by(appointment_id=appointment.appointment_id)
        ).first()
        therapist = appointment.physiotherapist
        history.append(
            {
                "appointment_id": appointment.appointment_id,
                "date": appointment.app_date,
                "visit": appointment.app_status,
                "doctor": f"Dr. {therapist.first_name} {therapist.last_name}" if therapist else "Unknown",
                "diagnosis": session.progress_notes if session else "No diagnosis",
                "treatment": session.techniques if session else "No treatment",
                "notes": appointment.notes,
            }
        )
    return jsonify({"medical_history": history}), 200
