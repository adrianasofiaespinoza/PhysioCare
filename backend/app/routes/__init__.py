from . import (
    appointments,
    billings,
    exercise_templates,
    patients,
    physiotherapists,
    reports,
    rooms,
    settings,
    therapy_sessions,
    treatment_plans,
    waitlist,
)

BLUEPRINTS = [
    physiotherapists.bp,
    patients.bp,
    treatment_plans.bp,
    appointments.bp,
    therapy_sessions.bp,
    billings.bp,
    reports.bp,
    rooms.bp,
    waitlist.bp,
    exercise_templates.bp,
    settings.bp,
]
