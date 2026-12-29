// Todos os sons são feitos aqui, sem ficheiros.
import { preferencias } from './placar.js';
let ac, geral, musica, ruido; export const som = { ligado: preferencias.le('som', true) };
const agora = () => ac.currentTime, r = (a, b) => a + Math.random() * (b - a);
som.acorda = () => { if (ac) { if (ac.state === 'suspended') ac.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC(); const c = ac.createDynamicsCompressor(); c.connect(ac.destination); geral = ac.createGain(); geral.gain.value = som.ligado ? .8 : 0; geral.connect(c); musica = ac.createGain(); musica.gain.value = .16; musica.connect(geral); const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; ruido = b; ac.resume?.(); };
som.troca = () => { som.ligado = !som.ligado; preferencias.poe('som', som.ligado); if (ac) geral.gain.setTargetAtTime(som.ligado ? .8 : 0, agora(), .03); return som.ligado; };
const saida = (v, lado = 0) => { const g = ac.createGain(); g.gain.value = v; if (ac.createStereoPanner && lado) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, lado)); g.connect(p); p.connect(geral); } else g.connect(geral); return g; };
const nota = (tipo, fs, dur, vol, alvo, quando = 0, filtro) => { const o = ac.createOscillator(), g = ac.createGain(), t = agora() + quando; o.type = tipo; o.frequency.setValueAtTime(fs[0], t); fs.slice(1).forEach((f, i) => o.frequency.exponentialRampToValueAtTime(f, t + dur * (i + 1) / (fs.length - 1))); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); let u = g; if (filtro) { const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = filtro[1]; f.frequency.value = filtro[0]; g.connect(f); u = f; } o.connect(g); u.connect(alvo); o.start(t); o.stop(t + dur + .02); };
const sopro = (f0, f1, dur, vol, alvo, quando = 0, q = 1, tipo = 'bandpass') => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = agora() + quando; s.buffer = ruido; s.loop = true; f.type = tipo; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * .25); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f); f.connect(g); g.connect(alvo); s.start(t, Math.random()); s.stop(t + dur + .02); };
const S = {
  guincho: (v = 1, l = 0) => { const s = saida(.16 * v, l), f = r(2600, 3400); nota('triangle', [f, f * 1.35, f * .9], r(.06, .1), .8, s); if (Math.random() < .6) nota('triangle', [f * 1.1, f * 1.4, f], .07, .7, s, .1); },
  apanha: k => { const s = saida(.32), b = 520 * 2 ** (Math.min(k, 11) / 12); [0, 4, 7, 12].forEach((h, i) => nota('square', [b * 2 ** (h / 12)], .10, .25, s, i * .05)); nota('triangle', [3300, 4300, 1800], .16, .35, s); },
  mia: (v = 1, l = 0, grave = 1) => { const s = saida(.3 * v, l), f = r(480, 560) * grave; nota('sawtooth', [f, f * 1.55, f * 1.35, f * .85], r(.5, .7), .7, s, 0, [1300, 1.6]); },
  gato: () => { S.mia(1); const s = saida(.3);[0, 5, 9, 12, 17].forEach((h, i) => nota('triangle', [523 * 2 ** (h / 12)], .22, .45, s, .1 + i * .07)); },
  especial: () => { S.mia(1, 0, .8); const s = saida(.32);[0, 4, 7, 12, 16, 19, 24].forEach((h, i) => nota('triangle', [523 * 2 ** (h / 12)], .4, .45, s, i * .08)); S.guizo(1); },
  guizo: (v = 1, l = 0) => { const s = saida(.10 * v, l); for (let i = 0; i < 5; i++) for (const f of [3520, 4870, 6240]) nota('sine', [f * r(.99, 1.01)], .28, .3, s, i * .07); },
  ladra: () => { const s = saida(.75); for (const q of [0, .2]) { nota('sawtooth', [330, 520, 210], .13, .9, s, q, [760, 1.1]); sopro(900, 420, .12, .5, s, q, .8); } },
  fareja: () => { const s = saida(.5); for (let i = 0; i < 4; i++) sopro(1700, 2900, .09, .6, s, i * .16, 1.4); },
  pata: v => { const s = saida(.10 * v); sopro(2600, 900, .03, .8, s, 0, 1.2); nota('sine', [150, 80], .05, .6, s); },
  tique: () => nota('square', [1100], .04, .06, saida(1)),
  osso: () => { const s = saida(.3);[659, 523, 392].forEach((f, i) => nota('triangle', [f, f * .97], .22, .6, s, i * .16)); },
  nivel: () => { const s = saida(.3);[0, 4, 7, 12, 7, 12, 16].forEach((h, i) => nota('square', [392 * 2 ** (h / 12)], .16, .3, s, i * .11)); },
  fim: () => { const s = saida(.3);[12, 7, 4, 0].forEach((h, i) => nota('triangle', [262 * 2 ** (h / 12)], .4, .6, s, i * .24)); },
  choque: () => { const s = saida(.55); sopro(500, 120, .14, .9, s, 0, .8); nota('sine', [170, 60], .18, .9, s);[587, 466, 349].forEach((f, i) => nota('square', [f, f * .96], .14, .16, s, .10 + i * .13)); },
  trovao: () => { const s = saida(.8); sopro(420, 50, 2.6, .8, s, r(.25, .7), .5, 'lowpass'); }, clique: () => nota('triangle', [880, 1200], .06, .15, saida(1)),
};
for (const k in S) som[k] = (...a) => { if (ac && som.ligado && ac.state === 'running') S[k](...a); };
// o motor do Dreame: um zumbido contínuo que cresce quando ele se aproxima
let mt; som.motor = (v = 0, l = 0, vel = 1) => {
  if (!ac || (!mt && v <= 0)) return; if (!mt) { const g = saida(0, .001), s = ac.createBufferSource(), f = ac.createBiquadFilter(), fs = ac.createGain(), p = ac.createStereoPanner?.(); if (p) { g.disconnect(); g.connect(p); p.connect(geral); } s.buffer = ruido; s.loop = true; f.type = 'bandpass'; f.Q.value = .9; f.frequency.value = 900; fs.gain.value = .8; s.connect(f); f.connect(fs); fs.connect(g); s.start(); const o = [1, 2.01].map((k, i) => { const o = ac.createOscillator(), h = ac.createGain(); o.type = i ? 'triangle' : 'sawtooth'; h.gain.value = i ? .22 : .10; o.connect(h); h.connect(g); o.start(); return [o, k]; }); mt = { g, p, f, o }; }
  const t = agora(); mt.g.gain.setTargetAtTime(v * .30, t, .08); if (v <= 0) return; if (mt.p) mt.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, l)), t, .08); mt.f.frequency.setTargetAtTime(700 + vel * 420, t, .1); for (const [o, k] of mt.o) o.frequency.setTargetAtTime((150 + vel * 62) * k, t, .1);
};
// música: um passeio de contrabaixo e xilofone que acelera com o nível
const AC = [[0, 4, 7, 9], [9, 12, 16, 19], [5, 9, 12, 14], [7, 11, 14, 17]], M = { on: false, passo: 0, t: 0, nivel: 1 };
som.musica = nivel => { M.on = !!nivel; if (nivel) M.nivel = nivel; if (ac) M.t = Math.max(M.t, agora() + .05); };
setInterval(() => { if (!ac || !M.on || !som.ligado || ac.state !== 'running') { if (ac) M.t = Math.max(M.t, agora()); return; } const bt = 60 / (104 + M.nivel * 6) / 2, noite = M.nivel > 7; while (M.t < agora() + .2) { const p = M.passo++, c = AC[(p >> 4) % 4], q = M.t - agora(), base = noite ? 98 : 131; if (p % 4 === 0) nota('triangle', [base / 2 * 2 ** (c[p % 8 ? 2 : 0] / 12)], bt * 2.6, .8, musica, q); if ([0, 3, 6, 8, 11, 14].includes(p % 16) && (p >> 6) % 3 < 2) nota('sine', [base * 4 * 2 ** ((c[(p * 5 + (p >> 5)) % 4] - (noite && p % 3 === 0 ? 1 : 0)) / 12)], bt * 1.7, .45, musica, q); if (p % 4 === 2) sopro(6000, 5000, .03, .18, musica, q); M.t += bt; } }, 60);
