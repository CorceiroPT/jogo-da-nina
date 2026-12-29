#!/usr/bin/env python3
"""Prepara a casa para o jogo: lê o modelo 3D privado (casa.json + casa.glb) e escreve casa/casa.bin e casa/mapa.json,
sem nomes de peças, sem nomes de pessoas e sem ligações a nada de fora. Calcula também a luz de dia e a luz de noite.

Uso:  python3 preparar_casa.py PASTA_PRIVADA PASTA_DO_JOGO [raios=192]
Precisa de: pip install trimesh embreex scipy pillow numpy shapely networkx"""
import sys, json, math, os
import numpy as np, trimesh
from PIL import Image
from scipy import ndimage as nd
from scipy.sparse import coo_matrix

ENTRA, SAI = sys.argv[1], sys.argv[2]
RAIOS = int(sys.argv[3]) if len(sys.argv) > 3 else 192
rng = np.random.default_rng(12)
# nomes públicos das divisões, pela ordem em que estão no ficheiro privado
NOMES = ['Quarto vermelho', 'Casa de banho pequena', 'Quarto azul', 'Corredor', 'Casa de banho grande', 'Entrada', 'Quarto cinzento', 'Sala', 'Cozinha']
C = json.load(open(f'{ENTRA}/casa.json'))
DIV = C['divisoes']; IDX = {d['id']: k for k, d in enumerate(DIV)}
OBJ = {o['id']: o for o in C['objetos']}; REV = {r['id'] for r in C['revestimentos']}; ordem_mat = {}
srgb = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055)
linear = lambda v: np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)

# ---------- 1. juntar todos os triângulos
cena = trimesh.load(f'{ENTRA}/casa.glb', process=False)
os.makedirs(f'{SAI}/casa', exist_ok=True)
texturas, tris = [], []       # tris: (posições, uv, cor, textura, emissão, transparência, classe)
TRANSP = {'vidro': .16, 'vidro_fosco': .72, 'vidro_escuro': .6}
for no in cena.graph.nodes_geometry:
    M, gn = cena.graph[no]; g = cena.geometry[gn]; m = g.visual.material; mn = m.name
    peca = gn.split('~')[0]
    P = trimesh.transformations.transform_points(g.vertices, M)[g.faces]
    # superfícies de materiais diferentes no mesmo plano tremem: afasta cada uma um nadinha
    FNo = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); FNo /= np.maximum(np.linalg.norm(FNo, axis=1, keepdims=True), 1e-12)
    qv = np.unique(np.round(P.reshape(-1, 3) * 5000).astype(int), axis=0, return_inverse=True)[1].ravel(); FR = np.repeat(FNo, 3, 0)
    par = np.unique(np.column_stack([qv, np.round(FR * 50).astype(int)]), axis=0, return_index=True)[1]     # cada direção conta uma vez por canto
    FNo = np.stack([np.bincount(qv[par], FR[par, k], qv.max() + 1) for k in range(3)], 1)[qv]; FNo = (FNo / np.maximum(np.linalg.norm(FNo, axis=1, keepdims=True), 1e-9)).reshape(-1, 3, 3)
    ordem_mat[peca] = ordem_mat.get(peca, -1) + 1; P = P + FNo * (.0016 * min(ordem_mat[peca], 5) + (.005 if peca in REV else 0))
    if peca == 'dreame': o_ = OBJ[peca]['centro']; rr = np.hypot(P[:, :, 0] - o_[0] / 100, P[:, :, 2] - o_[1] / 100 - .057); P[(rr.max(1) < .178) & (P[:, :, 1].max(1) < .135) & (P[:, :, 1].min(1) > .005)] = 0   # o robô anda: é desenhado pelo jogo, aqui fica só a base
    uv = np.zeros((len(P), 3, 2)); tex = -1; c = np.ones(3)
    if m.baseColorTexture is not None:
        if mn not in texturas:
            texturas.append(mn); im = m.baseColorTexture.convert('RGB'); im.thumbnail((512, 512)); im.save(f'{SAI}/casa/t{len(texturas)-1}.jpg', quality=80)
        tex = texturas.index(mn); uv = np.asarray(g.visual.uv)[g.faces]
    else: c = srgb(np.asarray(m.baseColorFactor, float)[:3] / (255 if np.asarray(m.baseColorFactor).dtype == np.uint8 else 1))
    em = 1. if m.emissiveFactor is not None and np.max(m.emissiveFactor) > 0 else 0.
    o = OBJ.get(peca, {})
    cl = 'cortina' if o.get('tipo') == 'cortina' or peca == 'estore_bambu' else 'lampada' if o.get('tipo', '').startswith(('candeeiro', 'aplique')) else \
        'chao' if peca.startswith('chao_') else 'parede' if peca.startswith(('parede', 'teto', 'soleira', 'xisto')) else 'fora' if 'varanda' in peca or peca.startswith(('janela', 'estore')) else 'movel'
    tris.append((P, uv, np.tile(c, (len(P), 1)), np.full(len(P), tex), np.full(len(P), em), np.full(len(P), TRANSP.get(mn, 1.)), np.full(len(P), cl), np.full(len(P), len(tris))))
P, UV, COR, TEX, EMI, ALFA, CLA, PEC = (np.concatenate([t[k] for t in tris]) for k in range(8))
ar = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1); ok = ar > 1e-8
P, UV, COR, TEX, EMI, ALFA, CLA, PEC = (a[ok] for a in (P, UV, COR, TEX, EMI, ALFA, CLA, PEC))
P0, CLA0, PEC0 = P.copy(), CLA.copy(), PEC.copy()      # antes de partir: para o mapa
print(len(P), 'triângulos,', len(texturas), 'texturas')

# ---------- 2. partir os triângulos grandes, para a luz ter onde assentar
lim = np.select([CLA == 'chao', CLA == 'parede', CLA == 'fora'], [.14, .3, 3.], .34)
while True:
    e = np.linalg.norm(P[:, [1, 2, 0]] - P, axis=2); k = e.argmax(1); s = (e.max(1) > lim) & ((np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) > lim ** 2 * .35) | (e.max(1) > np.maximum(1.1, lim)))
    if not s.any(): break
    i = np.where(s)[0]; a = k[i]; b = (a + 1) % 3; c = (a + 2) % 3
    def metade(X):
        A, B, D = X[i, a], X[i, b], X[i, c]; H = (A + B) / 2
        return np.concatenate([X[~s], np.stack([A, H, D], 1), np.stack([H, B, D], 1)])
    P2, UV2 = metade(P), metade(UV); r = np.concatenate([np.where(~s)[0], i, i])
    P, UV = P2, UV2; COR, TEX, EMI, ALFA, CLA, PEC, lim = (x[r] for x in (COR, TEX, EMI, ALFA, CLA, PEC, lim))
N = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); AREA = np.linalg.norm(N, axis=1); N /= AREA[:, None]
print(len(P), 'triângulos depois de partir')
# normais suaves nas peças curvas (dentro da mesma peça, até cerca de 40 graus)
V = P.reshape(-1, 3); FN = np.repeat(N, 3, 0); FA = np.repeat(AREA, 3); nv = len(V)
ch = np.unique(np.column_stack([np.round(V * 2000).astype(int), np.repeat(PEC, 3)]), axis=0, return_inverse=True)[1].ravel()
o_ = np.argsort(ch); cs = ch[o_]; ini = np.r_[0, np.where(np.diff(cs))[0] + 1, nv]
VN = FN.copy()
for a, b in zip(ini[:-1], ini[1:]):
    if b - a < 2: continue
    q = o_[a:b]; F = FN[q]; D = F @ F.T
    if D.min() > .9999: continue
    VN[q] = ((D > .76) * FA[q][None]) @ F
VN /= np.linalg.norm(VN, axis=1, keepdims=True)

# ---------- 3. luz calculada (dia: céu e sol pelas janelas; noite: candeeiros; com reflexos entre superfícies)
opaco = ALFA > .5
bloq = opaco & ~np.isin(CLA, ['cortina', 'lampada']); BI = np.where(bloq)[0]
malha = trimesh.Trimesh(P[bloq].reshape(-1, 3), np.arange(bloq.sum() * 3).reshape(-1, 3), process=False)
from trimesh.ray.ray_pyembree import RayMeshIntersector
RT = RayMeshIntersector(malha)
cort = CLA == 'cortina'; RC = RayMeshIntersector(trimesh.Trimesh(P[cort].reshape(-1, 3), np.arange(cort.sum() * 3).reshape(-1, 3), process=False))
def toca(R, O, D):
    r = np.empty(len(O), np.int64)
    for a in range(0, len(O), 2_000_000): r[a:a + 2_000_000] = R.intersects_first(O[a:a + 2_000_000], D[a:a + 2_000_000])
    return r
cen = np.repeat(P.mean(1), 3, 0)
_, ui, inv = np.unique(np.column_stack([np.round(V * 1000).astype(int), np.round(VN * 8).astype(int)]), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); nu = len(ui)
soma = lambda x: np.stack([np.bincount(inv, x[:, k], nu) for k in range(3)], 1) / np.bincount(inv, minlength=nu)[:, None]
UN = VN[ui]; UO = V[ui] + (soma(cen) - V[ui]) * .12 + UN * .008
print(nu, 'pontos de luz')
alb = linear(COR.copy()); 
for t in range(len(texturas)): alb[TEX == t] = linear(np.asarray(Image.open(f'{SAI}/casa/t{t}.jpg'), float).reshape(-1, 3).mean(0) / 255)
alb = np.minimum(alb, .82)
t1 = np.where(np.abs(UN[:, :1]) > .9, [[0, 1, 0]], [[1, 0, 0]]); t1 = np.cross(UN, t1); t1 /= np.linalg.norm(t1, axis=1, keepdims=True); t2 = np.cross(UN, t1)
HIT = np.empty((RAIOS, nu), np.int32); ceu = np.zeros((nu, 3))
for k in range(RAIOS):
    u = (k + rng.random(nu)) / RAIOS; f = 2 * math.pi * ((k * .61803398875 + rng.random(nu) * .15) % 1); r = np.sqrt(u)
    D = t1 * (r * np.cos(f))[:, None] + t2 * (r * np.sin(f))[:, None] + UN * np.sqrt(1 - u)[:, None]
    h = toca(RT, UO, D); HIT[k] = np.where(h >= 0, BI[h], -1)
    y = D[:, 1]; c = np.where(y[:, None] > -.02, np.array([.80, .93, 1.12]) * (1.15 - .35 * np.clip(y, 0, 1))[:, None], np.array([.34, .33, .30]))
    ceu += np.where((h < 0)[:, None], c, 0)
ceu /= RAIOS
def pontual(pos, cor, raio, n=6, alcance=None):
    E = np.zeros((nu, 3)); pos = np.asarray(pos, float)
    perto = np.where(np.linalg.norm(UO - pos, axis=1) < (alcance or 9))[0]
    for _ in range(n):
        L = pos + rng.normal(0, raio, (len(perto), 3)) - UO[perto]; d = np.linalg.norm(L, axis=1); L /= d[:, None]; cs = (L * UN[perto]).sum(1); v = np.where(cs > 0)[0]
        loc, ir, _ = RT.intersects_location(UO[perto][v], L[v], multiple_hits=False); dh = np.full(len(v), 1e9); dh[ir] = np.linalg.norm(loc - UO[perto][v][ir], axis=1)
        q = v[dh > d[v] - .03]; E[perto[q]] += (cs[q] / (d[q] ** 2 + .25))[:, None] * np.asarray(cor)
    return E / n
def reflexos(direta, emis, voltas=5):
    E = direta.copy()
    for _ in range(voltas):
        T = np.concatenate([alb * E[inv].reshape(-1, 3, 3).mean(1) + emis, np.zeros((1, 3))]); G = np.zeros((nu, 3))
        for k in range(RAIOS): G += T[HIT[k]]
        E = direta + G / RAIOS
    return E
# dia
sol = np.array([.33, .60, .73]); sol /= np.linalg.norm(sol); S = np.zeros((nu, 3)); frente = (UN @ sol) > .01; I = np.where(frente)[0]
for _ in range(8):
    D = sol + rng.normal(0, .012, (len(I), 3)); h = toca(RT, UO[I], D); hc = toca(RC, UO[I], D)
    S[I] += ((h < 0) * np.where(hc >= 0, .25, 1.))[:, None] * np.array([1., .86, .62]) * (UN[I] @ sol)[:, None] / 8
dia = reflexos(ceu * 1.9 + S * 5.2, np.zeros((len(P), 3))) + np.array([.085, .09, .10])
# noite
lampadas = []
for o in C['objetos']:
    if o['tipo'].startswith('candeeiro') and o['base'] > 100: lampadas.append((o['centro'][0] / 100, (o['base'] + o['alt'] * .35) / 100, o['centro'][1] / 100, 1.0))
    elif o['tipo'] == 'aplique': lampadas.append((o['centro'][0] / 100 - math.copysign(.0, 1), (o['base'] + 14) / 100, o['centro'][1] / 100, .22))
    elif o['tipo'] == 'candeeiro_pe' and o['alt'] > 100: lampadas.append((o['centro'][0] / 100 - .1, o['alt'] / 100 - .15, o['centro'][1] / 100, .28))
for k, pts in {1: [(2.0, 8.8)], 3: [(3.6, 7.7), (5.4, 8.9)], 4: [(6.4, 7.0)], 5: [(9.2, 8.95)], 6: [(3.45, 10.9)]}.items():
    for x, z in pts: lampadas.append((x, 2.3, z, .75 if k != 6 else .35))
noite = np.zeros((nu, 3))
for x, y, z, i in lampadas: noite += pontual((x, y, z), np.array([1., .74, .46]) * 2.6 * i, .06 if i > .3 else .03)
emis = np.zeros((len(P), 3)); emis[EMI > 0] = np.array([1., .8, .55]) * 1.6; emis[(EMI > 0) & (COR.min(1) > .97)] = np.array([1., .97, .9]) * 5
noite = reflexos(noite, emis) + np.array([.02, .02, .028])
# alisa o grão que sobra dos raios, entre pontos vizinhos da mesma superfície (o chão fica nítido)
TI = inv.reshape(-1, 3); ar2 = np.concatenate([TI[:, [0, 1]], TI[:, [1, 2]], TI[:, [2, 0]]]); ar2 = ar2[(UN[ar2[:, 0]] * UN[ar2[:, 1]]).sum(1) > .95]
A = coo_matrix((np.ones(len(ar2) * 2), (np.r_[ar2[:, 0], ar2[:, 1]], np.r_[ar2[:, 1], ar2[:, 0]])), (nu, nu)).tocsr(); gr = np.maximum(np.asarray(A.sum(1)), 1)
ch_ = np.zeros(nu, bool); ch_[inv[np.repeat(CLA == 'chao', 3)]] = True
for _ in range(2): dia, noite = (np.where(ch_[:, None] | (gr < 2), E, .45 * E + .55 * (A @ E) / gr) for E in (dia, noite))
def guarda(E): return np.clip(np.sqrt(np.clip(E / 4, 0, 1)) * 255 + .5, 0, 255).astype(np.uint8)[inv]
LD, LN = guarda(dia), guarda(noite)
print('dia: média', dia.mean(0).round(2), ' noite: média', noite.mean(0).round(2))

# ---------- 4. mapa: por onde passam a Nina, os ratos e os gatos (células de 5 cm)
CEL = .05; NX, NZ = 280, 350
def ocupa(y0, y1, sel):
    Q = P0[sel]; Q = Q[(Q[:, :, 1].min(1) < y1) & (Q[:, :, 1].max(1) > y0)]; g = np.zeros((NZ, NX), bool)
    L = np.linalg.norm(Q[:, [1, 2, 0]] - Q, axis=2).max(1); n = np.ceil(L / .02).astype(int) + 1
    for m in np.unique(np.ceil(n / 8).astype(int) * 8):
        T = Q[np.ceil(n / 8).astype(int) * 8 == m]; a, b = np.meshgrid(np.arange(m + 1), np.arange(m + 1)); k = a + b <= m; a, b = a[k] / m, b[k] / m
        for bl in np.array_split(T, max(1, len(T) * len(a) // 3_000_000 + 1)):
            X = bl[:, None, 0] * (1 - a - b)[None, :, None] + bl[:, None, 1] * a[None, :, None] + bl[:, None, 2] * b[None, :, None]; X = X.reshape(-1, 3); X = X[(X[:, 1] > y0) & (X[:, 1] < y1)]
            i, j = (X[:, 2] / CEL).astype(int), (X[:, 0] / CEL).astype(int); v = (i >= 0) & (i < NZ) & (j >= 0) & (j < NX); g[i[v], j[v]] = True
    return g
solido = CLA0 != 'cortina'
from shapely.geometry import Polygon, Point
import shapely
yy, xx = np.mgrid[:NZ, :NX]; pts = shapely.points((xx.ravel() + .5) * CEL * 100, (yy.ravel() + .5) * CEL * 100)
SALA = np.full(NZ * NX, 255, np.uint8)
for k, d in enumerate(DIV): SALA[shapely.contains(Polygon(d['poligono']), pts)] = k
SALA = SALA.reshape(NZ, NX); porta = np.zeros((NZ, NX), bool)
for q in C['portas']:
    if q.get('estado') != 'fechada':
        x0, y0, x1, y1 = [v / 100 / CEL for v in q['vao']]; porta[int(y0) - 1:int(y1) + 2, int(x0):int(x1) + 1] = True
dentro = (SALA < 255) | porta
i2 = nd.distance_transform_edt(SALA == 255, return_distances=False, return_indices=True); SALA = np.where(porta & (SALA == 255), SALA[i2[0], i2[1]], SALA)
def camada(y0, y1, raio, semente):
    s = ocupa(y0, y1, solido) | ~dentro; d = nd.distance_transform_edt(~s) * CEL - CEL / 2; lab, _ = nd.label(d > raio); i, j = int(semente[1] / CEL), int(semente[0] / CEL)
    return d, lab == lab[i, j]
INI = (10.6, 13.9)
dn, an = camada(.09, .36, .14, INI); dr, ar_ = camada(.022, .055, .04, INI); dg, ag = camada(.03, .30, .11, INI)
for k, n in enumerate(NOMES): print(f'{n:24s} chão da Nina {(an & (SALA == k)).sum() * CEL**2:5.1f} m²  ratos {(ar_ & (SALA == k)).sum() * CEL**2:5.1f}  gatos {(ag & (SALA == k)).sum() * CEL**2:5.1f}')
baixo = nd.binary_dilation(ocupa(.36, .66, solido), iterations=3) & an     # aqui a Nina tem de se agachar
perto_n = nd.distance_transform_edt(~an) * CEL
# poleiros: superfícies planas e baixas onde um gato se deita ao alcance do focinho
RM = RayMeshIntersector(trimesh.Trimesh(P0[solido].reshape(-1, 3), np.arange(solido.sum() * 3).reshape(-1, 3), process=False))
cand = np.argwhere((SALA < 255) & (perto_n < .46) & ~ag); pol = []
def topo(x, z, y=1.0):
    n = len(x); loc, ir, _ = RM.intersects_location(np.column_stack([x, np.full(n, y), z]), np.tile([0, -1., 0], (n, 1)), multiple_hits=False); h = np.full(n, -1.); h[ir] = loc[:, 1]; return h
cx, cz = (cand[:, 1] + .5) * CEL, (cand[:, 0] + .5) * CEL; H = topo(cx, cz); bons = (H > .2) & (H < .62)
for dx, dz in ((.13, 0), (-.13, 0), (0, .13), (0, -.13)): bons &= np.abs(topo(cx + dx, cz + dz) - H) < .06
for k in rng.permutation(np.where(bons)[0]):
    if all((cx[k] - p[0]) ** 2 + (cz[k] - p[2]) ** 2 > .8 ** 2 for p in pol): pol.append((round(float(cx[k]), 2), round(float(H[k]), 2), round(float(cz[k]), 2)))
# esconderijos: chão ao alcance da Nina que se vê de muito poucos sítios
opv = ocupa(.10, .32, np.ones(len(P0), bool)) | ~dentro; oy, ox = np.where(an); am = rng.permutation(len(oy))[:900]; oy, ox = oy[am], ox[am]
gc = np.argwhere(ag & (perto_n < .30) & (SALA < 255)); gc = gc[rng.permutation(len(gc))[:7000]]; vis = np.zeros(len(gc))
t = np.linspace(.03, .97, 90)
for k, (i, j) in enumerate(gc): vis[k] = (~opv[(i + (oy[:, None] - i) * t + .5).astype(int), (j + (ox[:, None] - j) * t + .5).astype(int)].any(1)).sum()
esc = []; di = lambda i, j: math.hypot((j + .5) * CEL - INI[0], (i + .5) * CEL - INI[1])
for k in np.argsort(vis):
    i, j = gc[k]; x, z = (j + .5) * CEL, (i + .5) * CEL
    if di(i, j) > 2.5 and all((x - p[0]) ** 2 + (z - p[1]) ** 2 > 1.0 for p in esc) and sum(p[2] == SALA[i, j] for p in esc) < 5: esc.append((round(float(x), 2), round(float(z), 2), int(SALA[i, j]), int(vis[k])))
    if len(esc) >= 30: break
print(len(pol), 'poleiros;', len(esc), 'esconderijos, vistos de', esc[0][3], 'a', esc[-1][3], 'em 900 pontos')

# ---------- 5. gravar
fam = np.where(ALFA < 1, 1000, TEX); grupos = []; blocos = []; sala_t = np.full(len(P), 255); c0 = P.mean(1); ci, cj = np.clip((c0[:, 2] / CEL).astype(int), 0, NZ - 1), np.clip((c0[:, 0] / CEL).astype(int), 0, NX - 1)
viz = SALA[tuple(nd.distance_transform_edt(SALA == 255, return_distances=False, return_indices=True))]; sala_t = viz[ci, cj]
ordem = np.lexsort((fam, sala_t)); pos = 0
for a in np.split(ordem, np.where(np.diff(sala_t[ordem].astype(int) * 2000 + fam[ordem]))[0] + 1):
    grupos.append([int(sala_t[a[0]]), int(fam[a[0]]), pos * 3, len(a) * 3]); pos += len(a)
vi = (ordem[:, None] * 3 + np.arange(3)).ravel()
uv = UV.reshape(-1, 2)[vi]; uv = uv - np.repeat(np.floor(uv.reshape(-1, 3, 2).min(1)), 3, 0)
cor = np.column_stack([np.repeat(np.round(COR * 255), 3, 0), np.repeat(np.where(EMI > 0, 255, 0), 3)])[vi]
T = np.column_stack([np.round(V[vi] * 1500), np.round(uv * 2000).clip(-32767, 32767), np.round(VN[vi] * 127), cor, LD[vi], LN[vi], np.round(np.repeat(ALFA, 3)[vi] * 255), np.repeat(sala_t[ordem] * 2, 3)]).astype(np.int32)
T, prim, ind = np.unique(T, axis=0, return_index=True, return_inverse=True); o2 = np.argsort(prim); T = T[o2]; troca = np.empty(len(o2), int); troca[o2] = np.arange(len(o2)); ind = troca[ind.ravel()]; n = len(T)
b = [ind.astype('<u4').tobytes(), T[:, 0:3].astype('<i2').tobytes(), T[:, 3:5].astype('<i2').tobytes(), T[:, 5:8].astype('i1').tobytes(), T[:, 8:12].astype(np.uint8).tobytes(), T[:, 12:15].astype(np.uint8).tobytes(), T[:, 15:18].astype(np.uint8).tobytes(), T[:, 18].astype(np.uint8).tobytes()]
q = lambda d, a: np.where(a, np.clip(np.round(d * 100), 1, 250), 0).astype(np.uint8)
mapa = [SALA.tobytes(), np.clip(np.round(np.maximum(dn, 0) * 100), 0, 250).astype(np.uint8).tobytes(), q(dn, an).tobytes(), q(dr, ar_).tobytes(), q(dg, ag).tobytes(), opv.astype(np.uint8).tobytes(), baixo.astype(np.uint8).tobytes()]
open(f'{SAI}/casa/casa.bin', 'wb').write(b''.join(b)); open(f'{SAI}/casa/mapa.bin', 'wb').write(b''.join(mapa))
arv = OBJ.get('arvore_natal'); 
json.dump(dict(vertices=n, indices=len(ind), grupos=grupos, texturas=len(texturas), celula=CEL, nx=NX, nz=NZ, divisoes=[dict(nome=x, centro=[round(v / 100, 2) for v in Polygon(d['poligono']).representative_point().coords[0]], contorno=[[round(a / 100, 2), round(c / 100, 2)] for a, c in d['poligono']]) for x, d in zip(NOMES, DIV)],
    inicio=INI, poleiros=pol, esconderijos=[e[:3] for e in esc], arvore=[arv['centro'][0] / 100, arv['centro'][1] / 100] if arv else None), open(f'{SAI}/casa/mapa.json', 'w'), ensure_ascii=False, separators=(',', ':'))
Image.fromarray(np.where(an, 255, np.where(ar_, 150, np.where(dentro, 60, 0))).astype(np.uint8)).resize((NX * 3, NZ * 3), 0).save('/tmp/mapa.png')
print(f'{len(ind) // 3} triângulos, {n} vértices, {len(grupos)} grupos, casa.bin {sum(map(len, b)) / 1e6:.1f} MB')
