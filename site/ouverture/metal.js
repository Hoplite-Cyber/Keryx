// Ouvertures « métal réaliste » (WebGL) : acier brossé, logo en relief, gravures sur la cryptographie post-quantique.
// Module chargé seulement quand on joue une de ces animations.
import { X, DISC, MOTIF, pret, dens, film, clamp, seg, eio, eout, ein, decay } from "./outils.js";

export const LISTE = [
  { id: "metal-plaque", nom: "Plaque usinée (métal réaliste)", txt: "Une plaque d'acier brossé découpée en panneaux. Le logo en relief arrive coupé en deux, les deux moitiés se jettent l'une sur l'autre et claquent : éclat de lumière, léger choc. Puis les panneaux se déroulent en emportant le logo en tranches." },
  { id: "metal-meca", nom: "Mécanisme de précision (métal réaliste)", txt: "Quatre anneaux gravés sortent de la plaque et tournent à des vitesses différentes. Chacun se verrouille avec un petit à-coup, de l'extérieur vers l'intérieur. Quand tout est aligné, le logo se referme au centre d'un coup, puis les panneaux se déroulent." },
];
export const OPTIONS = [
  { cle: "grav", nom: "Gravure", choix: [["aucune", "Aucune"], ["treillis", "Treillis"], ["dechiffre", "Chiffré → clair"], ["normes", "Anneaux de normes"]] },
  { cle: "fin", nom: "Finition", choix: [["bleu", "Acier bleu nuit"], ["titane", "Titane"], ["cuivre", "Cuivre sombre"]] },
];

const VS = `attribute vec2 a; varying vec2 vUv;
void main(){ vUv = vec2(a.x * .5 + .5, .5 - a.y * .5); gl_Position = vec4(a, 0., 1.); }`;
const FS = `precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform sampler2D uH, uM, uC, uP, uS, uK;
uniform float uSweep, uFlash, uEmerge, uSplit, uBand, uText, uDec, uLat, uTextRing;
uniform vec2 uShake;
uniform vec4 uRing, uRot;
uniform vec3 uPlate, uAccent;
uniform vec2 C0;
const float LB = 240.;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }

// logo coupé en deux : la moitié gauche arrive par la gauche et en bas, la droite par la droite et en haut
float lg(sampler2D t, vec2 p){
  float d = uSplit, yo = d * .28, r = 0.;
  if (p.x < C0.x) { vec2 q = vec2(p.x + d, p.y + yo); r += texture2D(t, (q - C0) / LB + .5).a * smoothstep(C0.x + .6, C0.x - .6, q.x); }
  else            { vec2 q = vec2(p.x - d, p.y - yo); r += texture2D(t, (q - C0) / LB + .5).a * smoothstep(C0.x - .6, C0.x + .6, q.x); }
  return r;
}
float ring(float r, float a, float rk, float amt, float rot, float n, float row){
  float w = 10.;
  float plat = smoothstep(w + 1.2, w - 1.2, abs(r - rk));
  float h = plat * 6.5 * amt;
  float aa = a + rot;
  float t = abs(fract(aa * n / 6.28318) - .5);
  float band = smoothstep(rk + w - .6, rk + w - 1.8, r) * smoothstep(rk + w - 6.5, rk + w - 5.3, r);
  h -= smoothstep(.42, .5, t) * band * 3.2 * amt * (1. - uTextRing);
  if (uTextRing > 0.) {
    float v = (row + clamp(.5 - (r - rk) / 20., 0., 1.)) / 4.;
    h -= texture2D(uS, vec2(fract(aa / 6.28318), v)).a * smoothstep(w, w - 1.6, abs(r - rk)) * 2.4 * amt * uTextRing;
  }
  float da = abs(mod(aa + 3.14159, 6.28318) - 3.14159);
  h += smoothstep(3.6, 2.4, da * rk) * smoothstep(w, w - 2.2, abs(r - rk)) * 4.5 * amt;
  return h;
}
float ringM(float r, float a, float rk, float amt, float rot){
  float plat = smoothstep(11.2, 8.8, abs(r - rk));
  float da = abs(mod(a + rot + 3.14159, 6.28318) - 3.14159);
  float mk = smoothstep(3.6, 2.4, da * rk) * smoothstep(10., 7.8, abs(r - rk));
  return (plat * .35 + mk * .9) * amt;
}
// treillis Hoplite gravé (le motif H de la charte, répété sur un réseau)
float lat(vec2 p){
  const float S = .34;
  vec2 u = vec2(152., 70.5) * S, v = vec2(76., -264.) * S;
  float det = u.x * v.y - u.y * v.x;
  vec2 cr = vec2((p.x * v.y - p.y * v.x) / det, (u.x * p.y - u.y * p.x) / det), i0 = floor(cr);
  float a = 0.;
  for (int di = -1; di <= 1; di++) for (int dj = -1; dj <= 1; dj++) {
    vec2 ij = i0 + vec2(float(di), float(dj)), q = (p - (ij.x * u + ij.y * v)) / S / vec2(228., 335.);
    if (q.x >= 0. && q.x <= 1. && q.y >= 0. && q.y <= 1.) a = max(a, texture2D(uK, q).a);
  }
  return a;
}
// texte gravé : du chiffré qui devient du clair depuis le centre
float txt(vec2 p){
  vec2 uv = p / uRes;
  if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return 0.;
  vec2 cell = floor(p / vec2(13., 18.));
  float d = length((cell + .5) * vec2(13., 18.) - C0), w = smoothstep(uDec + hash(cell) * 70. - 10., uDec + hash(cell) * 70. + 10., d);
  return mix(texture2D(uP, uv).a, texture2D(uC, uv).a, w);
}
float H(vec2 p){
  float h = (vn(vec2(p.x * .004, p.y * .9)) - .5) * .26 + (vn(vec2(p.x * .02 + 7., p.y * .55)) - .5) * .14;
  h += (lg(uH, p) * 6.2 + lg(uM, p) * 1.4) * uEmerge;
  vec2 d = p - C0; float r = length(d), a = atan(d.y, d.x);
  h += ring(r, a, 100., uRing.x, uRot.x, 72., 0.) + ring(r, a, 126., uRing.y, uRot.y, 48., 1.) + ring(r, a, 152., uRing.z, uRot.z, 96., 2.) + ring(r, a, 178., uRing.w, uRot.w, 60., 3.);
  if (uText > 0.) h -= txt(p) * 1.4 * uText * smoothstep(110., 200., r);
  if (uLat > 0.) h -= lat(p) * 1.5 * uLat * smoothstep(90., 150., r);
  float C = uRes.x / 13., dx = abs(fract(p.x / C + .5) - .5) * C;
  h -= 1.8 * smoothstep(1.2, 0., dx);
  h -= 2.6 * smoothstep(4., 0., min(p.y, uRes.y - p.y));
  return h;
}
vec3 env(vec3 R, float sw){
  float y = R.y * .5 + .5;
  vec3 c = mix(vec3(.025, .04, .065), vec3(.42, .5, .6), smoothstep(.15, .95, y));
  float s1 = smoothstep(.2, 0., abs(R.x - (sw * 2. - 1.) * 1.25)) * smoothstep(1., .25, abs(R.y + .05));
  float s2 = smoothstep(.07, 0., abs(R.y - .42)) * .5;
  float s3 = smoothstep(.12, 0., abs(R.x + .62)) * .3;
  return c + vec3(1., .96, .9) * s1 * 1.5 + vec3(.8, .9, 1.) * (s2 + s3);
}
float aniso(vec3 N, vec3 T, vec3 L, float ex){
  vec3 Hh = normalize(L + vec3(0., 0., 1.)); float th = dot(T, Hh);
  return pow(sqrt(max(1. - th * th, 0.)), ex) * clamp(dot(N, L) * 1.6, 0., 1.);
}
void main(){
  vec2 p = vec2(vUv.x * uRes.x, vUv.y * uRes.y);
  float C = uRes.x / 13., ci = clamp(floor(p.x / C), 0., 12.), dd = 1. - abs(ci - 6.) / 6.;
  float q = clamp((uBand - (.1 + dd * .22)) / ((.72 + dd * .28) - (.1 + dd * .22)), 0., 1.);
  q = q < .5 ? 4. * q * q * q : 1. - pow(-2. * q + 2., 3.) / 2.;
  float dir = mod(ci, 2.) > .5 ? 1. : -1.;
  float yp = p.y - dir * q * (uRes.y + 30.);
  float alpha = smoothstep(0., 1.2, yp) * smoothstep(0., 1.2, uRes.y - yp);
  if (alpha <= 0.) { gl_FragColor = vec4(0.); return; }
  vec2 P = vec2(p.x, yp) + uShake;

  float e = .7, h0 = H(P);
  float hx = H(P + vec2(e, 0.)) - H(P - vec2(e, 0.));
  float hy = H(P + vec2(0., e)) - H(P - vec2(0., e));
  vec3 N = normalize(vec3(-hx / (2. * e), -hy / (2. * e), 1.));
  N.xy += (P - C0) / vec2(650., 1000.);
  N = normalize(N);
  float cav = (H(P + vec2(3., 0.)) + H(P - vec2(3., 0.)) + H(P + vec2(0., 3.)) + H(P - vec2(0., 3.))) * .25 - h0;

  float mk = clamp(lg(uM, P) * uEmerge, 0., 1.);
  vec2 dr = P - C0; float rr = length(dr), ar = atan(dr.y, dr.x);
  float rmk = clamp(ringM(rr, ar, 100., uRing.x, uRot.x) + ringM(rr, ar, 126., uRing.y, uRot.y) + ringM(rr, ar, 152., uRing.z, uRot.z) + ringM(rr, ar, 178., uRing.w, uRot.w), 0., 1.);
  vec3 base = mix(mix(uPlate, uPlate * 1.3 + uAccent * .1, rmk), uAccent, max(mk, clamp((rmk - .4) * 1.6, 0., 1.)));

  vec3 R = vec3(2. * N.z * N.x, 2. * N.z * N.y, 2. * N.z * N.z - 1.);
  vec3 en = env(R, uSweep);
  vec3 L1 = normalize(vec3((uSweep * 2. - 1.) * 1.4, -.5, .85)), L2 = normalize(vec3(-.75, .55, .55));
  vec3 T = normalize(vec3(1., 0., 0.) - N * N.x);
  float iso1 = pow(max(dot(N, normalize(L1 + vec3(0., 0., 1.))), 0.), 140.);
  float sp1 = mix(aniso(N, T, L1, 36.) * .9, iso1 * 1.4, mk), sp2 = mix(aniso(N, T, L2, 30.), 0., mk) * .45;
  float dif = .3 + .7 * clamp(dot(N, normalize(vec3(-.35, -.55, .8))), 0., 1.);

  float sh = lg(uH, P + vec2(5., 7.)) * uEmerge;
  float ao = (1. - .5 * sh * (1. - mk)) * (1. - clamp(cav * .14, 0., .5) + clamp(-cav * .05, 0., .12));
  float gx = abs(fract(P.x / C + .5) - .5) * C;
  ao *= 1. - .62 * smoothstep(1.5, 0., gx);
  float rim = min(P.y, uRes.y - P.y);

  // rayures fines
  vec2 sp = vec2(P.x * .93 + P.y * .37, P.y * .93 - P.x * .37);
  float scr = smoothstep(.94, 1., vn(vec2(sp.x * .011, sp.y * 1.4))) + smoothstep(.95, 1., vn(vec2(P.x * .006 + 3., P.y * 1.7))) * .6;

  vec3 F = base + (1. - base) * pow(1. - N.z, 5.);
  F = mix(F, vec3(1.), .3);
  vec3 col = base * (dif * .32 + en * .72) + F * (sp1 * 1.5 + sp2) * (1. + 1.4 * uFlash);
  col *= ao;
  col *= 1. + scr * .3 * (1. - mk);
  col += uAccent * .5 * smoothstep(1.6, 0., rim) * step(.001, uBand);
  col += vec3(1., .85, .7) * uFlash * .22 * mk;
  float lum = dot(col, vec3(.3, .55, .15));
  col += pow(max(lum - .65, 0.), 1.4) * .55 * vec3(1., .92, .85);                       // halo des reflets
  vec2 vq = (vUv - .5) * vec2(1., .62);
  col *= 1. - .5 * dot(vq, vq);                                                         // vignettage
  col += (hash(gl_FragCoord.xy + uSweep * 97.) - .5) * .04;                              // grain
  col = col / (1. + col * .32);
  col = pow(max(col, 0.), vec3(.92));
  gl_FragColor = vec4(col * alpha, alpha);
}`;

const FIN = {
  bleu: { plate: [.34, .45, .58], accent: [.96, .62, .40] },
  titane: { plate: [.60, .62, .65], accent: [.96, .62, .40] },
  cuivre: { plate: [.80, .48, .27], accent: [.74, .84, .95] },
};
const MOTS = ["ML-KEM-768", "FIPS 203", "ML-DSA-65", "FIPS 204", "SLH-DSA", "FIPS 205", "POST-QUANTUM", "PQC WATCH", "KYBER", "DILITHIUM", "SPHINCS+", "HYBRIDE", "CRQC", "Q-DAY", "NIST", "ANSSI", "BSI", "X25519", "TREILLIS", "SHOR"];
const DUREE = { "metal-plaque": 2900, "metal-meca": 3850 };

function alea(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function texteGrille(clair) { // cellules de 13x18 px de scène, sur toute la hauteur : soit tout en chiffré, soit seulement les mots
  const c = document.createElement("canvas"); c.width = 780; c.height = Math.round(X.H * 2); const x = c.getContext("2d"); x.scale(2, 2); x.font = "bold 15px 'Courier New', monospace"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff";
  const R = alea(clair ? 7 : 11), cols = 30, rows = Math.ceil(X.H / 18), HEX = "0123456789ABCDEF";
  for (let j = 0; j < rows; j++) {
    if (clair) { const m = MOTS[Math.floor(R() * MOTS.length)]; if (R() < .72) { const c0 = Math.floor(R() * (cols - m.length)); for (let i = 0; i < m.length; i++) if (m[i] !== " ") x.fillText(m[i], (c0 + i) * 13 + 6.5, j * 18 + 9.5); } }
    else for (let i = 0; i < cols; i++) if (R() < .58) x.fillText(HEX[Math.floor(R() * 16)], i * 13 + 6.5, j * 18 + 9.5);
  }
  return c;
}
function bandeAnneaux() { // une rangée de texte par anneau, qui fait exactement le tour
  const PH = ["ML-KEM-768 · FIPS 203 · ", "ML-DSA-65 · FIPS 204 · ", "SLH-DSA-128S · FIPS 205 · ", "POST-QUANTUM · CRQC · Q-DAY · HYBRIDE · "], NC = [84, 105, 127, 149];
  const c = document.createElement("canvas"); c.width = 2048; c.height = 256; const x = c.getContext("2d"); x.font = "bold 46px 'Courier New', monospace"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff";
  PH.forEach((ph, k) => { const n = NC[k], cw = 2048 / n, sx = cw / (27.6 * 1.05); for (let i = 0; i < n; i++) { x.save(); x.translate((i + .5) * cw, k * 64 + 33); x.scale(sx, 1); x.fillText(ph[i % ph.length], 0, 0); x.restore(); } });
  return c;
}
function secousse(t, t0, amp) { const d = decay(t, t0, 110); return [amp * d * Math.sin((t - t0) * .11), amp * .6 * d * Math.cos((t - t0) * .09)]; }
function etatPlaque(t) {
  const tI = 900, sh = secousse(t, tI, 5);
  return { sweep: .04 + .96 * seg(t, 100, 2100), flash: decay(t, tI, 150), emerge: eio(seg(t, 150, 750)), split: 170 * (1 - ein(seg(t, 380, tI))), band: seg(t, 1700, 2800), shx: sh[0], shy: sh[1], ring: [0, 0, 0, 0], rot: [0, 0, 0, 0],
    text: eio(seg(t, 150, 650)), dec: -80 + 760 * eio(seg(t, tI + 20, tI + 1000)), lat: eio(seg(t, 100, 950)) };
}
function etatMeca(t) {
  const lock = [1600, 1400, 1200, 1000], dirs = [1, -1, 1, -1], A = [14, 11, 9, 7], ring = [], rot = [];
  let sx = 0, sy = 0, fl = 0;
  for (let k = 0; k < 4; k++) {
    ring.push(eio(seg(t, 100 + (3 - k) * 110, 650 + (3 - k) * 110)) * (1 - eio(seg(t, 2500, 2900))));
    const tail = t >= lock[k] ? .07 * Math.exp(-(t - lock[k]) / 85) * Math.sin((t - lock[k]) * .07) : 0;
    rot.push(dirs[k] * (A[k] * (1 - eout(seg(t, 200, lock[k]))) + tail));
    const s = secousse(t, lock[k], 1.6); sx += s[0]; sy += s[1]; fl = Math.max(fl, .5 * decay(t, lock[k], 110));
  }
  const tI = 1950, s2 = secousse(t, tI, 6);
  return { sweep: .04 + .96 * seg(t, 100, 2800), flash: Math.max(fl, decay(t, tI, 160)), emerge: eio(seg(t, 1300, 1900)), split: 230 * (1 - ein(seg(t, 1500, tI))), band: seg(t, 2650, 3750), shx: sx + s2[0], shy: sy + s2[1], ring, rot,
    text: eio(seg(t, 200, 800)), dec: -80 + 760 * eio(seg(t, tI + 20, tI + 1000)), lat: eio(seg(t, 200, 1100)) };
}

export async function jouer(id) {
  await pret();
  const cv = document.createElement("canvas"), d = dens();
  cv.width = Math.round(X.W * d); cv.height = Math.round(X.H * d); cv.style.cssText = "position:absolute;left:0;top:0;width:" + X.W + "px;height:" + X.H + "px;display:block";
  const gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) throw new Error("webgl");
  const grav = X.opts.grav || "aucune", f = FIN[X.opts.fin] || FIN.bleu, U = {};
  try {
    const sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    ["uRes", "C0", "uH", "uM", "uC", "uP", "uS", "uK", "uSweep", "uFlash", "uEmerge", "uSplit", "uBand", "uText", "uDec", "uLat", "uTextRing", "uShake", "uRing", "uRot", "uPlate", "uAccent"].forEach((n) => (U[n] = gl.getUniformLocation(prog, n)));
    gl.uniform2f(U.uRes, X.W, X.H); gl.uniform2f(U.C0, X.cx, X.cy); ["uH", "uM", "uC", "uP", "uS", "uK"].forEach((n, i) => gl.uniform1i(U[n], i));
    const envoyer = (unit, source, repete) => {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      const w = repete ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    };
    const logo = (blur) => {
      const S = 960, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d"), w = 600, h = w * DISC.naturalHeight / DISC.naturalWidth;
      if (blur) { if ("filter" in x) x.filter = "blur(" + blur + "px)"; else for (let i = 0; i < 40; i++) { x.globalAlpha = .1; x.drawImage(DISC, S / 2 - w / 2 + Math.cos(i) * blur * .6 * (i % 5) / 4, S / 2 - h / 2 + Math.sin(i * 2.3) * blur * .6 * (i % 5) / 4, w, h); } }
      x.drawImage(DISC, S / 2 - w / 2, S / 2 - h / 2, w, h); return c;
    };
    envoyer(0, logo(9)); envoyer(1, logo(0)); envoyer(2, texteGrille(false)); envoyer(3, texteGrille(true)); envoyer(4, bandeAnneaux(), true); envoyer(5, MOTIF);

    const etat = id === "metal-plaque" ? etatPlaque : etatMeca;
    X.stage.appendChild(cv);
    await film(DUREE[id], (t) => {
      const s = etat(t);
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(U.uSweep, s.sweep); gl.uniform1f(U.uFlash, s.flash); gl.uniform1f(U.uEmerge, s.emerge); gl.uniform1f(U.uSplit, s.split); gl.uniform1f(U.uBand, s.band);
      gl.uniform1f(U.uText, grav === "dechiffre" ? s.text : 0); gl.uniform1f(U.uDec, s.dec); gl.uniform1f(U.uLat, grav === "treillis" ? s.lat : 0); gl.uniform1f(U.uTextRing, grav === "normes" ? 1 : 0);
      gl.uniform2f(U.uShake, s.shx, s.shy); gl.uniform4fv(U.uRing, s.ring); gl.uniform4fv(U.uRot, s.rot); gl.uniform3fv(U.uPlate, f.plate); gl.uniform3fv(U.uAccent, f.accent);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
  } finally {
    const e = gl.getExtension("WEBGL_lose_context"); if (e) e.loseContext();
    cv.remove();
  }
}
