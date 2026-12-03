"""Counting page visits on the server, for every page load: people, search engine crawlers, link previews and other
automated visits alike.

What is kept, as a number per day: the kind of page and where the visit came from (a search engine, a social site,
an ad link's tag, or the name of another website). No address, no browser details, nothing a person typed.
"""

import re
from urllib.parse import parse_qs

PAGES = {"/": "home", "/es": "spanish", "/es/app": "spanish-tool", "/about": "about", "/open": "open", "/helpers": "helpers",
         "/stats": "stats", "/embed": "embed"}

_SOURCES = [
    (re.compile(r"(^|\.)google\.((com?\.)?[a-z]{2,3})$"), "google"), (re.compile(r"(^|\.)bing\.com$"), "bing"),
    (re.compile(r"(^|\.)duckduckgo\.com$"), "duckduckgo"), (re.compile(r"(^|\.)yahoo\.((com?\.)?[a-z]{2,3})$"), "yahoo"),
    (re.compile(r"(^|\.)(facebook\.com|fb\.com|fb\.me)$"), "facebook"), (re.compile(r"(^|\.)instagram\.com$"), "instagram"),
    (re.compile(r"(^|\.)(t\.co|x\.com|twitter\.com)$"), "x"), (re.compile(r"(^|\.)reddit\.com$"), "reddit"),
    (re.compile(r"(^|\.)(linkedin\.com|lnkd\.in)$"), "linkedin"), (re.compile(r"(^|\.)(youtube\.com|youtu\.be)$"), "youtube"),
    (re.compile(r"(^|\.)tiktok\.com$"), "tiktok"), (re.compile(r"(^|\.)(whatsapp\.com|wa\.me)$"), "whatsapp"),
    (re.compile(r"(^|\.)nextdoor\.com$"), "nextdoor"),
]
_MAIL = re.compile(r"^(mail\.google\.com|outlook\.live\.com|outlook\.office\.com|outlook\.office365\.com|mail\.yahoo\.com|mail\.aol\.com)$")
_NAMED = {"google": "google", "bing": "bing", "facebook": "facebook", "fb": "facebook", "instagram": "instagram", "ig": "instagram",
          "x": "x", "twitter": "x", "reddit": "reddit", "linkedin": "linkedin", "youtube": "youtube", "tiktok": "tiktok",
          "whatsapp": "whatsapp", "nextdoor": "nextdoor", "email": "email", "newsletter": "email"}
def page_kind(path):
    """The kind of page for a path, or None when the path is not a page of this site."""
    path = (path or "/").rstrip("/") or "/"
    if path in PAGES:
        return PAGES[path]
    if path == "/help" or path.startswith("/help/") or path.startswith("/es/ayuda/"):
        return "help-page"
    if path == "/research" or path.startswith("/research/"):
        return "research"
    return None


def _host(url):
    m = re.match(r"^https?://([^/?#:]+)", url or "", re.I)
    return m.group(1).lower().removeprefix("www.") if m else ""


def tag(s):
    s = re.sub(r"[^a-z0-9._-]+", "-", str(s or "").lower())
    return re.sub(r"^[^a-z0-9]+", "", s)[:40].rstrip("-")


def classify(referer, own_host, query):
    """Where a visit came from: the linking page's site, and the link's own utm_source / utm_campaign or ref tag."""
    host, own = _host(referer), (own_host or "").lower().split(":")[0].removeprefix("www.")
    q = parse_qs(query or "", keep_blank_values=False)
    utm_source = tag((q.get("utm_source") or q.get("ref") or [""])[0])
    utm_campaign = tag((q.get("utm_campaign") or [""])[0])
    campaign = tag(utm_source + ("-" + utm_campaign if utm_campaign else "")) if utm_source else ""
    source, site = "direct", ""
    if host and host == own:
        source = "internal"
    elif host:
        source = "email" if _MAIL.match(host) else next((name for rx, name in _SOURCES if rx.search(host)), "other-site")
        if source == "other-site":
            site = host
    if source in ("direct", "other-site") and utm_source in _NAMED:
        source, site = _NAMED[utm_source], ""
    return {"source": source, "campaign": campaign or None, "site": site or None}
