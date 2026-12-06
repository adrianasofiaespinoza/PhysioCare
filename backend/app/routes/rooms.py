from flask import Blueprint, request

from ..extensions import db
from ..models import Appointment, Room
from ..schemas import RoomSchema
from . import _crud

bp = Blueprint("rooms", __name__)


@bp.get("/rooms")
def list_rooms():
    return _crud.list_all(Room, RoomSchema, "rooms")


@bp.post("/room")
def create_room():
    return _crud.create(Room, RoomSchema, request.get_json(silent=True))


@bp.put("/room/<int:room_id>")
def update_room(room_id):
    return _crud.update(Room, RoomSchema, room_id, request.get_json(silent=True), "Room")


@bp.delete("/room/<int:room_id>")
def delete_room(room_id):
    """Appointments in the room are kept without a room."""

    def unassign_appointments():
        db.session.execute(db.update(Appointment).filter_by(room_id=room_id).values(room_id=None))

    return _crud.delete_with(db.session.get(Room, room_id), "Room", room_id, unassign_appointments)
