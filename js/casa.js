// Carrega a casa (casa/casa.bin) e pinta-a com a luz já calculada: uma luz de dia e outra de noite, misturadas por nível.
import * as T from '../bibliotecas/three.module.min.js';

export const U = { // partilhado pela casa e pelos bichos
  uDia: { value: new T.Vector3(1, 1, 1) }, uNoite: { value: new T.Vector3() }, uLuzes: { value: 1 }, uArvore: { value: 1 }, uPosArvore: { value: new T.Vector3(8.3, 1, 11.9) }, uSala: { value: new T.Vector4(4.05, 9.78, 9.15, 16.0) },
  uLant: { value: 0 }, uLantPos: { value: new T.Vector3() }, uLantDir: { value: new T.Vector3(0, 0, -1) }, uTempo: { value: 0 }, uExp: { value: 1.55 }, uClarao: { value: 0 },
};
export const LUZ = /* glsl */`
uniform vec3 uDia,uNoite,uPosArvore,uLantPos,uLantDir; uniform vec4 uSala; uniform float uLuzes,uArvore,uLant,uTempo,uExp,uClarao;
vec3 arvore(vec3 p,vec3 n){ if(p.x<uSala.x||p.z<uSala.y||p.x>uSala.z||p.z>uSala.w) return vec3(0.); vec3 d=uPosArvore-p; float r=dot(d,d); float c=max(0.,dot(n,normalize(d))*.6+.4);
  return vec3(1.,.56,.24)*c*uArvore*(.16+.02*sin(uTempo*2.1))/(r*.5+.25); }
vec3 lanterna(vec3 p,vec3 n){ vec3 d=p-uLantPos; float r=length(d); d/=r; float a=dot(d,uLantDir); float c=smoothstep(.80,.975,a)*.9+smoothstep(.3,.95,a)*.07; return vec3(1.,.90,.70)*c*uLant*.95*(max(0.,dot(n,-d))*.8+.2)/(r*r*.30+.38); }
vec3 tom(vec3 c){ c=1.-exp(-c*uExp); return pow(c,vec3(1./2.2)); }`;

const VERT = /* glsl */`
attribute vec4 aCor; attribute vec3 aDia,aNoite; attribute float aAlfa; attribute vec2 aUv; varying vec3 vCor,vDia,vNoi,vP,vN; varying float vE,vA; varying vec2 vUv;
void main(){ vec3 p=position/1500.; vP=p; vN=normal; vCor=pow(aCor.rgb,vec3(2.2)); vE=aCor.a; vDia=aDia; vNoi=aNoite; vA=aAlfa; vUv=aUv/2000.; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const FRAG = LUZ + /* glsl */`
varying vec3 vCor,vDia,vNoi,vP,vN; varying float vE,vA; varying vec2 vUv;
#ifdef COM_TEX
uniform sampler2D uTex;
#endif
void main(){ vec3 a=vCor;
#ifdef COM_TEX
 a*=texture2D(uTex,vUv).rgb;
#endif
 vec3 n=normalize(vN); vec3 dia=vDia*vDia*4.; vec3 l=dia*(uDia+uClarao*vec3(.75,.85,1.1))+vNoi*vNoi*4.*uNoite+vec3(.006,.008,.014)+arvore(vP,n)+lanterna(vP,n);
 vec3 c=a*l; float br=uLuzes; float da=distance(vP.xz,uPosArvore.xz);
 if(da<.75) br=uArvore*(.45+.85*step(.35,fract(sin(dot(floor(vP*9.),vec3(12.9,78.2,37.7)))*437.+uTempo*.45)));
 c+=a*vE*br*1.5;
#ifdef VIDRO
 vec3 v=normalize(cameraPosition-vP); float f=pow(1.-abs(dot(n,v)),3.); c+=f*.12*(uDia+uNoite*.5); gl_FragColor=vec4(tom(c),min(1.,vA+f*.35));
#else
 gl_FragColor=vec4(tom(c),1.);
#endif
}`;

export async function lerCasa(mapa, progresso) {
  const r = await fetch('casa/casa.bin?v=2'); if (!r.ok) throw new Error('casa.bin ' + r.status);
  const nv = mapa.vertices, ni = mapa.indices, total = ni * 4 + nv * (6 + 4 + 3 + 4 + 3 + 3 + 1), buf = new Uint8Array(total); let ja = 0;
  if (r.body?.getReader) { const l = r.body.getReader(); for (;;) { const { done, value } = await l.read(); if (done) break; buf.set(value, ja); ja += value.length; progresso(ja / total); } } else buf.set(new Uint8Array(await r.arrayBuffer()));
  let o = 0; const corta = (Tipo, n) => { const a = new Tipo(buf.buffer.slice(o, o + n * Tipo.BYTES_PER_ELEMENT)); o += n * Tipo.BYTES_PER_ELEMENT; return a; };
  const ind = corta(Uint32Array, ni), pos = corta(Int16Array, nv * 3), uv = corta(Int16Array, nv * 2), nor = corta(Int8Array, nv * 3), cor = corta(Uint8Array, nv * 4), dia = corta(Uint8Array, nv * 3), noi = corta(Uint8Array, nv * 3), alfa = corta(Uint8Array, nv);
  // três em três bytes não agrada às placas gráficas: passa a quatro
  const quatro = (a, Tipo) => { const b = new Tipo(nv * 4); for (let i = 0; i < nv; i++) { b[i * 4] = a[i * 3]; b[i * 4 + 1] = a[i * 3 + 1]; b[i * 4 + 2] = a[i * 3 + 2]; } return b; };
  const A = { position: new T.BufferAttribute(quatro(pos, Int16Array), 4), aUv: new T.BufferAttribute(uv, 2), normal: new T.BufferAttribute(quatro(nor, Int8Array), 4, true), aCor: new T.BufferAttribute(cor, 4, true), aDia: new T.BufferAttribute(quatro(dia, Uint8Array), 4, true), aNoite: new T.BufferAttribute(quatro(noi, Uint8Array), 4, true) };
  const alfa4 = new Uint8Array(nv * 4); for (let i = 0; i < nv; i++) alfa4[i * 4] = alfa[i]; A.aAlfa = new T.BufferAttribute(alfa4, 4, true);
  const tl = new T.TextureLoader(), tex = await Promise.all(Array.from({ length: mapa.texturas }, (_, k) => tl.loadAsync(`casa/t${k}.jpg`).then(t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.flipY = true; return t; })));
  const mats = new Map(), mat = f => { if (!mats.has(f)) { const v = f === 1000, t = f >= 0 && !v; mats.set(f, new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uTex: { value: t ? tex[f] : null } }, defines: { ...(t && { COM_TEX: 1 }), ...(v && { VIDRO: 1 }) }, transparent: v, depthWrite: !v, side: v ? T.DoubleSide : T.FrontSide })); } return mats.get(f); };
  const casa = new T.Group();
  for (const [, fam, ini, qt] of mapa.grupos) {
    const g = new T.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(new T.BufferAttribute(ind.subarray(ini, ini + qt), 1));
    const b = new T.Box3(), v = new T.Vector3(); for (let i = ini; i < ini + qt; i += 3) { const k = ind[i]; b.expandByPoint(v.set(pos[k * 3] / 1500, pos[k * 3 + 1] / 1500, pos[k * 3 + 2] / 1500)); }
    g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new T.Sphere()); g.boundingSphere.radius += .3; const me = new T.Mesh(g, mat(fam)); me.matrixAutoUpdate = false; if (fam === 1000) me.renderOrder = 5; casa.add(me);
  }
  // claridade do chão, para os bichos apanharem a mesma luz que a divisão
  const NX = 70, NZ = 88, cl = new Float32Array(NX * NZ * 7);
  for (let i = 0; i < nv; i++) if (nor[i * 3 + 1] > 120 && pos[i * 3 + 1] > -30 && pos[i * 3 + 1] < 1200) {
    const j = Math.min(NX - 1, pos[i * 3] / 300 | 0), k = Math.min(NZ - 1, pos[i * 3 + 2] / 300 | 0), q = (k * NX + j) * 7; if (dia[i * 3] + noi[i * 3] < 30) continue;
    for (let e = 0; e < 3; e++) { cl[q + e] += (dia[i * 3 + e] / 255) ** 2 * 4; cl[q + 3 + e] += (noi[i * 3 + e] / 255) ** 2 * 4; } cl[q + 6]++;
  }
  const le = (x, z, s) => { for (let R = 0; R < 5; R++) { let n = 0; const v = [0, 0, 0]; for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) { const a = (z / .2 | 0) + i, b = (x / .2 | 0) + j; if (a < 0 || b < 0 || a >= NZ || b >= NX) continue; const q = (a * NX + b) * 7; if (cl[q + 6]) { n += cl[q + 6]; for (let e = 0; e < 3; e++) v[e] += cl[q + s + e]; } } if (n && (R || n > 3)) return v.map(e => e / n); } return [.3, .3, .3]; };
  casa.luzEm = (x, z, out) => { const d = le(x, z, 0), n = le(x, z, 3); return out.set(d[0] * (U.uDia.value.x + U.uClarao.value * .75) + n[0] * U.uNoite.value.x, d[1] * (U.uDia.value.y + U.uClarao.value * .85) + n[1] * U.uNoite.value.y, d[2] * (U.uDia.value.z + U.uClarao.value) + n[2] * U.uNoite.value.z); };
  return casa;
}

// A rua: um céu pintado com prédios inventados
const CEUS = { dia: ['#5aa7e8', '#cfe9fa', '#8fa3b3', 0], tarde: ['#4d94d6', '#ffe6bf', '#94908f', 0], poente: ['#38558f', '#ff9a5a', '#4b3f55', .25], anoitecer: ['#0f1c46', '#6b5a8e', '#1b2036', .55], noite: ['#040816', '#152244', '#0a0f20', .5], trovoada: ['#05070f', '#1c2336', '#070a14', .1] };
export function ceu() {
  const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const x = cv.getContext('2d'), t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.SphereGeometry(60, 40, 24), new T.MeshBasicMaterial({ map: t, side: T.BackSide, depthWrite: false })); m.position.set(7, 0, 9); m.renderOrder = -10;
  m.pinta = nome => {
    const [a, b, p, j] = CEUS[nome], g = x.createLinearGradient(0, 0, 0, 560); g.addColorStop(.25, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 2048, 1024); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    if (j >= .5) { x.fillStyle = '#fff'; for (let i = 0; i < 260; i++) { x.globalAlpha = r(); x.fillRect(r() * 2048, r() * 460, 2, 2); } x.globalAlpha = 1; }
    if (nome === 'dia' || nome === 'tarde') { x.fillStyle = '#ffffff'; for (let i = 0; i < 26; i++) { const cx = r() * 2048, cy = 250 + r() * 200; x.globalAlpha = .5; for (let k = 0; k < 6; k++) { x.beginPath(); x.ellipse(cx + k * 22 - 60, cy + r() * 10, 34, 11 + r() * 9, 0, 0, 7); x.fill(); } } x.globalAlpha = 1; }
    for (let cam = 0; cam < 2; cam++) for (let cx = 0; cx < 2048;) { const w = 40 + r() * 80, h = 25 + r() * (cam ? 55 : 95); x.fillStyle = p; x.globalAlpha = cam ? 1 : .6; x.fillRect(cx, 545 - h, w, 600); x.globalAlpha = 1; for (let i = 5; i < w - 7; i += 9) for (let k = 7; k < h + 60; k += 12) if (r() < j) { x.fillStyle = r() < .6 ? '#ffd98a' : '#fff1cf'; x.globalAlpha = .35 + r() * .6; x.fillRect(cx + i, 545 - h + k, 4, 6); } x.globalAlpha = 1; cx += w + r() * 14; }
    t.needsUpdate = true;
  };
  return m;
}
