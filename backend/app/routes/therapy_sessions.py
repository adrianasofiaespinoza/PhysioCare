from flask import Blueprint, jsonify, request
from marshmallow import EXCLUDE, ValidationError

from ..extensions import db
from ..models import SessionExercise, SessionMeasurement, TherapySession
from ..schemas import TherapySessionSchema
from . import _crud

bp = Blueprint("therapy_sessions", __name__)

CHILDREN = {"measurements": SessionMeasurement, "exercises": SessionExercise}


def _children(data: dict) -> dict:
    """Turn the nested lists of the payload into model instances, keeping their order."""
    return {
        key: [model(position=i, **item) for i, item in enumerate(data.pop(key))]
        for key, model in CHILDREN.items()
        if key in data
    }


@bp.get("/therapy_sessions")
def list_therapy_sessions():
    return _crud.list_all(TherapySession, TherapySessionSchema, "therapy_sessions")


@bp.post("/therapy_session")
def create_therapy_session():
    try:
        data = TherapySessionSchema().load(request.get_json(silent=True) or {})
    except ValidationError as error:
        return jsonify({"error": str(error.messages)}), 400
    children = _children(data)
    return _crud.save_new(TherapySession(**data, **children), TherapySessionSchema)


@bp.put("/therapy_session/<int:session_id>")
def update_therapy_session(session_id):
    """Partial update; ``measurements`` or ``exercises``, if sent, replace the whole list."""
    session = db.session.get(TherapySession, session_id)
    if session is None:
        return jsonify({"message": "Therapy session not found"}), 404
    try:
        schema = TherapySessionSchema()
        # Only top-level fields are optional: nested items must still be complete.
        data = schema.load(request.get_json(silent=True) or {}, partial=tuple(schema.fields), unknown=EXCLUDE)
    except ValidationError as error:
        return jsonify({"error": str(error.messages)}), 400
    for field, value in {**data, **_children(data)}.items():
        setattr(session, field, value)
    db.session.commit()
    return jsonify({"message": "Therapy session updated successfully"})


@bp.delete("/therapy_session/<int:session_id>")
def delete_therapy_session(session_id):
    return _crud.delete_with(db.session.get(TherapySession, session_id), "Therapy session", session_id)
