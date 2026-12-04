"""Two small calculators for benefit paperwork:

- income:   pay before taxes and how often it comes -> the monthly figure SNAP's federal rule gives, the average month
            over a year, and, for SSI, the wages received in one calendar month.
- daycount: a date plus a number of calendar days or workdays, or the days between two dates, with weekends and
            federal holidays named.

Nothing entered is stored.
"""

import calendar
import datetime as dt
import math

from . import workdays
from .i18n import _, finish as _done, long_date as _long, rows as _rows
from .validate import InputError, _parse_date, as_mapping, number

OFTEN = ("weekly", "biweekly", "semimonthly", "monthly")
PER_YEAR = {"weekly": 52, "biweekly": 26, "semimonthly": 24, "monthly": 12}


def _money(x):
    return round(x + 1e-9, 2)


def _pick(body, field, allowed, problems, message):
    v = body.get(field)
    if not isinstance(v, str) or v not in allowed:
        problems[field] = message
        return None
    return v


def _day(v, field, problems, message, required=True):
    if v in (None, ""):
        if required:
            problems[field] = message
        return None
    try:
        d = _parse_date(v)
    except (TypeError, ValueError, OverflowError):
        problems[field] = message
        return None
    if not dt.date(1990, 1, 1) <= d <= dt.date(2100, 12, 31):
        problems[field] = _("Check the date.")
        return None
    return d


def _paydays(first, step_days, year, month):
    """Every payday in one month, for pay that comes every `step_days` days and once came on `first`."""
    start, end = dt.date(year, month, 1), dt.date(year, month, calendar.monthrange(year, month)[1])
    k = math.ceil((start - first).days / step_days)
    d, out = first + dt.timedelta(days=k * step_days), []
    while d <= end:
        out.append(d)
        d += dt.timedelta(days=step_days)
    return out


def income(raw, today=None, rules_dir=None):
    today = today or dt.date.today()
    t = _rows("income", today, rules_dir)
    body = as_mapping(raw, "pay", _("The details could not be read. Enter them again."))
    p = {}
    pay = None
    try:
        pay = number(str(body.get("pay", "")).replace(",", "").replace("$", "").strip())
        if pay <= 0 or pay > 1_000_000:
            raise ValueError
    except (TypeError, ValueError, OverflowError):
        p["pay"] = _("Enter the pay before taxes from one paycheck, like 612.50.")
        pay = None
    often = _pick(body, "often", OFTEN, p, _("Choose how often you are paid."))
    month = body.get("month") or ""
    payday = _day(body.get("payday"), "payday", p, _("Enter the date of one payday, or leave it blank."), required=False)
    year = mon = None
    if month:
        try:
            year, mon = (int(x) for x in str(month).split("-"))
            dt.date(year, mon, 1)
            if not 1990 <= year <= 2100:
                raise ValueError
        except (TypeError, ValueError, OverflowError):
            p["month"] = _("Choose a month, or leave it blank.")
    if month and often in ("weekly", "biweekly") and not payday and "month" not in p:
        p["payday"] = _("To count the paydays in a month, enter the date of one payday.")
    if p:
        raise InputError(p)

    used = [t["snap_convert"], t["snap_steady"]]
    snap_factor = {"weekly": t["snap_convert"]["weekly"], "biweekly": t["snap_convert"]["biweekly"], "semimonthly": 2, "monthly": 1}[often]
    year_total = pay * PER_YEAR[often]
    out = {
        "pay": _money(pay), "often": often,
        "snap_monthly": _money(pay * snap_factor), "snap_factor": snap_factor,
        "average_monthly": _money(year_total / 12), "year_total": _money(year_total),
        "lines": [], "month_paydays": None, "month_total": None, "month_label": None,
        "headline": _("About $%s a month") % "{:,.2f}".format(_money(pay * snap_factor)),
    }
    lines = out["lines"]
    if often in ("weekly", "biweekly"):
        lines.append(_("SNAP: $%s × %s = $%s a month. This is the federal rule's conversion; your state may use its own standard or the exact amount you expect.")
                     % ("{:,.2f}".format(pay), snap_factor, "{:,.2f}".format(out["snap_monthly"])))
    elif often == "semimonthly":
        lines.append(_("SNAP: two paychecks a month, $%s. An extra payday caused by a weekend or holiday does not change it.") % "{:,.2f}".format(out["snap_monthly"]))
    else:
        lines.append(_("SNAP: one paycheck a month, $%s. An extra payday caused by a weekend or holiday does not change it.") % "{:,.2f}".format(out["snap_monthly"]))
    lines.append(_("A year at this pay: $%s, which is $%s in an average month.") % ("{:,.2f}".format(out["year_total"]), "{:,.2f}".format(out["average_monthly"])))

    if year:
        used.append(t["ssi_month"])
        if often == "monthly":
            days = [payday] if payday and payday.year == year and payday.month == mon else None
            count = 1
        elif often == "semimonthly":
            days, count = None, 2
        else:
            days = _paydays(payday, 7 if often == "weekly" else 14, year, mon)
            count = len(days)
        label = "%s %d" % (_month_name(mon), year)
        out.update({"month_label": label, "month_total": _money(pay * count), "month_count": count,
                    "month_paydays": [d.isoformat() for d in days] if days else None,
                    "month_paydays_long": [_long(d) for d in days] if days else None})
        lines.append(_("SSI: wages count in the month you receive them. In %s that is %d paycheck(s), $%s before deductions.")
                     % (label, count, "{:,.2f}".format(out["month_total"])))
        if often in ("semimonthly", "monthly"):
            lines.append(_("If a weekend or holiday moved a payday into another month, SSI counts it in the month you got it."))
    return _done(out, used, rules_dir, _("These are estimates from one paycheck. The agency uses your real pay, and your state may convert pay its own way."))


def _month_name(m):
    return [_("January"), _("February"), _("March"), _("April"), _("May"), _("June"), _("July"), _("August"),
            _("September"), _("October"), _("November"), _("December")][m - 1]


def daycount(raw, today=None, rules_dir=None):
    today = today or dt.date.today()
    body = as_mapping(raw, "start", _("The details could not be read. Enter them again."))
    p = {}
    start = _day(body.get("start"), "start", p, _("Enter the starting date, such as the date on your letter."))
    end = _day(body.get("end"), "end", p, _("Enter the second date, or leave it blank."), required=False)
    kind = _pick(body, "kind", ("calendar", "business"), p, _("Choose calendar days or workdays."))
    days = None
    if not end:
        try:
            days = int(str(body.get("days", "")).strip())
            if not 1 <= days <= 400:
                raise ValueError
        except (TypeError, ValueError, OverflowError):
            p["days"] = _("Enter a number of days from 1 to 400, or a second date.")
    elif start and end < start:
        p["end"] = _("This is before the starting date.")
    if p:
        raise InputError(p)

    out = {"start": start.isoformat(), "start_long": _long(start), "kind": kind, "notes": []}
    if end:
        cal = (end - start).days
        work = sum(1 for i in range(1, cal + 1) if not workdays.why_closed(start + dt.timedelta(days=i)))
        out.update({"end": end.isoformat(), "end_long": _long(end), "calendar_days": cal, "workdays": work,
                    "headline": _("%d days from %s to %s") % (cal, _long(start), _long(end)) if kind == "calendar"
                    else _("%d workdays from %s to %s") % (work, _long(start), _long(end))})
        out["notes"].append(_("%d calendar days, %d workdays. Counting starts the day after the first date.") % (cal, work))
    else:
        if kind == "calendar":
            d = start + dt.timedelta(days=days)
        else:
            d, left = start, days
            while left:
                d += dt.timedelta(days=1)
                if not workdays.why_closed(d):
                    left -= 1
        closed = workdays.why_closed(d)
        out.update({"days": days, "end": d.isoformat(), "end_long": _long(d),
                    "headline": (_("%d days after %s is %s") if kind == "calendar" else _("%d workdays after %s is %s")) % (days, _long(start), _long(d))})
        out["weekday"] = [_("Monday"), _("Tuesday"), _("Wednesday"), _("Thursday"), _("Friday"), _("Saturday"), _("Sunday")][d.weekday()]
        if closed:
            nxt, _r = workdays.roll_forward(d)
            out["next_workday"] = nxt.isoformat()
            out["next_workday_long"] = _long(nxt)
            out["notes"].append(_("That day is %s. Some agencies move a deadline that falls on a weekend or holiday to the next workday, %s, and some do not. Check your letter. If you can, act by the earlier day.")
                                % (_closed(closed), _long(nxt)))
        out["notes"].append(_("Counting starts the day after %s.") % _long(start))
        if kind == "business":
            out["notes"].append(_("Workdays skip Saturdays, Sundays and federal holidays. State holidays are not skipped."))
    out["days_from_today"] = (dt.date.fromisoformat(out["end"]) - today).days
    return _done(out, [_rows("daycount", today, rules_dir)["holidays"]], rules_dir, _("This counts days. It does not know your deadline: the letter or the rule says which day to count from."))


def _closed(reason):
    if reason == "a Saturday":
        return _("a Saturday")
    if reason == "a Sunday":
        return _("a Sunday")
    return _("a federal holiday (%s)") % _(reason[len("a federal holiday ("):-1])


def guide(raw, today=None, rules_dir=None):
    """One program guide from rules/programs.json: who it is for, where to apply, what to bring, and helpers that fit."""
    from .i18n import deep
    today = today or dt.date.today()
    t = _rows("programs", today, rules_dir)
    body = as_mapping(raw, "id", _("The details could not be read. Enter them again."))
    pid = body.get("id")
    if not isinstance(pid, str) or pid not in t:
        raise InputError({"id": _("Choose a program.")})
    row = deep(t[pid])
    out = {"id": pid, "name": row["name"], "headline": row["name"], "who": row["plain"], "apply": row["apply"], "note": row.get("note"),
           "bring": row.get("bring"), "related": row.get("related", []), "more_sources": row.get("more_sources", []), "checked_on": row["checked_on"]}
    return _done(out, [t[pid]], rules_dir, _("Programs decide who qualifies. This page points to their official sites; it cannot apply for you."))
