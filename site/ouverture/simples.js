// Ouvertures légères (9) : logo, treillis, disque, bandes, mise au point, tracé, déchiffrement, onde, fente.
import { X, NUIT, CUIVRE, OCRE, EASE, SEC, LOGO, DISC, MOTIF, clamp, seg, eio, eout, wait, an, el, film, filmP, canvas, marque, colonnes, bandes as bandesAnim } from "./outils.js";

export const LISTE = [
  { id: "logo", nom: "Le logo rejoint sa place", txt: "Le logo Hoplite apparaît au centre sur le bleu nuit, puis glisse jusqu'à sa place dans l'en-tête pendant que le site apparaît." },
  { id: "treillis", nom: "Le treillis s'éveille", txt: "Le motif H de la charte s'allume depuis le centre en cuivre, puis la page se découvre." },
  { id: "disque", nom: "Le disque ouvre la page", txt: "Le disque Hoplite bat une fois, puis le site s'ouvre en cercle depuis lui, comme l'interrupteur de thème." },
  { id: "bandes", nom: "Les bandes", txt: "L'écran est découpé en bandes bleu nuit qui se retirent, une vers le haut, une vers le bas, avec un fin liseré cuivré." },
  { id: "focus", nom: "Mise au point", txt: "Un voile flou sur la page. Le logo glisse vers sa place pendant que la page devient nette." },
  { id: "trace", nom: "Le tracé", txt: "Un faisceau fait le tour du logo et en dessine le contour au trait cuivré, puis le logo se remplit." },
  { id: "dechiffre", nom: "Déchiffrement", txt: "« PQC WATCH » apparaît en hexadécimal qui se décode lettre à lettre, puis le rideau se lève." },
  { id: "onde", nom: "L'onde", txt: "Un petit disque lumineux émet des cercles fins, la page se découvre dans leur sillage." },
  { id: "fente", nom: "La fente", txt: "Deux panneaux fins, le logo coupé sur la jointure et un trait de lumière, qui s'écartent après deux claquements." },
];

export function jouer(id) { return ({ logo, treillis, disque, bandes, focus, trace, dechiffre, onde, fente })[id](); }

const pose = (x, y, s) => `translate(${x}px,${y}px) scale(${s})`;
const plein = () => { const f = el(`<div style="position:absolute;inset:0;background:${NUIT}"></div>`); X.stage.appendChild(f); return f; };

/* 1 · le logo rejoint sa place */
async function logo() {
  const f = plein(), w = 210, h = w * LOGO.height / LOGO.width, { cx, cy } = X;
  const lg = el(`<div style="position:absolute;left:0;top:0;width:${w}px;transform-origin:0 0;transform:${pose(cx - w / 2, cy - h / 2, 1)}"><img src="${LOGO.src}" alt="" style="display:block;width:100%"></div>`); X.stage.appendChild(lg);
  an(lg, [{ opacity: 0, transform: pose(cx - w / 2, cy - h / 2 + 8, .96) }, { opacity: 1, transform: pose(cx - w / 2, cy - h / 2, 1) }], 330);
  await wait(440); const b = marque();
  an(f, [{ opacity: 1 }, { opacity: 0 }], 500, { d: 130 });
  await an(lg, [{ transform: pose(cx - w / 2, cy - h / 2, 1) }, { transform: pose(b.x, b.y, b.w / w) }], 660);
}

/* 2 · le treillis s'éveille */
async function treillis() {
  const g = canvas(), { W, H, cx, cy } = X, C = { w: 228, h: 335, u: [152, 70.5], v: [76, -264] }, S = .26, M = Math.hypot(cx, cy);
  const tint = document.createElement("canvas"); tint.width = Math.ceil(C.w * S); tint.height = Math.ceil(C.h * S); const k = tint.getContext("2d"); k.drawImage(MOTIF, 0, 0, tint.width, tint.height); k.globalCompositeOperation = "source-in"; k.fillStyle = CUIVRE; k.fillRect(0, 0, tint.width, tint.height);
  const pts = []; for (let i = -16; i < 16; i++) for (let j = -16; j < 16; j++) { const x = (i * C.u[0] + j * C.v[0]) * S, y = (i * C.u[1] + j * C.v[1]) * S; if (x > -C.w * S && x < W && y > -C.h * S && y < H) pts.push([x, y]); }
  await filmP(g, 1300, (p) => {
    g.fillStyle = NUIT; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    const r = (1 - Math.pow(1 - seg(p, 0, .75), 1.8)) * M * 1.15;
    for (const [x, y] of pts) { const d = Math.hypot(x + tint.width / 2 - cx, y + tint.height / 2 - cy), q = 1 - clamp((d - (r - M * .3)) / (M * .3), 0, 1); if (q <= 0 || d > r) continue; g.globalAlpha = Math.min(1, q) * .55; g.drawImage(tint, x, y); }
    const a = Math.min(seg(p, 0, .2), 1 - seg(p, .45, .8)); if (a > 0) { const w = 64, h = w * DISC.height / DISC.width; g.globalAlpha = a; g.drawImage(DISC, cx - w / 2, cy - h / 2, w, h); }
    g.canvas.style.opacity = 1 - seg(p, .6, 1);
  });
}

/* 3 · le disque ouvre la page */
async function disque() {
  const g = canvas(), { W, H, cx, cy } = X, d0 = 92, M = Math.hypot(cx, cy) + 20;
  await filmP(g, 1100, (p) => {
    const pulse = 1 + .16 * Math.sin(Math.PI * seg(p, .05, .4)), open = eio(seg(p, .38, 1)), r = open * M;
    g.globalAlpha = 1; g.fillStyle = NUIT; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "destination-out"; g.beginPath(); g.arc(cx, cy, Math.max(0, r), 0, 7); g.fill(); g.globalCompositeOperation = "source-over";
    const w = d0 * pulse, h = w * DISC.height / DISC.width, a = 1 - seg(p, .45, .75); if (a > 0) { g.globalAlpha = a; g.drawImage(DISC, cx - w / 2, cy - h / 2, w, h); }
    if (r > 8) { g.globalAlpha = (1 - open) * .9; g.strokeStyle = CUIVRE; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); }
    g.globalAlpha = 1;
  });
}

/* 4 · les bandes */
async function bandes() {
  const g = canvas(), { W, H, cx, cy } = X, n = 2 * Math.floor(W / 56) + 1, C = W / n, m = (n - 1) / 2;
  await filmP(g, 1000, (p) => {
    for (let i = 0; i < n; i++) {
      const d = 1 - Math.abs(i - m) / m; const q = eio(seg(p, .1 + d * .22, .72 + d * .28)); if (q === 1) continue;
      const dy = (i % 2 ? 1 : -1) * q * (H + 30), x = i * C;
      g.save(); g.beginPath(); g.rect(x, dy, C + .5, H); g.clip(); g.fillStyle = NUIT; g.fillRect(x, dy, C + .5, H);
      const a = 1 - seg(p, .25, .6); if (a > 0 && Math.abs(x + C / 2 - cx) < 60) { const w = 64, h = w * DISC.height / DISC.width; g.globalAlpha = a; g.drawImage(DISC, cx - w / 2, cy - h / 2, w, h); }
      g.restore();
      if (q) { g.globalAlpha = .85; g.fillStyle = CUIVRE; g.fillRect(x, dy > 0 ? dy - 2 : dy + H, C, 2); g.globalAlpha = 1; }
    }
  });
}

/* 5 · mise au point */
async function focus() {
  const { cx, cy } = X, veil = el(`<div style="position:absolute;inset:0;background:rgba(15,36,54,.86);backdrop-filter:blur(30px);-webkit-backdrop-filter:blur(30px)"></div>`);
  const w = 200, h = w * LOGO.height / LOGO.width, lg = el(`<div style="position:absolute;left:0;top:0;width:${w}px;transform-origin:0 0;transform:${pose(cx - w / 2, cy - h / 2, 1)}"><img src="${LOGO.src}" alt="" style="display:block;width:100%;filter:drop-shadow(0 0 14px rgba(230,183,148,.35))"></div>`);
  X.stage.append(veil, lg);
  an(lg, [{ opacity: 0, transform: pose(cx - w / 2, cy - h / 2 + 6, .97) }, { opacity: 1, transform: pose(cx - w / 2, cy - h / 2, 1) }], 380);
  await wait(700); const b = marque();
  an(veil, [{ backgroundColor: "rgba(15,36,54,.86)", backdropFilter: "blur(30px)", webkitBackdropFilter: "blur(30px)" }, { backgroundColor: "rgba(15,36,54,0)", backdropFilter: "blur(0px)", webkitBackdropFilter: "blur(0px)" }], 800, { d: 80, e: SEC });
  await an(lg, [{ transform: pose(cx - w / 2, cy - h / 2, 1) }, { transform: pose(b.x, b.y, b.w / w) }], 760);
}

/* 6 · le tracé */
let EDGE = null;
function bord() {
  if (EDGE) return EDGE; const s = 190 * 2, h = Math.round(s * DISC.naturalHeight / DISC.naturalWidth), a = document.createElement("canvas"); a.width = s; a.height = h; const g = a.getContext("2d"); g.drawImage(DISC, 0, 0, s, h);
  const d = g.getImageData(0, 0, s, h), o = g.createImageData(s, h), al = (x, y) => (x < 0 || y < 0 || x >= s || y >= h ? 0 : d.data[(y * s + x) * 4 + 3]);
  for (let y = 0; y < h; y++) for (let x = 0; x < s; x++) if (al(x, y) > 110 && (al(x - 1, y) <= 110 || al(x + 1, y) <= 110 || al(x, y - 1) <= 110 || al(x, y + 1) <= 110)) { const i = (y * s + x) * 4; o.data[i] = o.data[i + 1] = o.data[i + 2] = 255; o.data[i + 3] = 255; }
  const e = document.createElement("canvas"); e.width = s; e.height = h; const q = e.getContext("2d"); q.putImageData(o, 0, 0); q.globalCompositeOperation = "lighter"; q.drawImage(e, 1, 0); q.drawImage(e, 0, 1); return (EDGE = e);
}
async function trace() {
  const g = canvas(), ed = bord(), { W, H, cx, cy } = X, w = 190, h = w * DISC.naturalHeight / DISC.naturalWidth, x0 = cx - w / 2, y0 = cy - h / 2, R = 240;
  const tmp = document.createElement("canvas"); tmp.width = W * 2; tmp.height = H * 2; const k = tmp.getContext("2d");
  await film(2100, (t) => {
    g.clearRect(0, 0, W, H); g.globalAlpha = 1 - eio(seg(t, 1500, 2050)); g.fillStyle = NUIT; g.fillRect(0, 0, W, H);
    const th = eio(seg(t, 250, 1150)) * Math.PI * 2, fill = eio(seg(t, 1000, 1450)), out = eio(seg(t, 1500, 2050));
    k.setTransform(1, 0, 0, 1, 0, 0); k.globalCompositeOperation = "source-over"; k.clearRect(0, 0, W * 2, H * 2); k.save(); k.scale(2, 2); k.beginPath(); k.moveTo(cx, cy); k.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + th); k.closePath(); k.clip(); k.drawImage(ed, x0, y0, w, h); k.restore();
    k.globalCompositeOperation = "source-in"; k.fillStyle = fill > 0 ? "#f4e2cf" : CUIVRE; k.fillRect(0, 0, W * 2, H * 2); k.globalCompositeOperation = "source-over";
    g.save(); g.globalAlpha = 1 - out; g.shadowColor = CUIVRE; g.shadowBlur = 10; g.drawImage(tmp, 0, 0, W, H); g.shadowBlur = 0;
    if (th > 0 && th < Math.PI * 2 - .02) { const a = -Math.PI / 2 + th, gr = g.createLinearGradient(cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R); gr.addColorStop(0, "rgba(230,183,148,0)"); gr.addColorStop(.35, "rgba(230,183,148,.55)"); gr.addColorStop(1, "rgba(230,183,148,0)"); g.strokeStyle = gr; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke(); }
    g.globalAlpha = fill * (1 - out); const s2 = 1 + .22 * out; g.translate(cx, cy); g.scale(s2, s2); g.drawImage(DISC, -w / 2, -h / 2, w, h); g.restore(); g.globalAlpha = 1;
  });
}

/* 7 · déchiffrement */
async function dechiffre() {
  const { H, cx, cy } = X, TXT = "PQC WATCH", HEX = "0123456789ABCDEF<>/+=#", hx = () => HEX[Math.floor(Math.random() * 16)];
  const ecr = el(`<div style="position:absolute;inset:0;background:${NUIT}"></div>`);
  const mot = el(`<div style="position:absolute;left:0;right:0;top:${cy - 26}px;text-align:center;font:600 34px 'Courier New',monospace;letter-spacing:.32em;color:#fff;padding-left:.32em;white-space:pre">${[...TXT].map(() => "<span>&nbsp;</span>").join("")}</div>`);
  const ligne = el(`<div style="position:absolute;left:${cx - 90}px;top:${cy + 28}px;width:180px;height:1px;background:linear-gradient(90deg,transparent,${OCRE},transparent)"></div>`);
  const flux = [0, 1].map((i) => el(`<div style="position:absolute;left:0;right:0;top:${cy + (i ? 70 : -92)}px;text-align:center;font:11px 'Courier New',monospace;letter-spacing:.2em;color:rgba(230,183,148,.4);white-space:nowrap;overflow:hidden"></div>`));
  X.stage.append(ecr, mot, ligne, ...flux); const sp = [...mot.children];
  an(ligne, [{ transform: "scaleX(0)", opacity: 0 }, { transform: "scaleX(1)", opacity: 1 }], 500, { d: 1000 });
  await film(1650, (t) => {
    sp.forEach((s, i) => { const ts = 380 + i * 85; if (TXT[i] === " ") return; if (t >= ts) { s.textContent = TXT[i]; s.style.color = "#fff"; } else if (t > 150) { s.textContent = HEX[Math.floor(Math.random() * HEX.length)]; s.style.color = "rgba(230,183,148,.75)"; } });
    flux.forEach((f, i) => { f.style.opacity = (i ? seg(t, 300, 900) : seg(t, 200, 800)) * (1 - seg(t, 1300, 1650)); f.textContent = Array.from({ length: 30 }, () => hx() + hx()).join(" "); });
  });
  ecr.style.borderBottom = "2px solid " + CUIVRE;
  await Promise.all([an(ecr, [{ transform: "none" }, { transform: `translateY(${-H - 4}px)` }], 760, { e: SEC }), an(mot, [{ transform: "none", opacity: 1 }, { transform: `translateY(${-H * .45}px)`, opacity: 0 }], 600, { e: SEC }), an(ligne, [{ opacity: 1 }, { opacity: 0 }], 300), ...flux.map((f) => an(f, [{ opacity: 0 }, { opacity: 0 }], 10))]);
}

/* 8 · l'onde */
async function onde() {
  const g = canvas(), { W, H, cx, cy } = X, M = Math.hypot(cx, cy) + 30;
  await film(1900, (t) => {
    g.clearRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.fillStyle = NUIT; g.fillRect(0, 0, W, H);
    const r = eout(seg(t, 450, 1650)) * M, ov0 = seg(t, 380, 700);
    g.globalCompositeOperation = "destination-out"; const gr = g.createRadialGradient(cx, cy, Math.max(0, r - 70), cx, cy, Math.max(1, r)); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over";
    for (let k = 0; k < 4; k++) { const rk = eout(seg(t, 450 + k * 160, 1500 + k * 160)) * M * .98; if (rk < 2 || rk > M) continue; g.strokeStyle = `rgba(230,183,148,${(1 - rk / M) * (k ? .45 : .8) * ov0})`; g.lineWidth = k ? .8 : 1.2; g.beginPath(); g.arc(cx, cy, rk, 0, 7); g.stroke(); }
    const p = 1 + .1 * Math.sin(Math.PI * seg(t, 250, 700)), w = 62 * p, h = w * DISC.naturalHeight / DISC.naturalWidth, al = clamp(seg(t, 0, 300) - seg(t, 700, 1000), 0, 1);
    if (al > 0) { g.globalAlpha = al; g.shadowColor = CUIVRE; g.shadowBlur = 16 * al; g.drawImage(DISC, cx - w / 2, cy - h / 2, w, h); g.shadowBlur = 0; g.globalAlpha = 1; }
  });
}

/* 9 · la fente */
async function fente() {
  const { H, cx, cy } = X, D = 156, h = D * DISC.naturalHeight / DISC.naturalWidth, fond = "repeating-linear-gradient(90deg,rgba(255,255,255,.022) 0 1px,transparent 1px 4px),linear-gradient(180deg,#0e2132,#0f2436 50%,#0b1b29)";
  const moitie = (gauche) => el(`<div style="position:absolute;${gauche ? "left:0" : `left:${cx}px`};top:0;width:${cx}px;height:${H}px;background:${fond};box-shadow:${gauche ? "10px" : "-10px"} 0 30px rgba(0,0,0,.5)"><div style="position:absolute;${gauche ? "right:0" : "left:0"};top:${cy - h / 2}px;width:${D / 2}px;height:${h}px;background:url(${DISC.src}) ${gauche ? 0 : -D / 2}px 0/${D}px ${h}px no-repeat;filter:drop-shadow(0 0 10px rgba(230,183,148,.25))"></div></div>`);
  const lp = moitie(true), rp = moitie(false);
  const fil = el(`<div style="position:absolute;left:${cx - 1}px;top:${cy - 170}px;width:2px;height:340px;background:linear-gradient(180deg,transparent,${OCRE} 20%,#fff 50%,${OCRE} 80%,transparent);box-shadow:0 0 14px ${CUIVRE},0 0 40px rgba(202,129,77,.5);z-index:3"></div>`);
  X.stage.append(lp, rp, fil); const dl = lp.firstChild, dr = rp.firstChild, CL = "cubic-bezier(.3,1.6,.5,1)";
  an(dl, [{ opacity: 0, transform: "translateX(-14px)" }, { opacity: 1, transform: "none" }], 420); an(dr, [{ opacity: 0, transform: "translateX(14px)" }, { opacity: 1, transform: "none" }], 420);
  await an(fil, [{ transform: "scaleY(0)", opacity: 0 }, { transform: "scaleY(1)", opacity: 1 }], 380);
  for (let k = 0; k < 2; k++) { await wait(120); an(dl, [{ transform: "none" }, { transform: "translateX(-7px)" }, { transform: "none" }], 200, { e: CL }); an(dr, [{ transform: "none" }, { transform: "translateX(7px)" }, { transform: "none" }], 200, { e: CL }); an(fil, [{ filter: "brightness(1)" }, { filter: "brightness(2.2)" }, { filter: "brightness(1)" }], 240); await wait(240); }
  await wait(140);
  an(fil, [{ opacity: 1, transform: "scaleY(1)" }, { opacity: 0, transform: "scaleY(1.9)" }], 700, { d: 80 });
  await Promise.all([an(lp, [{ transform: "none" }, { transform: `translateX(${-cx - 40}px)` }], 900, { e: SEC }), an(rp, [{ transform: "none" }, { transform: `translateX(${cx + 40}px)` }], 900, { e: SEC })]);
}
