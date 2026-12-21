// PQC Watch : veille post-quantique. Données : data/articles.json (généré par scripts/collect.py).
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  // Images d'articles masquées par défaut (droits des éditeurs à clarifier) ; ?images=1 les affiche.
  const SHOW_IMAGES = new URLSearchParams(location.search).get("images") === "1";

  // Sujets et couleurs de la charte. bg/fg : bloc plein ; line : trait ; text : texte lisible sur fond clair.
  const THEMES = [
    { id: "PQC", bg: "#143954", fg: "#f6f6f6", line: "#143954", text: "#143954", curve: "#143954" },
    { id: "QKD", bg: "#ca814d", fg: "#0f2436", line: "#ca814d", text: "#9a5c2c", curve: "#ca814d" },
    { id: "Menace quantique", bg: "#0f2436", fg: "#f6f6f6", line: "#0f2436", text: "#0f2436", curve: "#0f2436" },
    { id: "Normes & politiques", bg: "#e6b794", fg: "#0f2436", line: "#e6b794", text: "#7d6240", curve: "#d9a982" },
    { id: "Ordinateurs quantiques", bg: "#2f7f7a", fg: "#f6f6f6", line: "#2f7f7a", text: "#2a6f6a", curve: "#2f9a92" },
  ];
  const OTHER = { id: "Général", bg: "#dfe5ea", fg: "#0f2436", line: "#aab6c2", text: "#5c6f80", curve: "#aab6c2" };
  const SHORT = { "Menace quantique": "Menace", "Normes & politiques": "Normes", "Ordinateurs quantiques": "Ordinateurs" };
  const CATEGORY = {
    "Officiel": ["#0f2436", "#f6f6f6"], "Recherche": ["#143954", "#f6f6f6"], "Industrie": ["#ca814d", "#0f2436"],
    "Presse spécialisée": ["#e6b794", "#0f2436"], "Actualité cyber": ["#cfd8e0", "#0f2436"],
  };
  const catColors = (c) => CATEGORY[c] || ["#cfd8e0", "#0f2436"];

  const DAY_MS = 86400000;
  const dayFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
  const longDay = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const fmt = (iso) => dayFormat.format(new Date(iso));
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dayDiff = (iso, now = new Date()) => Math.max(0, Math.round((startOfDay(now) - startOfDay(new Date(iso))) / DAY_MS));
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : "#"); // seuls les liens http(s) sont cliquables
  const link = (a, inner) => `<a href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener noreferrer">${inner}</a>`;

  const state = { articles: [], sources: [], generatedAt: null, view: "une", theme: "all", shown: 15, query: "", day: "", pEnd: 0, pPin: false, since: 0, newOnly: false, miniOff: false };
  const primary = (a) => a.themes.map((id) => THEMES.find((t) => t.id === id)).find(Boolean) || OTHER;
  const imageOf = (a) => (SHOW_IMAGES && a.image && /^https?:\/\//i.test(a.image) ? a.image : null);

  // Nombre d'articles par jour pour un sujet : tableau de `days` valeurs, du plus ancien à aujourd'hui.
  // `end` décale la fenêtre vers le passé (0 = jusqu'à aujourd'hui).
  function buckets(themeId, days, end = 0) {
    const out = new Array(days).fill(0);
    for (const a of state.articles) {
      if (themeId && !a.themes.includes(themeId)) continue;
      const d = dayDiff(a.date) - end;
      if (d >= 0 && d < days) out[days - 1 - d]++;
    }
    return out;
  }
  const count7 = (id) => buckets(id, 7).reduce((s, n) => s + n, 0);

  /* ---------- Cartes ---------- */
  // Image d'article si elle existe, sinon carte simple (ou bloc plein pour les grandes tuiles).
  function card(a, cls = "") {
    const t = primary(a), img = imageOf(a), solid = cls.includes("solid");
    const kind = img ? "has-img" : solid ? "" : "plain";
    const style = solid ? `--bg:${t.bg};--fg:${t.fg}` : `--tx:${t.text}`;
    const media = img ? `<img class="media" src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : "";
    return `<a class="card ${cls} ${kind}" style="${style}" href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener noreferrer">${media}<div class="in"><div><p class="meta">${esc(a.source)} · ${fmt(a.date)}</p><h3>${esc(a.title)}</h3></div><p class="tl">${esc(t.id)}</p></div></a>`;
  }
  // Si une image ne charge pas, la carte retombe sur son apparence simple.
  document.addEventListener("error", (e) => {
    const img = e.target;
    if (img.tagName !== "IMG" || !img.classList.contains("media")) return;
    const c = img.closest(".card");
    img.remove();
    if (c) { c.classList.remove("has-img"); c.classList.add("plain"); }
  }, true);

  function addMotif(host) {
    const c = document.createElement("canvas");
    c.className = "fx"; c.setAttribute("aria-hidden", "true");
    host.prepend(c);
    window.Anim.hoplite(c);
  }

  // Motif fixe sur les cartes pleines et les tuiles de sources ; l'animation ne démarre qu'au survol (souris).
  const fxStops = new Map(); // conteneur -> fonctions d'arrêt des motifs de la précédente génération
  function cardFx(root) {
    (fxStops.get(root) || []).forEach((stop) => stop()); // les anciennes cartes ont été remplacées : on libère leurs motifs
    const stops = [];
    root.querySelectorAll(".card.solid, .tile:not(.empty)").forEach((el) => {
      const c = document.createElement("canvas");
      c.className = "fx"; c.setAttribute("aria-hidden", "true");
      el.prepend(c);
      const stop = window.Anim.hoplite(c, { hover: true, scale: 0.3 });
      if (stop) stops.push(stop);
    });
    fxStops.set(root, stops);
  }

  /* ---------- Courbe d'activité : on la fait glisser pour remonter dans le temps ; la mini-carte du bas s'épaissit pendant le geste ---------- */
  const isDark = () => document.documentElement.dataset.theme === "dark";
  const CURVE_DARK = { "PQC": "#7fb4de", "QKD": "#ca814d", "Menace quantique": "#e8eef3", "Normes & politiques": "#e6b794", "Ordinateurs quantiques": "#6fd0c6" };
  let seriesCache = null;
  function series() { // articles par jour et par sujet, sur tout l'historique conservé
    if (seriesCache && seriesCache.src === state.articles) return seriesCache;
    const N = Math.max(30, Math.max(0, ...state.articles.map((a) => dayDiff(a.date))) + 1);
    const counts = THEMES.map(() => new Array(N).fill(0)), total = new Array(N).fill(0);
    for (const a of state.articles) { const g = dayDiff(a.date); total[g]++; THEMES.forEach((t, i) => { if (a.themes.includes(t.id)) counts[i][g]++; }); }
    seriesCache = { src: state.articles, N, counts, total, maxAll: Math.max(1, ...counts.flat()), maxTotal: Math.max(1, ...total) };
    return seriesCache;
  }
  let poulsStop = null;
  function renderPouls() {
    if (poulsStop) poulsStop();
    const S = series(), N = S.N, dark = isDark(), cv = (t) => (dark ? CURVE_DARK[t.id] : t.curve), lbl = (t) => (dark ? CURVE_DARK[t.id] : t.text);
    const W = 380, HT = 225, L = 6, R = 104, T = 10, pw = W - L - R, WIN = 14, uid = "p" + Math.random().toString(36).slice(2, 6);
    const gridC = dark ? "#26394b" : "#dde3e9", numC = dark ? "#7f93a6" : "#8a96a3", gray = dark ? "#9fb0c0" : "#5c6f80";
    const dayOf = (g) => new Date(Date.now() - g * DAY_MS), dayWord = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short" });
    const summary = THEMES.map((t) => `${t.id} : ${count7(t.id)} articles sur 7 jours`).join(" ; ");
    $("pouls").innerHTML = `<h2 class="pv-t">L'activité sur quatorze jours</h2><div class="pd-wrap"><svg class="pd" viewBox="0 0 ${W} ${HT}" role="img" aria-label="Courbes d'activité par sujet. ${esc(summary)}"></svg><div class="pd-tip" hidden></div></div><div class="pd-bar"></div><p class="pd-hint">Glissez la courbe pour remonter dans le temps.</p>`;
    const svg = $("pouls").querySelector("svg.pd"), tip = $("pouls").querySelector(".pd-tip"), bar = $("pouls").querySelector(".pd-bar");
    const st = { end: Math.min(state.pEnd, N - WIN), win: WIN }; let k = state.pPin ? 1 : 0, target = k, hoverG = null, timer = 0, anim = 0, ovRect = null, down = null, vel = 0, raf = 0;
    const clamp = () => { st.end = Math.max(0, Math.min(N - st.win, st.end)); state.pEnd = st.end; };
    const step = () => pw / (st.win - 1), X = (g) => L + pw - (g - st.end) * step();

    // silhouette de toute la période + cadre de la fenêtre affichée, dans le rectangle (x, y, w, h)
    function overview(x, y, w, h, o) {
      const xo = (g) => x + w - 4 - (g / (N - 1)) * (w - 8), lab = o.labels ? 11 : 0, hh = h - lab, pts = [];
      for (let g = N - 1; g >= 0; g--) pts.push(`${xo(g).toFixed(1)},${(y + hh - 3 - (S.total[g] / S.maxTotal) * (hh - 6)).toFixed(1)}`);
      const x1 = xo(st.end), x0 = xo(st.end + st.win - 1);
      let m = `<polyline fill="none" stroke="${gray}" stroke-width="${o.thin ? 1.2 : 1.6}" stroke-opacity="${o.alpha}" points="${pts.join(" ")}"/>`;
      m += `<rect x="${x0.toFixed(1)}" y="${(y + 1).toFixed(1)}" width="${Math.max(2, x1 - x0).toFixed(1)}" height="${(hh - 2).toFixed(1)}" rx="3" fill="#ca814d" fill-opacity="${(0.22 * o.alpha).toFixed(2)}" stroke="#ca814d" stroke-width="${o.thin ? 1.4 : 2}" stroke-opacity="${Math.max(0.55, o.alpha).toFixed(2)}"/>`;
      if (o.labels) m += `<text x="${x + 4}" y="${y + h - 1}" fill="${gray}" font-size="9.5" fill-opacity="${o.labelAlpha.toFixed(2)}">${dayFormat.format(dayOf(N - 1))}</text><text x="${x + w - 4}" y="${y + h - 1}" text-anchor="end" fill="${gray}" font-size="9.5" fill-opacity="${o.labelAlpha.toFixed(2)}">aujourd'hui</text>`;
      return m;
    }

    function draw() {
      clamp();
      const ovH = 18 + 44 * k, pb = HT - ovH - 4 - 24, Y = (n) => T + (pb - T) * (1 - n / S.maxAll);
      const g0 = Math.max(0, Math.floor(st.end) - 1), g1 = Math.min(N - 1, Math.ceil(st.end + st.win) + 1);
      const grid = [0, 1, 2, 3].map((q) => { const v = S.maxAll * q / 3; return `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="${gridC}"/><text x="${W - R + 6}" y="${(Y(v) + 4).toFixed(1)}" fill="${numC}" font-size="10">${Math.round(v)}</text>`; }).join("");
      const lines = THEMES.map((t, i) => { const p = []; for (let g = g1; g >= g0; g--) p.push(`${X(g).toFixed(1)},${Y(S.counts[i][g]).toFixed(1)}`); return `<polyline fill="none" stroke="${cv(t)}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="${p.join(" ")}"/>`; }).join("");
      const gr = Math.min(N - 1, Math.max(0, Math.round(st.end)));
      const labs = THEMES.map((t, i) => ({ t, y: Y(S.counts[i][gr]) })).sort((a, b) => a.y - b.y);
      for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < 15) labs[i].y = labs[i - 1].y + 15; // évite le chevauchement des noms
      const maxY = pb + 4; // et les garde dans le cadre
      if (labs[labs.length - 1].y > maxY) { labs[labs.length - 1].y = maxY; for (let i = labs.length - 2; i >= 0; i--) labs[i].y = Math.min(labs[i].y, labs[i + 1].y - 15); }
      const names = labs.map(({ t, y }) => `<text x="${W - R + 26}" y="${(y + 4).toFixed(1)}" fill="${lbl(t)}" font-size="12" font-weight="600">${esc(SHORT[t.id] || t.id)}</text>`).join("");
      let ticks = "";
      for (let g = Math.ceil(st.end / 3) * 3; g <= st.end + st.win - 1; g += 3) { const x = X(g); if (x < L + 14 || x > W - R - 14) continue; ticks += `<text x="${x.toFixed(1)}" y="${pb + 18}" fill="${gray}" font-size="10.5" text-anchor="middle">${g === 0 ? "aujourd'hui" : dayFormat.format(dayOf(g))}</text>`; }
      const oy = HT - ovH; ovRect = { x: L, y: oy, w: W - 2 * L, h: ovH };
      const ov = overview(ovRect.x, oy, ovRect.w, ovH, { thin: k < 0.4, alpha: 0.55 + 0.45 * k, labels: k > 0.55, labelAlpha: Math.min(1, Math.max(0, (k - 0.55) * 4)) });
      const guide = hoverG === null ? "" : `<line x1="${X(hoverG).toFixed(1)}" x2="${X(hoverG).toFixed(1)}" y1="${T}" y2="${pb}" stroke="${numC}" stroke-dasharray="3 3"/>`;
      svg.innerHTML = `<defs><clipPath id="${uid}"><rect x="${L - 2}" y="0" width="${pw + 4}" height="${pb + 4}"/></clipPath></defs>${grid}<g clip-path="url(#${uid})">${lines}</g>${names}${ticks}${guide}${ov}`;
      const range = `${dayFormat.format(dayOf(Math.min(N - 1, Math.round(st.end + st.win - 1))))} – ${st.end < 0.5 ? "aujourd'hui" : dayFormat.format(dayOf(Math.round(st.end)))}`;
      const sig = range + (st.end > 0.5) + state.pPin;
      if (bar.dataset.sig !== sig) { bar.dataset.sig = sig; bar.innerHTML = `<span class="rg">${range}</span><span class="sp"></span>${st.end > 0.5 ? '<button type="button" class="now" data-a="now">Aujourd\'hui</button>' : ""}<button type="button" class="pin" data-a="pin" aria-pressed="${state.pPin}">Vue d'ensemble</button>`; }
    }

    // déploiement animé de la mini-carte
    const loop = () => { const d = target - k; if (Math.abs(d) < 0.01) { k = target; anim = 0; draw(); return; } k += d * 0.2; draw(); anim = requestAnimationFrame(loop); };
    const go = () => { if (!anim) anim = requestAnimationFrame(loop); };
    const press = () => { clearTimeout(timer); target = 1; go(); };
    const release = (d = 1000) => { clearTimeout(timer); timer = setTimeout(() => { if (!state.pPin) { target = 0; go(); } }, d); };

    bar.addEventListener("click", (e) => {
      const a = e.target.dataset.a;
      if (a === "now") { st.end = 0; draw(); }
      if (a === "pin") { state.pPin = !state.pPin; if (state.pPin) press(); else release(200); draw(); }
    });

    const geo = (e) => { const r = svg.getBoundingClientRect(), sc = W / r.width; return { vx: (e.clientX - r.left) * sc, vy: (e.clientY - r.top) * sc, r }; };
    const inOv = (g) => ovRect && g.vx >= ovRect.x && g.vx <= ovRect.x + ovRect.w && g.vy >= ovRect.y && g.vy <= ovRect.y + ovRect.h;
    const toAgeOv = (vx) => ((ovRect.x + ovRect.w - 4 - vx) / (ovRect.w - 8)) * (N - 1);
    const dayAt = (vx) => Math.round(st.end + (L + pw - vx) / step());
    const showTip = (g) => { // survol : jour et nombre d'articles
      if (g.vx < L || g.vx > L + pw + 6 || g.vy > ovRect.y - 8) { hideTip(); return; }
      const d = Math.max(0, Math.min(N - 1, dayAt(g.vx))); hoverG = d; draw();
      tip.textContent = `${dayWord.format(dayOf(d))} · ${S.total[d]}`; tip.hidden = false;
      const left = (X(d) / W) * g.r.width, tw = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(g.r.width - tw, left + 8 + tw > g.r.width ? left - tw - 8 : left + 8)) + "px";
    };
    const hideTip = () => { tip.hidden = true; if (hoverG !== null) { hoverG = null; draw(); } };

    svg.addEventListener("pointerdown", (e) => {
      cancelAnimationFrame(raf); raf = 0; press(); hideTip(); const g = geo(e); try { svg.setPointerCapture(e.pointerId); } catch (_) { /* pointeur déjà relâché */ } svg.classList.add("drag");
      if (inOv(g)) { const a = toAgeOv(g.vx), inside = a >= st.end - 0.5 && a <= st.end + st.win; down = { ov: true, off: inside ? a - st.end : st.win / 2 }; st.end = a - down.off; draw(); return; }
      down = { x: e.clientX, end: st.end, last: e.clientX, t: performance.now(), moved: false, g }; vel = 0;
    });
    svg.addEventListener("pointermove", (e) => {
      if (!down) { if (e.pointerType === "mouse") showTip(geo(e)); return; }
      if (down.ov) { st.end = toAgeOv(geo(e).vx) - down.off; draw(); return; }
      if (Math.abs(e.clientX - down.x) > 4) down.moved = true;
      const kk = W / svg.getBoundingClientRect().width / step(); st.end = down.end + (e.clientX - down.x) * kk;
      const now = performance.now(), dt = Math.max(1, now - down.t); vel = ((e.clientX - down.last) * kk) / dt; down.last = e.clientX; down.t = now; draw();
    });
    const up = (e) => {
      if (!down) return; const d = down; down = null; svg.classList.remove("drag");
      if (!d.ov && !d.moved && e.type === "pointerup" && d.g.vx >= L && d.g.vx <= L + pw + 6 && d.g.vy < ovRect.y - 8) { // simple clic : les articles de ce jour
        openDay(dayOf(Math.max(0, Math.min(N - 1, dayAt(d.g.vx))))); release(); return;
      }
      let last = performance.now();
      const tick = (now) => { const dt = now - last; last = now; st.end += vel * dt; vel *= Math.pow(0.0035, dt / 1000); const before = st.end; draw(); if (Math.abs(vel) > 0.0004 && before === st.end) raf = requestAnimationFrame(tick); else { raf = 0; release(); } };
      if (!d.ov && Math.abs(vel) > 0.0004) raf = requestAnimationFrame(tick); else release();
    };
    svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up); svg.addEventListener("pointerleave", () => { if (!down) hideTip(); });
    poulsStop = () => { clearTimeout(timer); cancelAnimationFrame(anim); cancelAnimationFrame(raf); };
    draw();
  }

  // Blocs « Explorer par sujet » : un bloc plein par thème, avec le nombre d'articles de la semaine ; un clic ouvre « Toute l'actu » filtrée.
  function renderTopics() {
    $("topics").innerHTML = `<h2>Explorer par sujet<span>7 derniers jours</span></h2><div class="tblocks">${THEMES.map((t) =>
      `<a class="tb" href="#actu" data-theme="${esc(t.id)}" style="--bg:${t.bg};--fg:${t.fg}"><span class="n">${esc(t.id)}</span><b>${count7(t.id)}</b></a>`).join("")}</div>`;
  }

  // Nouveautés : ce qui a été collecté depuis la dernière visite (mémorisée dans le navigateur, jamais envoyée).
  const SEEN_KEY = "pqc-last-seen";
  const readSeen = () => { try { return Number(localStorage.getItem(SEEN_KEY)) || 0; } catch (e) { return 0; } };
  const writeSeen = () => { try { localStorage.setItem(SEEN_KEY, String(Date.now())); } catch (e) { /* stockage indisponible */ } };
  const isNew = (a) => state.since > 0 && Date.parse(a.first_seen || a.date) > state.since;
  const ago = (iso) => {
    const m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
    if (m < 60) return `il y a ${Math.max(1, m)} min`;
    if (m < 48 * 60) return `il y a ${Math.round(m / 60)} h`;
    return fmt(iso);
  };

  // Mini-briefing : les nouveautés depuis la dernière visite, en trois titres, avec accès au détail.
  function renderMini() {
    const box = $("mini"), fresh = state.articles.filter(isNew);
    if (state.miniOff || !fresh.length) { box.hidden = true; return; }
    const score = (a) => (a.summary ? 1 : 0) + a.themes.length * 0.5 + Math.max(0, 1 - dayDiff(a.date) / 7);
    const sources = new Set(), picks = []; // les plus utiles d'abord, une seule fois par source
    for (const a of fresh.slice().sort((x, y) => score(y) - score(x))) { if (sources.has(a.source)) continue; sources.add(a.source); picks.push(a); if (picks.length === 3) break; }
    box.hidden = false;
    box.innerHTML = `<button type="button" class="mx" aria-label="Masquer les nouveautés">×</button><h2>Nouveautés · ${fresh.length}</h2><div class="mi-list">${picks.map((a) => `<a href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener noreferrer"><span class="t">${esc(a.title)}</span><small>${esc(a.source)} · ${ago(a.first_seen || a.date)}</small></a>`).join("")}</div><div class="mi-act"><button type="button" class="m-all">Tout voir (${fresh.length})</button><button type="button" class="m-brief">Briefing du jour</button></div>`;
  }

  /* ---------- À la une ---------- */
  function renderUne() {
    const arts = state.articles;
    $("date").textContent = longDay.format(new Date());
    $("upd").textContent = state.generatedAt ? "Mis à jour à " + new Date(state.generatedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "";
    if (!arts.length) { $("lead").outerHTML = `<p class="empty">Aucun article pour l'instant.</p>`; return; }

    const score = (a) => (a.summary ? 1 : 0) + a.themes.length * 0.1 + (imageOf(a) ? 0.6 : 0);
    const lead = arts.slice(0, 30).sort((a, b) => score(b) - score(a))[0];
    const rest = arts.filter((a) => a.id !== lead.id);
    const lt = primary(lead), L = $("lead");
    L.href = safeUrl(lead.url); L.target = "_blank"; L.rel = "noopener noreferrer";
    L.style.setProperty("--bg", lt.bg); L.style.setProperty("--fg", lt.fg);
    if (imageOf(lead)) L.style.backgroundImage = `linear-gradient(180deg, ${lt.bg}d9, ${lt.bg}f2), url("${imageOf(lead).replace(/"/g, "%22")}")`;
    L.innerHTML = `<div><p class="kicker">À la une · ${esc(lt.id)}</p><h1>${esc(lead.title)}</h1>${lead.summary ? `<p class="sum">${esc(lead.summary)}</p>` : ""}</div><p class="by">${esc(lead.source)} · ${fmt(lead.date)}</p>`;
    addMotif(L);

    $("minis").innerHTML = rest.slice(0, 6).map((a) => card(a)).join("");
    renderPouls();
    renderTopics();
    renderMini();
    $("brief").innerHTML = `<h2>En bref</h2>` + rest.slice(6, 11).map((a) => `<a href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener noreferrer"><span class="t">${esc(a.title)}</span><small>${esc(a.source)} · ${fmt(a.date)}</small></a>`).join("");

    const byCat = arts.reduce((m, a) => ((m[a.category] = (m[a.category] || 0) + 1), m), {});
    const cats = Object.entries(byCat).sort((x, y) => y[1] - x[1]).slice(0, 3);
    $("sections").innerHTML = cats.map(([c, n]) => {
      const col = catColors(c)[0];
      return `<section class="sect" style="--c:${col === "#cfd8e0" ? "#8a96a3" : col}"><h2>${esc(c)}<span>${plural(n, "article", "articles")}</span></h2>${arts.filter((a) => a.category === c).slice(0, 4).map((a) => link(a, `<p class="small">${esc(a.source)} · ${fmt(a.date)}</p><h3>${esc(a.title)}</h3>`)).join("")}</section>`;
    }).join("");
  }

  /* ---------- Toute l'actu ---------- */
  function renderActu() {
    const sources = sourcesList();
    const fsrc = $("fsrc"), current = fsrc.value || "all";
    if (!fsrc.dataset.ready) {
      fsrc.innerHTML = `<option value="all">Toutes les sources</option>` + [...new Set(sources.map((s) => s.category))].map((c) =>
        `<optgroup label="${esc(c)}">${sources.filter((s) => s.category === c).map((s) => `<option value="${esc(s.name)}">${esc(s.name)} (${s.items.length})</option>`).join("")}</optgroup>`).join("");
      fsrc.value = current; fsrc.dataset.ready = "1";
    }
    $("tabs").innerHTML = [["all", "Tout"], ...THEMES.map((t) => [t.id, t.id])].map(([id, label]) => `<button class="tab" data-id="${esc(id)}" aria-pressed="${state.theme === id}">${esc(label)}</button>`).join("");
    placeTabGlide();
    $("fday").value = state.day; $("fday-x").hidden = !state.day; $("fper").disabled = !!state.day;
    $("newf").hidden = !state.newOnly;
    const src = fsrc.value, per = $("fper").value, lang = $("flang").value, now = new Date(), q = state.query;
    const list = state.articles.filter((a) =>
      (!state.newOnly || isNew(a)) && (state.theme === "all" || a.themes.includes(state.theme)) && (src === "all" || a.source === src) &&
      (state.day ? ymd(new Date(a.date)) === state.day : (per === "all" || dayDiff(a.date, now) < Number(per))) && (lang === "all" || (a.lang || "en") === lang) &&
      (!q || `${a.title} ${a.summary} ${a.source}`.toLowerCase().includes(q)));
    $("count").textContent = plural(list.length, "article", "articles");
    const frHint = lang === "fr" ? " La presse française parle encore peu du sujet : les articles en français arriveront au fil de la collecte." : "";
    $("grid").innerHTML = list.length
      ? list.slice(0, state.shown).map((a, i) => card(a, i === 0 ? "lead2 solid" : i % 6 === 3 ? "wide solid" : "")).join("")
      : `<p class="empty">Aucun article ne correspond à ces filtres.${frHint}</p>`;
    cardFx($("grid"));
    $("more").parentElement.hidden = list.length <= state.shown;
  }

  /* ---------- Sources ---------- */
  function sourcesList() {
    const map = new Map();
    for (const r of state.sources) map.set(r.name, { name: r.name, ok: r.ok, category: r.category || "Autre", items: [] });
    for (const a of state.articles) {
      if (!map.has(a.source)) map.set(a.source, { name: a.source, ok: true, category: a.category, items: [] });
      map.get(a.source).items.push(a);
    }
    return [...map.values()].sort((x, y) => y.items.length - x.items.length || x.name.localeCompare(y.name));
  }
  let shownSources = [];
  function renderSources() {
    shownSources = sourcesList();
    $("tiles").innerHTML = shownSources.map((s, i) => {
      const [bg, fg] = catColors(s.category), n = s.items.length;
      return `<button type="button" class="tile ${n ? "" : "empty"}" style="--bg:${bg};--fg:${fg}" data-i="${i}"><div class="top"><div><h3>${esc(s.name)} ${s.ok ? "" : '<span class="err">erreur</span>'}</h3><p class="cat">${esc(s.category)}</p></div><span class="num">${n}</span></div><p class="latest">${n ? esc(s.items[0].title) : "Aucun article retenu pour le moment"}</p></button>`;
    }).join("");
    cardFx($("tiles"));
  }
  const panel = $("panel"), scrim = $("scrim");
  const closePanel = () => { panel.classList.remove("open"); scrim.classList.remove("open"); };
  function openPanel(s) {
    const [bg, fg] = catColors(s.category);
    panel.style.setProperty("--bg", bg); panel.style.setProperty("--fg", fg);
    panel.innerHTML = `<header><div><h2>${esc(s.name)}</h2><p>${esc(s.category)} · ${plural(s.items.length, "article", "articles")}</p></div><button class="x" type="button" aria-label="Fermer">×</button></header><ul>${s.items.length ? s.items.map((a) => `<li><span class="d">${fmt(a.date)}</span>${link(a, esc(a.title))}</li>`).join("") : '<li class="d">Aucun article retenu.</li>'}</ul>`;
    panel.classList.add("open"); scrim.classList.add("open");
    panel.querySelector(".x").focus();
  }

  // Fenêtre latérale : les articles d'un jour choisi sur la courbe d'activité.
  function openDay(date) {
    const key = ymd(date), items = state.articles.filter((a) => ymd(new Date(a.date)) === key);
    panel.style.setProperty("--bg", "#0f2436"); panel.style.setProperty("--fg", "#f6f6f6");
    const title = longDay.format(date);
    panel.innerHTML = `<header><div><h2 class="cap">${esc(title)}</h2><p>${plural(items.length, "article", "articles")}</p></div><button class="x" type="button" aria-label="Fermer">×</button></header><ul>${items.length ? items.map((a) => `<li><span class="d">${esc(a.source)} · ${esc(primary(a).id)}</span>${link(a, esc(a.title))}</li>`).join("") : '<li class="d">Aucun article ce jour-là.</li>'}</ul>${items.length ? `<footer><button class="cta-day" type="button">Voir dans « Toute l'actu »</button></footer>` : ""}`;
    panel.querySelector(".cta-day")?.addEventListener("click", () => { state.day = key; state.theme = "all"; state.shown = 15; closePanel(); show("actu"); window.scrollTo(0, 0); });
    panel.classList.add("open"); scrim.classList.add("open");
    panel.querySelector(".x").focus();
  }

  /* ---------- Briefing : six articles à retenir, un par écran ---------- */
  const brief = { picks: [], i: 0 };
  function buildBrief() {
    const score = (a) => (a.summary ? 2 : 0) + a.themes.length + (dayDiff(a.date) <= 1 ? 1 : 0) + (imageOf(a) ? 1.5 : 0);
    const pool = state.articles.filter((a) => dayDiff(a.date) <= 3).sort((a, b) => score(b) - score(a));
    const picks = [], bySource = {}, byTheme = {};
    for (const strict of [true, false]) for (const a of pool) { // d'abord de la variété (2 par source et par sujet), puis on complète
      if (picks.length >= 6 || picks.includes(a)) continue;
      const t = primary(a).id;
      if (strict && ((bySource[a.source] || 0) >= 2 || (byTheme[t] || 0) >= 2)) continue;
      picks.push(a); bySource[a.source] = (bySource[a.source] || 0) + 1; byTheme[t] = (byTheme[t] || 0) + 1;
    }
    brief.picks = picks;
  }
  function renderBrief() {
    const { picks } = brief, total = picks.length + 1, stage = $("b-stage");
    const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" }).format(new Date());
    const pad = (n) => String(n).padStart(2, "0");
    if (brief.i < picks.length) {
      const a = picks[brief.i], t = primary(a), img = imageOf(a);
      stage.style.setProperty("--bg", t.bg); stage.style.setProperty("--fg", t.fg); stage.classList.toggle("hasimg", !!img);
      $("b-giant").textContent = pad(brief.i + 1);
      $("b-slide").innerHTML = `<div class="bcols ${img ? "img" : ""}"><div><div class="eyebrow"><span>Briefing du ${esc(day)}</span><span>${pad(brief.i + 1)} / ${pad(picks.length)}</span><span>${esc(t.id)}</span></div>
        <h1>${esc(a.title)}</h1>${a.summary ? `<p class="sum">${esc(a.summary)}</p>` : ""}<p class="by">${esc(a.source)} · ${fmt(a.date)}</p>
        <a class="cta" href="${esc(safeUrl(a.url))}" target="_blank" rel="noopener noreferrer">Lire l'article <span aria-hidden="true">↗</span></a></div>${img ? `<figure class="bimg"><img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer"></figure>` : ""}</div>`;
    } else {
      stage.style.setProperty("--bg", "#0f2436"); stage.style.setProperty("--fg", "#f6f6f6"); stage.classList.remove("hasimg");
      $("b-giant").textContent = "✓";
      $("b-slide").innerHTML = `<div class="end"><div class="eyebrow"><span>Briefing du ${esc(day)}</span><span>Terminé</span></div><h1>C'est tout pour aujourd'hui.</h1>
        <div class="facts"><div><b>${state.articles.filter((a) => dayDiff(a.date) === 0).length}</b><span>articles aujourd'hui</span></div><div><b>${count7("PQC")}</b><span>sur la PQC cette semaine</span></div><div><b>${count7("QKD")}</b><span>sur la QKD cette semaine</span></div></div>
        <div class="ctas"><button class="cta" type="button" data-go="actu">Toute l'actu →</button><button class="cta" type="button" data-go="une">← Revenir à la une</button></div></div>`;
    }
    $("b-segs").innerHTML = Array.from({ length: total }, (_, k) => `<button class="seg ${k < brief.i ? "done" : ""} ${k === brief.i ? "cur" : ""}" data-k="${k}" aria-label="Aller à ${k + 1}"></button>`).join("");
    $("b-prev").disabled = brief.i === 0; $("b-next").disabled = brief.i === total - 1;
  }
  const goBrief = (k) => { brief.i = Math.max(0, Math.min(brief.picks.length, k)); renderBrief(); };

  /* ---------- Pastilles qui glissent d'un onglet à l'autre ---------- */
  const vGlide = document.querySelector(".vglide");
  let tabGlide = null; // trait cuivré sous l'onglet de sujet actif (recréé avec les onglets, mais l'élément reste le même)
  function glideTo(el, active, underline) {
    if (!el || !active) return;
    el.style.width = active.offsetWidth + "px";
    el.style.height = underline ? "2px" : active.offsetHeight + "px";
    el.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop + (underline ? active.offsetHeight - 2 : 0)}px)`;
    requestAnimationFrame(() => el.classList.add("on")); // les mouvements suivants s'animent ; le tout premier placement, non
  }
  const placeViewGlide = () => glideTo(vGlide, document.querySelector('.vtab[aria-selected="true"]'), false);
  function placeTabGlide() {
    const box = $("tabs");
    if (!tabGlide) { tabGlide = document.createElement("span"); tabGlide.className = "tabglide"; tabGlide.setAttribute("aria-hidden", "true"); }
    box.appendChild(tabGlide);
    glideTo(tabGlide, box.querySelector('.tab[aria-pressed="true"]'), true);
  }

  /* ---------- Navigation entre vues ---------- */
  const VIEWS = ["une", "briefing", "actu", "sources"];
  function show(view) {
    state.view = view;
    document.querySelectorAll(".view").forEach((v) => { v.hidden = v.id !== "v-" + view; });
    document.querySelectorAll(".vtab").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === view)));
    placeViewGlide();
    history.replaceState(null, "", "#" + view);
    if (view === "actu") renderActu();
    if (view === "briefing") { renderBrief(); window.scrollTo(0, document.querySelector(".views").offsetTop); } // le briefing occupe tout l'écran sous la barre des vues
  }

  function bindTheme() {
    const btn = $("theme"), sync = () => btn.setAttribute("aria-checked", String(isDark()));
    sync();
    const apply = (dark) => {
      if (dark) document.documentElement.dataset.theme = "dark"; else delete document.documentElement.dataset.theme;
      try { localStorage.setItem("pqc-theme", dark ? "dark" : "light"); } catch (e) { /* stockage indisponible : le choix vaut pour cette visite */ }
      sync();
      if ($("pouls").firstChild) renderPouls();
    };
    btn.addEventListener("click", () => {
      const dark = !isDark();
      if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) { apply(dark); return; }
      // le nouveau thème se déploie en cercle depuis l'endroit où le disque va se poser
      const kr = btn.querySelector(".kn").getBoundingClientRect(), x = kr.left + kr.width / 2 + (dark ? 30 : -30), y = kr.top + kr.height / 2;
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const vt = document.startViewTransition(() => apply(dark));
      vt.ready.then(() => document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 600, easing: "cubic-bezier(.4, 0, .2, 1)", pseudoElement: "::view-transition-new(root)" }
      )).catch(() => { /* animation indisponible : le thème a changé quand même */ });
    });
  }

  function bindEvents() {
    bindTheme();
    $("topics").addEventListener("click", (e) => { // bloc de sujet : « Toute l'actu » filtrée sur ce sujet
      const b = e.target.closest(".tb");
      if (!b) return;
      e.preventDefault();
      state.theme = b.dataset.theme; state.shown = 15;
      show("actu"); window.scrollTo(0, 0);
    });
    document.querySelector(".vtabs").addEventListener("click", (e) => { const b = e.target.closest(".vtab"); if (b) show(b.dataset.view); });
    $("gob").addEventListener("click", () => { brief.i = 0; show("briefing"); });
    const views = document.querySelector(".views"), vsb = $("vsb"), narrow = matchMedia("(max-width: 600px)");
    const setSearch = (open) => { views.classList.toggle("searching", open); vsb.setAttribute("aria-expanded", String(open)); };
    vsb.addEventListener("click", () => { const open = !views.classList.contains("searching"); setSearch(open); if (open) $("q").focus(); });
    $("q").addEventListener("blur", () => { if (!$("q").value && narrow.matches) setSearch(false); }); // la loupe se referme quand on n'a rien cherché
    $("q").addEventListener("keydown", (e) => { if (e.key === "Escape" && narrow.matches) { $("q").blur(); setSearch(false); } });
    $("q").addEventListener("input", () => { state.query = $("q").value.trim().toLowerCase(); state.shown = 15; show("actu"); });

    $("tabs").addEventListener("click", (e) => { const b = e.target.closest(".tab"); if (b) { state.theme = b.dataset.id; state.shown = 15; renderActu(); } });
    $("fsrc").addEventListener("change", () => { state.shown = 15; renderActu(); });
    $("fper").addEventListener("change", () => { state.shown = 15; renderActu(); });
    $("flang").addEventListener("change", () => { state.shown = 15; renderActu(); });
    $("fday").addEventListener("change", () => { state.day = $("fday").value; state.shown = 15; renderActu(); });
    $("fday-x").addEventListener("click", () => { state.day = ""; state.shown = 15; renderActu(); });
    $("newf").addEventListener("click", () => { state.newOnly = false; state.shown = 15; renderActu(); });
    $("mini").addEventListener("click", (e) => { // mini-briefing
      if (e.target.closest(".mx")) { state.miniOff = true; renderMini(); }
      else if (e.target.closest(".m-all")) { state.newOnly = true; state.theme = "all"; state.day = ""; state.shown = 15; show("actu"); window.scrollTo(0, 0); }
      else if (e.target.closest(".m-brief")) { brief.i = 0; show("briefing"); }
    });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") writeSeen(); }); // on retient le moment où l'on quitte l'appli
    addEventListener("pagehide", writeSeen);
    $("more").addEventListener("click", () => { state.shown += 12; renderActu(); });

    $("tiles").addEventListener("click", (e) => { const t = e.target.closest(".tile"); if (t) openPanel(shownSources[t.dataset.i]); });
    scrim.addEventListener("click", closePanel);
    panel.addEventListener("click", (e) => { if (e.target.closest(".x")) closePanel(); });

    $("b-prev").addEventListener("click", () => goBrief(brief.i - 1));
    $("b-next").addEventListener("click", () => goBrief(brief.i + 1));
    $("b-segs").addEventListener("click", (e) => { const b = e.target.closest(".seg"); if (b) goBrief(Number(b.dataset.k)); });
    $("b-slide").addEventListener("click", (e) => { const b = e.target.closest("[data-go]"); if (b) show(b.dataset.go); });
    let startX = null; // balayage au doigt
    $("b-stage").addEventListener("touchstart", (e) => { startX = e.touches[0].clientX; }, { passive: true });
    $("b-stage").addEventListener("touchend", (e) => { if (startX === null) return; const dx = e.changedTouches[0].clientX - startX; if (Math.abs(dx) > 50) goBrief(brief.i + (dx < 0 ? 1 : -1)); startX = null; });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closePanel();
      if (state.view !== "briefing" || /input|textarea|select/i.test(document.activeElement.tagName)) return;
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); goBrief(brief.i + 1); } else if (e.key === "ArrowLeft") goBrief(brief.i - 1);
    });
    window.addEventListener("hashchange", () => { const v = location.hash.slice(1); if (VIEWS.includes(v) && v !== state.view) show(v); });
  }

  async function init() {
    state.since = readSeen();
    bindEvents();
    addEventListener("resize", () => { placeViewGlide(); if (state.view === "actu") placeTabGlide(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { placeViewGlide(); if (state.view === "actu") placeTabGlide(); });
    try {
      const res = await fetch("data/articles.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.articles = (data.articles || []).slice().sort((a, b) => b.date.localeCompare(a.date));
      state.sources = data.sources || [];
      state.generatedAt = data.generated_at;
      buildBrief();
      addMotif($("b-stage")); // le motif Hoplite anime aussi l'écran du briefing
      renderUne();
      renderSources();
      document.body.classList.remove("loading"); // les blocs gris laissent la place aux articles
      show(VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "une");
    } catch (err) {
      document.body.classList.remove("loading");
      $("v-une").innerHTML = `<p class="empty">Impossible de charger les données (${esc(err.message)}).</p>`;
    }
  }

  // Installation comme appli et consultation hors connexion (voir sw.js)
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => { /* le site marche sans */ }));

  init();
})();
