// Ouvertures de l'app : outils communs aux animations (chargés seulement quand on en joue une).
// Tout est dessiné dans une « scène » de 390 px de large (la hauteur s'adapte à l'écran), mise à l'échelle sur le téléphone.
export const X = { W: 390, H: 780, cx: 195, cy: 390, K: 1, run: 0, stage: null, s: 1, ox: 0, oy: 0, opts: { grav: "aucune", fin: "bleu" } };
export const NUIT = "#0f2436", CUIVRE = "#ca814d", OCRE = "#e6b794";
export const EASE = "cubic-bezier(.2,.7,.2,1)", SEC = "cubic-bezier(.65,0,.35,1)", CLAC = "cubic-bezier(.2,.9,.3,1.25)";
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
export const eio = (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2), eout = (x) => 1 - Math.pow(1 - x, 3), ein = (x) => x * x * x;
export const decay = (t, t0, tau) => (t < t0 ? 0 : Math.exp(-(t - t0) / tau));
const ANNULE = "annulé";

export const wait = (ms) => { const my = X.run; return new Promise((res, rej) => setTimeout(() => (X.run === my ? res() : rej(ANNULE)), ms * X.K)); };
export function el(html) { const t = document.createElement("div"); t.innerHTML = html.trim(); return t.firstElementChild; }
export function an(e, kf, ms, o) {
  o = o || {}; const my = X.run;
  return e.animate(kf, { duration: ms * X.K, delay: (o.d || 0) * X.K, easing: o.e || EASE, fill: "both" }).finished.then(() => { if (X.run !== my) throw ANNULE; });
}
const img = (n) => { const i = new Image(); i.src = new URL("../assets/brand/" + n, import.meta.url).href; return i; };
export const LOGO = img("logo-horizontal-blanc.png"), DISC = img("icone-blanc.png"), MOTIF = img("motif-cell.png");
export const pret = () => Promise.all([LOGO, DISC, MOTIF].map((i) => (i.complete && i.naturalWidth ? 1 : new Promise((r) => { i.addEventListener("load", r); i.addEventListener("error", r); }))));
export const dens = () => Math.min(window.devicePixelRatio || 1, 2) * X.s;

// emplacement du logo Hoplite de l'en-tête, dans les coordonnées de la scène
export function marque() {
  const v = [...document.querySelectorAll(".brand-logo img")].find((i) => i.offsetWidth > 0);
  if (!v) return { x: X.cx - 45, y: 14, w: 90 };
  const r = v.getBoundingClientRect(); return { x: (r.left - X.ox) / X.s, y: (r.top - X.oy) / X.s, w: r.width / X.s };
}
export function canvas() {
  const c = document.createElement("canvas"), d = dens(); c.width = Math.round(X.W * d); c.height = Math.round(X.H * d); c.style.width = X.W + "px"; c.style.height = X.H + "px";
  const g = c.getContext("2d"); g.scale(d, d); X.stage.appendChild(c); return g;
}
// film : dessine à chaque image ; draw(t) reçoit le temps en ms de l'animation (sans le ralenti)
export function film(ms, draw) {
  const my = X.run;
  return new Promise((res, rej) => { const t0 = performance.now(); (function f(n) { if (X.run !== my) return rej(ANNULE); const t = (n - t0) / X.K; draw(t); if (t >= ms) res(); else requestAnimationFrame(f); })(t0); });
}
// filmP : efface puis dessine avec une progression p de 0 à 1
export function filmP(g, ms, draw) { return film(ms, (t) => { g.clearRect(0, 0, X.W, X.H); draw(clamp(t / ms, 0, 1), t); }); }
export function bandes(cols, ms, d0) { // l'écran se déroule : une bande vers le haut, une vers le bas, des bords vers le centre
  const n = cols.length, m = (n - 1) / 2;
  return Promise.all(cols.map((c, i) => { const q = 1 - Math.abs(i - m) / m, dir = i % 2 ? 1 : -1; return an(c, [{ transform: "none", borderColor: "rgba(202,129,77,0)" }, { transform: "translateY(" + dir * 12 + "px)", borderColor: "rgba(202,129,77,.9)", offset: .03 }, { transform: `translateY(${dir * (X.H + 30)}px)`, borderColor: "rgba(202,129,77,.9)" }], ms * (.62 + q * .06), { d: (d0 || 0) + ms * (.1 + q * .22), e: SEC }); }));
}
export function colonnes() { // les bandes bleu nuit qui cachent l'écran avant l'ouverture
  const n = 2 * Math.floor(X.W / 56) + 1, C = X.W / n, cw = el('<div class="oc-cols"></div>'), cols = [];
  for (let i = 0; i < n; i++) { const c = el(`<div class="oc-col" style="left:${(i * C).toFixed(2)}px;width:${(C + .6).toFixed(2)}px;height:${X.H}px;background-size:${X.W}px ${X.H}px;background-position:${(-i * C).toFixed(2)}px 0;background-image:radial-gradient(circle at ${X.cx}px ${X.cy}px,#1b3c58 0,#0f2436 55%,#0a1a28 100%);${i % 2 ? "border-top" : "border-bottom"}:2px solid rgba(202,129,77,0)"></div>`); cw.appendChild(c); cols.push(c); }
  X.stage.appendChild(cw); return cols;
}
