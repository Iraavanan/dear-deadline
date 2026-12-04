"""Anonymous use counter.

Counts how many times each part of the tool is opened, reaches the dates
screen, and produces a kit, and how many people arrive after the appeal date
has passed. It keeps a number per day and nothing else: no address, no
browser details, no answers. Anyone can read the totals at /api/stats.

Where the numbers live:
- If DATABASE_URL is set (a PostgreSQL address), in one small table there.
- Otherwise in one small JSON file. Set HELPER_COUNT_FILE to choose where it
  lives, or to "off" to switch counting off.
"""

import datetime as dt
import fcntl
import json
import os
import re
from pathlib import Path

MODULES = ("overpayment", "disability-ended", "work-check", "decision-appeal", "is-it-real", "report-change", "find-letter", "check-amount", "filed-log", "embed", "medicare-bill", "work-rules", "missed-interview", "renewal", "rent-check", "benefit-hearing", "utility", "wic-practice", "helper-board", "notice-check", "ssi-limit", "plan-appeal", "disability-wait", "medicare-costs", "stolen-snap", "locked-out", "ssa-call", "withholding", "paperwork", "asked-again", "helper-permission", "hearing-prep", "hearing-decision", "medicaid-ending", "late-appeal", "payment-missing", "benefit-offset", "medicare-irmaa", "after-death", "work-restart", "ssi-help", "amount-changed", "community", "snap-overpayment", "va-debt", "disability-review", "ra-overpayment", "voucher-ending", "estate-recovery", "partb-late", "fairness-act", "benefit-math", "notice-code", "earn-more", "no-answer", "other-programs", "proof-of-benefits", "payee",
           "black-out", "photos-to-pdf", "shrink-file", "monthly-income", "payee-log", "cover-sheet", "day-counter", "my-benefits", "program-guide", "library", "glossary", "my-case")
EVENTS = ("start", "dates", "kit", "saved")   # saved: the kit was printed or downloaded

# Page visits. Every page load by a browser counts as one visit, repeat visits included.
# Only the kind of page and where the visit came from are kept, as numbers per day.
PAGES = ("home", "spanish", "spanish-tool", "about", "open", "helpers", "research", "help-page", "stats", "embed", "other")
SOURCES = ("direct", "internal", "google", "bing", "duckduckgo", "yahoo", "facebook", "instagram", "x", "reddit",
           "linkedin", "youtube", "tiktok", "whatsapp", "nextdoor", "email", "other-site")
OUTCOMES = ("yes", "partly", "no", "waiting")
_TAG = re.compile(r"^[a-z0-9][a-z0-9._-]{0,39}$")
_HOST = re.compile(r"^(?=.{3,60}$)[a-z0-9-]+(\.[a-z0-9-]+)+$")
DEFAULT_FILE = Path(__file__).resolve().parents[2] / "data" / "counts.json"
TABLE = """CREATE TABLE IF NOT EXISTS use_counts (
  day date NOT NULL,
  key text NOT NULL,
  n integer NOT NULL DEFAULT 0,
  PRIMARY KEY (day, key))"""


class Counter:
    def __init__(self, path=None, database_url=None):
        chosen = path if path is not None else os.environ.get("HELPER_COUNT_FILE", str(DEFAULT_FILE))
        off = str(chosen).lower() == "off"
        db = database_url if database_url is not None else (os.environ.get("DATABASE_URL", "").strip() if path is None else "")
        self.db = None if off else (db or None)
        self.path = None if off or self.db else Path(chosen)
        self._table_ready = False

    @property
    def on(self):
        return self.path is not None or self.db is not None

    @staticmethod
    def _keys(module, event, late, sample):
        key = module + "." + event + (".sample" if sample is True else "")
        keys = [key]
        if late is True and event == "dates" and sample is not True:
            keys.append(key + ".late")
        return keys

    def add(self, module, event, late=False, today=None, sample=False):
        """Add one to a day's tally. Returns False if the pair is not one this tool counts.
        A run on a made-up example is tallied apart (`sample`), so it never inflates real use."""
        if module not in MODULES or event not in EVENTS:
            return False
        if not self.on:
            return True
        day = (today or dt.date.today()).isoformat()
        keys = self._keys(module, event, late, sample)
        if self.db:
            try:
                self._db_add(day, keys)
            except Exception as err:                    # a count is never worth breaking someone's visit
                print("use counter: could not save a count:", type(err).__name__, flush=True)
            return True
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with open(self.path, "a+", encoding="utf-8") as fh:
            fcntl.flock(fh, fcntl.LOCK_EX)              # one writer at a time, across worker processes
            fh.seek(0)
            raw = fh.read()
            data = json.loads(raw) if raw.strip() else {"since": day, "days": {}}
            tally = data["days"].setdefault(day, {})
            for key in keys:
                tally[key] = tally.get(key, 0) + 1
            fh.seek(0)
            fh.truncate()
            json.dump(data, fh, separators=(",", ":"))
        return True

    def visit(self, page, source, campaign=None, site=None, today=None):
        """Add one page visit. Returns False if the page kind or source is not one this tool knows."""
        if page not in PAGES or source not in SOURCES:
            return False
        keys = ["visit.all", "visit.page." + page, "visit.from." + source]
        campaign = campaign.strip().lower() if isinstance(campaign, str) else ""
        if campaign and _TAG.match(campaign):
            keys.append("visit.campaign." + campaign)
        site = site.strip().lower() if isinstance(site, str) else ""
        if source == "other-site" and site and _HOST.match(site):
            keys.append("visit.site." + site)
        self._add_keys(keys, today)
        return True

    def outcome(self, module, answer, today=None):
        """One anonymous answer to "Did this help?" for a helper."""
        if module not in MODULES or answer not in OUTCOMES:
            return False
        self._add_keys(["outcome." + module + "." + answer, "outcome.all." + answer], today)
        return True

    def _add_keys(self, keys, today=None):
        if not self.on:
            return
        day = (today or dt.date.today()).isoformat()
        if self.db:
            try:
                self._db_add(day, keys)
            except Exception as err:                    # a count is never worth breaking someone's visit
                print("use counter: could not save a count:", type(err).__name__, flush=True)
            return
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with open(self.path, "a+", encoding="utf-8") as fh:
            fcntl.flock(fh, fcntl.LOCK_EX)
            fh.seek(0)
            raw = fh.read()
            data = json.loads(raw) if raw.strip() else {"since": day, "days": {}}
            tally = data["days"].setdefault(day, {})
            for key in keys:
                tally[key] = tally.get(key, 0) + 1
            fh.seek(0)
            fh.truncate()
            json.dump(data, fh, separators=(",", ":"))

    def _load(self):
        if self.db:
            return self._db_load()
        if self.on and self.path.exists():
            return json.loads(self.path.read_text(encoding="utf-8") or "{}")
        return {"since": None, "days": {}}

    def traffic(self, today=None):
        """Visits per day and in total, by page kind, source, campaign and linking site; and "Did this help?" answers."""
        today = today or dt.date.today()
        data = self._load() if self.on else {"since": None, "days": {}}
        days = data.get("days", {})
        def window(n):
            first = (today - dt.timedelta(days=n - 1)).isoformat()
            return sum(t.get("visit.all", 0) for d, t in days.items() if first <= d <= today.isoformat())
        groups = {"page": {}, "from": {}, "campaign": {}, "site": {}}
        outcomes = {}
        per_day = []
        for d in sorted(days):
            t = days[d]
            per_day.append({"day": d, "visits": t.get("visit.all", 0)})
            for key, n in t.items():
                parts = key.split(".", 2)
                if parts[0] == "visit" and len(parts) == 3 and parts[1] in groups:
                    groups[parts[1]][parts[2]] = groups[parts[1]].get(parts[2], 0) + n
                elif parts[0] == "outcome" and len(parts) == 3:
                    outcomes.setdefault(parts[1], {}).setdefault(parts[2], 0)
                    outcomes[parts[1]][parts[2]] += n
        top = lambda g, k=None: sorted(g.items(), key=lambda kv: (-kv[1], kv[0]))[:k]
        return {"counting": self.on, "since": data.get("since"),
                "visits": {"today": window(1), "last_7_days": window(7), "last_30_days": window(30),
                           "all_time": sum(t.get("visit.all", 0) for t in days.values())},
                "per_day": per_day[-120:],
                "pages": dict(top(groups["page"])), "sources": dict(top(groups["from"])),
                "campaigns": dict(top(groups["campaign"], 50)), "sites": dict(top(groups["site"], 50)),
                "helped": outcomes}

    # PostgreSQL storage -------------------------------------------------------
    def _connect(self):
        import psycopg                                   # only needed when DATABASE_URL is set
        conn = psycopg.connect(self.db, connect_timeout=5)
        if not self._table_ready:
            with conn.cursor() as cur:
                cur.execute(TABLE)
            conn.commit()
            self._table_ready = True
        return conn

    def _db_add(self, day, keys):
        with self._connect() as conn, conn.cursor() as cur:
            for key in keys:
                cur.execute("INSERT INTO use_counts (day, key, n) VALUES (%s, %s, 1) "
                            "ON CONFLICT (day, key) DO UPDATE SET n = use_counts.n + 1", (day, key))

    def _db_load(self):
        with self._connect() as conn, conn.cursor() as cur:
            cur.execute("SELECT day, key, n FROM use_counts ORDER BY day")
            days = {}
            for day, key, n in cur.fetchall():
                days.setdefault(day.isoformat() if hasattr(day, "isoformat") else str(day), {})[key] = n
        return {"since": min(days) if days else None, "days": days}

    # Totals -------------------------------------------------------------------
    def totals(self):
        empty = {m: {"start": 0, "dates": 0, "kit": 0, "saved": 0, "late": 0, "sample": 0} for m in MODULES}
        if self.db:
            data = self._db_load()
        elif self.on and self.path.exists():
            data = json.loads(self.path.read_text(encoding="utf-8") or "{}")
        else:
            return {"counting": self.on, "since": None, "days_counted": 0, "by_part": empty, "all": {"start": 0, "dates": 0, "kit": 0, "saved": 0, "late": 0, "sample": 0}}
        for tally in data.get("days", {}).values():
            for key, n in tally.items():
                parts = key.split(".")
                if parts[0] not in empty:
                    continue
                if len(parts) == 3 and parts[2] == "sample":
                    if parts[1] == "kit":                     # example runs: only finished ones are shown
                        empty[parts[0]]["sample"] += n
                else:
                    empty[parts[0]]["late" if len(parts) == 3 else parts[1]] += n
        total = {k: sum(v[k] for v in empty.values()) for k in ("start", "dates", "kit", "saved", "late", "sample")}
        return {"counting": True, "since": data.get("since"), "days_counted": len(data.get("days", {})), "by_part": empty, "all": total}
