from flask import Blueprint, request

from ..extensions import db
from ..models import Physiotherapist
from ..schemas import PhysiotherapistSchema
from . import _crud
from .cascades import delete_appointments_and_plans

bp = Blueprint("physiotherapists", __name__)


@bp.get("/physiotherapists")
def list_physiotherapists():
    return _crud.list_all(Physiotherapist, PhysiotherapistSchema, "physiotherapists")


@bp.post("/physiotherapist")
def create_physiotherapist():
    return _crud.create(Physiotherapist, PhysiotherapistSchema, request.get_json(silent=True))


@bp.put("/physiotherapist/<int:therapist_id>")
def update_physiotherapist(therapist_id):
    return _crud.update(
        Physiotherapist, PhysiotherapistSchema, therapist_id, request.get_json(silent=True), "Physiotherapist"
    )


@bp.delete("/physiotherapist/<int:therapist_id>")
def delete_physiotherapist(therapist_id):
    return _crud.delete_with(
        db.session.get(Physiotherapist, therapist_id),
        "Physiotherapist",
        therapist_id,
        lambda: delete_appointments_and_plans(therapist_id=therapist_id),
    )
