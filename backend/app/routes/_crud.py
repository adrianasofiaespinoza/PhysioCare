"""Helpers shared by the resource routes. Responses keep the original API format."""

from __future__ import annotations

from flask import jsonify
from marshmallow import EXCLUDE, ValidationError

from ..extensions import db


def list_all(model, schema_cls, key: str):
    return jsonify({key: schema_cls(many=True).dump(db.session.scalars(db.select(model)).all())})


def create(model, schema_cls, payload):
    try:
        data = schema_cls().load(payload or {})
    except ValidationError as error:
        return jsonify({"error": str(error.messages)}), 400

    return save_new(model(**data), schema_cls)


def save_new(instance, schema_cls):
    try:
        db.session.add(instance)
        db.session.commit()
    except Exception as error:  # noqa: BLE001 - report database errors to the client
        db.session.rollback()
        return jsonify({"error": str(error)}), 500
    return jsonify(schema_cls().dump(instance)), 201


def update(model, schema_cls, object_id: int, payload, label: str):
    """Partial update: only the fields sent are changed (values are validated and parsed)."""
    instance = db.session.get(model, object_id)
    if instance is None:
        return jsonify({"message": f"{label} not found"}), 404
    try:
        data = schema_cls().load(payload or {}, partial=True, unknown=EXCLUDE)
    except ValidationError as error:
        return jsonify({"error": str(error.messages)}), 400

    for field, value in data.items():
        setattr(instance, field, value)
    try:
        db.session.commit()
    except Exception as error:  # noqa: BLE001
        db.session.rollback()
        return jsonify({"error": str(error)}), 500
    return jsonify({"message": f"{label} updated successfully"})


def delete_with(instance, label: str, object_id: int, before_delete=None):
    """Delete ``instance`` after running ``before_delete`` (used for cascades)."""
    if instance is None:
        return jsonify({"error": f"{label} not found"}), 404
    try:
        if before_delete:
            before_delete()
        db.session.delete(instance)
        db.session.commit()
    except Exception as error:  # noqa: BLE001
        db.session.rollback()
        return jsonify({"error": str(error)}), 500
    return jsonify({"message": f"{label} {object_id} deleted successfully"}), 200
