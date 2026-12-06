from datetime import date

from flask import Blueprint, jsonify, request
from marshmallow import ValidationError

from ..extensions import db
from ..models import WaitlistEntry
from ..schemas import PRIORITIES, WaitlistEntrySchema
from . import _crud

bp = Blueprint("waitlist", __name__)


@bp.get("/waitlist")
def list_waitlist():
    """Entries ordered by priority (high first), then by the date they were added."""
    entries = db.session.scalars(db.select(WaitlistEntry)).all()
    entries.sort(key=lambda e: (PRIORITIES.index(e.priority), e.created_on, e.entry_id))
    dumped = []
    for entry in entries:
        item = WaitlistEntrySchema().dump(entry)
        item["patient_name"] = f"{entry.patient.first_name} {entry.patient.last_name}"
        dumped.append(item)
    return jsonify({"waitlist": dumped})


@bp.post("/waitlist")
def add_to_waitlist():
    try:
        data = WaitlistEntrySchema().load(request.get_json(silent=True) or {})
    except ValidationError as error:
        return jsonify({"error": str(error.messages)}), 400
    data["created_on"] = data.get("created_on") or date.today()
    return _crud.save_new(WaitlistEntry(**data), WaitlistEntrySchema)


@bp.put("/waitlist/<int:entry_id>")
def update_waitlist_entry(entry_id):
    return _crud.update(WaitlistEntry, WaitlistEntrySchema, entry_id, request.get_json(silent=True), "Waitlist entry")


@bp.delete("/waitlist/<int:entry_id>")
def remove_from_waitlist(entry_id):
    return _crud.delete_with(db.session.get(WaitlistEntry, entry_id), "Waitlist entry", entry_id)
