from flask import Blueprint, request

from ..extensions import db
from ..models import TherapySession
from ..schemas import TherapySessionSchema
from . import _crud

bp = Blueprint("therapy_sessions", __name__)


@bp.get("/therapy_sessions")
def list_therapy_sessions():
    return _crud.list_all(TherapySession, TherapySessionSchema, "therapy_sessions")


@bp.post("/therapy_session")
def create_therapy_session():
    return _crud.create(TherapySession, TherapySessionSchema, request.get_json(silent=True))


@bp.put("/therapy_session/<int:session_id>")
def update_therapy_session(session_id):
    return _crud.update(
        TherapySession, TherapySessionSchema, session_id, request.get_json(silent=True), "Therapy session"
    )


@bp.delete("/therapy_session/<int:session_id>")
def delete_therapy_session(session_id):
    return _crud.delete_with(db.session.get(TherapySession, session_id), "Therapy session", session_id)
