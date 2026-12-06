"""Database models. Table and column names match the original MySQL schema."""

from datetime import date

from .extensions import db


class Physiotherapist(db.Model):
    __tablename__ = "physiotherapists"

    therapist_id = db.Column(db.Integer, primary_key=True)
    first_name = db.Column(db.String(25), nullable=False)
    last_name = db.Column(db.String(20), nullable=False)
    specialization = db.Column(db.String(45), nullable=False)
    phone_number = db.Column(db.String(11), nullable=False)
    email = db.Column(db.String(30), nullable=False)
    hire_date = db.Column(db.Date, nullable=False)
    license_no = db.Column(db.String(20), nullable=False)
    active = db.Column(db.Boolean, nullable=False)
    gender = db.Column(db.String(1), nullable=True)  # F, M or O; optional, used for the avatar

    appointments = db.relationship("Appointment", backref="physiotherapist", lazy=True)
    treatment_plans = db.relationship("TreatmentPlan", backref="physiotherapist", lazy=True)


class Patient(db.Model):
    __tablename__ = "patients"

    patient_id = db.Column(db.Integer, primary_key=True)
    first_name = db.Column(db.String(25), nullable=False)
    last_name = db.Column(db.String(20), nullable=False)
    birth_date = db.Column(db.Date, nullable=False)
    gender = db.Column(db.String(1), nullable=False)
    phone_number = db.Column(db.String(11), nullable=False)
    email = db.Column(db.String(30), nullable=False)
    address = db.Column(db.String(40), nullable=False)
    registered_on = db.Column(db.Date, nullable=True, default=date.today)

    appointments = db.relationship("Appointment", backref="patient", lazy=True)
    treatment_plans = db.relationship("TreatmentPlan", backref="patient", lazy=True)


class TreatmentPlan(db.Model):
    __tablename__ = "treatment_plans"

    plan_id = db.Column(db.Integer, primary_key=True)
    patient_id = db.Column(db.Integer, db.ForeignKey("patients.patient_id"), nullable=False)
    therapist_id = db.Column(db.Integer, db.ForeignKey("physiotherapists.therapist_id"), nullable=False)
    diagnosis = db.Column(db.String(255), nullable=False)
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=False)
    frequency = db.Column(db.String(30), nullable=False)
    plan_status = db.Column(db.String(20), nullable=False)
    phase = db.Column(db.String(40), nullable=True)
    goal = db.Column(db.String(120), nullable=True)
    body_area = db.Column(db.String(20), nullable=True)  # one of schemas.BODY_AREAS, drawn on the body map

    appointments = db.relationship("Appointment", backref="treatment_plan", lazy=True)
    milestones = db.relationship(
        "PlanMilestone", cascade="all, delete-orphan", order_by="PlanMilestone.position", lazy=True
    )
    tasks = db.relationship("PlanTask", cascade="all, delete-orphan", order_by="PlanTask.position", lazy=True)


class PlanMilestone(db.Model):
    """A stage of a treatment plan, from one week of the plan to another (weeks start at 1)."""

    __tablename__ = "plan_milestones"

    milestone_id = db.Column(db.Integer, primary_key=True)
    plan_id = db.Column(db.Integer, db.ForeignKey("treatment_plans.plan_id"), nullable=False)
    position = db.Column(db.Integer, nullable=False, default=0)
    title = db.Column(db.String(60), nullable=False)
    start_week = db.Column(db.SmallInteger, nullable=False)
    end_week = db.Column(db.SmallInteger, nullable=False)


class PlanTask(db.Model):
    """A home task of a treatment plan that can be checked off."""

    __tablename__ = "plan_tasks"

    task_id = db.Column(db.Integer, primary_key=True)
    plan_id = db.Column(db.Integer, db.ForeignKey("treatment_plans.plan_id"), nullable=False)
    position = db.Column(db.Integer, nullable=False, default=0)
    text = db.Column(db.String(120), nullable=False)
    done = db.Column(db.Boolean, nullable=False, default=False)


class Appointment(db.Model):
    __tablename__ = "appointments"

    appointment_id = db.Column(db.Integer, primary_key=True)
    patient_id = db.Column(db.Integer, db.ForeignKey("patients.patient_id"), nullable=False)
    therapist_id = db.Column(db.Integer, db.ForeignKey("physiotherapists.therapist_id"), nullable=False)
    plan_id = db.Column(db.Integer, db.ForeignKey("treatment_plans.plan_id"), nullable=True)
    room_id = db.Column(db.Integer, db.ForeignKey("rooms.room_id"), nullable=True)
    app_date = db.Column(db.Date, nullable=False)
    app_time = db.Column(db.Time, nullable=False)
    app_status = db.Column(db.String(20), nullable=False)
    notes = db.Column(db.String(255), nullable=False)

    therapy_sessions = db.relationship("TherapySession", backref="appointment", lazy=True, uselist=False)
    billing = db.relationship("Billing", backref="appointment", lazy=True)


class TherapySession(db.Model):
    __tablename__ = "therapy_sessions"

    session_id = db.Column(db.Integer, primary_key=True)
    appointment_id = db.Column(db.Integer, db.ForeignKey("appointments.appointment_id"), nullable=False)
    session_date = db.Column(db.Date, nullable=False)
    techniques = db.Column(db.String(255), nullable=False)
    pain_level = db.Column(db.SmallInteger, nullable=False)
    progress_notes = db.Column(db.String(255), nullable=False)
    pain_before = db.Column(db.SmallInteger, nullable=True)
    duration_min = db.Column(db.SmallInteger, nullable=True)

    measurements = db.relationship(
        "SessionMeasurement",
        backref="session",
        lazy=True,
        cascade="all, delete-orphan",
        order_by="SessionMeasurement.position",
    )
    exercises = db.relationship(
        "SessionExercise",
        backref="session",
        lazy=True,
        cascade="all, delete-orphan",
        order_by="SessionExercise.position",
    )


class Billing(db.Model):
    __tablename__ = "billings"

    billing_id = db.Column(db.Integer, primary_key=True)
    appointment_id = db.Column(db.Integer, db.ForeignKey("appointments.appointment_id"), nullable=False)
    amount = db.Column(db.Numeric(10, 2), nullable=False)
    payment_date = db.Column(db.Date, nullable=False)
    method = db.Column(db.String(20), nullable=False)
    payment_status = db.Column(db.String(20), nullable=False)
    notes = db.Column(db.String(255), nullable=False)
    concept = db.Column(db.String(120), nullable=True)
    due_date = db.Column(db.Date, nullable=True)


class Room(db.Model):
    """A treatment room of the clinic; appointments can be assigned to one."""

    __tablename__ = "rooms"

    room_id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(40), nullable=False, unique=True)
    active = db.Column(db.Boolean, nullable=False, default=True)


class WaitlistEntry(db.Model):
    """A patient waiting for a free slot, with the reason and a priority."""

    __tablename__ = "waitlist"

    entry_id = db.Column(db.Integer, primary_key=True)
    patient_id = db.Column(db.Integer, db.ForeignKey("patients.patient_id"), nullable=False)
    reason = db.Column(db.String(120), nullable=False)
    priority = db.Column(db.String(10), nullable=False)
    created_on = db.Column(db.Date, nullable=False)

    patient = db.relationship("Patient")


class ExerciseTemplate(db.Model):
    """A reusable list of exercises (for example "Knee strengthening")."""

    __tablename__ = "exercise_templates"

    template_id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(60), nullable=False)
    description = db.Column(db.String(255), nullable=False, default="")

    exercises = db.relationship(
        "TemplateExercise",
        backref="template",
        lazy=True,
        cascade="all, delete-orphan",
        order_by="TemplateExercise.position",
    )


class TemplateExercise(db.Model):
    __tablename__ = "template_exercises"

    exercise_id = db.Column(db.Integer, primary_key=True)
    template_id = db.Column(db.Integer, db.ForeignKey("exercise_templates.template_id"), nullable=False)
    position = db.Column(db.Integer, nullable=False, default=0)
    name = db.Column(db.String(80), nullable=False)
    sets = db.Column(db.SmallInteger, nullable=False)
    reps = db.Column(db.String(20), nullable=False)


class SessionMeasurement(db.Model):
    """Range of motion measured in a session, e.g. knee flexion = 115 degrees."""

    __tablename__ = "session_measurements"

    measurement_id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey("therapy_sessions.session_id"), nullable=False)
    position = db.Column(db.Integer, nullable=False, default=0)
    movement = db.Column(db.String(60), nullable=False)
    degrees = db.Column(db.SmallInteger, nullable=False)


class SessionExercise(db.Model):
    """An exercise prescribed in a session and whether the patient completed it."""

    __tablename__ = "session_exercises"

    exercise_id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey("therapy_sessions.session_id"), nullable=False)
    position = db.Column(db.Integer, nullable=False, default=0)
    name = db.Column(db.String(80), nullable=False)
    sets = db.Column(db.SmallInteger, nullable=False)
    reps = db.Column(db.String(20), nullable=False)
    done = db.Column(db.Boolean, nullable=False, default=True)


class ClinicSettings(db.Model):
    """Single row with the clinic profile and opening hours (used by the scheduler)."""

    __tablename__ = "clinic_settings"

    settings_id = db.Column(db.Integer, primary_key=True)
    clinic_name = db.Column(db.String(60), nullable=False, default="PhysioCare")
    specialty = db.Column(db.String(60), nullable=False, default="Physiotherapy")
    tax_id = db.Column(db.String(20), nullable=False, default="")
    currency = db.Column(db.String(3), nullable=False, default="USD")
    description = db.Column(db.String(250), nullable=False, default="")
    address = db.Column(db.String(80), nullable=False, default="")
    city = db.Column(db.String(40), nullable=False, default="")
    phone = db.Column(db.String(20), nullable=False, default="")
    email = db.Column(db.String(60), nullable=False, default="")
    opening_hour = db.Column(db.SmallInteger, nullable=False, default=9)
    closing_hour = db.Column(db.SmallInteger, nullable=False, default=18)
    working_days = db.Column(db.String(13), nullable=False, default="0,1,2,3,4")
    # Profile of the person using the app, shown in the top bar. There are no user accounts:
    # user_avatar is only the seed of the generated illustrated avatar.
    user_name = db.Column(db.String(60), nullable=False, default="Team")
    user_role = db.Column(db.String(40), nullable=False, default="Front desk")
    user_avatar = db.Column(db.String(40), nullable=False, default="")
