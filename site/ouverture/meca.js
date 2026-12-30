// Ouvertures « mécaniques » (verrou, écrou, engrenages, porte de coffre), chargées à la demande.
import { X, an, wait, el, bandes, colonnes, DISC, CUIVRE, SEC, CLAC, EASE } from "./outils.js";

export const LISTE = [
  { id: "meca-verrou", nom: "Le verrou", txt: "Le disque Hoplite arrive coupé en deux, les deux moitiés se verrouillent dans une bague d'acier boulonnée, la bague claque trois crans, puis tout s'ouvre et l'écran se déroule en bandes." },
  { id: "meca-ecrou", nom: "L'écrou", txt: "Un gros écrou en cuivre se visse en 3D, serre par à-coups avec le disque en son centre, puis se dévisse en passant devant la caméra pendant que l'écran se déroule en bandes." },
  { id: "meca-engrenages", nom: "Les engrenages", txt: "Trois engrenages s'engrènent pour de vrai (le gros en cuivre porte le disque), s'emballent, calent d'un coup, puis s'écartent pendant que l'écran se déroule." },
  { id: "meca-coffre", nom: "La porte de coffre", txt: "Huit lames d'acier rivetées ferment l'écran autour d'une bague et du disque. Elles s'écartent comme une porte de coffre-fort. (Pas de bandes ici : les lames en tiennent lieu.)" },
];

function css() {
  if (document.getElementById("oc-meca-css")) return;
  const s = document.createElement("style"); s.id = "oc-meca-css";
  s.textContent = `
  .oc-cols { position: absolute; inset: 0; }
  .oc-col { position: absolute; top: 0; will-change: transform; }
  .oc-scene { position: absolute; inset: 0; perspective: 900px; perspective-origin: 50% 50%; }
  .oc-g { position: absolute; width: 0; height: 0; transform-style: preserve-3d; }
  .oc-p3 { position: absolute; left: 0; top: 0; transform-style: preserve-3d; }
  .oc-lay { position: absolute; inset: 0; }
  .oc-lay svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .oc-moitie { position: absolute; background-repeat: no-repeat; filter: drop-shadow(0 6px 7px rgba(0, 0, 0, .55)); }
  .oc-flash { position: absolute; border: 3px solid #e6b794; border-radius: 50%; pointer-events: none; }`;
  document.head.appendChild(s);
}

let gid = 0;
const nb = (p) => { p.catch(() => {}); return p; }; // animation lancée sans attente : on ignore l'annulation

function metal(id, kind) {
  const s = kind === "cuivre" ? [["0", "#f6d6b4"], [".38", "#d8935f"], [".72", "#9a5c2c"], ["1", "#5e3718"]] : [["0", "#86a0b6"], [".4", "#3f5a72"], [".75", "#22394e"], ["1", "#132636"]];
  return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${s.map((x) => `<stop offset="${x[0]}" stop-color="${x[1]}"/>`).join("")}</linearGradient>`;
}
function gearPath(R, N, d) {
  const s = 2 * Math.PI / N, root = R - d, pts = [];
  for (let i = 0; i < N; i++) { const a = i * s; [[root, .04], [R, .18], [R, .40], [root, .54]].forEach(([r, k]) => pts.push([r * Math.cos(a + k * s), r * Math.sin(a + k * s)])); }
  return "M" + pts.map((p) => p[0].toFixed(2) + " " + p[1].toFixed(2)).join("L") + "Z";
}
function piece(size, layers, draw) { // pièce épaisse : copies décalées en profondeur, les plus profondes plus sombres
  const w = el(`<div class="oc-p3" style="width:${size}px;height:${size}px;margin:${-size / 2}px 0 0 ${-size / 2}px"></div>`);
  for (let i = layers - 1; i >= 0; i--) {
    const l = el(`<div class="oc-lay" style="transform:translateZ(${-i * 3}px);${i ? `filter:brightness(${1 - i * .11})` : ""}"></div>`);
    l.innerHTML = draw(i === 0, "ocm" + (++gid)); w.appendChild(l);
  }
  return w;
}
function engrenage(R, N, d, kind, opt) {
  opt = opt || {}; const size = 2 * R + 10, root = R - d, hub = opt.hub || root * .5;
  return piece(size, opt.layers || 4, (top, id) => `<svg viewBox="${-R - 5} ${-R - 5} ${size} ${size}"><defs>${metal(id, kind)}</defs>
    <path d="${gearPath(R, N, d)}" fill="url(#${id})" stroke="rgba(255,255,255,.4)" stroke-width="1.3"/>
    ${top ? `<circle r="${root * .86}" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="3"/><circle r="${root * .88}" fill="none" stroke="rgba(255,255,255,.2)" stroke-width="1.2"/>
    ${(opt.bolts ? Array.from({ length: opt.bolts }, (_, k) => { const a = k * 2 * Math.PI / opt.bolts; return `<circle cx="${(root * .7 * Math.cos(a)).toFixed(1)}" cy="${(root * .7 * Math.sin(a)).toFixed(1)}" r="${Math.max(3, root * .06).toFixed(1)}" fill="#0a1a28" stroke="rgba(255,255,255,.45)" stroke-width="1.2"/>`; }).join("") : "")}
    <circle r="${hub}" fill="#0a1a28" stroke="${kind === "cuivre" ? "#e6b794" : "#ca814d"}" stroke-width="2.5"/>` : ""}</svg>`);
}
function ecrou(R) {
  const hex = (r) => Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 6 + k * Math.PI / 3; return (r * Math.cos(a)).toFixed(1) + "," + (r * Math.sin(a)).toFixed(1); }).join(" ");
  return piece(2 * R + 10, 7, (top, id) => `<svg viewBox="${-R - 5} ${-R - 5} ${2 * R + 10} ${2 * R + 10}"><defs>${metal(id, "cuivre")}</defs>
    <polygon points="${hex(R)}" fill="url(#${id})" stroke="rgba(255,255,255,.45)" stroke-width="1.5" stroke-linejoin="round"/>
    ${top ? `<polygon points="${hex(R * .86)}" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="3" stroke-linejoin="round"/><polygon points="${hex(R * .84)}" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="1.2" stroke-linejoin="round"/>
    <circle r="${R * .55}" fill="#0a1a28" stroke="#e6b794" stroke-width="2.5"/><circle r="${R * .49}" fill="none" stroke="rgba(230,183,148,.35)" stroke-width="1.5"/><circle r="${R * .43}" fill="none" stroke="rgba(230,183,148,.22)" stroke-width="1.5"/>` : ""}</svg>`);
}
const disque = (d) => el(`<div class="oc-moitie" style="left:${-d / 2}px;top:${-d / 2}px;width:${d}px;height:${d}px;background-image:url('${DISC.src}');background-size:${d}px ${d}px"></div>`);
function flash(g, d) { const f = el(`<div class="oc-flash" style="left:${-d / 2}px;top:${-d / 2}px;width:${d}px;height:${d}px"></div>`); g.appendChild(f); nb(an(f, [{ transform: "scale(.7)", opacity: .95 }, { transform: "scale(2.6)", opacity: 0 }], 480, { e: "ease-out" })); }
function secoue(S, f) { f = f || 1; S.animate([{ transform: "none" }, { transform: `translate(${-3 * f}px,${2 * f}px)` }, { transform: `translate(${3 * f}px,${-2 * f}px)` }, { transform: `translate(${-2 * f}px,${1 * f}px)` }, { transform: "none" }], { duration: 230 * X.K }); }

async function verrou(S, cols, g) {
  const bague = engrenage(118, 14, 14, "acier", { bolts: 6, hub: 62, layers: 5 });
  const L = disque(118), R = disque(118);
  L.style.clipPath = "inset(0 50% 0 0)"; R.style.clipPath = "inset(0 0 0 50%)"; L.style.transformOrigin = "50% 50%"; R.style.transformOrigin = "50% 50%";
  g.append(bague, L, R);
  nb(an(bague, [{ transform: "rotateX(30deg) rotateZ(-90deg) scale(.5)", opacity: 0 }, { transform: "rotateX(14deg) rotateZ(0) scale(1)", opacity: 1 }], 600));
  nb(an(L, [{ transform: "translateX(-170px) rotateY(75deg)", opacity: 0 }, { transform: "none", opacity: 1 }], 560, { e: CLAC }));
  await an(R, [{ transform: "translateX(170px) rotateY(-75deg)", opacity: 0 }, { transform: "none", opacity: 1 }], 560, { e: CLAC });
  flash(g, 130); secoue(S);
  for (let k = 1; k <= 3; k++) { await wait(130); nb(an(bague, [{ transform: `rotateX(14deg) rotateZ(${(k - 1) * 40}deg)` }, { transform: `rotateX(14deg) rotateZ(${k * 40}deg)` }], 190, { e: "cubic-bezier(.3,1.7,.5,1)" })); await wait(190); secoue(S, .5); }
  await wait(160);
  nb(an(L, [{ transform: "none", opacity: 1 }, { transform: "translateX(-250px) rotateY(-55deg)", opacity: 0 }], 520, { e: SEC }));
  nb(an(R, [{ transform: "none", opacity: 1 }, { transform: "translateX(250px) rotateY(55deg)", opacity: 0 }], 520, { e: SEC }));
  nb(an(bague, [{ transform: "rotateX(14deg) rotateZ(120deg) scale(1)", opacity: 1 }, { transform: "rotateX(0) rotateZ(300deg) scale(3.4)", opacity: 0 }], 650, { e: SEC }));
  await bandes(cols, 900, 120);
}

async function ecrouAnim(S, cols, g) {
  const n = ecrou(112), d = disque(104); d.style.opacity = 0; const tilt = el('<div class="oc-p3"></div>'); tilt.append(n, d); g.append(tilt);
  nb(an(tilt, [{ transform: "rotateX(64deg) scale(.3)", opacity: 0 }, { transform: "rotateX(10deg) scale(1)", opacity: 1 }], 900, { e: "cubic-bezier(.3,.8,.3,1)" }));
  await an(n, [{ transform: "rotateZ(-720deg)" }, { transform: "rotateZ(0)" }], 900, { e: "cubic-bezier(.3,.8,.3,1)" });
  flash(g, 140); secoue(S, 1.3);
  nb(an(d, [{ transform: "scale(0)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1, offset: .6 }, { transform: "scale(1)", opacity: 1 }], 480, { e: EASE }));
  for (let k = 1; k <= 3; k++) { await wait(170); await an(n, [{ transform: `rotateZ(${(k - 1) * 20}deg)` }, { transform: `rotateZ(${k * 20}deg)` }], 160, { e: "cubic-bezier(.3,1.8,.5,1)" }); secoue(S, .4); }
  await wait(120);
  nb(an(tilt, [{ transform: "rotateX(10deg) scale(1)", opacity: 1 }, { transform: "rotateX(-8deg) scale(5)", opacity: 0 }], 750, { e: "cubic-bezier(.6,0,.9,.4)" }));
  nb(an(n, [{ transform: "rotateZ(60deg)" }, { transform: "rotateZ(560deg)" }], 750, { e: "cubic-bezier(.6,0,.9,.4)" }));
  await bandes(cols, 900, 280);
}

async function engrenages(S, cols, g) {
  const A = engrenage(100, 18, 11, "cuivre", { bolts: 6, hub: 56, layers: 5 }), B = engrenage(52.25, 9, 11, "acier", { hub: 14, layers: 5 }), C = engrenage(52.25, 9, 11, "acier", { hub: 14, layers: 5 });
  const d = disque(104); d.style.opacity = 0; const sc = el('<div class="oc-p3"></div>'); sc.append(A, B, C, d); g.append(sc);
  const PB = [111.7, -87.3], PC = [-111.7, 87.3];
  const t0 = performance.now(), my = X.run, T = 2300 * X.K, ent = .22, calage = .74, sortie = .86;
  const ease = (x) => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2, borne = (x) => Math.max(0, Math.min(1, x));
  let claque = false, sorti = false;
  await new Promise((fin, rej) => (function f(n) {
    if (my !== X.run) return rej("annulé");
    const p = borne((n - t0) / T), e = borne(p / ent), eo = 1 - Math.pow(1 - e, 3);
    const th = 740 * ease(borne((p - ent * .6) / (calage - ent * .6))) - (p > calage ? 5 * Math.sin(Math.PI * borne((p - calage) / .08)) * (1 - borne((p - calage) / .1)) : 0);
    const so = borne((p - sortie) / (1 - sortie)), sx = so * so * 520;
    sc.style.transform = `rotateX(${26 - 22 * borne((p - calage) / .2)}deg) rotateY(${-16 + 16 * borne((p - calage) / .2)}deg)`;
    A.style.transform = `rotateZ(${16.2 + th}deg) scale(${.6 + .4 * eo})`; A.style.opacity = eo;
    B.style.transform = `translate(${PB[0] * eo + sx}px,${PB[1] * eo - sx * .6}px) rotateZ(${110.4 - th * 2}deg)`; B.style.opacity = eo;
    C.style.transform = `translate(${PC[0] * eo - sx}px,${PC[1] * eo + sx * .6}px) rotateZ(${290.4 - th * 2}deg)`; C.style.opacity = eo;
    if (p >= calage && !claque) { claque = true; flash(g, 130); secoue(S, 1.4); nb(an(d, [{ transform: "scale(0)", opacity: 0 }, { transform: "scale(1.18)", opacity: 1, offset: .6 }, { transform: "scale(1)", opacity: 1 }], 420)); }
    if (p >= sortie && !sorti) { sorti = true; nb(an(d, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.5)" }], 500)); nb(an(A, [{ opacity: 1 }, { opacity: 0 }], 600, { e: "ease-in" })); nb(bandes(cols, 850, 0)); }
    if (p >= 1) fin(); else requestAnimationFrame(f);
  })(t0));
  await wait(700);
}

async function coffre(S, cols, g) {
  cols.forEach((c) => (c.style.display = "none"));
  const N = 8, R = 560, lames = [];
  for (let i = 0; i < N; i++) {
    const id = "ocir" + (++gid), a = 360 / N, h = (a / 2 + 5) * Math.PI / 180, L = el(`<div class="oc-p3" style="width:0;height:0;transform-origin:0 0"></div>`);
    L.innerHTML = `<svg width="${R}" height="${R * 2}" viewBox="0 ${-R} ${R} ${R * 2}" style="position:absolute;left:0;top:${-R}px;overflow:visible"><defs>${metal(id, "acier")}</defs>
      <polygon points="0,0 ${(R * Math.cos(-h)).toFixed(1)},${(R * Math.sin(-h)).toFixed(1)} ${(R * Math.cos(h)).toFixed(1)},${(R * Math.sin(h)).toFixed(1)}" fill="url(#${id})" stroke="#ca814d" stroke-width="2.5" stroke-linejoin="round"/>
      <polygon points="40,0 ${(R * .8 * Math.cos(-h * .8)).toFixed(1)},${(R * .8 * Math.sin(-h * .8)).toFixed(1)} ${(R * .8 * Math.cos(h * .8)).toFixed(1)},${(R * .8 * Math.sin(h * .8)).toFixed(1)}" fill="none" stroke="rgba(255,255,255,.14)" stroke-width="1.5"/>
      ${[.34, .58, .82].map((k) => `<circle cx="${(R * k).toFixed(0)}" cy="0" r="5.5" fill="#0a1a28" stroke="rgba(255,255,255,.4)" stroke-width="1.4"/>`).join("")}</svg>`;
    L.style.transform = `rotate(${i * a + a / 2}deg)`; g.appendChild(L); lames.push([L, i * a + a / 2]);
  }
  const bague = engrenage(86, 12, 10, "cuivre", { bolts: 4, hub: 52, layers: 4 }), d = disque(100); d.style.opacity = 0; g.append(bague, d);
  await an(bague, [{ transform: "scale(.2) rotateZ(-120deg)", opacity: 0 }, { transform: "scale(1) rotateZ(0)", opacity: 1 }], 520, { e: CLAC });
  nb(an(d, [{ transform: "scale(0)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1, offset: .6 }, { transform: "scale(1)", opacity: 1 }], 420));
  flash(g, 130); secoue(S);
  for (let k = 1; k <= 2; k++) { await wait(140); nb(an(bague, [{ transform: `rotateZ(${(k - 1) * 45}deg)` }, { transform: `rotateZ(${k * 45}deg)` }], 180, { e: "cubic-bezier(.3,1.7,.5,1)" })); await wait(180); secoue(S, .5); }
  await wait(150);
  lames.forEach(([L, a], i) => nb(an(L, [{ transform: `rotate(${a}deg) translateX(0)` }, { transform: `rotate(${a + 14}deg) translateX(${R + 40}px)` }], 760, { d: i % 2 ? 60 : 0, e: SEC })));
  nb(an(bague, [{ transform: "rotateZ(90deg) scale(1)", opacity: 1 }, { transform: "rotateZ(330deg) scale(2.6)", opacity: 0 }], 650, { e: SEC }));
  await an(d, [{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.6)" }], 600, { d: 120 });
  await wait(300);
}

const F = { "meca-verrou": verrou, "meca-ecrou": ecrouAnim, "meca-engrenages": engrenages, "meca-coffre": coffre };

export async function jouer(id) {
  css();
  const f = F[id]; if (!f) throw new Error("animation inconnue : " + id);
  const cols = colonnes();
  const S = el('<div class="oc-scene"></div>'), g = el(`<div class="oc-g" style="left:${X.cx}px;top:${X.cy}px"></div>`);
  S.appendChild(g);
  X.stage.appendChild(S);
  await wait(80);
  await f(S, cols, g);
  S.remove(); cols.forEach((c) => c.parentNode && c.parentNode.remove());
}
