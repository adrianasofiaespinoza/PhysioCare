from flask import Blueprint, request

from ..extensions import db
from ..models import Billing
from ..schemas import BillingSchema
from . import _crud

bp = Blueprint("billings", __name__)


@bp.get("/billings")
def list_billings():
    return _crud.list_all(Billing, BillingSchema, "billings")


@bp.post("/billing")
def create_billing():
    return _crud.create(Billing, BillingSchema, request.get_json(silent=True))


@bp.put("/billing/<int:billing_id>")
def update_billing(billing_id):
    return _crud.update(Billing, BillingSchema, billing_id, request.get_json(silent=True), "Billing")


@bp.delete("/billing/<int:billing_id>")
def delete_billing(billing_id):
    return _crud.delete_with(db.session.get(Billing, billing_id), "Billing", billing_id)
