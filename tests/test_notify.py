import datetime as dt
import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

import notify  # noqa: E402

CFG = json.loads((Path(__file__).resolve().parent.parent / "notify.json").read_text(encoding="utf-8"))
NOW = dt.datetime(2026, 12, 22, 7, 10, tzinfo=dt.timezone.utc)  # 8 h 10 à Paris (hiver), un mardi


def article(**kw):
    base = {"id": "a1", "title": "NIST publie un guide", "url": "https://example.org/a", "source": "NIST", "category": "Officiel",
            "themes": ["Normes & politiques"], "date": "2026-12-22T05:00:00Z", "first_seen": "2026-12-22T06:00:00Z", "summary": "…"}
    base.update(kw)
    return base


class AlertTests(unittest.TestCase):
    def test_official_article_on_a_theme_is_an_alert(self):
        self.assertTrue(notify.is_important(article(), CFG["alerts"], NOW))

    def test_research_paper_is_not(self):
        self.assertFalse(notify.is_important(article(category="Recherche", source="arXiv cs.CR"), CFG["alerts"], NOW))

    def test_official_article_without_theme_is_not(self):
        self.assertFalse(notify.is_important(article(themes=["Général"]), CFG["alerts"], NOW))

    def test_preprint_with_alert_keyword_is_not(self):
        a = article(category="Recherche", source="arXiv cs.CR", title="A scenario for CRQC vulnerability")
        self.assertFalse(notify.is_important(a, CFG["alerts"], NOW))

    def test_old_article_is_not(self):
        self.assertFalse(notify.is_important(article(date="2026-12-10T05:00:00Z"), CFG["alerts"], NOW))

    def test_standard_number_in_title_is_enough(self):
        a = article(category="Presse spécialisée", source="Quantum Zeitgeist", title="FIPS 206 draft released")
        self.assertTrue(notify.is_important(a, CFG["alerts"], NOW))

    def test_only_fresh_articles_are_picked(self):
        arts = [article(id="old"), article(id="new")]
        picked = notify.pick_alerts(arts, ["new"], CFG["alerts"], NOW)
        self.assertEqual([a["id"] for a in picked], ["new"])

    def test_nothing_fresh_means_nothing_sent(self):
        self.assertEqual(notify.pick_alerts([article()], [], CFG["alerts"], NOW), [])


class MessageTests(unittest.TestCase):
    SITE = "https://example.org/site/"

    def test_one_message_per_alert_under_the_cap(self):
        msgs = notify.alert_messages([article(id="1"), article(id="2")], CFG["alerts"], self.SITE)
        self.assertEqual(len(msgs), 2)
        self.assertEqual(msgs[0]["click"], "https://example.org/a")

    def test_avalanche_is_grouped_in_one_message(self):
        many = [article(id=str(i), title=f"Titre {i}") for i in range(7)]
        msgs = notify.alert_messages(many, CFG["alerts"], self.SITE)
        self.assertEqual(len(msgs), 1)
        self.assertIn("7 nouveaux articles importants", msgs[0]["title"])
        self.assertIn("… et 3 autres", msgs[0]["message"])

    def test_unsafe_link_falls_back_to_the_site(self):
        msgs = notify.alert_messages([article(url="javascript:alert(1)")], CFG["alerts"], self.SITE)
        self.assertEqual(msgs[0]["click"], self.SITE)

    def test_publish_sends_json_with_accents(self):
        sent = {}

        class Resp:
            def __enter__(self): return self
            def __exit__(self, *a): return False
            def read(self): return b"{}"

        def fake_open(req, timeout=0):
            sent["url"], sent["body"], sent["type"] = req.full_url, json.loads(req.data.decode("utf-8")), req.get_header("Content-type")
            return Resp()

        notify.publish("secret-topic", "https://ntfy.sh", {"title": "Normes · ÉTSI", "message": "Résumé été", "click": "https://x.org"}, opener=fake_open)
        self.assertEqual(sent["url"], "https://ntfy.sh/")
        self.assertEqual(sent["type"], "application/json")
        self.assertEqual(sent["body"]["topic"], "secret-topic")
        self.assertEqual(sent["body"]["message"], "Résumé été")


class RichMessageTests(unittest.TestCase):
    SITE = "https://example.org/site/"

    def test_alert_is_loud_with_two_buttons(self):
        msg = notify.alert_messages([article()], CFG["alerts"], self.SITE)[0]
        self.assertEqual(msg["priority"], 4)
        self.assertEqual([a["label"] for a in msg["actions"]], ["Lire l'article", "Ouvrir PQC Watch"])
        self.assertEqual(msg["actions"][0]["url"], "https://example.org/a")

    def test_digest_is_quiet_with_buttons(self):
        msg = notify.digest_message([article()], self.SITE)
        self.assertEqual(msg["priority"], 2)
        self.assertEqual([a["label"] for a in msg["actions"]], ["Briefing", "Toute l'actu"])

    def test_publish_carries_icon_priority_and_buttons(self):
        sent = {}

        class Resp:
            def __enter__(self): return self
            def __exit__(self, *a): return False
            def read(self): return b"{}"

        def fake_open(req, timeout=0):
            sent["body"] = json.loads(req.data.decode("utf-8"))
            return Resp()

        msg = notify.alert_messages([article()], CFG["alerts"], self.SITE)[0]
        notify.publish("t", "https://ntfy.sh", msg, opener=fake_open, icon=self.SITE + "assets/pwa/icon-192.png")
        self.assertEqual(sent["body"]["priority"], 4)
        self.assertEqual(sent["body"]["icon"], self.SITE + "assets/pwa/icon-192.png")
        self.assertEqual(len(sent["body"]["actions"]), 2)


class AllChannelTests(unittest.TestCase):
    SITE = "https://example.org/site/"

    def test_every_fresh_recent_article_is_included(self):
        arts = [article(id="1", category="Recherche"), article(id="2", category="Presse spécialisée"), article(id="3")]
        picked = notify.pick_all(arts, ["1", "2"], CFG["all"], NOW)
        self.assertEqual({a["id"] for a in picked}, {"1", "2"})

    def test_backlog_of_a_new_source_is_ignored(self):
        old = article(id="o", date="2026-11-01T05:00:00Z")
        self.assertEqual(notify.pick_all([old], ["o"], CFG["all"], NOW), [])

    def test_quiet_priority_and_grouping(self):
        many = [article(id=str(i), title=f"T{i}") for i in range(6)]
        msgs = notify.alert_messages(many, CFG["all"], self.SITE, priority=2, group_title="nouveaux articles")
        self.assertEqual(len(msgs), 1)
        self.assertEqual(msgs[0]["priority"], 2)
        self.assertIn("6 nouveaux articles", msgs[0]["title"])


class DigestTests(unittest.TestCase):
    D = CFG["digest"]

    def test_sent_at_the_first_run_of_the_morning_hour(self):
        self.assertTrue(notify.is_digest_time(NOW, self.D))

    def test_not_in_the_second_half_of_the_hour(self):
        self.assertFalse(notify.is_digest_time(NOW.replace(minute=37), self.D))

    def test_not_at_another_hour(self):
        self.assertFalse(notify.is_digest_time(NOW.replace(hour=12), self.D))

    def test_not_on_weekends(self):
        saturday = dt.datetime(2026, 12, 26, 7, 10, tzinfo=dt.timezone.utc)
        self.assertFalse(notify.is_digest_time(saturday, self.D))

    def test_follows_summer_time(self):
        summer = dt.datetime(2026, 7, 7, 6, 10, tzinfo=dt.timezone.utc)  # 8 h 10 à Paris (été), un mardi
        self.assertTrue(notify.is_digest_time(summer, self.D))

    def test_one_article_per_source_and_capped(self):
        arts = [article(id=f"{i}", source=f"S{i % 3}", title=f"T{i}") for i in range(9)]
        picks = notify.build_digest(arts, {**self.D, "count": 5}, NOW)
        self.assertEqual(len(picks), 3)
        self.assertEqual(len({a["source"] for a in picks}), 3)

    def test_preprints_stay_out_of_the_digest(self):
        arts = [article(id="p", category="Recherche", source="arXiv cs.CR"), article(id="n", source="NIST")]
        self.assertEqual([a["id"] for a in notify.build_digest(arts, self.D, NOW)], ["n"])

    def test_no_recent_article_means_no_digest(self):
        old = [article(first_seen="2026-12-01T06:00:00Z", date="2026-12-01T06:00:00Z")]
        self.assertEqual(notify.build_digest(old, self.D, NOW), [])
        self.assertIsNone(notify.digest_message([], "https://example.org/"))


if __name__ == "__main__":
    unittest.main()
