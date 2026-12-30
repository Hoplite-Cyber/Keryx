// Ouverture de l'app : lecteur d'animations + panneau caché pour choisir (chargé à la demande).
import { X, clamp } from "./outils.js";
import { pret } from "./outils.js";

const CLE = "pqc-ouverture";
const GROUPES = [
  { mod: "simples", titre: "Légères", test: (id) => !id.startsWith("meca-") && !id.startsWith("metal-") },
  { mod: "meca", titre: "Mécaniques (3D, dessin)", test: (id) => id.startsWith("meca-") },
  { mod: "metal", titre: "Métal réaliste (WebGL)", test: (id) => id.startsWith("metal-") },
];
const charge = { simples: () => import("./simples.js"), meca: () => import("./meca.js"), metal: () => import("./metal.js") };
const modules = {};
const mod = (n) => modules[n] || (modules[n] = charge[n]());
const modDe = (id) => (id.startsWith("meca-") ? "meca" : id.startsWith("metal-") ? "metal" : "simples");

export function lireChoix() { try { return JSON.parse(localStorage.getItem(CLE)) || null; } catch (e) { return null; } }
function ecrireChoix(c) { try { if (c) localStorage.setItem(CLE, JSON.stringify(c)); else localStorage.removeItem(CLE); } catch (e) { /* stockage indisponible */ } }

function scene() {
  let ov = document.getElementById("ouv");
  if (!ov) { ov = document.createElement("div"); ov.id = "ouv"; ov.setAttribute("aria-hidden", "true"); ov.style.cssText = "position:fixed;inset:0;z-index:9999;overflow:hidden;touch-action:manipulation"; document.body.appendChild(ov); }
  const s = innerWidth <= 600 ? innerWidth / 390 : innerHeight / 780;
  X.s = s; X.W = innerWidth / s; X.H = innerHeight / s; X.cx = X.W / 2; X.cy = X.H / 2; X.ox = 0; X.oy = 0;
  ov.innerHTML = ""; const st = document.createElement("div"); st.style.cssText = `position:absolute;left:0;top:0;width:${X.W}px;height:${X.H}px;transform:scale(${s});transform-origin:0 0;overflow:hidden`;
  ov.appendChild(st); X.stage = st; return ov;
}
function nettoyer() { const ov = document.getElementById("ouv"); if (ov) ov.remove(); X.stage = null; const v = document.getElementById("ouv-voile"); if (v) v.remove(); }

let enCours = false;
// joue une animation ; retourne quand elle est finie (ou interrompue d'un toucher)
export async function jouer(id, opts) {
  X.run++; const my = X.run; enCours = true;
  if (opts) Object.assign(X.opts, opts);
  const ov = scene(); ov.addEventListener("pointerdown", () => { if (X.run === my) { X.run++; } }, { once: true });
  try {
    const m = await mod(modDe(id)); await pret();
    if (X.run !== my) return;
    const fin = m.jouer(id);
    requestAnimationFrame(() => requestAnimationFrame(() => { const v = document.getElementById("ouv-voile"); if (v) v.remove(); }));
    await fin;
  } catch (e) { if (e !== "annulé" && !(e && e.message === "webgl")) console.warn("ouverture", e); if (e && e.message === "webgl") { const m = await mod("simples"); X.run++; scene(); await m.jouer("focus").catch(() => {}); } }
  if (X.run === my || true) { enCours = false; if (document.getElementById("ouv") && X.run === my) nettoyer(); }
}

/* ---------- panneau de choix ---------- */
let panneau = null;
function css() {
  if (document.getElementById("ouv-css")) return;
  const s = document.createElement("style"); s.id = "ouv-css";
  s.textContent = `
  #ouv-p{position:fixed;inset:0;z-index:9000;display:flex;align-items:flex-end;justify-content:center;background:rgba(5,12,19,.55);transition:opacity .25s}
  #ouv-p[hidden]{display:none} #ouv-p.cache{opacity:0;pointer-events:none}
  #ouv-p .feuille{background:var(--surf);color:var(--txt);width:100%;max-width:560px;max-height:88vh;border-radius:14px 14px 0 0;display:flex;flex-direction:column;box-shadow:0 -10px 40px rgba(0,0,0,.35);animation:ouvmont .28s cubic-bezier(.2,.7,.2,1)}
  @keyframes ouvmont{from{transform:translateY(40px);opacity:0}}
  #ouv-p header{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid var(--filet)}
  #ouv-p h2{margin:0;font-size:1.05rem} #ouv-p .x{border:0;background:none;color:inherit;font-size:1.5rem;line-height:1;cursor:pointer;padding:4px 8px}
  #ouv-p .corps{overflow:auto;padding:6px 18px 12px;-webkit-overflow-scrolling:touch}
  #ouv-p h3{font-size:.74rem;letter-spacing:.08em;text-transform:uppercase;color:var(--gris);margin:16px 0 6px}
  #ouv-p .it{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:1px solid var(--filet);background:transparent;color:inherit;border-radius:6px;padding:10px 12px;margin:0 0 6px;font:inherit;cursor:pointer}
  #ouv-p .it:hover{background:var(--hover)} #ouv-p .it[aria-pressed=true]{border-color:var(--cuivre);box-shadow:inset 3px 0 0 var(--cuivre)}
  #ouv-p .it b{display:block;font-weight:600;font-size:.95rem} #ouv-p .it small{display:block;color:var(--gris);font-size:.8rem;line-height:1.35;margin-top:2px}
  #ouv-p .it .pl{margin-left:auto;font-size:.78rem;color:var(--accent-text);white-space:nowrap}
  #ouv-p .opts{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 6px} #ouv-p .opts button{border:1px solid var(--filet);background:transparent;color:inherit;border-radius:999px;padding:6px 12px;font:inherit;font-size:.85rem;cursor:pointer}
  #ouv-p .opts button[aria-pressed=true]{background:var(--btn-bg);color:var(--btn-fg);border-color:var(--btn-bg)}
  #ouv-p footer{display:flex;gap:8px;flex-wrap:wrap;padding:12px 18px calc(12px + env(safe-area-inset-bottom));border-top:1px solid var(--filet)}
  #ouv-p footer button{flex:1;min-width:110px;border:1px solid var(--filet);background:transparent;color:inherit;border-radius:6px;padding:11px 12px;font:inherit;font-weight:600;cursor:pointer}
  #ouv-p footer .ok{background:var(--btn-bg);color:var(--btn-fg);border-color:var(--btn-bg)}
  #ouv-p .note{font-size:.8rem;color:var(--gris);margin:8px 0 0}
  @media (prefers-reduced-motion:reduce){#ouv-p .feuille{animation:none}#ouv-p{transition:none}}`;
  document.head.appendChild(s);
}

export async function ouvrirPanneau() {
  if (panneau) return; css();
  const [simples, meca, metal] = await Promise.all([mod("simples"), mod("meca").catch(() => null), mod("metal").catch(() => null)]);
  const mods = { simples, meca, metal };
  const sauve = lireChoix() || { id: "aucune" }; let sel = sauve.id; X.opts.grav = sauve.grav || X.opts.grav; X.opts.fin = sauve.fin || X.opts.fin;
  const reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const p = panneau = document.createElement("div"); p.id = "ouv-p"; p.setAttribute("role", "dialog"); p.setAttribute("aria-modal", "true"); p.setAttribute("aria-label", "Ouverture de l'app");
  p.innerHTML = `<div class="feuille"><header><h2>Ouverture de l'app</h2><button class="x" type="button" aria-label="Fermer">×</button></header><div class="corps"></div><footer><button type="button" data-a="ap">Aperçu</button><button type="button" class="ok" data-a="ok">Garder ce choix</button></footer></div>`;
  const corps = p.querySelector(".corps");
  const optsCorps = document.createElement("div");
  const liste = document.createElement("div");
  function item(id, nom, txt, sautLigne) { const b = document.createElement("button"); b.type = "button"; b.className = "it"; b.dataset.id = id; b.innerHTML = `<span><b></b><small></small></span><span class="pl"></span>`; b.querySelector("b").textContent = nom; b.querySelector("small").textContent = txt; return b; }
  liste.appendChild(item("aucune", "Aucune", "L'app s'ouvre directement, sans animation."));
  for (const g of GROUPES) { const m = mods[g.mod]; if (!m) continue; const h = document.createElement("h3"); h.textContent = g.titre; liste.appendChild(h); for (const e of m.LISTE.filter((x) => g.test(x.id))) liste.appendChild(item(e.id, e.nom, e.txt)); }
  const ra = document.createElement("div"); ra.innerHTML = `<h3>Réglages</h3><div class="opts" id="ouv-ralenti"><button type="button" aria-pressed="false">Ralenti ×3</button></div>${reduit ? '<p class="note">Ton téléphone demande moins d\'animations : l\'ouverture ne se joue pas toute seule, seulement ici en aperçu.</p>' : ""}`;
  corps.append(liste, optsCorps, ra);

  function rafraichir() {
    liste.querySelectorAll(".it").forEach((b) => { b.setAttribute("aria-pressed", String(b.dataset.id === sel)); b.querySelector(".pl").textContent = b.dataset.id === sauve.id ? "✓ en place" : ""; });
    optsCorps.innerHTML = ""; const m = mods[modDe(sel)];
    if (m && m.OPTIONS) for (const o of m.OPTIONS) { const t = document.createElement("h3"); t.textContent = o.nom; const r = document.createElement("div"); r.className = "opts"; for (const [v, n] of o.choix) { const b = document.createElement("button"); b.type = "button"; b.textContent = n; b.setAttribute("aria-pressed", String(X.opts[o.cle] === v)); b.addEventListener("click", () => { X.opts[o.cle] = v; rafraichir(); apercu(); }); r.appendChild(b); } optsCorps.append(t, r); }
  }
  async function apercu() {
    if (sel === "aucune") return; p.classList.add("cache"); await new Promise((r) => setTimeout(r, 120));
    await jouer(sel); p.classList.remove("cache");
  }
  liste.addEventListener("click", (e) => { const b = e.target.closest(".it"); if (!b) return; sel = b.dataset.id; rafraichir(); apercu(); });
  ra.querySelector("#ouv-ralenti button").addEventListener("click", (e) => { X.K = X.K === 1 ? 3 : 1; e.currentTarget.setAttribute("aria-pressed", String(X.K !== 1)); });
  const fermer = () => { X.run++; nettoyer(); p.remove(); panneau = null; document.removeEventListener("keydown", cle); };
  const cle = (e) => { if (e.key === "Escape") fermer(); };
  document.addEventListener("keydown", cle);
  p.querySelector(".x").addEventListener("click", fermer);
  p.addEventListener("click", (e) => { if (e.target === p) fermer(); });
  p.querySelector("[data-a=ap]").addEventListener("click", apercu);
  p.querySelector("[data-a=ok]").addEventListener("click", () => { if (sel === "aucune") ecrireChoix(null); else ecrireChoix({ id: sel, grav: X.opts.grav, fin: X.opts.fin }); sauve.id = sel; rafraichir(); const bt = p.querySelector("[data-a=ok]"); bt.textContent = "Enregistré ✓"; setTimeout(fermer, 700); });
  rafraichir(); document.body.appendChild(p); p.querySelector(".x").focus();
}
