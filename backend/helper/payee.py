"""Two Social Security helpers for everyday paperwork:

- proof: "I need proof of my benefits." The benefit verification letter (or the SSA-1099 for taxes):
         the ways to get it, how long a mailed one takes, and who can get it for someone else.
- payee: "Someone manages my benefits" or "I manage someone's benefits." A representative payee's
         notice and appeal dates, misuse, getting your own payments back, naming a payee in advance,
         and a payee's reports, changes to report, pay and saved funds.

Each answer comes from dated, sourced rule rows and says "may", never "you qualify". Nothing is stored.
"""

import datetime as dt

from . import rules, workdays
from .fixes import _date
from .i18n import _, finish as _done, long_date as _long, rows as _rows
from .validate import InputError, _parse_date, as_mapping

WHO = ("self", "payee", "other")
NEED = ("income", "medicare", "applied", "never", "tax")
PROGRAMS = ("ss", "ssi", "both", "none")
FOR_BENEFICIARY = ("notice", "own", "change", "misuse", "money", "plan")
FOR_PAYEE = ("report", "changes", "stop", "died", "pay_self", "backpay")
CALL = "1-800-772-1213"


def _pick(body, field, allowed, problems, message):
    v = body.get(field)
    if not isinstance(v, str) or v not in allowed:
        problems[field] = message
        return None
    return v


def _ahead(v, field, problems, today, days, message):
    """An optional date from today up to `days` ahead."""
    if v in (None, ""):
        return None
    try:
        d = _parse_date(v)
    except (TypeError, ValueError, OverflowError):
        problems[field] = message
        return None
    if d < today or d > today + dt.timedelta(days=days):
        problems[field] = _("Check the date.")
    return d


def _business_days(start, n):
    """The day `n` business days after `start`: weekends and federal holidays are skipped."""
    d, left = start, n
    while left > 0:
        d += dt.timedelta(days=1)
        if not workdays.why_closed(d):
            left -= 1
    return d


def _way(key, title, text, source):
    return {"id": key, "title": title, "text": text, "source": source}


# ---------------------------------------------------------------- proof of benefits

def proof(raw, today=None, rules_dir=None):
    today = today or dt.date.today()
    t = _rows("proof", today, rules_dir)
    body = as_mapping(raw, "need", _("The details could not be read. Enter them again."))
    p = {}
    who = _pick(body, "who", WHO, p, _("Choose whose proof it is."))
    need = _pick(body, "need", NEED, p, _("Choose what you need to prove."))
    program = _pick(body, "program", PROGRAMS, p, _("Choose what you get from Social Security."))
    need_by = _ahead(body.get("need_by"), "need_by", p, today, 366, _("Enter the date you need it by, or leave it blank."))
    if need == "tax" and program == "none":
        p["program"] = _("A tax form is only for benefits you were paid. Choose what you get.")
    if p:
        raise InputError(p)

    used, ways, notes, steps, links = [], [], [], [], []
    mail_by = None
    if need == "tax":
        if program == "ssi":
            headline = _("SSI is not taxed, so there is no tax form for it")
            used.append(t["tax_ssi"])
            notes.append(t["tax_ssi"]["plain"])
            steps.append(_("If a tax preparer or an agency asks for proof of your SSI, ask for a benefit verification letter instead. Choose \"Proof of my benefits\" in this helper."))
        else:
            headline = _("Get the SSA-1099 tax form")
            used.append(t["tax"])
            ways.append(_way("online", _("Online, right away"), _("Sign in to my Social Security and download the form."), t["tax"]["source"]))
            ways.append(_way("phone", _("By phone, any time"), _("Call %s and say \"ten ninety-nine\" when asked how Social Security can help.") % CALL, t["tax"]["source"]))
            notes.append(t["tax"]["plain"])
            if program == "both":
                used.append(t["tax_ssi"])
                notes.append(_("The form covers your Social Security benefits only. SSI is not taxed and is not on it."))
        if who == "other" and program != "ssi":
            notes.append(_("The form is in the name of the person who gets the benefits. They can download it in their own my Social Security account."))
        if who == "payee" and program != "ssi":
            steps.append(_("As payee, call %s and ask how to get the form for the person you are payee for.") % CALL)
    else:
        used += [t["what"], t["uses"]]
        if who == "other":
            headline = _("Only the person, or their representative payee, can get this letter")
            used.append(t["other_person"])
            notes.append(t["other_person"]["plain"])
            steps += [_("The person can get their own letter online with my Social Security, or by calling %s.") % CALL,
                      _("If you help the person with their paperwork, see which form lets you speak to Social Security for them: open \"Can someone talk to the agency for me?\".")]
            links.append("helper-permission")
        else:
            headline = _("Get a benefit verification letter today") if need != "never" else _("Get a letter showing you have never received benefits")
            ways.append(_way("online", _("Online, right away"), t["online"]["plain"], t["online"]["source"]))
            used.append(t["online"])
            if who == "payee":
                ways[0]["text"] = t["payee"]["plain"]
                used.append(t["payee"])
            if need != "never":
                ways.append(_way("phone", _("Automated phone line, any time"), t["phone"]["plain"], t["phone"]["source"]))
                used.append(t["phone"])
            ways.append(_way("agent", _("Talk to someone"), t["agents"]["plain"], t["agents"]["source"]))
            used.append(t["agents"])
            if need != "never":
                mail_by = _business_days(today, t["mail"]["business_days"])
                ways.append(_way("mail", _("By mail"), t["mail"]["plain"], t["mail"]["source"]))
                used += [t["mail"], t["address"]]
                notes.append(t["address"]["plain"])
            if need == "medicare":
                notes.append(_("The same letter shows Medicare coverage. When you get it online, check that Medicare is on it before you send it."))
            if need == "applied":
                notes.append(_("The letter can show that an application is pending. The mailed letter is only for people who get benefits or have an application pending."))
            steps.append(_("Get it online if you can: it is the fastest way, and you can print or save it right away."))
            if mail_by:
                steps.append(_("If you ask for it by mail today, it should be mailed by %s. Allow more days for the mail to arrive.") % _long(mail_by))
    late = bool(need_by and mail_by and need_by <= mail_by)
    if late:
        steps.insert(0, _("You need it by %s, which is before a mailed letter would be sent. Get it online, or ask at your local Social Security office.") % _long(need_by))
    if need_by and not mail_by and need != "tax":
        steps.append(_("You need it by %s. Ask now, so there is time to fix anything that is wrong.") % _long(need_by))
    out = {"who": who, "need": need, "program": program, "headline": headline, "ways": ways, "notes": notes, "steps": steps,
           "mail_by": mail_by.isoformat() if mail_by else None, "mail_by_long": _long(mail_by) if mail_by else None,
           "need_by": need_by.isoformat() if need_by else None, "need_by_long": _long(need_by) if need_by else None, "too_late_for_mail": late, "links": links}
    return _done(out, used, rules_dir, _("This shows the ways Social Security lists. It cannot get the letter for you, and nothing you enter is sent to Social Security."))


# ---------------------------------------------------------------- representative payee

def _date_row(key, label, day, today, note=None):
    return {"id": key, "label": label, "note": note, "date": day.isoformat(), "date_long": _long(day),
            "days_left": (day - today).days, "passed": day < today}


def _program_law(row, program):
    which = {"ss": "t2", "ssi": "ssi"}.get(program)
    return rules.law_for(row.get("law"), which)


def payee(raw, today=None, rules_dir=None):
    today = today or dt.date.today()
    t = _rows("payee", today, rules_dir)
    body = as_mapping(raw, "topic", _("The details could not be read. Enter them again."))
    p = {}
    topic = _pick(body, "topic", FOR_BENEFICIARY + FOR_PAYEE, p, _("Choose what you need help with."))
    role = "beneficiary" if topic in FOR_BENEFICIARY else "payee"
    program = _pick(body, "program", ("ss", "ssi", "both"), p, _("Choose Social Security, SSI or both."))
    letter = arrived = None
    if role == "beneficiary" and topic == "notice":
        letter = _date(body.get("letter_date"), "letter_date", p, today, 3650, message=_("Enter the date printed on the letter."))
        arrived = _date(body.get("arrived"), "arrived", p, today, 3650, required=False, message=_("Enter the day the letter reached you, or leave it blank."))
        if letter and arrived and arrived < letter:
            p["arrived"] = _("This is before the date on the letter.")
    if p:
        raise InputError(p)

    used, steps, facts, dates, laws = [], [], [], [], []
    links = []
    ssi = program in ("ssi", "both")

    if role == "beneficiary" and topic == "notice":
        d = _rows("denial", today, rules_dir)
        presumed = letter + dt.timedelta(days=d["mail_presumption"]["days"])
        received = arrived if arrived and arrived > presumed else presumed
        appeal_by, moved = workdays.roll_forward(received + dt.timedelta(days=d["appeal"]["days"]))
        reached = arrived or presumed
        hold_by = reached + dt.timedelta(days=t["ten_days"]["days"])
        hold_note = _("10 days after the letter reached you.") if arrived else _("10 days after the letter reached you. This uses the day 5 days after the date on the letter; if it reached you earlier, count from that day.")
        dates.append(_date_row("hold", _("Object or appeal by this day so the payee is not appointed while Social Security decides"), hold_by, today, hold_note))
        dates.append(_date_row("appeal", _("Last day to appeal (Form SSA-561)"), appeal_by, today,
                               _("60 days after the letter is taken to have reached you, moved to the next workday.") if moved else _("60 days after the letter is taken to have reached you.")))
        used += [t["notice"], t["ten_days"], t["appealable"], t["disagree"], d["appeal"], d["mail_presumption"], d["weekend"], t["choose"]]
        laws = _program_law(t["notice"], program) + _program_law(t["appealable"], program)
        if today > appeal_by:
            headline = _("The 60 days to appeal passed on %s. You can still ask") % _long(appeal_by)
            steps += [d["late"]["plain"], _("Open \"I missed my appeal deadline\" for a statement of good cause.")]
            used.append(d["late"])
            links.append("late-appeal")
        elif today > hold_by:
            headline = _("You can still appeal until %s") % _long(appeal_by)
            steps.append(_("The 10 days have passed, so the payee may be appointed while your appeal is decided. You can still appeal."))
        else:
            headline = _("Object by %s to stop the change while Social Security decides") % _long(hold_by)
            steps.append(_("Call %s or go to your local Social Security office by %s. Say you object to having a payee, or to the payee named, and that you want to appeal.") % (CALL, _long(hold_by)))
        if today <= appeal_by:
            steps += [_("Ask for reconsideration on Form SSA-561 by %s. Say whether you disagree that you need a payee, with the payee chosen, or both, and why.") % _long(appeal_by),
                      _("Ask to see the evidence Social Security used, and send anything that shows you can manage your money, such as a doctor's statement."),
                      _("If there is someone you would rather have as your payee, give their name.")]
        steps.append(_("Keep a copy of everything you send and write down the date, and the name of anyone you speak to."))
        facts = [t["notice"]["plain"], t["ten_days"]["plain"], t["investigate"]["plain"], t["not_payee"]["plain"]]
        used += [t["investigate"], t["not_payee"]]
    elif role == "beneficiary" and topic == "own":
        headline = _("Ask to get your own payments again")
        used += [t["own"], t["own_review"], t["disagree"]]
        facts = [t["own"]["plain"], t["own_review"]["plain"]]
        steps = [_("Gather proof that you can manage your money now: a doctor's statement that your condition has changed and that you can handle your money, an official copy of a court order, or other evidence."),
                 _("Call %s or visit your local Social Security office. Say you want to be paid directly, and give them the proof.") % CALL,
                 _("If you got a letter about your payee in the last 60 days, you can also appeal it. Open this helper again and choose \"I got a letter saying someone will manage my benefits\".")]
    elif role == "beneficiary" and topic == "change":
        headline = _("Ask for a different payee")
        used += [t["choose"], t["disagree"], t["misuse"]]
        facts = [t["choose"]["plain"], t["disagree"]["plain"]]
        steps = [_("Call %s or visit your local Social Security office. Say you want a different payee and why.") % CALL,
                 _("If someone you trust is willing to be your payee, give their name. They will need to apply."),
                 _("If you think your payee is taking or misusing your money, say so. Social Security investigates every report of misuse.")]
    elif role == "beneficiary" and topic == "misuse":
        headline = _("Tell Social Security right away")
        used += [t["misuse"], t["duties_bene"]]
        facts = [t["misuse"]["plain"], t["duties_bene"]["plain"]]
        steps = [_("Call %s or visit your local Social Security office. Say you think your payee is misusing your benefits.") % CALL,
                 _("Write down what you know: the months, the amounts you think are missing, and bills that were not paid. Keep copies of any papers."),
                 _("Social Security sends you a letter with what it found. If you disagree with its decision, you can appeal.")]
    elif role == "beneficiary" and topic == "money":
        headline = _("Ask your payee how your money is used")
        used += [t["money"], t["duties_bene"], t["misuse"]]
        facts = [t["money"]["plain"], t["duties_bene"]["plain"]]
        steps = [_("Ask your payee to show you how much you get each month and what it is spent on."),
                 _("Talk about how to use any money left after your needs are paid."),
                 _("If you think your payee is misusing your money, tell Social Security right away at %s.") % CALL]
    elif role == "beneficiary" and topic == "plan":
        headline = _("Choose who could be your payee, before you ever need one")
        used += [t["advance"], t["advance_notice"], t["not_payee"]]
        facts = [t["advance"]["plain"], t["advance_notice"]["plain"], t["not_payee"]["plain"]]
        steps = [_("Ask up to three people you trust whether they would be willing."),
                 _("Have their names and phone numbers ready, and how each is related to you if you want to give it."),
                 _("Sign in to my Social Security, or call %s (TTY 1-800-325-0778), to name them.") % CALL]
    elif topic == "report":
        headline = _("Your yearly Representative Payee Report")
        used += [t["report_who"], t["records"], t["report_online"], t["report_two"], t["report_lost"]]
        facts = [t["report_who"]["plain"], t["records"]["plain"], t["report_two"]["plain"]]
        steps = [_("Have the paper report you got in the mail, and your records of what you received and how you spent or saved it."),
                 t["report_online"]["plain"],
                 t["report_lost"]["plain"]]
    elif topic == "changes":
        headline = _("What a payee must report, as soon as possible")
        used.append(t["events"])
        facts = [t["events"]["plain"]]
        if ssi:
            used.append(t["events_ssi"])
            facts.append(t["events_ssi"]["plain"])
        steps = [_("Report by calling %s or contacting your local Social Security office.") % CALL,
                 _("Write down the date you reported, and the name of the person you spoke to.")]
        links.append("report-change")
    elif topic == "stop":
        headline = _("Tell Social Security you will stop being payee")
        used += [t["stop"], t["cannot"]]
        facts = [t["stop"]["plain"]]
        steps = [_("Call %s or contact your local Social Security office right away.") % CALL,
                 _("Return the person's saved money, with interest and any cash you hold for them, to Social Security. Do not give it to the person or a new payee yourself."),
                 _("Keep your records and a copy of what you return.")]
    elif topic == "died":
        headline = _("After the death of the person you are payee for")
        used += [t["died_saved"], t["events"]]
        facts = [t["died_saved"]["plain"]]
        steps = [_("Report the death to Social Security at %s, unless the funeral home has already done it.") % CALL,
                 _("Some payments that arrive after the death may have to be returned. Open \"Someone who got benefits died\" to see which ones."),
                 _("Give the money you saved for the person, with interest, to the legal representative of their estate.")]
        links.append("after-death")
    elif topic == "pay_self":
        headline = _("A family member or friend cannot charge a fee as payee")
        used += [t["no_fee"], t["out_of_pocket"], t["cannot"]]
        facts = [t["no_fee"]["plain"], t["out_of_pocket"]["plain"], t["cannot"]["plain"]]
        steps = [_("Keep a receipt or note for each cost you pay yourself back for."),
                 _("Ask your local Social Security office before using the person's money for anything you are not sure about.")]
    else:  # backpay
        headline = _("Using a large past-due payment")
        used += [t["lump"], t["use"]]
        facts = [t["lump"]["plain"], t["use"]["plain"]]
        steps = [_("Pay for the person's current needs first."),
                 _("Write down each thing you buy and keep receipts.")]
        if ssi:
            s = _rows("ssilimit", today, rules_dir)
            used += [s["limit"], s["retro"], t["dedicated"]]
            facts += [s["limit"]["plain"], s["retro"]["plain"], t["dedicated"]["plain"]]
            steps.append(_("For SSI, Social Security's guidance is to spend the past-due payment within %d months after the month it arrives, so the person's countable savings stay under $%s ($%s for a couple).")
                         % (s["retro"]["months"], "{:,}".format(s["limit"]["single"]), "{:,}".format(s["limit"]["couple"])))
            links.append("ssi-limit")

    out = {"role": role, "topic": topic, "program": program, "headline": headline, "facts": facts, "steps": steps,
           "dates": dates, "law": laws, "links": links}
    if letter:
        out.update({"letter_date": letter.isoformat(), "letter_long": _long(letter)})
    return _done(out, used, rules_dir, _("This lists the rules Social Security publishes. Social Security decides who needs a payee and who it will be."))
