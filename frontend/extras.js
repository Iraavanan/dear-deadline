/* Four helpers that work across programs: look up a form number, "if I earn more", "nobody answered",
   and "other programs I may qualify for". Nothing is saved. */
(function () {
  "use strict";
  if (typeof window === "undefined" || !window.UI || !window.Modules || !window.Modules.fixes) return;
  var U = window.UI, h = U.h, K = window.Modules.fixes.kit;
  var flow = K.flow, tail = K.tail, plain = K.plain, input = K.input, val = K.val, steps = K.steps;
  var STATE = [["FL", "Florida"], ["other", "Another state"]];
  /* The helpers a form number can point to, by their address on this site. */
  var TITLES = {
    "overpayment": "It says I was paid too much", "withholding": "They're taking too much from my check", "decision-appeal": "My claim was denied, or I disagree",
    "disability-ended": "My disability has ended", "disability-wait": "My disability case is taking too long", "disability-review": "Social Security sent me a disability review form",
    "medicare-irmaa": "My Medicare premium is higher because of my income", "helper-permission": "Can someone talk to the agency for me?", "after-death": "Someone who got benefits died",
    "earnings-record": "Is a year missing from my earnings record?", "work-check": "I work while getting benefits", "work-restart": "My benefits stopped after I went back to work",
    "ssi-help": "My SSI went down because of help I get", "fairness-act": "I have a public pension. Did my Social Security change?", "medicare-costs": "Could a program pay my Medicare costs?",
    "amount-changed": "My benefit amount changed", "report-change": "Something in my life changed", "plan-appeal": "My Medicare plan refused care or a drug",
    "medicare-letter": "A Medicare notice, bill or denial", "partb-late": "I missed signing up for Medicare Part B", "va-debt": "I got a VA debt letter"
  };
  function whole(n) { n = Number(n); return "$" + n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function range(lo, hi) { return lo === hi ? whole(lo) : whole(lo) + " to " + whole(hi); }
  function table(head, rows) {
    return h("table", { class: "plain" }, h("tr", {}, head.map(function (x) { return h("th", { scope: "col", text: x }); })),
      rows.map(function (r) { return h("tr", {}, r.map(function (c, i) { return h("td", i ? { class: "num", text: c } : { text: c }); })); }));
  }
  function helperLinks(ids) {
    return h("ul", { class: "ways" }, ids.filter(function (k) { return TITLES[k]; }).map(function (k) {
      return U.way(TITLES[k], "Open this helper.", function () { location.hash = k; });
    }));
  }

  /* ---------------------------------------------------------------- form or notice number */
  var code = flow({
    module: "notice-code", api: "/api/notice-code", button: "Look it up",
    title: "Look up the number on my letter",
    lead: "Most letters and forms from Social Security, Medicare and VA have a form or notice number, often in a bottom corner: for example SSA-632-BK, SSA-L8155-U2 or CMS-10003. Type it to see what it is and which helper fits.",
    draw: function (s, p) {
      return [U.field("code", "Form or notice number", "Letters and numbers are enough. You can leave out the dashes.", input("text", s.code, { autocomplete: "off", spellcheck: "false", maxlength: "60" }), p)];
    },
    read: function () { return { code: val("code") }; },
    example: function () { return { code: "SSA-632-BK" }; }, exampleText: "Try SSA-632-BK",
    show: function (r, s, back) {
      U.count("notice-code", "kit");
      if (!r.found) {
        U.show(h("h1", { class: "long", text: r.headline }),
          h("p", { class: "lead", text: "\"" + r.code + "\" is not one of the numbers this site knows yet. Search the helpers with a word from the letter's title instead." }),
          h("p", { class: "small", text: "Numbers this site knows: " + r.known.join(", ") + "." }),
          U.row(U.go("Search the helpers", U.home), U.quiet("Try another number", back)));
        return;
      }
      U.show(h("h1", { class: "long", text: r.headline }),
        h("p", { class: "lead", text: r.what }),
        h("h2", { text: "Helpers that fit" }), helperLinks(r.helpers),
        h("p", { class: "small", text: r.disclaimer }),
        h("h2", { text: "Where this comes from" }), U.sources(r.rules),
        U.row(U.quiet("Look up another number", back), U.quiet("Back", U.home)));
    }
  });

  /* ---------------------------------------------------------------- if I earn more */
  var GETS = [["ssi", "SSI"], ["ssdi", "Social Security disability (SSDI)"], ["snap", "SNAP (food assistance)"], ["housing", "A housing voucher or public housing with income-based rent"]];
  var TWP = [["not_used", "I have not used any trial work months"], ["using", "I have used some of the 9"], ["used", "I have used all 9 trial work months"], ["unsure", "I'm not sure"]];
  var cliff = flow({
    module: "earn-more", api: "/api/earn-more", button: "Show what may change",
    title: "If I earn more, what happens to my benefits?",
    lead: "A raise or more hours can lower SSI, SNAP and rent, and above one level can stop SSDI. See the estimated change to each, and what you may keep, before you decide.",
    draw: function (s, p) {
      var gets = s.gets || [];
      return [
        U.field("earn_now", "What you earn now each month, before taxes", "Enter 0 if you are not working.", input("money", s.earn_now), p),
        U.field("earn_after", "What you would earn each month after the change", null, input("money", s.earn_after), p),
        U.field("size", "People in your household", "Everyone who lives with you and buys and makes food with you.", input("number", s.size || "1", { min: "1", max: "20", inputmode: "numeric" }), p),
        U.choice("state", "Where do you live?", STATE, s.state || "FL", p),
        U.ticks("gets", "Which of these do you get?", GETS, gets, p, "Tick all that apply. Leave all blank if none."),
        h("div", { class: "extra-fields" },
          U.field("ssi_amount", "SSI you get now each month", "Only if you get SSI. Enter 0 if your SSI is stopped.", input("money", s.ssi_amount), p),
          U.field("ssdi_amount", "SSDI you get now each month", "Only if you get SSDI. The amount before Medicare is taken out.", input("money", s.ssdi_amount), p),
          U.choice("twp", "SSDI trial work period", TWP, s.twp, p, "Only if you get SSDI. Your letters from Social Security say which months counted."),
          U.choice("blind", "Do you get SSDI because of blindness?", [["no", "No"], ["yes", "Yes"]], s.blind || "no", p),
          U.field("snap_amount", "SNAP you get now each month", "Only if you get SNAP.", input("money", s.snap_amount), p),
          U.choice("older_or_disabled", "Is anyone in your SNAP household 60 or older, or disabled?", [["no", "No"], ["yes", "Yes"]], s.older_or_disabled || "no", p),
          U.field("other_income", "Other income each month", "Optional: a pension, child support or other money you get that is not pay. Leave out SSI and SSDI.", input("money", s.other_income), p))];
    },
    read: function () {
      return { earn_now: val("earn_now"), earn_after: val("earn_after"), size: val("size"), state: U.picked("state"), gets: U.ticked("gets"),
        ssi_amount: val("ssi_amount"), ssdi_amount: val("ssdi_amount"), twp: U.picked("twp"), blind: U.picked("blind"),
        snap_amount: val("snap_amount"), older_or_disabled: U.picked("older_or_disabled"), other_income: val("other_income") };
    },
    example: function () { return { earn_now: "0", earn_after: "800", size: "1", state: "FL", gets: ["ssi", "snap"], ssi_amount: "994", snap_amount: "306", other_income: "" }; },
    show: function (r, s, back) {
      U.count("earn-more", "kit");
      var rows = [["Pay", whole(r.now), whole(r.after)]];
      r.lines.forEach(function (l) {
        if (l.id === "rent") rows.push(["Rent you pay", "", (r.change > 0 ? "up about " : "down about ") + range(Math.abs(l.rent_low), Math.abs(l.rent_high))]);
        else rows.push([l.name, whole(l.now), range(l.low, l.high)]);
      });
      U.show(h("h1", { class: "long", text: r.headline }),
        h("p", { class: "lead", text: "Each month, after the change, compared with now. A range means it depends on things this check does not ask, such as your shelter costs or whether your trial work months are used." }),
        table(["", "Now", "After the change"], rows),
        h("p", {}, h("b", { text: "In all: " + (r.net_low < 0 && r.net_high <= 0 ? "about " + range(-r.net_high, -r.net_low) + " a month less" :
          r.net_low < 0 ? "between " + whole(-r.net_low) + " a month less and " + whole(r.net_high) + " a month more" : "about " + range(r.net_low, r.net_high) + " a month more") })),
        r.flags.length ? [h("h2", { text: "Limits to watch" }), h("ul", {}, r.flags.map(function (f) { return h("li", { text: f.text }); }))] : null,
        h("h2", { text: "When each change happens" }),
        h("ul", {}, r.lines.map(function (l) { return h("li", {}, h("b", { text: l.name + ": " }), l.note); })),
        h("h2", { text: "Before you decide" }),
        steps(["Tell each agency about the new pay as its rules require. Not reporting can lead to an overpayment.",
          "Ask about work incentives that keep more of your benefits, such as SSI's student earned income exclusion or expenses for things you need because of a disability.",
          "Free benefits counseling for people on SSI or SSDI: the Ticket to Work Help Line, 1-866-968-7842 (TTY 1-866-833-2967)."]),
        tail(r, "if-i-earn-more.txt", function (r) {
          return plain(r, [["EACH MONTH", rows.map(function (x) { return x[0] + ": now " + (x[1] || "-") + ", after " + x[2]; })],
            ["LIMITS TO WATCH", r.flags.map(function (f) { return f.text; })], ["WHEN", r.lines.map(function (l) { return l.name + ": " + l.note; })]]);
        }, [U.quiet("I work while getting benefits", function () { location.hash = "work-check"; }), U.quiet("Change my figures", back)]));
    }
  });

  /* ---------------------------------------------------------------- nobody answered */
  var AGENCY = [["ssa", "Social Security"], ["medicare_plan", "My Medicare Advantage or drug plan"], ["medicare", "Medicare (1-800-MEDICARE)"],
    ["snap", "The SNAP office"], ["medicaid", "The Medicaid office"], ["va", "VA"], ["housing", "A housing authority"], ["other", "Another agency"]];
  var SENT = [["appeal", "An appeal"], ["hearing", "A request for a hearing"], ["waiver", "A waiver request"], ["application", "An application"],
    ["proof", "Papers they asked for"], ["report", "A report of a change"], ["other", "Something else"]];
  var followup = flow({
    module: "no-answer", api: "/api/no-answer", button: "Show me what to do",
    title: "I sent something and nobody answered",
    lead: "Some answers are due by a date set in the rules; others are not. See when yours was due, how to follow up, a letter to send, and who can step in when there is still no answer.",
    draw: function (s, p) {
      return [U.choice("agency", "Who did you send it to?", AGENCY, s.agency, p),
        U.choice("sent", "What did you send?", SENT, s.sent, p),
        U.field("sent_on", "Date you sent it", null, input("date", s.sent_on), p),
        U.choice("plan_kind", "If it was a Medicare plan appeal, what was it about?", [["care", "Care or a service I have not had yet"], ["bill", "A bill for care I already had"], ["drug", "A drug"]], s.plan_kind, p),
        U.choice("disability", "If it was a Medicaid application, was it based on a disability?", [["no", "No"], ["yes", "Yes"]], s.disability || "no", p),
        U.choice("state", "Where do you live?", STATE, s.state || "FL", p)];
    },
    read: function () { return { agency: U.picked("agency"), sent: U.picked("sent"), sent_on: val("sent_on"), plan_kind: U.picked("plan_kind"), disability: U.picked("disability"), state: U.picked("state") }; },
    example: function () { return { agency: "snap", sent: "application", sent_on: new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10), state: "FL", disability: "no" }; },
    show: function (r, s, back) {
      U.count("no-answer", "kit");
      U.show(h("h1", { class: "long", text: r.headline }),
        table(["", "Date"], [["Sent", r.sent_long], r.due_long ? ["Answer due by", r.due_long] : ["Check on it by", r.check_long], ["Days since you sent it", String(r.days_since)]]),
        r.overdue ? h("p", { class: "lead", text: "The date in the rules has passed. Say so when you call and in your letter." }) : null,
        h("h2", { text: "What to do" }), steps(r.steps),
        U.draftBox("Follow-up letter", r.letter, "follow-up-letter.txt"),
        r.who.length ? [h("h2", { text: "Who can help when there is still no answer" }),
          h("ul", {}, r.who.map(function (w) { return h("li", {}, w.text + " ", U.link(w.source, "More")); }))] : null,
        tail(r, "no-answer.txt", function (r) { return plain(r, [["DATES", "Sent " + r.sent_long + (r.due_long ? "; due by " + r.due_long : "; check by " + r.check_long)], ["WHAT TO DO", r.steps], ["LETTER", r.letter], ["WHO CAN HELP", r.who.map(function (w) { return w.text + " " + w.source; })]]); },
          [U.quiet("Keep a record of what I sent", function () { location.hash = "filed"; }), U.quiet("Change my answers", back)]));
    }
  });

  /* ---------------------------------------------------------------- other programs */
  var HAS = [["snap", "SNAP"], ["medicaid", "Medicaid"], ["ssi", "SSI"], ["tanf", "TANF (cash assistance)"], ["public_housing", "Public housing"], ["va_pension", "VA pension"]];
  var WHO = [["medicare", "Someone with Medicare"], ["older", "Someone 65 or older"], ["disabled", "Someone with a disability"], ["pregnant", "Someone pregnant or who just had a baby"], ["child_under_5", "A child under 5"]];
  var FIT = { may: "May fit", check: "Worth checking", above: "Income above the limit" };
  var screener = flow({
    module: "other-programs", api: "/api/other-programs", button: "Show programs",
    title: "Other help I may qualify for",
    lead: "Many households that get one benefit qualify for others and never apply. Compare your income with the limits for food, phone, energy and Medicare help.",
    draw: function (s, p) {
      return [U.field("size", "People in your home", null, input("number", s.size || "1", { min: "1", max: "20", inputmode: "numeric" }), p),
        U.field("income", "Your household's income each month, before taxes", "Pay, Social Security, SSI, pensions and child support for everyone in the home.", input("money", s.income), p),
        U.choice("state", "Where do you live?", STATE, s.state || "FL", p),
        U.ticks("has", "Does anyone in your home already get any of these?", HAS, s.has || [], p, "Tick all that apply."),
        U.ticks("who", "Does your home include any of these?", WHO, s.who || [], p, "Tick all that apply.")];
    },
    read: function () { return { size: val("size"), income: val("income"), state: U.picked("state"), has: U.ticked("has"), who: U.ticked("who") }; },
    example: function () { return { size: "3", income: "2500", state: "FL", has: [], who: ["child_under_5"] }; },
    show: function (r, s, back) {
      U.count("other-programs", "kit");
      U.show(h("h1", { class: "long", text: r.headline }),
        h("p", { class: "lead", text: "By income only. Each program has other rules too, and only the agency can decide." }),
        r.programs.map(function (x) {
          return h("section", { class: "program fit-" + x.fit },
            h("h2", { text: x.name }), h("p", {}, h("b", { text: FIT[x.fit] + ". " }), x.why), h("p", { class: "small", text: x.plain }),
            h("p", {}, x.link.charAt(0) === "#" ? h("a", { href: x.link, text: "Open the helper on this site" }) : U.link(x.link, "How to apply")));
        }),
        tail(r, "other-programs.txt", function (r) { return plain(r, [["PROGRAMS", r.programs.map(function (x) { return x.name + ": " + FIT[x.fit] + ". " + x.why + " " + (x.link.charAt(0) === "#" ? "" : x.link); })]]); },
          [U.quiet("Change my answers", back)]));
    }
  });

  window.Modules.extras = { code: code, cliff: cliff, followup: followup, screener: screener };
})();
