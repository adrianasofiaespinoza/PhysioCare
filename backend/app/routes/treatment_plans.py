from flask import Blueprint, jsonify, request
from marshmallow import ValidationError

from ..extensions import db
from ..models import Appointment, TreatmentPlan
from ..scheduling import generate_appointments
from ..schemas import TreatmentPlanSchema
from . import _crud

bp = Blueprint("treatment_plans", __name__)


@bp.get("/treatment_plans")
def list_treatment_plans():
    return _crud.list_all(TreatmentPlan, TreatmentPlanSchema, "treatment_plans")


@bp.post("/treatment_plans")
def create_treatment_plan():
    """Create the plan and generate its appointments in the same transaction."""
    try:
        data = TreatmentPlanSchema().load(request.get_json(silent=True) or {})
    except ValidationError as error:
        return jsonify({"error": str(error.messages)}), 400
    if data["end_date"] < data["start_date"]:
        return jsonify({"error": "end_date must be on or after start_date"}), 400

    plan = TreatmentPlan(**data)
    try:
        db.session.add(plan)
        db.session.flush()
        summary = generate_appointments(plan)
        db.session.commit()
    except Exception as error:  # noqa: BLE001
        db.session.rollback()
        return jsonify({"error": str(error)}), 500

    return jsonify({**TreatmentPlanSchema().dump(plan), "appointments_generated": summary}), 201


@bp.put("/treatment_plans/<int:plan_id>")
def update_treatment_plan(plan_id):
    return _crud.update(TreatmentPlan, TreatmentPlanSchema, plan_id, request.get_json(silent=True), "Treatment plan")


@bp.delete("/treatment_plans/<int:plan_id>")
def delete_treatment_plan(plan_id):
    """Appointments of the plan are kept and become independent appointments."""

    def unlink_appointments():
        db.session.execute(db.update(Appointment).filter_by(plan_id=plan_id).values(plan_id=None))

    return _crud.delete_with(db.session.get(TreatmentPlan, plan_id), "Treatment plan", plan_id, unlink_appointments)
