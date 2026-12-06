"""Delete the records that depend on appointments before deleting their owners."""

from ..extensions import db
from ..models import (
    Appointment,
    Billing,
    PlanMilestone,
    PlanTask,
    SessionExercise,
    SessionMeasurement,
    TherapySession,
    TreatmentPlan,
    WaitlistEntry,
)


def delete_appointment_children(appointment_ids: list[int]) -> None:
    if not appointment_ids:
        return
    db.session.execute(db.delete(Billing).where(Billing.appointment_id.in_(appointment_ids)))
    session_ids = db.select(TherapySession.session_id).where(TherapySession.appointment_id.in_(appointment_ids))
    for child in (SessionMeasurement, SessionExercise):
        db.session.execute(db.delete(child).where(child.session_id.in_(session_ids)))
    db.session.execute(db.delete(TherapySession).where(TherapySession.appointment_id.in_(appointment_ids)))


def delete_appointments_and_plans(**owner) -> None:
    """Delete appointments (with sessions and billings) and plans of a patient or therapist."""
    ids = list(db.session.scalars(db.select(Appointment.appointment_id).filter_by(**owner)))
    delete_appointment_children(ids)
    db.session.execute(db.delete(Appointment).filter_by(**owner))
    plan_ids = db.select(TreatmentPlan.plan_id).filter_by(**owner)
    for child in (PlanMilestone, PlanTask):
        db.session.execute(db.delete(child).where(child.plan_id.in_(plan_ids)))
    db.session.execute(db.delete(TreatmentPlan).filter_by(**owner))


def delete_patient_records(patient_id: int) -> None:
    delete_appointments_and_plans(patient_id=patient_id)
    db.session.execute(db.delete(WaitlistEntry).filter_by(patient_id=patient_id))
