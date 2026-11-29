from flask import Blueprint, request

from ..extensions import db
from ..models import Appointment, TreatmentPlan
from ..schemas import TreatmentPlanSchema
from . import _crud

bp = Blueprint("treatment_plans", __name__)


@bp.get("/treatment_plans")
def list_treatment_plans():
    return _crud.list_all(TreatmentPlan, TreatmentPlanSchema, "treatment_plans")


@bp.post("/treatment_plans")
def create_treatment_plan():
    return _crud.create(TreatmentPlan, TreatmentPlanSchema, request.get_json(silent=True))


@bp.put("/treatment_plans/<int:plan_id>")
def update_treatment_plan(plan_id):
    return _crud.update(TreatmentPlan, TreatmentPlanSchema, plan_id, request.get_json(silent=True), "Treatment plan")


@bp.delete("/treatment_plans/<int:plan_id>")
def delete_treatment_plan(plan_id):
    """Appointments of the plan are kept and become independent appointments."""

    def unlink_appointments():
        db.session.execute(db.update(Appointment).filter_by(plan_id=plan_id).values(plan_id=None))

    return _crud.delete_with(db.session.get(TreatmentPlan, plan_id), "Treatment plan", plan_id, unlink_appointments)
