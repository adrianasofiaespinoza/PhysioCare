from flask import Blueprint, jsonify, request
from marshmallow import EXCLUDE, ValidationError

from ..extensions import db
from ..models import Appointment, PlanMilestone, PlanTask, TreatmentPlan
from ..scheduling import generate_appointments
from ..schemas import TreatmentPlanSchema
from . import _crud

bp = Blueprint("treatment_plans", __name__)

CHILDREN = {"milestones": PlanMilestone, "tasks": PlanTask}


def _children(data: dict) -> dict:
    """Turn the nested lists of the payload into model instances, keeping their order."""
    return {
        key: [model(position=i, **item) for i, item in enumerate(data.pop(key))]
        for key, model in CHILDREN.items()
        if key in data
    }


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

    children = _children(data)
    plan = TreatmentPlan(**data, **children)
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
    """Partial update; ``milestones`` or ``tasks``, if sent, replace the whole list."""
    plan = db.session.get(TreatmentPlan, plan_id)
    if plan is None:
        return jsonify({"message": "Treatment plan not found"}), 404
    try:
        schema = TreatmentPlanSchema()
        # Only top-level fields are optional: nested items must still be complete.
        data = schema.load(request.get_json(silent=True) or {}, partial=tuple(schema.fields), unknown=EXCLUDE)
    except ValidationError as error:
        return jsonify({"error": str(error.messages)}), 400
    start, end = data.get("start_date", plan.start_date), data.get("end_date", plan.end_date)
    if end < start:
        return jsonify({"error": "end_date must be on or after start_date"}), 400
    for field, value in {**data, **_children(data)}.items():
        setattr(plan, field, value)
    db.session.commit()
    return jsonify({"message": "Treatment plan updated successfully"})


@bp.put("/plan_task/<int:task_id>")
def update_plan_task(task_id):
    """Check or uncheck a home task."""
    task = db.session.get(PlanTask, task_id)
    if task is None:
        return jsonify({"message": "Task not found"}), 404
    payload = request.get_json(silent=True) or {}
    if not isinstance(payload.get("done"), bool):
        return jsonify({"error": "done must be true or false"}), 400
    task.done = payload["done"]
    db.session.commit()
    return jsonify({"task_id": task.task_id, "text": task.text, "done": task.done})


@bp.delete("/treatment_plans/<int:plan_id>")
def delete_treatment_plan(plan_id):
    """Appointments of the plan are kept and become independent appointments."""

    def unlink_appointments():
        db.session.execute(db.update(Appointment).filter_by(plan_id=plan_id).values(plan_id=None))

    return _crud.delete_with(db.session.get(TreatmentPlan, plan_id), "Treatment plan", plan_id, unlink_appointments)
