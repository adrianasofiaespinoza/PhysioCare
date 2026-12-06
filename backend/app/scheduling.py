"""Generate the appointments of a treatment plan from its frequency.

Rules:
- "N times/week" (also "N times per week", "Nx/week", "N veces por semana"): appointments
  on fixed weekdays, spread across the week (2 -> Mon/Thu, 3 -> Mon/Wed/Fri, ...).
- "weekly" / "semanal" or "1 time/week": same weekday as the plan's start date.
- "biweekly" / "every 2 weeks" / "quincenal": every 14 days from the start date.
- "daily" / "diario": Monday to Friday.
Each appointment is booked at the therapist's first free hour within the clinic's opening
hours (Settings; 09:00-18:00 by default). Dates when the clinic is closed or the therapist
has no free hour are reported as failed.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from datetime import date, time, timedelta

from .clinic import get_settings, working_days
from .extensions import db
from .models import Appointment, TreatmentPlan

# Weekdays (Monday = 0) used for each number of sessions per week.
WEEKLY_PATTERNS: dict[int, tuple[int, ...]] = {
    2: (0, 3),
    3: (0, 2, 4),
    4: (0, 1, 3, 4),
    5: (0, 1, 2, 3, 4),
    6: (0, 1, 2, 3, 4, 5),
    7: (0, 1, 2, 3, 4, 5, 6),
}

MAX_PLAN_DAYS = 366
GENERATED_STATUS = "scheduled"

_TIMES_PER_WEEK = re.compile(r"(\d+)\s*(?:x|times?|veces?)\s*(?:/|per|a la|por)?\s*(?:week|semana)")
_BIWEEKLY = re.compile(r"bi-?weekly|fortnight|every\s*(?:2|two)\s*weeks|quincenal|cada\s*(?:2|dos)\s*semanas")
_WEEKLY = re.compile(r"\bweekly\b|semanal")
_DAILY = re.compile(r"daily|diari[oa]")


@dataclass(frozen=True)
class Rule:
    """Either fixed weekdays or a fixed number of days between appointments."""

    weekdays: tuple[int, ...] | None = None
    interval_days: int | None = None


def parse_frequency(frequency: str, start: date) -> Rule | None:
    """Translate a frequency text into a scheduling rule, or None if not recognized."""
    text = (frequency or "").strip().lower()
    if not text:
        return None
    if _BIWEEKLY.search(text):
        return Rule(interval_days=14)
    match = _TIMES_PER_WEEK.search(text)
    if match:
        per_week = int(match.group(1))
        if per_week == 1:
            return Rule(weekdays=(start.weekday(),))
        return Rule(weekdays=WEEKLY_PATTERNS[per_week]) if per_week in WEEKLY_PATTERNS else None
    if _WEEKLY.search(text):
        return Rule(weekdays=(start.weekday(),))
    if _DAILY.search(text):
        return Rule(weekdays=WEEKLY_PATTERNS[5])
    return None


def plan_dates(rule: Rule, start: date, end: date) -> list[date]:
    """All dates between start and end (inclusive) that match the rule."""
    if end < start:
        return []
    end = min(end, start + timedelta(days=MAX_PLAN_DAYS))
    if rule.interval_days:
        count = (end - start).days // rule.interval_days + 1
        return [start + timedelta(days=i * rule.interval_days) for i in range(count)]
    days = (end - start).days + 1
    return [start + timedelta(days=i) for i in range(days) if (start + timedelta(days=i)).weekday() in rule.weekdays]


def _first_free_time(therapist_id: int, day: date, opening: int, closing: int) -> time | None:
    taken = {
        row.app_time
        for row in db.session.query(Appointment.app_time).filter_by(therapist_id=therapist_id, app_date=day)
    }
    for hour in range(opening, closing):
        slot = time(hour, 0)
        if slot not in taken:
            return slot
    return None


def generate_appointments(plan: TreatmentPlan) -> dict:
    """Create the plan's appointments in the current session and return a summary.

    The caller is responsible for committing the session.
    """
    rule = parse_frequency(plan.frequency, plan.start_date)
    if rule is None:
        return {
            "status": "skipped",
            "message": f"Frequency '{plan.frequency}' not recognized; no appointments generated",
            "count": 0,
            "failed": 0,
            "total_dates": 0,
        }

    settings = get_settings()
    open_days = working_days(settings)
    dates = plan_dates(rule, plan.start_date, plan.end_date)
    created = failed = 0
    for day in dates:
        slot = None
        if day.weekday() in open_days:
            slot = _first_free_time(plan.therapist_id, day, settings.opening_hour, settings.closing_hour)
        if slot is None:
            failed += 1
            continue
        db.session.add(
            Appointment(
                patient_id=plan.patient_id,
                therapist_id=plan.therapist_id,
                plan_id=plan.plan_id,
                app_date=day,
                app_time=slot,
                app_status=GENERATED_STATUS,
                notes=f"Generated from treatment plan {plan.plan_id}",
            )
        )
        db.session.flush()
        created += 1

    return {
        "status": "success" if failed == 0 else "partial",
        "message": f"Successfully generated {created} appointments",
        "count": created,
        "failed": failed,
        "total_dates": len(dates),
    }
