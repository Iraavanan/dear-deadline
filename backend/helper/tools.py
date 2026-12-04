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

from . import rules, workdays
from .fixes import _date
from .i18n import _, deep as _deep, finish as _done, long_date as _long, rows as _rows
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


def article(raw, today=None, rules_dir=None):
    """One library article. Each sentence is a rule row from another table, shown with that row's own source."""
    from .i18n import deep
    today = today or dt.date.today()
    lib = _rows("library", today, rules_dir)
    body = as_mapping(raw, "id", _("The details could not be read. Enter them again."))
    aid = body.get("id")
    if not isinstance(aid, str) or aid not in lib:
        raise InputError({"id": _("Choose an article.")})
    a = deep(lib[aid])
    tables, used, sections = {}, [], []
    for sec in a["sections"]:
        items = []
        for ref in sec["refs"]:
            table, rid = ref.split("/", 1)
            t = tables.get(table) or tables.setdefault(table, _rows(table, today, rules_dir))
            row = t[rid]
            used.append(row)
            raw_items = deep(row).get("items") if isinstance(row.get("items"), list) else []
            listed = [x[1] if isinstance(x, list) else x for x in raw_items if isinstance(x, (str, list))] or None
            items.append({"ref": ref, "plain": row["plain"], "source": row["source"], "law": row.get("law", []), "list": listed})
        sections.append({"heading": sec["heading"], "items": items})
    out = {"id": aid, "title": a["title"], "headline": a["title"], "lead": a["plain"], "sections": sections, "related": a.get("related", [])}
    return _done(out, used, rules_dir, _("This explains the rules in general. Your letter and the agency decide your case."))


def glossary(raw=None, today=None, rules_dir=None):
    """Every glossary term, in alphabetical order, each with the official page it comes from."""
    today = today or dt.date.today()
    t = _rows("glossary", today, rules_dir)
    from .i18n import by_key
    terms = sorted((dict(r, term=by_key("glossary/%s/term" % r["id"], r["term"]), plain=by_key("glossary/%s/plain" % r["id"], r["plain"])) for r in t.values()),
                   key=lambda r: r["term"].lower())
    out = {"headline": _("Glossary"), "terms": [{"id": r["id"], "term": r["term"], "plain": r["plain"], "source": r["source"], "see": r.get("see", [])} for r in terms]}
    return _done(out, terms, rules_dir, _("These are short explanations. Your letter and the agency's rules decide your case."))


CASE_ISSUES = ("ssa-overpayment", "ssa-denied", "ssa-disability-ended", "fl-snap", "fl-medicaid")


def casedates(raw, today=None, rules_dir=None):
    """The dates for a case, worked out by the same code and rule rows as the helper for that kind of letter."""
    from . import cessation, deadlines, denial, hearing
    today = today or dt.date.today()
    body = as_mapping(raw, "issue", _("The details could not be read. Enter them again."))
    p = {}
    issue = _pick(body, "issue", CASE_ISSUES, p, _("Choose what your case is about."))
    letter = _date(body.get("letter_date"), "letter_date", p, today, 730, message=_("Enter the date printed on the letter."))
    arrived = _date(body.get("arrived"), "arrived", p, today, 730, required=False, message=_("Enter the day the letter reached you, or leave it blank."))
    action = body.get("action") or "denied"
    if issue in ("fl-snap", "fl-medicaid") and action not in hearing.ACTIONS:
        p["action"] = _("Choose what the letter does.")
    if letter and arrived and arrived < letter:
        p["arrived"] = _("This is before the date on the letter.")
    if p:
        raise InputError(p)
    items, notes, used = [], [], []

    def add(label, day, note, rule, source):
        d = dt.date.fromisoformat(day) if isinstance(day, str) else day
        label, note, rule = _(label), _case_note(note), _deep(rule)
        items.append({"label": label, "date": d.isoformat(), "date_long": _long(d), "days_left": (d - today).days, "passed": d < today,
                      "note": note, "rule": rule, "source": source})

    if issue == "ssa-overpayment":
        for it in deadlines.compute(letter, today, rules_dir, arrived=arrived)["items"]:
            add(it["label"], it["date"], it.get("note"), it.get("rule"), it.get("source"))
        used.append(_rows("deadlines", today, rules_dir)["appeal"])
    elif issue == "ssa-denied":
        t = rules.rows_as_of("denial", today, rules_dir)
        for it in denial._dates(letter, today, t, arrived)["items"]:
            add(it["label"], it["date"], it.get("note"), it.get("rule"), it.get("source"))
        used.append(_rows("denial", today, rules_dir)["appeal"])
    elif issue == "ssa-disability-ended":
        t = rules.rows_as_of("cessation", today, rules_dir)
        for it in cessation.compute_dates(letter, today, t, arrived=arrived)["items"]:
            add(it["label"], it["date"], it.get("note"), it.get("rule"), it.get("source"))
        used.append(_rows("cessation", today, rules_dir)["appeal"])
    else:
        r = hearing.run({"program": "snap" if issue == "fl-snap" else "medicaid", "action": action, "state": "FL", "notice_date": letter.isoformat()}, today, rules_dir)
        for it in r["dates"]:
            src = (it.get("sources") or [{}])[0]
            add(it["label"], it["date"], it.get("note"), src.get("plain"), src.get("source"))
        notes += [_(n) for n in r.get("notes", [])]
        used.append(_rows("hearing", today, rules_dir)["fl_deadline"])
    items.sort(key=lambda x: x["date"])
    out = {"issue": issue, "headline": _("Dates for your case"), "items": items, "notes": notes}
    return _done(out, used, rules_dir, _("These dates come from the rules for this kind of letter. If your letter gives a different date, use the letter."))


def _case_note(note):
    """The helpers' date notes, in Spanish when the answer is in Spanish. Two of them carry a date inside."""
    import re
    from .i18n import DAYS, DIAS, MESES, MONTHS, es
    if not note or not es():
        return note
    m = re.fullmatch(r"Do not aim for this date\. Use it only if the earlier date has passed\. Day 65 is (\w+) (\d+), an? (\w+), so the period runs to the next workday\.", note)
    if m:
        return ("No apunte a esta fecha. Úsela solo si la fecha anterior ya pasó. El día 65 es el %s de %s, %s, así que el plazo pasa al siguiente día hábil."
                % (m.group(2), MESES[MONTHS.index(m.group(1))], DIAS[DAYS.index(m.group(3))]))
    m = re.fullmatch(r"Counted from the day you say the letter arrived, (\w+) (\d+), (\d{4})\. Social Security assumes 5 days unless you show otherwise, so keep the envelope and anything else that shows when it came\.", note)
    if m:
        return ("Contado desde el día en que usted dice que llegó la carta, el %s de %s de %s. El Seguro Social supone 5 días a menos que usted muestre otra cosa, así que guarde el sobre y todo lo que muestre cuándo llegó."
                % (m.group(2), MESES[MONTHS.index(m.group(1))], m.group(3)))
    return _(note)
