import * as T from '../bibliotecas/three.module.min.js';
import { lerMapa, comprimento } from './mapa.js';
import { lerCasa, ceu, U } from './casa.js?v=2';
import { fazNina, fazFocinho, fazRato, fazGato, fazRobo, GATOS } from './bichos.js?v=2';
import { NIVEIS, PONTOS, RITMO, OSSOS, SEGUNDOS_POR_OSSO } from './niveis.js?v=2';
import { lista, entra, junta, preferencias } from './placar.js';
import { controlos } from './controlos.js';
import { som } from './som.js?v=2';

const $ = s => document.querySelector(s), { hypot, sin, cos, atan2, min, max, abs, PI, random, floor, ceil } = Math, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tela = $('#tela'), R = new T.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' }); R.outputColorSpace = T.LinearSRGBColorSpace; R.autoClear = false;
const cena = new T.Scene(), cam = new T.PerspectiveCamera(74, 1, .02, 90); cena.add(cam);
const cenaF = new T.Scene(), camF = new T.PerspectiveCamera(62, 1, .01, 5);
let mapa, casa, rua, robo, nina, focinho, ultS = -1, ultV = 0; const vista = { modo: 'carrega' };
const ctr = controlos(tela, $('#manipulo'));

// ---------- estado de um jogo
let J = null; // { nivel, pontos, ossos, tempo, desde, ratos, gatos, ... }
const eu = { x: 0, z: 0, olho: .5, vx: 0, vz: 0, passo: 0, vel: 0, toque: 0, cheira: 0, faro: 0, ladra: 0, choque: 0 };
const luz = new T.Vector3(), v3 = new T.Vector3();
const nv = () => NIVEIS[J.nivel - 1];

// ---------- efeitos: estrelas, corações e rasto de cheiro
const FX = (() => {
  const N = 260, p = new Float32Array(N * 3), c = new Float32Array(N * 4), s = new Float32Array(N), viv = Array.from({ length: N }, () => ({ v: 0 })); let k = 0;
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('cor', new T.BufferAttribute(c, 4)); g.setAttribute('tam', new T.BufferAttribute(s, 1));
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { alt: { value: 800 } }, vertexShader: 'attribute vec4 cor; attribute float tam; uniform float alt; varying vec4 vc; void main(){ vc=cor; vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; gl_PointSize=min(tam*alt/-q.z,alt*.2); }',
    fragmentShader: 'varying vec4 vc; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.15,d); if(a<.02) discard; gl_FragColor=vec4(mix(vc.rgb,vec3(1.),smoothstep(.45,0.,d)*.7),a*vc.a); }' })); m.frustumCulled = false; m.renderOrder = 9; cena.add(m);
  const poe = (x, y, z, o) => { k = (k + 1) % N; viv[k] = { x, y, z, vx: 0, vy: 0, vz: 0, g: 0, v: 1, dur: 1, t: .05, espera: 0, cor: [1, 1, 1], ...o }; };
  return { m, poe, limpa: () => viv.forEach(e => e.v = 0), rebenta: (x, y, z, cor, n = 16, f = 1) => { for (let i = 0; i < n; i++) { const a = random() * 2 * PI, q = (.4 + random() * .9) * f; poe(x, y, z, { vx: cos(a) * q, vz: sin(a) * q, vy: .6 + random() * 1.5 * f, g: 3.4, dur: .5 + random() * .5, t: .025 + random() * .035, cor }); } },
    anda: dt => { for (let i = 0; i < N; i++) { const e = viv[i]; if (e.v <= 0) { s[i] = 0; continue; } if (e.espera > 0) { e.espera -= dt; s[i] = 0; continue; } e.v -= dt / e.dur; e.vy -= e.g * dt; e.x += e.vx * dt; e.y = max(.02, e.y + e.vy * dt); e.z += e.vz * dt; p[i * 3] = e.x; p[i * 3 + 1] = e.y; p[i * 3 + 2] = e.z; c[i * 4] = e.cor[0]; c[i * 4 + 1] = e.cor[1]; c[i * 4 + 2] = e.cor[2]; c[i * 4 + 3] = max(0, min(1, e.v * 2)); s[i] = e.t; } for (const a in g.attributes) g.attributes[a].needsUpdate = true; } };
})();
const BOLA = [.80, .93, .20], OURO = [1, .80, .22], ROSAS = [1, .45, .55], LUME = [1, .36, .22];

// ---------- ratos
function novoRato(i) {
  const o = fazRato(i); let x, z, q = 0; do { [x, z] = mapa.acaso(random() < nv().esconde ? mapa.rato : mapa.nina); } while (++q < 60 && (hypot(x - eu.x, z - eu.z) < 2.6 || J.ratos.some(r => hypot(r.x - x, r.z - z) < 1.1) || (q < 30 && J.ratos.filter(r => mapa.salaEm(r.x, r.z) === mapa.salaEm(x, z)).length > 1)));
  cena.add(o); return { o, x, z, rumo: random() * 7, cam: null, k: 0, v: 0, espera: random() * nv().para, f: random() * 9, guincha: 2 + random() * 8, pensa: 0, viu: 0 };
}
const pedidos = []; // um caminho por imagem, para não engasgar
function vai(b, x, z, cam) { if (!pedidos.some(p => p.b === b)) pedidos.push({ b, x, z, cam }); }
function segue(b, vel, dt) { // anda pelo caminho; devolve true quando chega
  if (!b.cam) return true; let falta = vel * dt; while (falta > 0) { const p = b.cam[b.k]; if (!p) { b.cam = null; return true; } const dx = p[0] - b.x, dz = p[1] - b.z, d = hypot(dx, dz); if (d > .001) { const a = atan2(dx, dz); let e = (a - b.rumo + PI * 3) % (2 * PI) - PI; b.rumo += e * min(1, dt * 14); } if (d <= falta) { b.x = p[0]; b.z = p[1]; b.k++; falta -= d; } else { b.x += dx / d * falta; b.z += dz / d * falta; falta = 0; } } return false;
}
function esconderijo(b, longe) { // escolhe para onde fugir: longe da Nina e, se puder, fora da vista dela
  let m = null, mv = -1e9; for (let i = 0; i < 16; i++) { const a = random() * 2 * PI, q = 1 + random() * longe, p = mapa.pertoDe(mapa.rato, b.x + cos(a) * q, b.z + sin(a) * q, .25); if (!p) continue; const dn = hypot(p[0] - eu.x, p[1] - eu.z), v = dn - hypot(p[0] - b.x, p[1] - b.z) * .35 + (mapa.em(mapa.nina, ...p) ? 0 : 1.5 * nv().esconde) + (mapa.livre(eu.x, eu.z, ...p, mapa.tapa, false) ? 0 : .8) + random() * .5; if (v > mv) { mv = v; m = p; } } return m;
}
function andaRato(b, dt, t) {
  const N = nv(), dx = b.x - eu.x, dz = b.z - eu.z, d = hypot(dx, dz); b.pensa -= dt; b.guincha -= dt; b.susto = max(0, (b.susto || 0) - dt);
  if (b.pensa <= 0) { b.pensa = .18 + random() * .15; const ve = d < N.ve && (d < .5 || mapa.livre(b.x, b.z, eu.x, eu.z, mapa.tapa, false)); if (ve && b.viu <= 0) { const p = esconderijo(b, 3.2); if (p) { vai(b, ...p, mapa.rato); b.foge = 2.2; b.viu = 1.1 + random() * .8; if (d < 2.5) som.guincho(max(.2, 1 - d / 4), lado(b)); } } }
  const A = J.robo; if (A && !(b.desvia > t) && hypot(A.x - b.x, A.z - b.z) < .55) { const p = esconderijo(b, 2.5); b.desvia = t + 1.2; if (p) { vai(b, ...p, mapa.rato); b.foge = 1.2; } } // sai da frente do Dreame
  b.viu -= dt; b.foge = max(0, (b.foge || 0) - dt);
  if (b.cam) { const alvo = b.foge > 0 ? N.rato * (b.susto ? 1.15 : 1) : min(.75, N.rato * .55); b.v += (alvo - b.v) * min(1, dt * 7); if (segue(b, b.v, dt)) { b.v = 0; b.espera = N.para * (.5 + random()); } }
  else { b.v = 0; b.espera -= dt; if (b.espera <= 0) { b.espera = 1; let p; if (random() < N.esconde) p = esconderijo(b, 3); else for (let i = 0; i < 12; i++) { const q = mapa.acaso(mapa.nina); if (hypot(q[0] - b.x, q[1] - b.z) < 4.5) { p = q; break; } } if (p) vai(b, ...p, mapa.rato); } }
  if (b.guincha <= 0) { b.guincha = 4 + random() * 9; if (d < 5) som.guincho(max(.06, .7 - d / 7), lado(b)); }
  b.o.position.set(b.x, 0, b.z); b.o.rotation.y = b.rumo; b.o.anima(t, b.v, b.f); casa.luzEm(b.x, b.z, b.o.mat.uniforms.uLuz.value);
}
const lado = b => { const a = atan2(-(b.x - eu.x), -(b.z - eu.z)) - ctr.yaw; return -sin(a) * .8; };

// ---------- gatos
function novoGato(k) {
  const o = fazGato(k), esp = GATOS[k].especial; let p, q = 0, usados = J.gatos.map(g => [g.x, g.z]);
  const serve = (x, z, m) => hypot(x - eu.x, z - eu.z) > m && !usados.some(u => hypot(u[0] - x, u[1] - z) < 2);
  if (esp) { const n = min(mapa.esconderijos.length, 30), i0 = max(0, 20 - J.nivel * 2); const cand = mapa.esconderijos.slice(0, n).filter((e, i) => i <= n - 1 - (J.nivel > 3 ? 8 : 0) && i >= 0 && (i >= i0 || J.nivel > 5)); do { const e = cand[random() * cand.length | 0]; p = [e[0], 0, e[1]]; } while (++q < 50 && !serve(p[0], p[2], 3.5)); }
  else do { p = random() < .7 ? mapa.poleiros[random() * mapa.poleiros.length | 0] : (([x, z]) => [x, 0, z])(mapa.acaso(mapa.gato)); } while (++q < 60 && !serve(p[0], p[2], 3));
  cena.add(o); return { o, tipo: k, x: p[0], y: p[1], z: p[2], rumo: random() * 7, cam: null, k: 0, v: 0, fugas: esp ? floor(nv().fugas * .67) : nv().fugas, f: random() * 9, mia: 3 + random() * 9, esp };
}
function andaGato(g, dt, t) {
  const d = hypot(g.x - eu.x, g.z - eu.z); g.mia -= dt; g.salta = max(0, (g.salta || 0) - dt * 2.4);
  if (!g.cam && !g.aSair && g.fugas > 0 && d < (g.esp ? 1.0 : 1.35) && mapa.livre(g.x, g.z, eu.x, eu.z, mapa.tapa, false)) {
    g.fugas--; let alvo = null, mv = -1; const ops = g.esp ? mapa.esconderijos.map(e => [e[0], 0, e[1]]) : mapa.poleiros; for (let i = 0; i < 9; i++) { const e = ops[random() * ops.length | 0], l = hypot(e[0] - eu.x, e[2] - eu.z), b = hypot(e[0] - g.x, e[2] - g.z); const v = min(l, 6) - max(0, b - 7) + random(); if (l > 2 && v > mv) { mv = v; alvo = e; } }
    if (alvo) { g.alvo = alvo; g.aSair = true; vai(g, alvo[0], alvo[2], mapa.gato); som.mia(.8, lado(g), g.esp ? .8 : 1.15); }
  }
  if (g.cam) { if (g.aSair) { g.aSair = false; g.y0 = g.y; g.salta = g.y > .05 ? 1 : 0; } const vel = 2.0 + J.nivel * .09; g.v = vel; g.y = g.salta > 0 ? g.y0 * g.salta + sin(g.salta * PI) * .16 : 0; if (segue(g, vel, dt)) { g.v = 0; g.sobe = 1; g.de = [g.x, g.z]; } }
  else if (g.sobe > 0) { g.sobe = max(0, g.sobe - dt * 2.8); const q = 1 - g.sobe; g.x = g.de[0] + (g.alvo[0] - g.de[0]) * q; g.z = g.de[1] + (g.alvo[2] - g.de[1]) * q; g.y = g.alvo[1] * q + sin(q * PI) * (g.alvo[1] > 0 ? .2 : 0); } else g.v = 0;
  if (g.mia <= 0) { g.mia = (g.esp ? 3.5 : 7) + random() * 6; const a = g.esp ? 4.5 : 6; if (d < a) { const f = 1 - d / a; if (g.esp) { som.guizo(f * 1.2 + .1, lado(g)); if (d < 3) aviso('Ouve-se um guizo aqui perto…'); } else som.mia(f * .55 + .05, lado(g), g.tipo ? .9 : 1.1); } }
  g.o.position.set(g.x, g.y, g.z); g.o.rotation.y = g.rumo; g.o.anima(t, g.v, g.f); casa.luzEm(g.x, g.z, g.o.mat.uniforms.uLuz.value);
}

// ---------- o Dreame (a partir do nível 5)
const DOCA = [7.954, 8.33], BASE = [7.95, 8.80]; let pista; // onde cabe: 18 cm de folga e com ligação à base
function pistaRobo() {
  const { nx, nz } = mapa, n = nx * nz, ok = new Uint8Array(n), c = mapa.celula, p = mapa.pertoDe(mapa.nina, ...BASE), f = [floor(p[1] / c) * nx + floor(p[0] / c)]; ok[f[0]] = 1;
  while (f.length) { const k = f.pop(); for (const v of [k + 1, k - 1, k + nx, k - nx]) if (v >= 0 && v < n && !ok[v] && mapa.nina[v] && mapa.dist[v] >= 18) { ok[v] = 1; f.push(v); } } return ok;
}
function novoRobo() { pista ??= pistaRobo(); robo ??= fazRobo(); cena.add(robo); return { o: robo, x: DOCA[0], z: DOCA[1], rumo: 0, cam: [DOCA, mapa.pertoDe(pista, ...BASE)], k: 1, v: 0, espera: 0, bate: 0, ouviu: false }; }
function dormeRobo(b) { b.o.position.set(b.x, .01, b.z); b.o.rotation.y = 0; b.o.anima(0, 0, 0); casa.luzEm(...BASE, b.o.mat.uniforms.uLuz.value); } // até ao nível 4 fica a carregar
function andaRobo(b, dt, t) {
  const N = nv().robo, d = hypot(b.x - eu.x, b.z - eu.z); b.espera -= dt; b.bate = max(0, b.bate - dt); let anda = 0;
  if (!b.cam) { if (b.espera <= 0) { b.espera = .6; let p = random() < N.procura ? mapa.pertoDe(pista, eu.x, eu.z, 1.5) : null; if (!p) for (let i = 0; i < 20; i++) { p = mapa.acaso(pista); if (hypot(p[0] - b.x, p[1] - b.z) > 2) break; } if (p) vai(b, ...p, pista); } }
  else if (b.bate <= 0) {
    const p = b.cam[b.k]; if (!p) { b.cam = null; b.espera = .25 + random() * .5; } else {
      const dx = p[0] - b.x, dz = p[1] - b.z, l = hypot(dx, dz); if (l < .02) b.k++; else {
        const e = (atan2(dx, dz) - b.rumo + PI * 5) % (2 * PI) - PI, g = (3 + N.vel * 2.4) * dt; b.rumo += max(-g, min(g, e)); // vira no sítio e só depois arranca, como o verdadeiro
        if (abs(e) < .12 + N.vel * .08) { anda = N.vel; if (J.gatos.some(q => q.y < .1 && !q.cam && hypot(q.x - b.x, q.z - b.z) < .42 && (q.x - b.x) * dx + (q.z - b.z) * dz > 0)) { b.cam = null; b.espera = .3; anda = 0; } } // desvia-se dos gatos
        b.v += (anda - b.v) * min(1, dt * 6); if (b.cam && anda) { const f = min(l, b.v * dt); b.x += dx / l * f; b.z += dz / l * f; }
      } } }
  if (!anda) b.v *= max(0, 1 - dt * 10);
  if (!b.ouviu && d < 3) { b.ouviu = true; aviso('Cuidado com o Dreame! Não lhe toques.'); }
  som.motor(d < 6 ? (1 - d / 6) ** 1.6 : 0, lado(b), N.vel * (.5 + .5 * min(1, b.v)));
  b.o.position.set(b.x, b.z < 8.5 ? .01 : 0, b.z); b.o.rotation.y = b.rumo; b.o.anima(t, b.v, b.bate); casa.luzEm(b.x, b.z, b.o.mat.uniforms.uLuz.value);
}
function tocaRobo(b, dt) {
  eu.choque = max(0, eu.choque - dt); const dx = eu.x - b.x, dz = eu.z - b.z, d = hypot(dx, dz) || 1, nx = eu.x - sin(ctr.yaw) * .30, nz = eu.z - cos(ctr.yaw) * .30;
  if (eu.choque > 0 || (d > .31 && hypot(nx - b.x, nz - b.z) > .19)) return;
  const p = min(J.pontos, nv().robo.multa); J.pontos -= p; J.ganho.robo -= p; J.choques++; eu.choque = 2; eu.toque = 1; eu.vx = dx / d * 4.2; eu.vz = dz / d * 4.2; b.bate = 1.1; b.cam = null; b.espera = 1.2; b.v = 0; // a Nina dá um salto para trás e tem 2 s de descanso
  b.ouviu = true; $('#aviso').classList.remove('on'); som.choque(); FX.rebenta(b.x + dx / d * .16, .12, b.z + dz / d * .16, LUME, 18, .8); if (navigator.vibrate) try { navigator.vibrate([60, 40, 90]); } catch { /* sem vibração */ }
  balao(p ? `−${p}` : 'Ui!', 'Dreame', 'multa'); desenhaHud(); const h = $('#h-pontos'); h.classList.remove('perde'); void h.offsetWidth; h.classList.add('perde');
}

// ---------- pontuação
const vezes = () => RITMO.find(([s]) => J.desde < s)?.[1] ?? 1;
function achou(tipo, x, y, z) {
  const m = vezes(), p = PONTOS[tipo] * m; J.pontos += p; J.desde = 0; J.ganho[tipo] += p; eu.toque = 1;
  FX.rebenta(x, y, z, tipo === 'rato' ? BOLA : tipo === 'gato' ? ROSAS : OURO, tipo === 'rato' ? 14 : 34, tipo === 'rato' ? 1 : 1.3); if (navigator.vibrate) try { navigator.vibrate(tipo === 'rato' ? 25 : [30, 40, 60]); } catch { /* sem vibração */ }
  balao(`+${p}`, m > 1 ? `${PONTOS[tipo]} × ${m}` : tipo === 'rato' ? 'rato' : 'gato', tipo); desenhaHud();
}
function toca() {
  const nx = eu.x - sin(ctr.yaw) * .30, nz = eu.z - cos(ctr.yaw) * .30, ajuda = ctr.toque ? .04 : 0;
  for (let i = J.ratos.length; i--;) { const b = J.ratos[i]; if (hypot(b.x - nx, b.z - nz) < .17 + ajuda || hypot(b.x - eu.x, b.z - eu.z) < .2) { cena.remove(b.o); J.ratos.splice(i, 1); J.apanhados++; som.apanha(J.apanhados - 1); achou('rato', b.x, .08, b.z); if (!J.ratos.length) return passou(); if (J.ratos.length === 1) aviso('Só falta um rato!'); } }
  for (let i = J.gatos.length; i--;) { const g = J.gatos[i]; if (hypot(g.x - nx, g.z - nz) < .30 + ajuda || hypot(g.x - eu.x, g.z - eu.z) < .32) { cena.remove(g.o); J.gatos.splice(i, 1); J.vistos.push(g.tipo); if (g.esp) { som.especial(); aviso(J.ossos < OSSOS ? 'O gato fantasma! E ainda ganhas um osso.' : 'Encontraste o gato fantasma!'); J.ossos = min(OSSOS, J.ossos + 1); } else som.gato(); achou(g.esp ? 'especial' : 'gato', g.x, g.y + .15, g.z); } }
}

// ---------- a Nina
function andaNina(dt, t) {
  ctr.le(dt); const s = sin(ctr.yaw), c = cos(ctr.yaw), baixo = mapa.em(mapa.baixo, eu.x, eu.z), vm = (baixo ? 1.9 : 3.3) * (ctr.corre ? 1 : .5), ax = (c * ctr.x - s * ctr.y) * vm, az = (-s * ctr.x - c * ctr.y) * vm, k = min(1, dt * 11);
  eu.vx += (ax - eu.vx) * k; eu.vz += (az - eu.vz) * k; const x0 = eu.x, z0 = eu.z, n = max(1, ceil(hypot(eu.vx, eu.vz) * dt / .04)), r = .145;
  for (let i = 0; i < n; i++) { const px = eu.x, pz = eu.z; let x = px + eu.vx * dt / n, z = pz + eu.vz * dt / n; for (let j = 0; j < 4; j++) { const f = mapa.folga(x, z); if (f >= r) break; let gx = mapa.folga(x + .03, z) - mapa.folga(x - .03, z), gz = mapa.folga(x, z + .03) - mapa.folga(x, z - .03); const l = hypot(gx, gz); if (l < 1e-5) break; x += gx / l * (r - f + .002); z += gz / l * (r - f + .002); } if (mapa.folga(x, z) >= r - .03 && hypot(x - px, z - pz) < .12 && mapa.pertoDe(mapa.nina, x, z, .05)) { eu.x = x; eu.z = z; } else break; }
  const v = dt > 0 ? hypot(eu.x - x0, eu.z - z0) / dt : 0; eu.vel += (v - eu.vel) * min(1, dt * 10); const pa = eu.passo; eu.passo += dt * (4 + eu.vel * 3.6) * min(1, eu.vel * 2); if (floor(pa / PI) !== floor(eu.passo / PI) && eu.vel > .4) som.pata(min(1, eu.vel / 3));
  eu.olho += ((baixo ? .285 : .50) - eu.olho) * min(1, dt * 9); eu.toque = max(0, eu.toque - dt * 4); eu.cheira = max(0, eu.cheira - dt); eu.faro = max(0, eu.faro - dt); eu.ladra = max(0, eu.ladra - dt);
  const b = calmo ? 0 : min(1, eu.vel / 3); cam.position.set(eu.x, eu.olho + sin(eu.passo * 2) * .010 * b, eu.z); cam.rotation.set(ctr.pitch, ctr.yaw, sin(eu.passo) * .006 * b, 'YXZ');
  casa.luzEm(eu.x, eu.z, focinho.mat.uniforms.uLuz.value); focinho.anima(t, eu.passo, eu.vel, eu.cheira > 0, eu.toque);
  const sl = mapa.salaEm(eu.x, eu.z); if (sl < 255 && sl !== J.sala) { J.sala = sl; $('#sala').textContent = mapa.divisoes[sl].nome; }
}
function fareja() {
  if (eu.faro > 0 || !J.ratos.length) return; eu.faro = nv().faro; J.faro0 = eu.faro; eu.cheira = 1.1; som.fareja(); let m = null, ml = 1e9;
  for (const b of [...J.ratos].sort((a, b) => hypot(a.x - eu.x, a.z - eu.z) - hypot(b.x - eu.x, b.z - eu.z)).slice(0, 3)) { const p = mapa.pertoDe(mapa.nina, b.x, b.z, 1.8), c = p && mapa.caminho(eu.x, eu.z, ...p, mapa.nina); if (!c) continue; const l = comprimento(c); if (l < ml) { ml = l; m = [...c, [b.x, b.z]]; } }
  J.pista = 5; if (!m) return; let d = 0; for (let i = 1; i < m.length; i++) { const [x0, z0] = m[i - 1], [x1, z1] = m[i], l = hypot(x1 - x0, z1 - z0); for (let q = 0; q < l; q += .17) { if (d + q > 14) break; const u = q / l, e = random() * .06 - .03; FX.poe(x0 + (x1 - x0) * u + e, .07 + sin((d + q) * 5) * .025, z0 + (z1 - z0) * u + e, { espera: (d + q) * .09, dur: 4.2, vy: .012, t: .05, cor: BOLA }); } d += l; }
}
function ladra() {
  if (eu.ladra > 0) return; eu.ladra = 2.2; eu.toque = .7; som.ladra(); let n = 0;
  for (const b of J.ratos) { const d = hypot(b.x - eu.x, b.z - eu.z); if (d > 3.2) continue; n++; let p = null, mv = -1; if (!mapa.em(mapa.nina, b.x, b.z)) for (let i = 0; i < 30; i++) { const q = mapa.acaso(mapa.nina), l = hypot(q[0] - b.x, q[1] - b.z), v = 3 - l + random() * .4; if (l < 3 && hypot(q[0] - eu.x, q[1] - eu.z) > .7 && v > mv) { mv = v; p = q; } } p ??= esconderijo(b, 3); if (p) { vai(b, ...p, mapa.rato); b.foge = 1.6; b.susto = 1.5; b.viu = 1.6; b.espera = 0; } }
  if (n) setTimeout(() => som.guincho(.6), 260);
}

// ---------- níveis
function luzes(N) {
  U.uDia.value.set(...N.dia); U.uNoite.value.set(...N.noite); U.uLuzes.value = N.luzes; U.uArvore.value = N.arvore; U.uLant.value = N.lanterna; rua.pinta(N.ceu);
}
function limpa() { for (const b of [...(J?.ratos ?? []), ...(J?.gatos ?? []), ...(robo ? [{ o: robo }] : [])]) cena.remove(b.o); som.motor(0); pedidos.length = 0; FX.limpa(); }
function comeca(nivel = 1, pontos = 0, ossos = OSSOS) { limpa(); J = { nivel, pontos, ossos }; preparaNivel(); }
function preparaNivel() {
  limpa(); const N = nv(); Object.assign(J, { tempo: N.tempo, desde: 0, ratos: [], gatos: [], vistos: [], apanhados: 0, robo: null, choques: 0, ganho: { rato: 0, gato: 0, especial: 0, robo: 0 }, sala: -1, pista: 0, raio: 4, faro0: 1, t0: J.pontos });
  const p = mapa.pertoDe(mapa.nina, ...mapa.inicio, 3); Object.assign(eu, { x: p[0], z: p[1], vx: 0, vz: 0, vel: 0, faro: 0, ladra: 0, toque: 0, cheira: 0, choque: 0, olho: .3 }); ctr.yaw = 0; ctr.pitch = -.05; luzes(N);
  for (let i = 0; i < 12; i++) J.ratos.push(novoRato(i)); for (let i = 0; i < 3; i++) J.gatos.push(novoGato(i)); J.robo = novoRobo(); if (!N.robo) { dormeRobo(J.robo); J.robo = null; } preferencias.poe('jogo', { nivel: J.nivel, pontos: J.pontos, ossos: J.ossos });
  nina.visible = false; vista.modo = 'cartaz'; andaNina(0, 0); desenhaHud(); ultS = -1; ultV = 0; if (J.robo) dormeRobo(J.robo); hud(0); som.musica(0);
  mostra('cartaz'); $('#c-n').textContent = J.nivel; $('#c-nome').textContent = N.nome; $('#c-dica').textContent = N.dica; $('#c-tempo').textContent = relogio(N.tempo); $('#c-ajuda').hidden = J.nivel > 1; $('#c-robo').hidden = !N.robo; if (N.robo) $('#c-multa').textContent = `−${N.robo.multa}`;
}
function joga() { som.acorda(); som.clique(); mostra(null); vista.modo = 'joga'; som.musica(J.nivel); ctr.prende(); }
function pausa() { if (vista.modo !== 'joga') return; vista.modo = 'pausa'; som.motor(0); ctr.solta(); som.musica(0); mostra('pausa'); }
function passou() {
  vista.modo = 'passou'; som.motor(0); ctr.solta(); som.musica(0); som.nivel(); const resto = ceil(J.tempo), bonus = floor(resto / 3); J.pontos += bonus; const g = J.ganho;
  setTimeout(() => { limpa(); poeNina(); $('#p-titulo').textContent = J.nivel === NIVEIS.length ? 'Casa sem ratos!' : `Nível ${J.nivel} limpo!`; const l = [['12 ratos', g.rato], [`${J.vistos.filter(v => v < 2).length} de 2 gatos`, g.gato], [J.vistos.includes(2) ? 'Gato fantasma' : 'O gato fantasma escapou', g.especial], [`Sobraram ${resto} s`, bonus]]; if (J.choques) l.push([J.choques === 1 ? '1 toque no Dreame' : `${J.choques} toques no Dreame`, g.robo]); $('#p-linhas').replaceChildren(...l.map(([a, b]) => { const d = document.createElement('div'), x = document.createElement('span'), y = document.createElement('b'); x.textContent = a; y.textContent = b < 0 ? `−${-b}` : '+' + b; if (b < 0) y.className = 'multa'; d.append(x, y); return d; })); $('#p-total').textContent = J.pontos; $('#p-segue').textContent = J.nivel === NIVEIS.length ? 'Ver a pontuação' : `Nível ${J.nivel + 1}`; mostra('passou'); if (J.nivel < NIVEIS.length) preferencias.poe('jogo', { nivel: J.nivel + 1, pontos: J.pontos, ossos: J.ossos }); }, 900);
}
function semTempo() {
  if (J.ossos > 0) { J.ossos--; J.tempo = SEGUNDOS_POR_OSSO; som.osso(); aviso(`Um osso por mais ${SEGUNDOS_POR_OSSO} segundos`); desenhaHud(); return; }
  som.fim(); acabou(false);
}
async function acabou(venceu) {
  ctr.solta(); som.musica(0); vista.modo = 'fim'; preferencias.poe('jogo', null); limpa(); poeNina(); const e = await entra(J.pontos); $('#f-titulo').textContent = venceu ? 'Nina, a campeã!' : 'Acabou o tempo'; $('#f-texto').textContent = venceu ? 'Os dez níveis, do nascer do dia à trovoada.' : `Chegaste ao nível ${J.nivel}. Faltavam ${12 - J.apanhados} ratos.`; $('#f-pontos').textContent = J.pontos; $('#f-form').hidden = !e; $('#f-sem').hidden = e; $('#f-nome').value = preferencias.le('nome', ''); mostra('fim'); if (e && !ctr.toque) $('#f-nome').focus();
}
async function tabela(marca = -1) {
  const t = await lista(), ol = $('#t-linhas'); ol.replaceChildren(...Array.from({ length: 10 }, (_, i) => { const l = t[i], li = document.createElement('li'); if (i === marca) li.className = 'eu'; for (const x of [`${i + 1}.`, l?.nome ?? '· · ·', l ? `nível ${l.nivel}` : '', l?.pontos ?? '']) { const s = document.createElement('span'); s.textContent = x; li.append(s); } return li; })); mostra('tabela');
}
function poeNina() { nina.visible = true; nina.position.set(7.55, 0, 10.95); nina.rotation.y = PI - .12; casa.luzEm(7.55, 10.95, nina.mat.uniforms.uLuz.value); }
function inicio() { limpa(); J = null; vista.modo = 'inicio'; som.musica(0); luzes({ ...NIVEIS[4], dia: [.45, .42, .5], noite: [.75, .75, .75], ceu: 'anoitecer' }); poeNina(); const g = preferencias.le('jogo', null), b = $('#continua'); b.hidden = !(g && g.nivel > 1 && g.nivel <= NIVEIS.length); if (!b.hidden) b.textContent = `Continuar no nível ${g.nivel}`; mostra('inicio'); }

// ---------- ecrãs e mostrador
function mostra(q) { document.querySelectorAll('.ecra').forEach(e => e.hidden = e.id !== q); document.body.dataset.ecra = q ?? 'joga'; document.body.classList.toggle('toque', ctr.toque); $('#hud').hidden = !(q === null || q === 'pausa' || q === 'cartaz'); if (q && !ctr.toque) document.querySelector(`#${q} .forte`)?.focus({ preventScroll: true }); }
const relogio = s => `${floor(max(0, s) / 60)}:${String(floor(max(0, s) % 60)).padStart(2, '0')}`, ico = (n, c = '') => `<svg class="${c}"><use href="#i-${n}"/></svg>`;
function desenhaHud() { $('#h-pontos').textContent = J.pontos; $('#h-nivel').textContent = `Nível ${J.nivel}`; $('#h-ratos').innerHTML = Array.from({ length: 12 }, (_, i) => ico('rato', i < J.apanhados ? 'sim' : '')).join(''); $('#h-gatos').innerHTML = [0, 1, 2].map(k => ico('gato', (J.vistos.includes(k) ? 'sim ' : '') + 'g' + k)).join(''); $('#h-ossos').innerHTML = Array.from({ length: OSSOS }, (_, i) => ico('osso', i < J.ossos ? 'sim' : '')).join(''); }
let tAviso; function aviso(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('on'), 2600); }
function balao(t, s, c) { const b = document.createElement('div'); b.className = 'balao ' + c; const x = document.createElement('b'), y = document.createElement('span'); x.textContent = t; y.textContent = s; b.append(x, y); $('#baloes').append(b); setTimeout(() => b.remove(), 1300); }
const mm = $('#mini'), mx = mm.getContext('2d'); let fundoM;
function mini(t) {
  const E = 11, W = mm.width = 154, H = mm.height = 187; if (!fundoM) { fundoM = document.createElement('canvas'); fundoM.width = W; fundoM.height = H; }
  const fx = fundoM.getContext('2d'); if (fundoM.sala !== J.sala) { fundoM.sala = J.sala; fx.clearRect(0, 0, W, H); mapa.divisoes.forEach((d, i) => { fx.beginPath(); d.contorno.forEach(([x, z], k) => fx[k ? 'lineTo' : 'moveTo'](x * E, z * E - 5)); fx.closePath(); fx.fillStyle = i === J.sala ? '#ccee33' : '#ffffffb8'; fx.fill(); }); }
  mx.drawImage(fundoM, 0, 0); if (J.pista > 0) { mx.fillStyle = '#c2331f'; for (const b of J.ratos) { mx.beginPath(); mx.arc(b.x * E, b.z * E - 5, 3.2 + sin(t * 8), 0, 7); mx.fill(); } }
  if (J.robo) { mx.beginPath(); mx.arc(J.robo.x * E, J.robo.z * E - 5, 6, 0, 7); mx.fillStyle = '#17130f'; mx.fill(); mx.lineWidth = 2.5; mx.strokeStyle = '#ff5a3c'; mx.stroke(); }
  mx.save(); mx.translate(eu.x * E, eu.z * E - 5); mx.rotate(-ctr.yaw); mx.beginPath(); mx.moveTo(0, -8); mx.lineTo(6, 6); mx.lineTo(0, 3); mx.lineTo(-6, 6); mx.closePath(); mx.fillStyle = '#17130f'; mx.fill(); mx.lineWidth = 1.5; mx.strokeStyle = '#fff'; mx.stroke(); mx.restore();
}
function hud(t) {
  const s = ceil(J.tempo); if (s !== ultS) { ultS = s; $('#h-tempo').textContent = relogio(s); $('#h-tempo').classList.toggle('aperta', s <= 15); if (s <= 10 && s > 0) som.tique(); }
  const m = vezes(), fim = RITMO.find(([q]) => J.desde < q), i = RITMO.indexOf(fim), ini = i > 0 ? RITMO[i - 1][0] : 0, f = fim ? 1 - (J.desde - ini) / (fim[0] - ini) : 0; $('#h-roda').style.setProperty('--f', f.toFixed(3)); if (m !== ultV) { ultV = m; $('#h-vezes').textContent = `×${m}`; $('#h-roda').dataset.v = m; }
  $('#b-fareja').style.setProperty('--f', (1 - eu.faro / J.faro0).toFixed(3)); $('#b-ladra').style.setProperty('--f', (1 - eu.ladra / 2.2).toFixed(3)); mini(t);
}

// ---------- ciclo
let ant = 0, media = 16, dpr = min(devicePixelRatio || 1, 2), espera = 90;
function tamanho() { const w = innerWidth, h = innerHeight; R.setPixelRatio(dpr); R.setSize(w, h, false); FX.m.material.uniforms.alt.value = h * dpr * .9; for (const c of [cam, camF]) { c.aspect = w / h; c.fov = (c === cam ? (w < h ? 82 : 72) : (w < h ? 66 : 60)); c.updateProjectionMatrix(); } focinho?.scale.setScalar(w < h ? .8 : 1); }
addEventListener('resize', tamanho);
function quadro(ms) {
  const t = ms / 1000, real = min(.25, t - ant), dt = min(.05, real); ant = t; U.uTempo.value = t; const m = vista.modo;
  if (m === 'carrega') return; media += (real * 1000 - media) * .05; if (--espera < 0 && document.visibilityState === 'visible') { if (media > 27 && dpr > .8) { dpr = max(.8, dpr * .82); tamanho(); espera = 90; } else espera = 40; }
  if (J && pedidos.length) { const p = pedidos.shift(); if (J.ratos.includes(p.b) || J.gatos.includes(p.b) || J.robo === p.b) { const c = mapa.caminho(p.b.x, p.b.z, p.x, p.z, p.cam); p.b.cam = c; p.b.k = 1; if (!c) { p.b.aSair = false; p.b.espera = .5; } } }
  if (m === 'joga') {
    J.tempo -= dt; J.desde += dt; J.pista = max(0, J.pista - dt); andaNina(dt, t); for (const b of J.ratos) andaRato(b, dt, t); for (const g of J.gatos) andaGato(g, dt, t); if (J.robo) { andaRobo(J.robo, dt, t); tocaRobo(J.robo, dt); } toca();
    if (vista.modo === 'joga') { hud(t); if (J.tempo <= 0) semTempo(); }
    if (nv().trovoada) { J.raio -= dt; if (J.raio <= 0) { J.raio = 8 + random() * 7; J.clarao = 1; som.trovao(); } J.clarao = max(0, (J.clarao || 0) - dt * .8); U.uClarao.value = J.clarao ** 1.5 * (calmo ? .12 : .42); }
  } else U.uClarao.value = 0;
  FX.anda(dt); const parado = m === 'inicio' || m === 'fim' || (m === 'passou' && nina.visible);
  if (parado) {
    const w = innerWidth, h = innerHeight, ret = w < h * 1.05, d = ret ? 1.75 : 1.32, a = PI - .12 + sin(t * .12) * .10; cam.fov = ret ? 46 : 38; cam.position.set(7.55 + sin(a) * d, .50, 10.95 + cos(a) * d); cam.lookAt(7.55, ret ? .40 : .385, 10.95); cam.setViewOffset(w, h, ret ? 0 : -w * .21, ret ? -h * (m === 'inicio' ? .02 : .24) : 0, w, h); cam.updateProjectionMatrix(); nina.anima(t, vista.px ?? 0, vista.py ?? 0); casa.luzEm(7.55, 10.95, nina.mat.uniforms.uLuz.value);
  } else if (cam.view) { cam.clearViewOffset(); tamanho(); }
  U.uLantPos.value.copy(cam.position); cam.getWorldDirection(U.uLantDir.value); U.uLantDir.value.y -= .12; U.uLantDir.value.normalize();
  R.clear(); R.render(cena, cam);
  if (m === 'joga' || m === 'pausa' || m === 'cartaz' || m === 'passou' && !nina.visible) { // focinho por cima de tudo, para não furar paredes
    const g = guarda; g[0].copy(U.uLantPos.value); g[1].copy(U.uLantDir.value); const la = U.uLant.value; U.uLant.value = la * .12; U.uLantPos.value.set(0, .12, .1); U.uLantDir.value.set(0, -.2, -1); const ar = U.uArvore.value; U.uArvore.value = 0; R.clearDepth(); R.render(cenaF, camF); U.uLantPos.value.copy(g[0]); U.uLantDir.value.copy(g[1]); U.uLant.value = la; U.uArvore.value = ar;
  }
}
const guarda = [new T.Vector3(), new T.Vector3()];

// ---------- botões
const liga = (s, f) => $(s).addEventListener('click', f), acao = a => { if (a === 'som') return mudaSom(); if (vista.modo === 'joga') ({ fareja, ladra, pausa })[a]?.(); };
function mudaSom() { som.acorda(); const l = som.troca(); document.querySelectorAll('.b-som').forEach(b => { b.setAttribute('aria-pressed', l); b.setAttribute('aria-label', l ? 'Desligar o som' : 'Ligar o som'); }); }
ctr.aoFazer = acao; document.querySelectorAll('.b-som').forEach(b => { b.setAttribute('aria-pressed', som.ligado); b.addEventListener('click', mudaSom); });
liga('#novo', () => { som.acorda(); som.clique(); comeca(); }); liga('#continua', () => { som.acorda(); const g = preferencias.le('jogo', null); comeca(g.nivel, g.pontos, g.ossos); }); liga('#ver-tabela', () => { som.acorda(); som.clique(); tabela(); }); liga('#como', () => mostra('ajuda')); liga('#ajuda-volta', inicio); liga('#t-volta', inicio);
liga('#c-vai', joga); liga('#s-volta', joga); liga('#s-repete', () => comeca()); liga('#s-sai', inicio); liga('#p-segue', () => { som.clique(); if (J.nivel >= NIVEIS.length) return acabou(true); J.nivel++; preparaNivel(); }); liga('#f-outra', () => comeca()); liga('#b-pausa', pausa);
$('#f-form').addEventListener('submit', async e => { e.preventDefault(); const nome = $('#f-nome').value; preferencias.poe('nome', nome.trim()); som.nivel(); tabela(await junta({ nome, pontos: J.pontos, nivel: J.nivel })); });
for (const [s, a] of [['#b-fareja', 'fareja'], ['#b-ladra', 'ladra']]) $(s).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); acao(a); });
addEventListener('pointermove', e => { vista.px = e.clientX / innerWidth * 2 - 1.3; vista.py = e.clientY / innerHeight * 2 - 1; }); document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(); }); for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());

// ---------- arranque
(async () => {
  try {
    const barra = $('#barra'); mapa = await lerMapa(); casa = await lerCasa(mapa, f => barra.style.setProperty('--f', f)); cena.add(casa); rua = ceu(); cena.add(rua); if (mapa.arvore) U.uPosArvore.value.set(mapa.arvore[0], .9, mapa.arvore[1]);
    nina = fazNina(); cena.add(nina); focinho = fazFocinho(); cenaF.add(focinho); tamanho(); inicio(); R.setAnimationLoop(quadro); if (window.__ensaio) window.nina = { get J() { return J; }, eu, ctr, mapa, vista, comeca, joga, cam, casa, acabou, fareja, ladra, U, R, toca, quadro, som };
  } catch (e) { console.error(e); $('#carrega p').textContent = 'A casa não abriu. Verifica a ligação e volta a carregar a página.'; $('#barra').hidden = true; }
})();
