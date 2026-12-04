"""Plain pages, one per helper, at /help/<name>, and a list of them at /help.

The tool itself lives on one page and moves between helpers with "#" addresses, which search engines
treat as a single page. These pages give each helper its own address, title and description, so people
searching for their situation can find it. Each page is built from the same words as the helper's card
on the home page (frontend/app.js), so the two never disagree, and links straight into the helper.
"""

import json
import re
from functools import lru_cache
from html import escape
from pathlib import Path

from .research import _page

FRONT = Path(__file__).resolve().parents[2] / "frontend"
SKIP = ("wic-practice",)          # a practice puzzle, not a helper for a letter
# A few words for each group, added to page titles so a search result says what the page is about.
SHORT = {"I have a letter from Social Security": "Social Security help", "I have a letter about Medicare": "Medicare help",
         "SNAP, Medicaid, housing and other programs": "SNAP, Medicaid and housing help", "No letter, or not sure": "Benefits help",
         "Any letter": "Benefits letter help", "Paperwork tools": "Benefits paperwork tool",
         "Understand: how the rules work": "Benefits rules explained"}
# Helpers reached from a link on the home page rather than a card.
LINKED = ({"slug": "notice-code", "title": "Look up the number on my letter",
           "card": "Type the form or notice number printed on your letter, such as SSA-632-BK or CMS-10003, to see what it is and which helper fits.",
           "chip": None, "group": "Any letter"},)

_WAY = re.compile(r'way\("((?:[^"\\]|\\.)*)", "((?:[^"\\]|\\.)*)", go\("([a-z0-9-]+)"\), (null|"(?:[^"\\]|\\.)*"), null, "(?:[^"\\]|\\.)*"\)')
_GROUP = re.compile(r'band\("[a-z]+", "((?:[^"\\]|\\.)*)"|h\("p", \{ class: "group", text: "((?:[^"\\]|\\.)*)" \}\)')


def _e(s):
    return escape(str(s), quote=True)


def _js(s):
    return json.loads('"%s"' % s)


@lru_cache(maxsize=1)
def load():
    """Every helper card on the home page: its name, words, time to act and group, in the order shown."""
    src = (FRONT / "app.js").read_text(encoding="utf-8")
    home = src[src.index("function home()"):src.index("var MEDICARE_QUICK")]
    groups = sorted(((m.start(), _js(m.group(1) or m.group(2))) for m in _GROUP.finditer(home)))
    related_src = src[src.index("var RELATED = {"):src.index("function related()")]
    related = {k: re.findall(r'"([a-z0-9-]+)"', v) for k, v in re.findall(r'"([a-z0-9-]+)": \[([^\]]*)\]', related_src)}
    out, seen = [], set()
    for m in _WAY.finditer(home):
        slug = m.group(3)
        if slug in SKIP or slug in seen:
            continue
        seen.add(slug)
        group = [g for pos, g in groups if pos < m.start()]
        out.append({"slug": slug, "title": _js(m.group(1)), "card": _js(m.group(2)),
                    "chip": _js(m.group(4)[1:-1]) if m.group(4) != "null" else None,
                    "group": group[-1] if group else "", "related": related.get(slug, [])})
    for extra in LINKED:
        if extra["slug"] not in seen and ('"%s"' % extra["slug"]) in src:
            out.append(dict(extra, related=related.get(extra["slug"], [])))
    return out


def page_title(h):
    return "%s: %s | Dear Deadline" % (h["title"].rstrip("?."), SHORT.get(h["group"], "Benefits help"))


def find(slug):
    return next((h for h in load() if h["slug"] == slug), None)


def _description(h):
    t = h["title"] if h["title"][-1:] in "?." else h["title"] + "."
    d = "%s %s Free, no sign-up, and it never asks for your Social Security number." % (t, h["card"])
    return d if len(d) <= 300 else d[:297].rsplit(" ", 1)[0] + "…"


def help_page(h, site):
    url = "%s/help/%s" % (site, h["slug"])
    titles = {x["slug"]: x["title"] for x in load()}
    ld = {"@context": "https://schema.org", "@type": "WebPage", "name": h["title"], "description": h["card"], "url": url,
          "isAccessibleForFree": True, "inLanguage": "en",
          "breadcrumb": {"@type": "BreadcrumbList", "itemListElement": [
              {"@type": "ListItem", "position": 1, "name": "Dear Deadline", "item": site + "/"},
              {"@type": "ListItem", "position": 2, "name": "All helpers", "item": site + "/help"},
              {"@type": "ListItem", "position": 3, "name": h["title"], "item": url}]}}
    head = '  <script type="application/ld+json">%s</script>\n' % json.dumps(ld, ensure_ascii=False).replace("</", "<\\/")
    body = [
        '      <nav class="crumbs" aria-label="Breadcrumb"><a href="/">Dear Deadline</a> › <a href="/help">All helpers</a> › %s</nav>' % _e(h["group"]),
        '      <h1 class="long">%s</h1>' % _e(h["title"]),
        '      <p class="lead">%s</p>' % _e(h["card"]),
    ]
    if h["chip"]:
        body.append('      <p class="help-chip">Time to act that this helper works with: <b>%s</b>.</p>' % _e(h["chip"]))
    body += [
        '      <p class="paper-buttons"><a class="go" href="/#%s">Start this helper</a></p>' % _e(h["slug"]),
        '      <h2>How it works</h2>',
        '      <ol><li>Answer a few short questions about your situation or your letter.</li>'
        '<li>See what applies to you, with the rules it is based on and links to the official sources.</li>'
        '<li>Print or download the result to keep, or to send with your papers.</li></ol>',
        '      <p>Free and independent. No sign-up. It never asks for your Social Security number, and nothing you enter in a helper is saved.</p>',
    ]
    rel = [r for r in h["related"] if r in titles]
    if rel:
        body.append('      <h2>Often needed next</h2>')
        body.append('      <ul>%s</ul>' % "".join('<li><a href="/help/%s">%s</a></li>' % (_e(r), _e(titles[r])) for r in rel))
    body.append('      <p class="small">Dear Deadline gives information, not legal advice. It is not a government website and does not send anything to any agency. <a href="/about">About this tool</a></p>')
    return _page(page_title(h), _description(h), url, head, "\n".join(body))


def index_page(site):
    parts = ['      <h1 class="long">All helpers</h1>',
             '      <p class="lead">Step-by-step help with letters and bills about Social Security, SSI, Medicare, SNAP, Medicaid, housing and more. Pick the one that matches your situation.</p>']
    groups = []
    for h in load():
        if h["group"] not in groups:
            groups.append(h["group"])
    for i, g in enumerate(groups):
        cards = "".join('<li><a class="way" href="/help/%s"><b>%s</b><span>%s</span>%s<i aria-hidden="true"></i></a></li>'
                        % (_e(h["slug"]), _e(h["title"]), _e(h["card"]), '<small>%s</small>' % _e(h["chip"]) if h["chip"] else "")
                        for h in load() if h["group"] == g)
        parts.append('      <section aria-labelledby="g%d"><h2 id="g%d">%s</h2><ul class="ways">%s</ul></section>' % (i, i, _e(g), cards))
    parts.append('      <p><a href="/">Go to the tool</a></p>')
    desc = "Every Dear Deadline helper: free step-by-step help with benefit letters and bills, from overpayments and appeals to Medicare, SNAP, Medicaid and housing."
    return _page("All helpers: Dear Deadline", desc, site + "/help", "", "\n".join(parts))
