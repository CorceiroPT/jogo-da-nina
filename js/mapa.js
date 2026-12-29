// O mapa da casa em células de 5 cm: por onde cada bicho passa, caminhos e linhas de vista.
export async function lerMapa() {
  const [d, b] = await Promise.all([fetch('casa/mapa.json').then(r => r.json()), fetch('casa/mapa.bin').then(r => r.arrayBuffer())]);
  const { nx, nz, celula: c } = d, n = nx * nz, cam = k => new Uint8Array(b, k * n, n);
  const m = { ...d, sala: cam(0), dist: cam(1), nina: cam(2), rato: cam(3), gato: cam(4), tapa: cam(5), baixo: cam(6) };
  const ix = (x, z) => { const i = Math.floor(z / c), j = Math.floor(x / c); return i < 0 || j < 0 || i >= nz || j >= nx ? -1 : i * nx + j; };
  m.em = (cam, x, z) => { const k = ix(x, z); return k < 0 ? 0 : cam[k]; };
  m.salaEm = (x, z) => { const k = ix(x, z); return k < 0 ? 255 : m.sala[k]; };
  m.centro = k => [((k % nx) + .5) * c, (Math.floor(k / nx) + .5) * c];
  // distância à parede mais próxima, em metros, suavizada entre células
  m.folga = (x, z) => {
    const u = x / c - .5, v = z / c - .5, j = Math.floor(u), i = Math.floor(v), a = u - j, b = v - i;
    if (i < 0 || j < 0 || i >= nz - 1 || j >= nx - 1) return 0;
    const k = i * nx + j, D = m.dist; return ((D[k] * (1 - a) + D[k + 1] * a) * (1 - b) + (D[k + nx] * (1 - a) + D[k + nx + 1] * a) * b) / 100;
  };
  const listas = new Map();
  m.celulas = cam => { if (!listas.has(cam)) { const l = []; for (let k = 0; k < n; k++) if (cam[k] && m.sala[k] < 255) l.push(k); listas.set(cam, l); } return listas.get(cam); };
  m.acaso = cam => { const l = m.celulas(cam); return m.centro(l[Math.random() * l.length | 0]); };
  m.pertoDe = (cam, x, z, max = 1.2) => { // célula livre mais próxima
    const k0 = ix(x, z); if (k0 >= 0 && cam[k0]) return [x, z];
    let melhor = null, md = 1e9; const R = Math.ceil(max / c), i0 = Math.floor(z / c), j0 = Math.floor(x / c);
    for (let i = Math.max(0, i0 - R); i <= Math.min(nz - 1, i0 + R); i++) for (let j = Math.max(0, j0 - R); j <= Math.min(nx - 1, j0 + R); j++) if (cam[i * nx + j]) { const q = (i - i0) ** 2 + (j - j0) ** 2; if (q < md) { md = q; melhor = [(j + .5) * c, (i + .5) * c]; } }
    return melhor;
  };
  m.livre = (x0, z0, x1, z1, cam, dentro = true) => { // segmento sem obstáculos na camada (dentro) ou sem células tapadas (!dentro)
    const L = Math.hypot(x1 - x0, z1 - z0), p = Math.ceil(L / (c * .7)); for (let q = 0; q <= p; q++) { const t = p ? q / p : 0, v = m.em(cam, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t); if (dentro ? !v : v) return false; } return true;
  };
  // A* com monte binário; devolve pontos [x,z] já alisados
  const g = new Float32Array(n), visto = new Uint32Array(n), veio = new Int32Array(n); let vez = 0;
  const hk = new Int32Array(n * 2), hf = new Float32Array(n * 2);
  m.caminho = (x0, z0, x1, z1, cam) => {
    const A = m.pertoDe(cam, x0, z0, .6), B = m.pertoDe(cam, x1, z1, 1.2); if (!A || !B) return null;
    const a = ix(...A), b = ix(...B), bi = Math.floor(b / nx), bj = b % nx; vez++; let h = 0;
    const poe = (k, f) => { if (h >= hk.length) return; let i = h++; while (i) { const p = i - 1 >> 1; if (hf[p] <= f) break; hk[i] = hk[p]; hf[i] = hf[p]; i = p; } hk[i] = k; hf[i] = f; };
    const tira = () => { const k = hk[0], f = hf[--h], q = hk[h]; let i = 0; for (;;) { let s = 2 * i + 1; if (s >= h) break; if (s + 1 < h && hf[s + 1] < hf[s]) s++; if (hf[s] >= f) break; hk[i] = hk[s]; hf[i] = hf[s]; i = s; } hk[i] = q; hf[i] = f; return k; };
    const est = k => { const i = Math.abs(Math.floor(k / nx) - bi), j = Math.abs(k % nx - bj); return Math.max(i, j) + .414 * Math.min(i, j); };
    g[a] = 0; visto[a] = vez; veio[a] = -1; poe(a, est(a)); const fechado = new Set();
    while (h) {
      const k = tira(); if (k === b) break; if (fechado.has(k)) continue; fechado.add(k);
      for (let q = 0; q < 8; q++) {
        const di = [0, 0, 1, -1, 1, 1, -1, -1][q], dj = [1, -1, 0, 0, 1, -1, 1, -1][q], v = k + di * nx + dj; if (v < 0 || v >= n || !cam[v]) continue;
        const G = g[k] + (q < 4 ? 1 : 1.414) + (cam[v] < 20 ? .35 : 0); if (visto[v] === vez && G >= g[v]) continue; visto[v] = vez; g[v] = G; veio[v] = k; poe(v, G + est(v));
      }
    }
    if (visto[b] !== vez) return null;
    const cr = []; for (let k = b; k >= 0; k = veio[k]) cr.push(m.centro(k)); cr.reverse(); cr[0] = [x0, z0];
    const r = [cr[0]]; let i = 0; while (i < cr.length - 1) { let j = Math.min(cr.length - 1, i + 40); while (j > i + 1 && !m.livre(...cr[i], ...cr[j], cam)) j--; r.push(cr[j]); i = j; }
    return r;
  };
  return m;
}
export const comprimento = p => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
