// A Nina, os ratos e os gatos: feitos de elipsoides com pelo, sem ficheiros de fora.
import * as T from '../bibliotecas/three.module.min.js';
import { U, LUZ } from './casa.js?v=2';
const { sin, cos, abs, max, min, PI, hypot } = Math, mis = (a, b, t) => a + (b - a) * t, lim = (v, a, b) => max(a, min(b, v));
const hex = h => { const c = parseInt(h.slice(1), 16); return [c >> 16 & 255, c >> 8 & 255, c & 255].map(v => (v / 255) ** 2.2); };
export const PRETO = hex('#1d1a1c'), BRANCO = hex('#f6f1ea'), ROSA = hex('#e79a98');

const VERT = /* glsl */`attribute vec4 aCor; varying vec3 vN,vP; varying vec4 vC; void main(){ vC=aCor; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*p; }`;
const FRAG = LUZ + /* glsl */`uniform vec3 uLuz; uniform float uOp; varying vec3 vN,vP; varying vec4 vC;
void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; float h=.62+.38*n.y; vec3 v=normalize(cameraPosition-vP); float rim=pow(1.-max(0.,dot(n,v)),3.);
 vec3 l=uLuz*h*1.6+vec3(.008,.01,.017)+arvore(vP,n)+lanterna(vP,n); vec3 c=vC.rgb*l+rim*.10*l;
 if(vC.a>.5){ vec3 hh=normalize(v+vec3(.3,.8,.2)); c+=pow(max(0.,dot(n,hh)),60.)*(.35+l*.9); } if(vC.a>.9) c+=vC.rgb*(.18+1.3*clamp(uLant*1.6,0.,1.));
 gl_FragColor=vec4(tom(c),uOp); }`;
export const material = () => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uLuz: { value: new T.Vector3(.7, .66, .6) }, uOp: { value: 1 } }, side: T.DoubleSide });

// Junta elipsoides e tufos de pelo numa só malha. cor(x,y,z,n) dá [r,g,b]; brilho: 0 pelo, .7 olho ou nariz, 1 olho que brilha no escuro
class Molde {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = 11; }
  r() { return (this.s = this.s * 16807 % 2147483647) / 2147483647; }
  elipsoide([x, y, z], [a, b, c], cor, { rx = 0, ry = 0, rz = 0, brilho = 0, seg = 14, tufos = 0, pelo = .05, larg = .012, fluxo = [0, -1, -.4], solto = .45, so } = {}) {
    const f = typeof cor === 'function' ? cor : () => cor, R = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)), v = new T.Vector3(), q = new T.Vector3();
    const ponto = (u, t) => { const s = sin(t); q.set(cos(u) * s, cos(t), sin(u) * s); v.set(q.x * a, q.y * b, q.z * c).applyMatrix4(R); q.set(q.x / a, q.y / b, q.z / c).normalize().applyMatrix4(R); return [v.x + x, v.y + y, v.z + z, q.x, q.y, q.z]; };
    const L = max(6, seg * .7 | 0); for (let i = 0; i < seg; i++) for (let j = 0; j < L; j++) { const A = ponto(i / seg * 2 * PI, j / L * PI), B = ponto((i + 1) / seg * 2 * PI, j / L * PI), C = ponto((i + 1) / seg * 2 * PI, (j + 1) / L * PI), D = ponto(i / seg * 2 * PI, (j + 1) / L * PI); for (const P of [A, B, C, A, C, D]) this.poe(P, f(...P), brilho); }
    const F = new T.Vector3(...fluxo).normalize();
    for (let k = 0; k < tufos; k++) {
      const P = ponto(this.r() * 2 * PI, Math.acos(1 - 2 * this.r())); if (so && !so(...P)) continue; const n = new T.Vector3(P[3], P[4], P[5]), d = F.clone().addScaledVector(n, -F.dot(n) * .9).normalize().multiplyScalar(1 - solto).addScaledVector(n, solto); d.x += (this.r() - .5) * .5; d.y += (this.r() - .5) * .3; d.z += (this.r() - .5) * .5; d.normalize();
      const l = pelo * (.55 + this.r() * .7), w = new T.Vector3().crossVectors(d, n).normalize().multiplyScalar(larg * (.6 + this.r() * .7)), co = f(...P), cl = .82 + this.r() * .5, cb = co.map(e => e * cl * .8), cp = co.map(e => min(1, e * cl * 1.25 + .004)), g = i => [P[0] - n.x * .004, P[1] - n.y * .004, P[2] - n.z * .004].map((e, h) => e + [w.x, w.y, w.z][h] * i);
      const N = [n.x + d.x * .25, n.y + d.y * .25, n.z + d.z * .25], a1 = g(-1), a2 = g(1), m1 = a1.map((e, h) => e + [d.x, d.y, d.z][h] * l * .55 - [w.x, w.y, w.z][h] * -.25), m2 = a2.map((e, h) => e + [d.x, d.y, d.z][h] * l * .55 - [w.x, w.y, w.z][h] * .25), pt = [P[0] + d.x * l - n.x * l * .12, P[1] + d.y * l - n.y * l * .12, P[2] + d.z * l - n.z * l * .12];
      this.poe([...a1, ...N], cb, 0); this.poe([...a2, ...N], cb, 0); this.poe([...m2, ...N], co, 0); this.poe([...a1, ...N], cb, 0); this.poe([...m2, ...N], co, 0); this.poe([...m1, ...N], co, 0); this.poe([...m1, ...N], co, 0); this.poe([...m2, ...N], co, 0); this.poe([...pt, ...N], cp, 0);
    }
    return this;
  }
  tubo(pts, r0, r1, cor, seg = 6) { const f = typeof cor === 'function' ? cor : () => cor, cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), g = new T.TubeGeometry(cv, 14, 1, seg), P = g.attributes.position, N = g.attributes.normal, I = g.index.array; for (const k of I) { const t = Math.floor(k / (seg + 1)) / 14, c = cv.getPointAt(min(1, t)), r = mis(r0, r1, t), q = [c.x + N.getX(k) * r, c.y + N.getY(k) * r, c.z + N.getZ(k) * r, N.getX(k), N.getY(k), N.getZ(k)]; this.poe(q, f(...q), 0); } return this; }
  // roda um perfil de pontos [raio, altura] à volta do eixo vertical; cor(ângulo, troço) dá [r,g,b]
  torno(perfil, cor, seg = 40, brilho = 0) { const f = typeof cor === 'function' ? cor : () => cor; for (let j = 0; j < perfil.length - 1; j++) { const [r0, y0] = perfil[j], [r1, y1] = perfil[j + 1], l = hypot(r1 - r0, y1 - y0) || 1, nr = (y0 - y1) / -l, ny = (r0 - r1) / l; for (let i = 0; i < seg; i++) { const a = i / seg * 2 * PI, b = (i + 1) / seg * 2 * PI, P = (u, r, y) => [sin(u) * r, y, cos(u) * r, sin(u) * nr, ny, cos(u) * nr], c = f((a + b) / 2, j), A = P(a, r0, y0), B = P(b, r0, y0), C = P(b, r1, y1), D = P(a, r1, y1); for (const Q of [A, B, C, A, C, D]) this.poe(Q, c, brilho); } } return this; }
  poe(P, c, b) { this.p.push(P[0], P[1], P[2]); this.n.push(P[3], P[4], P[5]); this.c.push(c[0], c[1], c[2], b); }
  malha(mat) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('aCor', new T.Float32BufferAttribute(this.c, 4)); return new T.Mesh(g, mat); }
}
const olho = (M, x, y, z, r, iris, brilho = .7, dz = 1) => { M.elipsoide([x, y, z], [r, r, r], iris, { brilho, seg: 12 }); M.elipsoide([x * 1.0, y, z + r * .55 * dz], [r * .62, r * .62, r * .6], hex('#050405'), { brilho: .7, seg: 10 }); M.elipsoide([x + r * .3, y + r * .4, z + r * 1.02 * dz], [r * .2, r * .2, r * .16], [1, 1, 1], { seg: 6, brilho: .95 }); };
let tSombra; export function sombra(r) { if (!tSombra) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); tSombra = new T.CanvasTexture(c); } const m = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2), new T.MeshBasicMaterial({ map: tSombra, transparent: true, depthWrite: false })); m.rotation.x = -PI / 2; m.position.y = .017; m.renderOrder = 2; return m; }

// ---------- Nina sentada (ecrã inicial e fim de nível)
export function fazNina() {
  const mat = material(), g = new T.Group(), corpo = new Molde(), cab = new Molde(), rabo = new Molde();
  const pinta = (x, y, z) => { const n = sin(x * 311 + y * 97) * cos(z * 271 - y * 143); return n > .87 ? hex('#6d6260') : BRANCO; };
  const peito = (x, y, z) => z > .115 && abs(x) < .075 + sin(y * 60) * .012 && y > .18 ? BRANCO : PRETO;
  corpo.elipsoide([0, .17, -.10], [.165, .165, .20], PRETO, { tufos: 2600, pelo: .08, larg: .009, solto: .2 });
  corpo.elipsoide([0, .33, .035], [.125, .21, .135], peito, { rx: .28, tufos: 3200, pelo: .075, larg: .0085, solto: .18 });
  corpo.elipsoide([0, .475, .085], [.128, .075, .118], BRANCO, { rx: .25, tufos: 2400, pelo: .08, larg: .0075, solto: .26, fluxo: [0, -1, .15] });
  for (const s of [-1, 1]) {
    corpo.elipsoide([s * .13, .12, -.02], [.07, .12, .13], PRETO, { tufos: 420, pelo: .06, solto: .3 });
    corpo.elipsoide([s * .165, .03, .10], [.042, .03, .085], pinta, { tufos: 420, pelo: .016, larg: .0045, solto: .08, fluxo: [0, -.2, 1] });
    corpo.elipsoide([s * .068, .17, .125], [.037, .155, .042], pinta, { tufos: 900, pelo: .026, larg: .005, solto: .12, fluxo: [0, -1, -.3] });
    corpo.elipsoide([s * .07, .03, .165], [.043, .032, .058], pinta, { tufos: 460, pelo: .014, larg: .0045, solto: .08, fluxo: [0, -.2, 1] });
    for (const d of [-.018, 0, .018]) corpo.elipsoide([s * .07 + d, .02, .215], [.010, .016, .014], BRANCO, { seg: 8 });
  }
  // cabeça, com a origem no pescoço
  const risca = (x, y, z) => { const w = mis(.008, .026, lim((.10 - y) / .085, 0, 1)); return z > .03 && abs(x + .002) < w ? BRANCO : PRETO; };
  const foc = (x, y, z) => (abs(x) > .042 && z < .145) || y > .062 && abs(x) > .022 && z < .15 ? PRETO : (sin(x * 420) * cos(y * 390 + z * 210) > .93 && z < .2 ? hex('#a59794') : BRANCO);
  cab.elipsoide([0, .055, .03], [.098, .092, .108], risca, { tufos: 4200, pelo: .024, larg: .0042, solto: .13, fluxo: [0, .1, -1] });
  cab.elipsoide([0, .018, .148], [.048, .042, .085], foc, { rx: .12, tufos: 1500, pelo: .012, larg: .0026, solto: .1, fluxo: [0, 0, -1] });
  cab.elipsoide([0, -.012, .135], [.036, .022, .07], BRANCO, { rx: .1, tufos: 120, pelo: .02, fluxo: [0, -.5, -1] });
  cab.elipsoide([0, .034, .233], [.022, .0175, .016], hex('#221c1e'), { brilho: .7 }); for (const s of [-1, 1]) cab.elipsoide([s * .010, .030, .245], [.0045, .0055, .006], [0, 0, 0], { seg: 8 });
  cab.tubo([[-.043, .012, .172], [-.034, -.004, .192], [-.017, -.014, .211], [0, -.003, .224], [.017, -.014, .211], [.034, -.004, .192], [.043, .012, .172]], .0022, .0022, hex('#2a2022'), 5);
  for (const s of [-1, 1]) {
    olho(cab, s * .043, .076, .117, .0165, hex('#7a4a22')); cab.elipsoide([s * .043, .0955, .112], [.019, .005, .014], PRETO, { rx: .4, rz: -s * .16, seg: 10 });
    const o = new T.Vector3(s, 0, 0); cab.elipsoide([s * .098, .098, .0], [.036, .036, .034], PRETO, { rz: -s * .5, tufos: 700, pelo: .035, larg: .005, solto: .06, fluxo: [s, -1, -.3] });
    cab.elipsoide([s * .122, .035, .012], [.022, .085, .048], PRETO, { rz: s * .22, tufos: 1500, pelo: .055, larg: .0065, solto: .13, fluxo: [s * .15, -1, -.1] });
  }
  rabo.tubo([[0, 0, 0], [.06, -.02, -.10], [.16, -.04, -.14], [.27, -.03, -.08]], .035, .02, PRETO, 7);
  for (let k = 0; k < 7; k++) { const t = k / 6, x = t * .27, z = -.02 - sin(t * 2.4) * .125; rabo.elipsoide([x, -.02 - t * .012, z], [.045, .034, .045], t > .8 ? BRANCO : PRETO, { seg: 8, tufos: 420, pelo: .09, larg: .007, solto: .22, fluxo: [1, -.35, t - .3] }); }
  const C = corpo.malha(mat), H = cab.malha(mat), R = rabo.malha(mat); H.position.set(0, .535, .10); R.position.set(.02, .07, -.26); g.add(C, H, R, sombra(.38)); g.mat = mat; g.cabeca = H;
  g.anima = (t, dx = 0, dy = 0) => { H.rotation.y += (dx * .5 - H.rotation.y) * .06; H.rotation.x += (dy * .25 - .02 - H.rotation.x) * .06; H.rotation.z = sin(t * .5) * .05 + (sin(t * .23) > .75 ? .16 : 0) * .6; C.scale.set(1 + sin(t * 2.6) * .006, 1, 1 + sin(t * 2.6) * .012); R.rotation.y = sin(t * 9) * .22 * (sin(t * .7) > -.3 ? 1 : .15); };
  return g;
}
// ---------- o que a Nina vê de si: focinho e patas
export function fazFocinho() {
  const mat = material(), g = new T.Group(), M = new Molde(), foc = (x, y, z) => abs(x) > .009 + (-.03 - z) * .20 && z > -.165 ? PRETO : (sin(x * 520 + 1) * cos(z * 310) > .9 && z > -.19 ? hex('#a59794') : BRANCO);
  M.elipsoide([0, 0, -.13], [.036, .034, .112], foc, { rx: -.05, seg: 26, tufos: 5200, pelo: .009, larg: .0013, solto: .07, fluxo: [0, 0, 1] }); M.elipsoide([0, -.016, -.115], [.045, .030, .10], foc, { seg: 22, tufos: 3000, pelo: .011, larg: .0015, solto: .07, fluxo: [0, -.4, 1] });
  const n = new Molde(); n.elipsoide([0, 0, 0], [.021, .0165, .017], hex('#262022'), { brilho: .7, seg: 20 }); for (const s of [-1, 1]) n.elipsoide([s * .0105, .001, -.0135], [.005, .006, .006], [0, 0, 0], { seg: 8 });
  const F = M.malha(mat), N = n.malha(mat); N.position.set(0, .018, -.240); const pata = s => { const p = new Molde(), pint = (x, y, z) => sin(x * 311 + z * 97) * cos(z * 271 - y * 143) > .8 ? hex('#6d6260') : BRANCO; p.elipsoide([0, 0, 0], [.036, .026, .055], pint, { tufos: 700, pelo: .012, larg: .0025, solto: .08, fluxo: [0, 0, -1] }); p.elipsoide([0, .05, .07], [.031, .035, .10], pint, { rx: .5, tufos: 700, pelo: .018, larg: .003, solto: .1, fluxo: [0, 0, -1] }); for (const d of [-.02, 0, .02]) p.elipsoide([d, -.004, -.047], [.0125, .015, .016], BRANCO, { seg: 8 }); const m = p.malha(mat); m.position.set(s * .085, -.4, -.24); return m; };
  const L = pata(-1), R = pata(1), cara = new T.Group(); cara.add(F, N); g.add(cara, L, R); g.mat = mat; cara.position.set(0, -.105, -.03); mat.side = T.DoubleSide;
  g.anima = (t, passo, vel, cheira, toque) => { const b = vel / 3.3; cara.position.y = -.105 + sin(passo * 2) * .005 * b - toque * .012; cara.position.z = -.03 - toque * .05; cara.rotation.z = sin(passo) * .035 * b; N.scale.set(1 + (cheira ? sin(t * 38) * .10 : 0), 1 + (cheira ? cos(t * 38) * .08 : 0), 1); N.position.y = .018 + (cheira ? sin(t * 38) * .0016 : 0);
    [[L, 0], [R, PI]].forEach(([m, f]) => { const s = passo + f; m.position.y = mis(-.46, -.235 + sin(s) * .075, min(1, b * 1.25)); m.position.z = -.27 + cos(s) * .10; m.rotation.x = cos(s) * .4; }); };
  return g;
}
// ---------- ratos
const gRato = {}; export function fazRato(tipo) {
  const mat = material(), [a, b] = [['#8d8580', '#cfc6bf'], ['#7b5b41', '#d8bfa0'], ['#5c5a62', '#a9a6ad'], ['#e4ddd3', '#fff8ee']][tipo % 4].map(hex);
  if (!gRato[tipo % 4]) { const M = new Molde(), f = (x, y) => y < .022 ? b : a;
    M.elipsoide([0, .034, -.02], [.031, .031, .050], f, { tufos: 260, pelo: .014, larg: .004, solto: .2, fluxo: [0, -.2, -1] }); M.elipsoide([0, .037, .038], [.022, .021, .032], f, { tufos: 120, pelo: .009, larg: .003, fluxo: [0, 0, -1] }); M.elipsoide([0, .034, .071], [.0055, .005, .005], ROSA, { brilho: .7, seg: 8 });
    for (const s of [-1, 1]) { M.elipsoide([s * .021, .062, .018], [.019, .020, .005], a, { ry: s * .35, rz: -s * .3 }); M.elipsoide([s * .021, .062, .0215], [.014, .015, .004], ROSA, { ry: s * .35, rz: -s * .3 }); M.elipsoide([s * .0135, .046, .053], [.0062, .0065, .006], hex('#1b0a08'), { brilho: 1, seg: 10 }); M.elipsoide([s * .015, .0485, .0575], [.0018, .0018, .0018], [1, 1, 1], { brilho: 1, seg: 6 }); M.elipsoide([s * .017, .006, .025], [.007, .006, .012], ROSA, { seg: 8 }); M.elipsoide([s * .020, .006, -.035], [.008, .006, .015], ROSA, { seg: 8 }); }
    const C = new Molde(); C.tubo([[0, .022, 0], [.012, .015, -.035], [-.012, .012, -.075], [.010, .02, -.115]], .0048, .0016, ROSA); gRato[tipo % 4] = [M.malha(mat).geometry, C.malha(mat).geometry]; }
  const g = new T.Group(), c = new T.Mesh(gRato[tipo % 4][0], mat), r = new T.Mesh(gRato[tipo % 4][1], mat); r.position.z = -.062; g.add(c, r, sombra(.07)); g.mat = mat; g.scale.setScalar(1.25);
  g.anima = (t, v, f) => { const q = min(1, v); c.position.y = abs(sin(t * 22 + f)) * .008 * q; c.rotation.x = v < .05 && sin(t * .8 + f) > .55 ? -.45 : 0; if (c.rotation.x) c.position.y = .014; c.scale.y = 1 + (v < .05 ? sin(t * 9 + f) * .02 : 0); r.rotation.y = sin(t * (6 + 12 * q) + f) * .4; };
  return g;
}
// ---------- gatos
export const GATOS = [{ nome: 'gato laranja', cor: '#d9822f', risca: '#a4521a', barriga: '#f6e2c4', olho: '#7fae3a' }, { nome: 'gato cinzento', cor: '#8c9097', risca: '#50545c', barriga: '#eceae6', olho: '#e0b13a' }, { nome: 'gato fantasma', cor: '#17161c', risca: '#0e0d12', barriga: '#1f1d26', olho: '#ffcf33', especial: true }];
export function fazGato(k) {
  const d = GATOS[k], mat = material(), [a, r, b, o] = [d.cor, d.risca, d.barriga, d.olho].map(hex), g = new T.Group(), M = new Molde(), H = new Molde(), p = d.especial ? 0 : 1;
  const pele = (x, y, z) => y < .085 ? b : p && sin(z * 62 + abs(x) * 18) > .45 ? r : a;
  M.elipsoide([0, .135, -.03], [.068, .072, .145], pele, { tufos: 1300, pelo: .032, larg: .007, solto: .2, fluxo: [0, -.2, -1] }); M.elipsoide([0, .15, .085], [.058, .066, .062], (x, y, z) => z > .10 && y < .17 ? b : pele(x, y + .02, z), { tufos: 500, pelo: .036, larg: .007, fluxo: [0, -1, -.3] });
  if (d.especial) { for (let i = 0; i < 26; i++) { const t = i / 26 * 2 * PI; M.elipsoide([cos(t) * .052, .185 - sin(t) * .022, .098 + sin(t) * .050], [.009, .008, .009], hex('#ffd23a'), { brilho: 1, seg: 6 }); } M.elipsoide([0, .150, .155], [.017, .017, .017], hex('#ffd23a'), { brilho: 1 }); }
  const riscaT = (x, y, z) => z > .045 && y < .010 ? b : p && y > .035 && sin(x * 210) > .35 ? r : a;
  H.elipsoide([0, .02, .015], [.060, .053, .054], riscaT, { tufos: 700, pelo: .018, larg: .005, solto: .18, fluxo: [0, .2, -1] }); H.elipsoide([0, 0, .060], [.026, .018, .020], b, { tufos: 90, pelo: .010, larg: .004 }); H.elipsoide([0, .012, .079], [.0075, .0055, .005], ROSA, { brilho: .7, seg: 10 });
  for (const s of [-1, 1]) { H.elipsoide([s * .034, .078, .005], [.020, .034, .008], a, { rz: -s * .28, seg: 12, tufos: 60, pelo: .015, larg: .004 }); H.elipsoide([s * .034, .074, .012], [.012, .024, .005], ROSA, { rz: -s * .28, seg: 10 }); H.elipsoide([s * .025, .028, .060], [.0115, .0125, .009], o, { brilho: 1 }); H.elipsoide([s * .0255, .028, .0665], [.0032, .0095, .004], [0, 0, 0], { seg: 8 }); for (const y of [-.004, .004]) H.tubo([[s * .02, y, .068], [s * .055, y * 2.4, .066], [s * .085, y * 4, .05]], .0009, .0004, [1, 1, 1], 4); }
  const C = M.malha(mat), Cb = H.malha(mat); Cb.position.set(0, .215, .125); g.add(C, Cb); const pernas = [[-1, .085], [1, .085], [-1, -.12], [1, -.12]].map(([s, z]) => { const q = new Molde(); q.elipsoide([0, -.05, 0], [.020, .062, .022], a, { seg: 9, tufos: 90, pelo: .015, larg: .005 }); q.elipsoide([0, -.108, .010], [.021, .014, .029], d.especial ? a : BRANCO, { seg: 9 }); const m = q.malha(mat); m.position.set(s * .040, .118, z); g.add(m); return m; });
  const cauda = new T.Group(); cauda.position.set(0, .165, -.165); let pai = cauda; const seg = []; for (let i = 0; i < 6; i++) { const q = new Molde(); q.elipsoide([0, .024, 0], [.0155, .034, .0155], p && i % 2 ? r : a, { seg: 8, tufos: 60, pelo: .022, larg: .006, fluxo: [0, 1, 0] }); const e = new T.Group(); e.position.y = i ? .044 : 0; e.add(q.malha(mat)); pai.add(e); seg.push(e); pai = e; } g.add(cauda, sombra(.2)); g.mat = mat; g.scale.setScalar(1.12); g.info = d;
  g.anima = (t, v, f) => { const deit = v < .05; seg.forEach((e, i) => { e.rotation.x = deit ? (i ? .12 : -2.0) : (i ? .16 : -.55); e.rotation.z = sin(t * (deit ? 1.6 : 5) + i * .7 + f) * (deit ? .22 : .10) + (deit ? .32 : 0); }); pernas.forEach((m, i) => { m.rotation.x = deit ? (i < 2 ? -1.25 : 1.25) : sin(t * 13 * min(1.4, max(.6, v / 2)) + (i === 0 || i === 3 ? 0 : PI)) * .75; m.position.y = deit ? .035 : .118; }); const y = deit ? -.062 : 0; C.position.y = y; cauda.position.y = .165 + y - (deit ? .04 : 0); Cb.position.y = .215 + y + (deit ? 0 : sin(t * 13) * .004); Cb.rotation.y = deit ? sin(t * .6 + f) * .5 : 0; C.scale.y = 1 + (deit ? sin(t * 2 + f) * .015 : 0); };
  return g;
}
// ---------- o Dreame: 35 cm de largo, torre no meio, escova de lado e luzes para se ver às escuras. A frente é +z
export function fazRobo() {
  const mat = material(), g = new T.Group(), M = new Molde(), E = new Molde(), L = new Molde(), corpo = new T.Group(), preto = hex('#26272b'), aro = hex('#3b3d43'), tampo = hex('#303238'), cobre = hex('#c08a5c'), luz = hex('#7fdcff');
  M.torno([[.150, .012], [.172, .020], [.175, .034], [.175, .066], [.168, .078]], (a, j) => cos(a) > .15 && j > 0 ? aro : preto, 56); M.torno([[.168, .078], [.160, .082], [.152, .082]], cobre, 56, .6); M.torno([[.152, .082], [.06, .084], [0, .084]], tampo, 48, .55);
  M.torno([[.047, .084], [.047, .104], [.042, .109], [0, .110]], (a, j) => j ? tampo : hex('#0c0c0e'), 30, .6); // torre
  M.elipsoide([0, .047, .166], [.052, .013, .014], hex('#060607'), { brilho: .7, seg: 18 }); for (const s of [-1, 1]) { L.elipsoide([s * .031, .047, .177], [.0095, .0075, .006], hex('#f4fbff'), { brilho: 1, seg: 12 }); M.elipsoide([s * .135, .024, -.02], [.018, .024, .036], hex('#0c0c0e'), { seg: 10 }); }
  L.elipsoide([0, .084, .095], [.030, .0035, .006], luz, { brilho: 1, seg: 14 }); L.torno([[.049, .0855], [.056, .0855]], luz, 34, 1);
  for (let k = 0; k < 3; k++) { const a = k / 3 * 2 * PI; E.tubo([[0, 0, 0], [cos(a) * .04, -.003, sin(a) * .04], [cos(a + .25) * .085, -.006, sin(a + .25) * .085]], .0035, .006, hex('#8d9097'), 5); }
  const escova = E.malha(mat), luzes = L.malha(mat); escova.position.set(-.115, .013, .115); corpo.add(M.malha(mat), luzes); g.add(corpo, escova, sombra(.27)); g.mat = mat;
  g.anima = (t, v, choque) => { escova.rotation.y = -t * (v > .05 ? 16 : 5); corpo.position.y = sin(t * 47) * .0008 * min(1, v); corpo.rotation.z = choque > 0 ? sin(t * 40) * .05 * min(1, choque) : 0; luzes.visible = choque <= 0 || sin(t * 30) > 0; };
  return g;
}
