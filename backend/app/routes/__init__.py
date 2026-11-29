from . import appointments, billings, patients, physiotherapists, reports, therapy_sessions, treatment_plans

BLUEPRINTS = [
    physiotherapists.bp,
    patients.bp,
    treatment_plans.bp,
    appointments.bp,
    therapy_sessions.bp,
    billings.bp,
    reports.bp,
]
