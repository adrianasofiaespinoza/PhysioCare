"""Access to the single clinic settings row."""

from .extensions import db
from .models import ClinicSettings


def get_settings() -> ClinicSettings:
    """Return the settings row, creating it with the defaults the first time."""
    settings = db.session.scalars(db.select(ClinicSettings)).first()
    if settings is None:
        settings = ClinicSettings()
        db.session.add(settings)
        db.session.flush()
    return settings


def working_days(settings: ClinicSettings) -> set[int]:
    return {int(day) for day in settings.working_days.split(",")}
