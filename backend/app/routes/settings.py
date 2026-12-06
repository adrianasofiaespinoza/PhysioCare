from flask import Blueprint, jsonify, request
from marshmallow import EXCLUDE, ValidationError

from ..clinic import get_settings
from ..extensions import db
from ..schemas import ClinicSettingsSchema

bp = Blueprint("settings", __name__)


@bp.get("/settings")
def read_settings():
    settings = get_settings()
    db.session.commit()
    return jsonify(ClinicSettingsSchema().dump(settings))


@bp.put("/settings")
def update_settings():
    settings = get_settings()
    payload = request.get_json(silent=True) or {}
    current = ClinicSettingsSchema().dump(settings)
    try:
        # Validate against the stored values so the hours stay consistent on partial updates.
        data = ClinicSettingsSchema().load({**current, **payload}, unknown=EXCLUDE)
    except ValidationError as error:
        db.session.rollback()
        return jsonify({"error": str(error.messages)}), 400
    for field, value in data.items():
        setattr(settings, field, value)
    db.session.commit()
    return jsonify(ClinicSettingsSchema().dump(settings))
