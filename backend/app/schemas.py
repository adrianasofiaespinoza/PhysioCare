"""Marshmallow schemas: validate incoming JSON and serialize models."""

from marshmallow import ValidationError, fields, validate, validates_schema
from marshmallow_sqlalchemy import SQLAlchemyAutoSchema

from .models import (
    Appointment,
    Billing,
    ClinicSettings,
    ExerciseTemplate,
    Patient,
    Physiotherapist,
    PlanMilestone,
    PlanTask,
    Room,
    SessionExercise,
    SessionMeasurement,
    TemplateExercise,
    TherapySession,
    TreatmentPlan,
    WaitlistEntry,
)

PRIORITIES = ("high", "medium", "low")
BODY_AREAS = ("neck", "shoulder", "upper_back", "lower_back", "elbow", "wrist", "hip", "knee", "ankle")
PLAN_STATUSES = ("Active", "Paused", "Completed", "Cancelled")
COUNTED_STATUSES = ("completed",)


class PhysiotherapistSchema(SQLAlchemyAutoSchema):
    class Meta:
        model = Physiotherapist

    therapist_id = fields.Integer(dump_only=True)
    first_name = fields.String(required=True)
    last_name = fields.String(required=True)
    specialization = fields.String(required=True)
    phone_number = fields.String(required=True)
    email = fields.String(required=True)
    hire_date = fields.Date(required=True)
    license_no = fields.String(required=True)
    active = fields.Boolean(required=True)
    gender = fields.String(allow_none=True, validate=validate.OneOf(("F", "M", "O")))


class PatientSchema(SQLAlchemyAutoSchema):
    class Meta:
        model = Patient

    patient_id = fields.Integer(dump_only=True)
    first_name = fields.String(required=True)
    last_name = fields.String(required=True)
    birth_date = fields.Date(required=True)
    gender = fields.String(required=True)
    phone_number = fields.String(required=True)
    email = fields.String(required=True)
    address = fields.String(required=True)
    registered_on = fields.Date()


class PlanMilestoneSchema(SQLAlchemyAutoSchema):
    class Meta:
        model = PlanMilestone
        exclude = ("position",)

    milestone_id = fields.Integer(dump_only=True)
    title = fields.String(required=True, validate=validate.Length(min=1, max=60))
    start_week = fields.Integer(required=True, validate=validate.Range(min=1, max=104))
    end_week = fields.Integer(required=True, validate=validate.Range(min=1, max=104))

    @validates_schema
    def weeks_in_order(self, data, **_kwargs):
        if data.get("end_week", 0) < data.get("start_week", 0):
            raise ValidationError("end_week must be on or after start_week", "end_week")


class PlanTaskSchema(SQLAlchemyAutoSchema):
    class Meta:
        model = PlanTask
        exclude = ("position",)

    task_id = fields.Integer(dump_only=True)
    text = fields.String(required=True, validate=validate.Length(min=1, max=120))
    done = fields.Boolean(load_default=False)


class TreatmentPlanSchema(SQLAlchemyAutoSchema):
    class Meta:
        model = TreatmentPlan

    plan_id = fields.Integer(dump_only=True)
    patient_id = fields.Integer(required=True)
    therapist_id = fields.Integer(required=True)
    diagnosis = fields.String(required=True)
    start_date = fields.Date(required=True)
    end_date = fields.Date(required=True)
    frequency = fields.String(required=True)
    plan_status = fields.String(required=True, validate=validate.OneOf(PLAN_STATUSES))
    phase = fields.String(load_default=None, allow_none=True, validate=validate.Length(max=40))
    goal = fields.String(load_default=None, allow_none=True, validate=validate.Length(max=120))
    body_area = fields.String(load_default=None, allow_none=True, validate=validate.OneOf(BODY_AREAS))
    milestones = fields.List(fields.Nested(PlanMilestoneSchema), load_default=list)
    tasks = fields.List(fields.Nested(PlanTaskSchema), load_default=list)
    completed_sessions = fields.Method("get_completed_sessions", dump_only=True)
    total_sessions = fields.Method("get_total_sessions", dump_only=True)
    next_appointment = fields.Method("get_next_appointment", dump_only=True)

    def get_completed_sessions(self, plan) -> int:
        return sum(1 for a in plan.appointments if a.app_status.lower() in COUNTED_STATUSES)

    def get_total_sessions(self, plan) -> int:
        return sum(1 for a in plan.appointments if a.app_status.lower() != "cancelled")

    def get_next_appointment(self, plan):
        upcoming = sorted((a.app_date, a.app_time) for a in plan.appointments if a.app_status.lower() == "scheduled")
        if not upcoming:
            return None
        day, at = upcoming[0]
        return {"date": day.isoformat(), "time": at.isoformat()}


class AppointmentSchema(SQLAlchemyAutoSchema):
    class Meta:
        model = Appointment

    appointment_id = fields.Integer(dump_only=True)
    patient_id = fields.Integer(required=True)
    therapist_id = fields.Integer(required=True)
    plan_id = fields.Integer(load_default=None, allow_none=True)
    room_id = fields.Integer(load_default=None, allow_none=True)
    app_date = fields.Date(required=True)
    app_time = fields.Time(required=True)
    app_status = fields.String(required=True)
    notes = fields.String(required=True)


class SessionMeasurementSchema(SQLAlchemyAutoSchema):
    class Meta:
        model = SessionMeasurement
        exclude = ("position",)

    measurement_id = fields.Integer(dump_only=True)
    movement = fields.String(required=True, validate=validate.Length(min=1, max=60))
    degrees = fields.Integer(required=True, validate=validate.Range(min=0, max=360))


class SessionExerciseSchema(SQLAlchemyAutoSchema):
    class Meta:
        model = SessionExercise
        exclude = ("position",)

    exercise_id = fields.Integer(dump_only=True)
    name = fields.String(required=True, validate=validate.Length(min=1, max=80))
    sets = fields.Integer(required=True, validate=validate.Range(min=1, max=20))
    reps = fields.String(required=True, validate=validate.Length(min=1, max=20))
    done = fields.Boolean(load_default=True)


class TherapySessionSchema(SQLAlchemyAutoSchema):
    class Meta:
        model = TherapySession

    session_id = fields.Integer(dump_only=True)
    appointment_id = fields.Integer(required=True)
    session_date = fields.Date(required=True)
    techniques = fields.String(required=True)
    pain_level = fields.Integer(required=True, validate=validate.Range(min=0, max=10))
    progress_notes = fields.String(required=True)
    pain_before = fields.Integer(load_default=None, allow_none=True, validate=validate.Range(min=0, max=10))
    duration_min = fields.Integer(load_default=None, allow_none=True, validate=validate.Range(min=1, max=480))
    measurements = fields.List(fields.Nested(SessionMeasurementSchema), load_default=list)
    exercises = fields.List(fields.Nested(SessionExerciseSchema), load_default=list)


class BillingSchema(SQLAlchemyAutoSchema):
    class Meta:
        model = Billing

    billing_id = fields.Integer(dump_only=True)
    appointment_id = fields.Integer(required=True)
    amount = fields.Decimal(required=True, as_string=True)
    payment_date = fields.Date(required=True)
    method = fields.String(required=True)
    payment_status = fields.String(required=True)
    notes = fields.String(required=True)
    concept = fields.String(load_default=None, allow_none=True, validate=validate.Length(max=120))
    due_date = fields.Date(load_default=None, allow_none=True)
    invoice_number = fields.Method("get_invoice_number", dump_only=True)

    def get_invoice_number(self, billing) -> str:
        return f"INV-{billing.billing_id:06d}"


class RoomSchema(SQLAlchemyAutoSchema):
    class Meta:
        model = Room

    room_id = fields.Integer(dump_only=True)
    name = fields.String(required=True, validate=validate.Length(min=1, max=40))
    active = fields.Boolean(load_default=True)


class WaitlistEntrySchema(SQLAlchemyAutoSchema):
    class Meta:
        model = WaitlistEntry

    entry_id = fields.Integer(dump_only=True)
    patient_id = fields.Integer(required=True)
    reason = fields.String(required=True, validate=validate.Length(min=1, max=120))
    priority = fields.String(required=True, validate=validate.OneOf(PRIORITIES))
    created_on = fields.Date(load_default=None)


class TemplateExerciseSchema(SQLAlchemyAutoSchema):
    class Meta:
        model = TemplateExercise
        exclude = ("position",)

    exercise_id = fields.Integer(dump_only=True)
    name = fields.String(required=True, validate=validate.Length(min=1, max=80))
    sets = fields.Integer(required=True, validate=validate.Range(min=1, max=20))
    reps = fields.String(required=True, validate=validate.Length(min=1, max=20))


class ExerciseTemplateSchema(SQLAlchemyAutoSchema):
    class Meta:
        model = ExerciseTemplate

    template_id = fields.Integer(dump_only=True)
    name = fields.String(required=True, validate=validate.Length(min=1, max=60))
    description = fields.String(load_default="", validate=validate.Length(max=255))
    exercises = fields.List(fields.Nested(TemplateExerciseSchema), load_default=list)


def _working_days(value: str) -> None:
    days = value.split(",") if value else []
    if not days or any(d not in "0123456" or len(d) != 1 for d in days) or len(set(days)) != len(days):
        raise ValidationError("Use weekday numbers from 0 (Monday) to 6 (Sunday), separated by commas.")


class ClinicSettingsSchema(SQLAlchemyAutoSchema):
    class Meta:
        model = ClinicSettings
        exclude = ("settings_id",)

    clinic_name = fields.String(validate=validate.Length(min=1, max=60))
    specialty = fields.String(validate=validate.Length(max=60))
    tax_id = fields.String(validate=validate.Length(max=20))
    currency = fields.String(validate=validate.Length(equal=3))
    description = fields.String(validate=validate.Length(max=250))
    address = fields.String(validate=validate.Length(max=80))
    city = fields.String(validate=validate.Length(max=40))
    phone = fields.String(validate=validate.Length(max=20))
    email = fields.String(validate=validate.Length(max=60))
    opening_hour = fields.Integer(validate=validate.Range(min=0, max=23))
    closing_hour = fields.Integer(validate=validate.Range(min=1, max=24))
    working_days = fields.String(validate=_working_days)
    user_name = fields.String(validate=validate.Length(min=1, max=60))
    user_role = fields.String(validate=validate.Length(max=40))
    user_avatar = fields.String(validate=validate.Length(max=40))

    @validates_schema
    def hours_in_order(self, data, **_kwargs):
        opening, closing = data.get("opening_hour"), data.get("closing_hour")
        if opening is not None and closing is not None and closing <= opening:
            raise ValidationError("closing_hour must be after opening_hour", "closing_hour")
