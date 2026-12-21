#!/usr/bin/env python3
"""Notifications ntfy pour PQC Watch : alertes sur les articles importants et résumé du matin.

Lancé par le workflow après la sauvegarde des données. Le nom du canal ntfy est un secret
GitHub (variable d'environnement NTFY_TOPIC) : sans lui, rien n'est envoyé et rien n'échoue.
Les règles (sources suivies, créneau du résumé…) sont dans notify.json.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys
import urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CONFIG = ROOT / "notify.json"
DEFAULT_DATA = ROOT / "site" / "data" / "articles.json"
DEFAULT_FRESH = ROOT / ".notify" / "fresh.json"
USER_AGENT = "PQCWatch-notify/1.0"


def _parse(iso: str) -> dt.datetime:
    return dt.datetime.fromisoformat(iso.replace("Z", "+00:00"))


def is_important(article: dict, cfg: dict, now: dt.datetime) -> bool:
    """Un article neuf est une alerte s'il est récent et officiel (ou nommé dans la config)."""
    age = now - _parse(article["date"])
    if age > dt.timedelta(hours=cfg.get("max_age_hours", 48)):
        return False
    if article.get("category") in cfg.get("exclude_categories", []):
        return False  # les prépublications ne sont jamais des alertes
    title = article.get("title", "")
    if any(re.search(p, title, re.IGNORECASE) for p in cfg.get("title_patterns", [])):
        return True
    themes = set(article.get("themes", [])) & set(cfg.get("themes", []))
    official = article.get("category") in cfg.get("categories", []) or article.get("source") in cfg.get("sources", [])
    return bool(official and themes)


def pick_alerts(articles: list[dict], fresh_ids: list[str], cfg: dict, now: dt.datetime) -> list[dict]:
    by_id = {a["id"]: a for a in articles}
    chosen = [by_id[i] for i in fresh_ids if i in by_id and is_important(by_id[i], cfg, now)]
    return sorted(chosen, key=lambda a: a["date"], reverse=True)


def pick_all(articles: list[dict], fresh_ids: list[str], cfg: dict, now: dt.datetime) -> list[dict]:
    """Tous les articles neufs et récents (pas l'arriéré d'une source qu'on vient d'ajouter)."""
    by_id = {a["id"]: a for a in articles}
    limit = dt.timedelta(hours=cfg.get("max_age_hours", 48))
    chosen = [by_id[i] for i in fresh_ids if i in by_id and now - _parse(by_id[i]["date"]) <= limit]
    return sorted(chosen, key=lambda a: a["date"], reverse=True)


def is_digest_time(now: dt.datetime, cfg: dict) -> bool:
    """Vrai au premier passage du workflow de l'heure choisie (heure locale), les jours ouvrés."""
    local = now.astimezone(ZoneInfo(cfg.get("timezone", "Europe/Paris")))
    if cfg.get("weekdays_only", True) and local.weekday() >= 5:
        return False
    return local.hour == cfg.get("hour", 8) and local.minute < 15


def build_digest(articles: list[dict], cfg: dict, now: dt.datetime) -> list[dict]:
    """Les articles les plus utiles des dernières 24 h, un seul par source."""
    since = now - dt.timedelta(hours=cfg.get("window_hours", 24))
    skip = cfg.get("exclude_categories", [])  # pas de prépublications dans le briefing du matin
    recent = [a for a in articles if _parse(a.get("first_seen") or a["date"]) >= since and a.get("category") not in skip]

    def score(a: dict) -> float:
        return (1 if a.get("summary") else 0) + 0.5 * len(a.get("themes", [])) + (1 if a.get("category") == "Officiel" else 0)

    picks, seen = [], set()
    for a in sorted(recent, key=score, reverse=True):
        if a["source"] in seen:
            continue
        seen.add(a["source"])
        picks.append(a)
        if len(picks) >= cfg.get("count", 5):
            break
    return picks if recent else []


def _safe_url(url: str) -> str | None:
    return url if re.match(r"^https?://", url or "", re.IGNORECASE) else None


def _view(label: str, url: str) -> dict:
    return {"action": "view", "label": label, "url": url, "clear": True}


def alert_messages(alerts: list[dict], cfg: dict, site_url: str, priority: int = 4, group_title: str = "nouveaux articles importants") -> list[dict]:
    """Un message par article ; au-delà du plafond, un seul message groupé (pas d'avalanche)."""
    if not alerts:
        return []
    if len(alerts) <= cfg.get("max_per_run", 3):
        out = []
        for a in alerts:
            link = _safe_url(a["url"]) or site_url
            out.append({
                "title": f"{a['source']} · {a['themes'][0] if a.get('themes') else 'Veille'}",
                "message": a["title"], "click": link, "priority": priority,
                "actions": [_view("Lire l'article", link), _view("Ouvrir PQC Watch", site_url)],
            })
        return out
    lines = "\n".join(f"• {a['title']} ({a['source']})" for a in alerts[:4])
    more = f"\n… et {len(alerts) - 4} autres" if len(alerts) > 4 else ""
    return [{"title": f"{len(alerts)} {group_title}", "message": lines + more, "click": site_url + "#actu", "priority": priority,
             "actions": [_view("Toute l'actu", site_url + "#actu")]}]


def digest_message(picks: list[dict], site_url: str) -> dict | None:
    if not picks:
        return None
    lines = "\n".join(f"• {a['title']} ({a['source']})" for a in picks)
    return {"title": "PQC Watch · le briefing du matin", "message": lines, "click": site_url + "#briefing", "priority": 2,
            "actions": [_view("Briefing", site_url + "#briefing"), _view("Toute l'actu", site_url + "#actu")]}


def publish(topic: str, server: str, msg: dict, opener=urllib.request.urlopen, icon: str = "") -> None:
    """Envoie un message via l'API JSON de ntfy (gère correctement les accents)."""
    payload = {"topic": topic, "title": msg["title"], "message": msg["message"], "click": msg["click"], "priority": msg.get("priority", 3)}
    if msg.get("actions"):
        payload["actions"] = msg["actions"]
    if icon:
        payload["icon"] = icon
    req = urllib.request.Request(
        server.rstrip("/") + "/",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "User-Agent": USER_AGENT},
        method="POST",
    )
    with opener(req, timeout=15) as response:
        response.read()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG)
    parser.add_argument("--data", type=Path, default=DEFAULT_DATA)
    parser.add_argument("--fresh", type=Path, default=DEFAULT_FRESH)
    parser.add_argument("--dry-run", action="store_true", help="affiche les messages sans rien envoyer")
    parser.add_argument("--digest-now", action="store_true", help="envoie le résumé maintenant, quelle que soit l'heure")
    args = parser.parse_args(argv)

    topic = os.environ.get("NTFY_TOPIC", "").strip()  # alertes et briefing du matin
    topic_all = os.environ.get("NTFY_TOPIC_ALL", "").strip()  # facultatif : tous les nouveaux articles, en discret
    if not (topic or topic_all) and not args.dry_run:
        print("NTFY_TOPIC absent : notifications désactivées.")
        return 0

    cfg = json.loads(args.config.read_text(encoding="utf-8"))
    articles = json.loads(args.data.read_text(encoding="utf-8")).get("articles", [])
    fresh = json.loads(args.fresh.read_text(encoding="utf-8")) if args.fresh.exists() else []
    now = dt.datetime.now(dt.timezone.utc)
    site = cfg.get("site_url", "")

    main_msgs = alert_messages(pick_alerts(articles, fresh, cfg["alerts"], now), cfg["alerts"], site)
    if args.digest_now or is_digest_time(now, cfg["digest"]):
        digest = digest_message(build_digest(articles, cfg["digest"], now), site)
        if digest:
            main_msgs.append(digest)
    batches = [(topic, main_msgs)] if topic or args.dry_run else []

    if topic_all or args.dry_run:  # tous les articles neufs et récents, sans sonnerie
        recent = pick_all(articles, fresh, cfg.get("all", {}), now)
        batches.append((topic_all, alert_messages(recent, cfg.get("all", {}), site, priority=2, group_title="nouveaux articles")))

    print(f"{len(fresh)} article(s) neuf(s), {sum(len(m) for _, m in batches)} notification(s).")
    icon = site + "assets/pwa/icon-192.png" if site else ""
    for tp, msgs in batches:
        for msg in msgs:
            if args.dry_run:
                print(f"--- [priorité {msg.get('priority', 3)}] {msg['title']}\n{msg['message']}\n→ {msg['click']}  boutons : {[a['label'] for a in msg.get('actions', [])]}")
                continue
            try:
                publish(tp, cfg.get("server", "https://ntfy.sh"), msg, icon=icon)
            except Exception as exc:  # une panne de ntfy ne doit pas faire échouer la publication du site
                print(f"[ERREUR] envoi ntfy : {type(exc).__name__}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
