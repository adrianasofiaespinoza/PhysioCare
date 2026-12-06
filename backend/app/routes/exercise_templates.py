from flask import Blueprint, jsonify, request
from marshmallow import EXCLUDE, ValidationError

from ..extensions import db
from ..models import ExerciseTemplate, TemplateExercise
from ..schemas import ExerciseTemplateSchema
from . import _crud

bp = Blueprint("exercise_templates", __name__)


def _exercises(items: list[dict]) -> list[TemplateExercise]:
    return [TemplateExercise(position=i, **item) for i, item in enumerate(items)]


@bp.get("/exercise_templates")
def list_templates():
    return _crud.list_all(ExerciseTemplate, ExerciseTemplateSchema, "exercise_templates")


@bp.post("/exercise_template")
def create_template():
    try:
        data = ExerciseTemplateSchema().load(request.get_json(silent=True) or {})
    except ValidationError as error:
        return jsonify({"error": str(error.messages)}), 400
    data["exercises"] = _exercises(data["exercises"])
    return _crud.save_new(ExerciseTemplate(**data), ExerciseTemplateSchema)


@bp.put("/exercise_template/<int:template_id>")
def update_template(template_id):
    """Partial update; if ``exercises`` is sent, it replaces the whole list."""
    template = db.session.get(ExerciseTemplate, template_id)
    if template is None:
        return jsonify({"message": "Exercise template not found"}), 404
    try:
        data = ExerciseTemplateSchema().load(request.get_json(silent=True) or {}, partial=True, unknown=EXCLUDE)
    except ValidationError as error:
        return jsonify({"error": str(error.messages)}), 400
    if "exercises" in data:
        template.exercises = _exercises(data.pop("exercises"))
    for field, value in data.items():
        setattr(template, field, value)
    db.session.commit()
    return jsonify({"message": "Exercise template updated successfully"})


@bp.delete("/exercise_template/<int:template_id>")
def delete_template(template_id):
    return _crud.delete_with(db.session.get(ExerciseTemplate, template_id), "Exercise template", template_id)
