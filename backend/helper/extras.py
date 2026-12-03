"""Four helpers that cut across programs:

- codelookup: the form or notice number printed on a letter -> what it is and which helper fits.
- cliff:      "If I earn more, what happens to my SSI, SNAP, rent and SSDI?" Estimated monthly changes.
- followup:   "I sent something and nobody answered": when an answer is due, how to follow up, who can help.
- screener:   "You may also qualify for...": other programs by income and situation.

Every figure comes from a dated, sourced rule row. Answers say "may" and "about", never "you qualify".
Nothing is stored.
"""

import datetime as dt
import math
import re

from . import rules
from .fixes import _date, _money, _pick
from .i18n import _, english_date as _eng, finish as _done, long_date as _long, rows as _rows
from .validate import InputError, as_mapping



def _whole(v, field, problems, low, high, message):
    try:
        if isinstance(v, bool):
            raise ValueError
        n = int(str(v).strip())
        if n < low or n > high:
            raise ValueError
        return n
    except (TypeError, ValueError, OverflowError):
        problems[field] = message
        return None


def _dollars(x):
    x = round(x + 0.0, 2)
    if x == int(x):
        return "${:,.0f}".format(x)
    return "${:,.2f}".format(x)


# ---------------------------------------------------------------- notice code lookup

def _norm(code):
    """'ssa 632-bk', 'SSA632', 'Form SSA-L8155-U2 (06-24)' -> comparable keys, most specific first."""
    s = str(code or "").upper()
    s = re.sub(r"\(.*?\)", " ", s)                       # revision dates in brackets
    s = re.sub(r"\b(FORM|NOTICE|NO\.?|NUMBER)\b", " ", s)
    s = re.sub(r"[^A-Z0-9]+", "", s)
    return s


def _keys_for(row):
    keys = {_norm(row["id"])}
    for a in row.get("aliases", []):
        keys.add(_norm(a))
    return keys


SUFFIX = re.compile(r"(BK|U2|U5|F3|F4|NDMCP|INST)$")


def codelookup(raw, today=None, rules_dir=None):
    today = today or dt.date.today()
    t = _rows("noticecodes", today, rules_dir)
    body = as_mapping(raw, "code", _("The details could not be read. Enter them again."))
    code = body.get("code")
    if not isinstance(code, str) or not code.strip() or len(code) > 60:
        raise InputError({"code": _("Type the form or notice number, for example SSA-632 or CMS-10003.")})
    key = _norm(code)
    if len(key) < 2:
        raise InputError({"code": _("Type the form or notice number, for example SSA-632 or CMS-10003.")})
    index = {}
    for row in t.values():
        for k in _keys_for(row):
            index.setdefault(k, row)
    tries = [key, SUFFIX.sub("", key)]
    for prefix in ("SSA", "CMS", "VA", "HA"):           # "632" or "L8155" typed without the agency letters
        tries += [prefix + key, prefix + SUFFIX.sub("", key)]
    if key.startswith("VAFORM"):
        tries.append("VA" + key[6:])
    found = None
    for k in tries:
        if k in index:
            found = index[k]
            break
    if found is None:
        shown = re.sub(r"[^A-Za-z0-9 ()./-]+", "", code).strip()[:60]      # the number as typed, without stray symbols
        out = {"found": False, "code": shown, "headline": _("This number is not in the list yet"),
               "helpers": [], "known": sorted(r["id"] for r in t.values())}
        return _done(out, [], rules_dir, _("This is an estimate from the rules shown, not a decision. The agency decides."))
    out = {"found": True, "code": found["id"], "headline": found["id"], "what": found["plain"], "helpers": list(found["helpers"])}
    return _done(out, [found], rules_dir, _("A form number tells you which form or notice it is, not what your own letter decided. Read your letter for your dates."))


# ---------------------------------------------------------------- benefit cliff

def _fpg_month(row, size, percent):
    """Monthly income at a percent of the poverty guideline, rounded up to the dollar."""
    yearly = row["base"] + row["each"] * (size - 1)
    return int(math.ceil(yearly * percent / 100.0 / 12 - 1e-9))


def _ssi_countable(earned, unearned, r):
    """SSI's countable income: unearned income over the $20 general exclusion, plus half of earnings over $65
    and whatever part of the $20 the unearned income did not use."""
    left = max(0.0, r["general"] - unearned)
    return max(0.0, unearned - r["general"]) + max(0.0, earned - left - r["earned"]) * r["share"]


def cliff(raw, today=None, rules_dir=None):
    today = today or dt.date.today()
    c = _rows("cliff", today, rules_dir)
    w = _rows("work", today, rules_dir)
    fbr = _rows("ssihelp", today, rules_dir)["fbr"]
    body = as_mapping(raw, "size", _("The details could not be read. Enter them again."))
    p = {}
    size = _whole(body.get("size"), "size", p, 1, 20, _("Enter how many people live and buy food together, from 1 to 20."))
    now = _money(body.get("earn_now"), "earn_now", p, top=100_000)
    after = _money(body.get("earn_after"), "earn_after", p, top=100_000)
    state = _pick(body, "state", ("FL", "other"), p, _("Choose your state."))
    gets = body.get("gets")
    if not isinstance(gets, list) or not all(g in ("ssi", "ssdi", "snap", "housing") for g in gets):
        p["gets"] = _("Choose the benefits you get, or none.")
        gets = []
    gets = sorted(set(gets))
    other = _money(body.get("other_income"), "other_income", p, required=False, top=100_000) or 0.0
    ssi_now = ssdi = snap_now = None
    twp, blind, older = None, False, False
    if "ssi" in gets:
        ssi_now = _money(body.get("ssi_amount"), "ssi_amount", p, top=10_000)
        if ssi_now is not None and ssi_now > fbr["couple"]:
            p["ssi_amount"] = _("That is more than SSI pays (%s a month for a couple). Check the amount.") % _dollars(fbr["couple"])
    if "ssdi" in gets:
        ssdi = _money(body.get("ssdi_amount"), "ssdi_amount", p, top=20_000)
        twp = _pick(body, "twp", ("not_used", "using", "used", "unsure"), p, _("Choose where you are with the trial work period."))
        blind = body.get("blind") in (True, "yes")
    if "snap" in gets:
        snap_now = _money(body.get("snap_amount"), "snap_amount", p, top=10_000)
        older = body.get("older_or_disabled") in (True, "yes")
    if not p and now == after:
        p["earn_after"] = _("Enter a different amount from what you earn now.")
    snap_max = None
    if "snap" in gets and size is not None and snap_now is not None:
        m = c["snap_max"]
        snap_max = m["max"][str(size)] if size <= 8 else m["max"]["8"] + m["each"] * (size - 8)
        if snap_now > snap_max:
            p["snap_amount"] = _("That is more than the most SNAP pays a household of %d (%s). Check the amount.") % (size, _dollars(snap_max))
    if p:
        raise InputError(p)

    change = round(after - now, 2)
    used, lines, flags = [], [], []

    def line(lid, name, before, values, note):
        low, high = round(min(values), 2), round(max(values), 2)
        lines.append({"id": lid, "name": name, "now": before, "low": low, "high": high, "after": low if low == high else None, "note": note})

    # SSDI: no change below the substantial work level; the whole payment above it, once the trial months are used.
    ssdi_options = [ssdi] if "ssdi" in gets else [0.0]
    ssdi_note = None
    if "ssdi" in gets:
        dw = w["disability_work"]
        sga = dw["sga_blind"] if blind else dw["sga"]
        used += [dw, w["disability_twp"], w["disability_epe"]]
        ssdi_note = _("No change at this pay.")
        if after > dw["twp"] and twp in ("not_used", "using", "unsure"):
            ssdi_note = _("Each month you earn over %s counts as one of your 9 trial work months. You keep your full SSDI in those months.") % _dollars(dw["twp"])
        if after > sga and twp in ("used", "unsure"):
            ssdi_options = [ssdi, 0.0]
            ssdi_note = _("Your whole payment may stop for months over %s.") % _dollars(sga)
            flags.append({"id": "sga", "text": _("%s a month is over the %s substantial work level. Once your trial work months are used, SSDI is generally not paid for months over this level, after 3 grace months. That is the biggest drop: the whole payment of %s.") % (_dollars(after), _dollars(sga), _dollars(ssdi))})

    # Every combination of: SSDI kept or stopped; SNAP's rate of 30 cents per countable dollar, or 45 cents when a
    # shelter deduction below its limit shrinks by half of each extra dollar. For SNAP, SSI and SSDI count in full and
    # earnings at 80%, which makes 24 or 36 cents per dollar earned. Rent counts all of it at 30%.
    r_ssi = c["ssi_earned"]
    snap_rates = [c["snap_shelter"]["low"] / c["snap_earned"]["earned_share"], c["snap_shelter"]["high"] / c["snap_earned"]["earned_share"]]
    snap_flag = None
    scen = []
    for sd in ssdi_options:
        ssdi_delta = sd - (ssdi or 0.0)
        ssi_after = None
        if "ssi" in gets:
            before_c = _ssi_countable(now, other + (ssdi or 0.0), r_ssi)
            after_c = _ssi_countable(after, other + sd, r_ssi)
            if ssi_now > 0:
                # SSI never pays more than the federal amount: a couple's when the payment now is more than one person's.
                cap = fbr["couple"] if ssi_now > fbr["single"] else fbr["single"]
                ssi_after = max(0.0, min(cap, ssi_now - (after_c - before_c)))
            else:                                         # no SSI cash now: worked out from the federal amount
                ssi_after = max(0.0, fbr["single"] - after_c)
        ssi_delta = (ssi_after - ssi_now) if ssi_after is not None else 0.0
        for rate in (snap_rates if "snap" in gets else [0.0]):
            snap_after = None
            if "snap" in gets:
                countable = c["snap_earned"]["earned_share"] * change + ssi_delta + ssdi_delta
                formula = snap_now - rate * countable
                snap_after = max(0.0, min(snap_max, formula))
                if size <= 2 and (formula > 0 or state == "FL"):
                    # Eligible 1 and 2 person households get at least the minimum. In Florida, households under the
                    # 200% gross limit stay eligible whatever their net income, so the minimum applies there too.
                    snap_after = max(snap_after, c["snap_max"]["minimum"])
                if state == "FL":
                    fpg = c["fpg"]
                    gross = after + other + sd + (ssi_after or 0.0)
                    gross_limit = _fpg_month(fpg, size, c["snap_fl_gross"]["percent"])
                    report_at = _fpg_month(fpg, size, c["snap_fl_report"]["percent"])
                    if gross > gross_limit and not older:
                        snap_after = 0.0
                        if snap_flag is None or snap_flag[0] != "gross":
                            snap_flag = ("gross", gross, gross_limit)
                    elif gross > report_at and snap_flag is None:
                        snap_flag = ("report", gross, report_at)
            rent = round(c["rent_share"]["share"] * (change + ssi_delta + ssdi_delta), 2) if "housing" in gets else 0.0
            net = change + ssi_delta + ssdi_delta + ((snap_after - snap_now) if snap_after is not None else 0.0) - rent
            scen.append({"ssi": ssi_after, "ssdi": sd, "snap": snap_after, "rent": rent, "net": round(net, 2)})

    if "ssi" in gets:
        used += [r_ssi, fbr, c["ssi_timing"]]
        vals = [x["ssi"] for x in scen]
        line("ssi", "SSI", ssi_now, vals, _("About two months after the change in pay."))
        if ssi_now > 0 and min(vals) == 0:
            flags.append({"id": "ssi_ends", "text": _("At this pay your SSI cash payment may stop. Medicaid can often continue under section 1619(b).")})
        if state == "FL" and min(vals) == 0:
            t = c["ssi_1619b"]
            used.append(t)
            if after * 12 > t["threshold"]:
                flags.append({"id": "over_1619b", "text": _("%s a year is over Florida's 2026 section 1619(b) threshold of %s. Medicaid through SSI may end unless Social Security sets a higher threshold for you.") % (_dollars(after * 12), _dollars(t["threshold"]))})
    if "ssdi" in gets:
        line("ssdi", "SSDI", ssdi, ssdi_options, ssdi_note)
    if "snap" in gets:
        used += [c["snap_earned"], c["snap_shelter"], c["snap_max"]]
        note = (_("Usually at your next renewal. Florida asks you to report when income goes over 130% of the poverty level.") if state == "FL"
                else _("When the change is reported or at your next renewal."))
        if state == "FL":
            used += [c["snap_fl_gross"], c["fpg"], c["snap_fl_report"]] + ([c["snap_elderly"]] if older else [])
            if snap_flag and snap_flag[0] == "gross":
                flags.append({"id": "snap_gross", "text": _("Your household's gross income could be about %s a month, over Florida's SNAP limit of about %s for a household of %d (200%% of the poverty level). SNAP may end.") % (_dollars(snap_flag[1]), _dollars(snap_flag[2]), size)})
            elif snap_flag:
                flags.append({"id": "snap_report", "text": _("Gross income of about %s a month is over about %s, 130%% of the poverty level for a household of %d. Florida asks you to report that to DCF.") % (_dollars(snap_flag[1]), _dollars(snap_flag[2]), size)})
        line("snap", "SNAP", snap_now, [x["snap"] for x in scen], note)
    if "housing" in gets:
        used += [c["rent_share"], c["rent_timing"], c["rent_timing_ph"]]
        rents = [x["rent"] for x in scen]
        lines.append({"id": "rent", "name": _("Rent you pay"), "now": None, "low": None, "high": None, "after": None,
                      "rent_low": min(rents), "rent_high": max(rents),
                      "note": _("Usually not until your next yearly review, when the raise is from work.") if change > 0 else _("Ask your housing authority for an interim review to lower it.")})

    nets = [x["net"] for x in scen]
    out = {"size": size, "state": state, "now": now, "after": after, "change": change, "lines": lines, "flags": flags,
           "net_low": min(nets), "net_high": max(nets), "gets": gets}
    lo, hi = out["net_low"], out["net_high"]
    if change > 0 and lo >= 0:
        out["headline"] = (_("Earning %s more a month may leave you about %s better off each month") % (_dollars(change), _dollars(lo)) if lo == hi else
                           _("Earning %s more a month may leave you about %s to %s better off each month") % (_dollars(change), _dollars(lo), _dollars(hi)))
    elif change > 0:
        out["headline"] = _("Earning %s more a month may leave you worse off: in the worst case about %s a month less in all") % (_dollars(change), _dollars(-lo))
    elif hi <= 0:
        out["headline"] = (_("Earning %s less a month may leave you about %s a month worse off in all") % (_dollars(-change), _dollars(-hi)) if lo == hi else
                           _("Earning %s less a month may leave you about %s to %s a month worse off in all") % (_dollars(-change), _dollars(-hi), _dollars(-lo)))
    else:
        out["headline"] = _("Earning %s less a month: what may change") % _dollars(-change)
    return _done(out, used, rules_dir, _("This is an estimate from the rules shown, not a decision. The agency decides."))


# ---------------------------------------------------------------- no answer yet

AGENCIES = ("ssa", "medicare_plan", "medicare", "snap", "medicaid", "va", "housing", "other")
SENT = ("appeal", "hearing", "waiver", "application", "proof", "report", "other")


def _add(day, n):
    return day + dt.timedelta(days=n)


def followup(raw, today=None, rules_dir=None):
    today = today or dt.date.today()
    f = _rows("followup", today, rules_dir)
    d = _rows("diswait", today, rules_dir)
    body = as_mapping(raw, "agency", _("The details could not be read. Enter them again."))
    p = {}
    agency = _pick(body, "agency", AGENCIES, p, _("Choose who you sent it to."))
    sent = _pick(body, "sent", SENT, p, _("Choose what you sent."))
    day = _date(body.get("sent_on"), "sent_on", p, today, 3 * 365, message=_("Enter the date you sent it."))
    state = body.get("state") or "FL"
    if state not in ("FL", "other"):
        p["state"] = _("Choose your state.")
    if p:
        raise InputError(p)
    used = []
    due = None          # the date an answer is due under a rule, when one applies
    why = None
    disability = body.get("disability") in (True, "yes")
    if agency == "snap" and sent == "application":
        due, why = _add(day, f["snap_app"]["days"]), f["snap_app"]
    elif agency == "medicaid" and sent == "application":
        n = f["medicaid_app"]["days_disability"] if disability else f["medicaid_app"]["days"]
        due, why = _add(day, n), f["medicaid_app"]
    elif agency == "snap" and sent == "hearing":
        h = _rows("hearingnext", today, rules_dir)["snap_time"]
        due, why = _add(day, 60), h
    elif agency == "medicaid" and sent == "hearing":
        h = _rows("hearingnext", today, rules_dir)["medicaid_time"]
        due, why = _add(day, 90), h
    elif agency == "medicare_plan" and sent == "appeal":
        pa = _rows("planappeal", today, rules_dir)
        kind = body.get("plan_kind")
        if kind == "drug":
            due, why = _add(day, 7), pa["pd_times"]
        elif kind == "bill":
            due, why = _add(day, 60), pa["ma_times"]
        else:
            due, why = _add(day, 30), pa["ma_times"]
    if why:
        used.append(why)
    check = _add(day, 30) if due is None else _add(due, 1)
    while check <= today and due is None:
        check = _add(check, 30)
    overdue = due is not None and today > due
    who = []
    federal = agency in ("ssa", "medicare_plan", "medicare", "va", "housing")
    if agency in ("medicare_plan", "medicare"):
        who.append({"id": "mbo", "text": f["medicare_mbo"]["plain"], "source": f["medicare_mbo"]["source"]})
        who.append({"id": "ship", "text": f["ship"]["plain"], "source": f["ship"]["source"]})
        used += [f["medicare_mbo"], f["ship"]]
    if agency == "va":
        v = _rows("vadebt", today, rules_dir)["contact"]
        who.append({"id": "va", "text": v["plain"], "source": v["source"]})
        used.append(v)
    if federal:
        who.append({"id": "house", "text": d["congress"]["plain"], "source": d["find_rep"]["source"]})
        who.append({"id": "senate", "text": f["senators"]["plain"], "source": f["senators"]["source"]})
        used += [d["congress"], d["find_rep"], f["senators"]]
    if state == "FL" and agency in ("snap", "medicaid", "housing", "other"):
        who.append({"id": "fl", "text": f["fl_find"]["plain"], "source": f["fl_find"]["source"]})
        used.append(f["fl_find"])
    # The letter goes to the agency, so it is always in English.
    names = {"ssa": "Social Security", "medicare_plan": "my Medicare plan", "medicare": "Medicare", "snap": "the SNAP office",
             "medicaid": "the Medicaid office", "va": "VA", "housing": "the housing authority", "other": "the agency"}
    what = {"appeal": "an appeal", "hearing": "a hearing request", "waiver": "a waiver request", "application": "an application",
            "proof": "papers you asked for", "report": "a report of a change", "other": "a letter"}
    steps = [
        _("Call and ask whether they have it, and when they expect to decide. Write down the date, the time, and the name or ID of the person you spoke to."),
        _("If they cannot find it, send it again the same way, keep proof of sending, and say in a short note that it is a second copy."),
        _("Send the follow-up letter below, and keep a copy."),
    ]
    if who:
        steps.append(_("If there is still no answer, ask one of the offices listed below for help. Bring or send copies of what you sent and your proof."))
    letter = "\n".join([
        "Re: follow-up on %s sent on %s" % (what[sent], _eng(day)),
        "",
        "On %s I sent %s to %s." % (_eng(day), what[sent], names[agency]),
        ("A decision was due by %s." % _eng(due)) if due else "I have not received an answer.",
        "Please confirm in writing that you have it, tell me its status, and tell me when I can expect a decision.",
        "If anything is missing, please tell me exactly what, and by what date.",
        "",
        "Name:", "Case or claim number (if any):", "Phone:", "Signature and date:",
    ])
    out = {"agency": agency, "sent": sent, "sent_on": day.isoformat(), "sent_long": _long(day),
           "due": due.isoformat() if due else None, "due_long": _long(due) if due else None, "overdue": overdue,
           "check": check.isoformat(), "check_long": _long(check), "days_since": (today - day).days,
           "steps": steps, "who": who, "letter": letter}
    if due and overdue:
        out["headline"] = _("The answer was due by %s. It is late.") % _long(due)
    elif due:
        out["headline"] = _("An answer is due by %s") % _long(due)
    else:
        out["headline"] = _("No rule sets a date for this answer. Check on it by %s") % _long(check)
    return _done(out, used, rules_dir, _("Follow-up dates without a rule behind them are a practical suggestion, not a legal deadline."))


# ---------------------------------------------------------------- other programs

def screener(raw, today=None, rules_dir=None):
    today = today or dt.date.today()
    s = _rows("screener", today, rules_dir)
    msp = _rows("msp", today, rules_dir)
    body = as_mapping(raw, "size", _("The details could not be read. Enter them again."))
    p = {}
    size = _whole(body.get("size"), "size", p, 1, 20, _("Enter how many people live in your home, from 1 to 20."))
    income = _money(body.get("income"), "income", p, top=1_000_000)
    state = _pick(body, "state", ("FL", "other"), p, _("Choose your state."))
    has = body.get("has")
    if not isinstance(has, list) or not all(x in ("snap", "medicaid", "ssi", "tanf", "public_housing", "va_pension") for x in has):
        p["has"] = _("Choose the benefits anyone in your home gets, or none.")
        has = []
    who = body.get("who")
    if not isinstance(who, list) or not all(x in ("medicare", "older", "disabled", "pregnant", "child_under_5") for x in who):
        p["who"] = _("Choose who lives in your home, or none.")
        who = []
    if p:
        raise InputError(p)
    has, who = set(has), set(who)
    fpg = s["fpg"]
    pct = lambda n: _fpg_month(fpg, size, n)
    yearly = income * 12
    out = []
    used = [fpg]

    def add(pid, name, fit, why, row, link, more=None):
        out.append({"id": pid, "name": name, "fit": fit, "why": why, "plain": row["plain"], "source": row["source"], "link": link, "more": more})
        used.append(row)

    # SNAP
    if "snap" not in has:
        r = s["snap_fl"]
        if state == "FL":
            limit = pct(r["percent"])
            fit = "may" if income <= limit or "older" in who or "disabled" in who else "above"
            why = _("Your income of %s a month is at or under about %s, Florida's limit for a household of %d.") % (_dollars(income), _dollars(limit), size) if income <= limit else \
                  (_("Your income is over about %s, but with someone 60 or older or disabled, other rules apply.") % _dollars(limit) if fit == "may" else _("Your income is over about %s, Florida's usual limit for a household of %d.") % (_dollars(limit), size))
            add("snap", _("SNAP (food assistance)"), fit, why, r, s["snap_apply_fl"]["source"])
            used.append(s["snap_apply_fl"])
        else:
            limit = pct(r["percent_other"])
            fit = "may" if income <= limit else "check"
            why = _("Your income is at or under about %s, the lowest limit any state uses for a household of %d.") % (_dollars(limit), size) if fit == "may" else _("Your state's limit may be higher than 130% of the poverty level. Check with your state.")
            add("snap", _("SNAP (food assistance)"), fit, why, r, "https://www.fns.usda.gov/snap/state-directory")
    # Medicare Savings Programs and Extra Help
    if "medicare" in who:
        hh = "single" if size == 1 else "couple"
        qi = msp["qi"]["income"][hh]
        eh = msp["extra_help"]["income"][hh] / 12.0
        fit = "may" if income <= max(qi, eh) else "above"
        why = (_("Your income is at or under %s a month, a federal limit for a Medicare Savings Program or Extra Help. Savings also count.") % _dollars(max(qi, eh))) if fit == "may" else \
              _("Your income is over the federal limits, but some states count income differently.")
        if size > 2:
            why += " " + _("These limits are for one person or a married couple; other family members' income may not count.")
        add("medicare", _("Help with Medicare costs (Medicare Savings Programs and Extra Help)"), fit, why, msp["slmb"], "#medicare-costs")
    # Lifeline
    r = s["lifeline"]
    via = sorted(has & {"snap", "medicaid", "ssi", "public_housing", "va_pension"})
    limit = pct(r["percent"])
    if via:
        add("lifeline", _("Lifeline (phone or internet discount)"), "may", _("Someone in your home gets a program that qualifies."), r, "https://www.fcc.gov/lifeline-consumers")
    else:
        add("lifeline", _("Lifeline (phone or internet discount)"), "may" if income <= limit else "above",
            _("Your income is at or under about %s a month, 135%% of the poverty level for a household of %d.") % (_dollars(limit), size) if income <= limit else
            _("Your income is over about %s a month, 135%% of the poverty level for a household of %d.") % (_dollars(limit), size), r, "https://www.fcc.gov/lifeline-consumers")
    # LIHEAP
    r = s["liheap"]
    limit = pct(r["percent"])
    if has & {"snap", "ssi", "tanf"}:
        fit, why = "may", _("Someone in your home gets SNAP, SSI or TANF, which many states, including Florida, accept for LIHEAP.")
    elif income <= limit:
        fit, why = "may", _("Your income is at or under about %s a month, 150%% of the poverty level for a household of %d.") % (_dollars(limit), size)
    else:
        fit, why = "check", _("Your income is over 150% of the poverty level, but your state may use a higher limit based on state median income.")
    add("liheap", _("LIHEAP (help with energy bills)"), fit, why, r, "#utility-shutoff" if state == "FL" else "https://www.acf.gov/ocs/map/liheap-map-state-and-territory-contact-listing")
    if state == "FL":
        used.append(s["liheap_fl"])
    # WIC
    if who & {"pregnant", "child_under_5"}:
        r, auto = s["wic"], s["wic_auto"]
        limit = int(math.ceil((r["base"] + r["each"] * (size - 1)) / 12.0 - 1e-9))
        if has & {"snap", "medicaid", "tanf"}:
            fit, why = "may", _("Someone in your home gets SNAP, Medicaid or TANF.")
            used.append(auto)
        else:
            fit = "may" if income <= limit else "above"
            why = _("Your income is at or under %s a month, the WIC limit for a household of %d.") % (_dollars(limit), size) if fit == "may" else \
                  _("Your income is over %s a month, the WIC limit for a household of %d.") % (_dollars(limit), size)
        add("wic", "WIC", fit, why, r, "https://www.floridahealth.gov/programs-and-services/wic/" if state == "FL" else "https://www.fns.usda.gov/wic/wic-how-apply")
    # SSI
    if "ssi" not in has and who & {"older", "disabled"}:
        r = s["ssi_pointer"]
        fbr = _rows("ssihelp", today, rules_dir)["fbr"]["single" if size == 1 else "couple"]
        fit = "may" if income < fbr + 20 else "check"
        why = _("Your income is low enough that SSI may be possible; your own income and savings decide it.") if fit == "may" else _("SSI counts income in a special way; ask Social Security.")
        add("ssi", "SSI", fit, why, r, "https://www.ssa.gov/ssi")
    order = {"may": 0, "check": 1, "above": 2}
    out.sort(key=lambda x: order[x["fit"]])
    n = sum(1 for x in out if x["fit"] == "may")
    res = {"size": size, "income": income, "yearly": yearly, "state": state, "programs": out,
           "headline": (_("%d program may fit your household") % n if n == 1 else _("%d programs may fit your household") % n) if n else _("No program clearly fits by income, but some are worth checking")}
    return _done(res, used, rules_dir, _("This compares income only. Each program also has other rules, and the agency decides."))
