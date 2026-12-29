// Rato e teclado no computador; dois polegares no telemóvel.
export function controlos(tela, manipulo) {
  const c = { x: 0, y: 0, yaw: 0, pitch: 0, corre: false, activo: false, toque: matchMedia('(pointer: coarse)').matches, aoFazer: () => {}, preso: () => document.pointerLockElement === tela };
  const tec = new Set(), bola = manipulo.firstElementChild; let esq = null, dir = null;
  const olha = (dx, dy, k) => { c.yaw -= dx * k; c.pitch = Math.max(-1.15, Math.min(1.1, c.pitch - dy * k)); };
  const mapa = { KeyF: 'ladra', KeyE: 'ladra', Space: 'fareja', KeyQ: 'fareja', KeyP: 'pausa', Escape: 'pausa', KeyM: 'som' };
  addEventListener('keydown', e => { if (e.target.matches?.('input')) return; tec.add(e.code); if (c.activo && /^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (mapa[e.code] && !e.repeat && (c.activo || mapa[e.code] !== 'fareja')) c.aoFazer(mapa[e.code]); });
  addEventListener('keyup', e => tec.delete(e.code)); addEventListener('blur', () => { tec.clear(); esq = dir = null; manipulo.hidden = true; });
  tela.addEventListener('pointerdown', e => {
    if (!c.activo) return; e.preventDefault(); c.toque = e.pointerType !== 'mouse'; document.body.classList.toggle('toque', c.toque); try { tela.setPointerCapture(e.pointerId); } catch { /* já largou */ }
    if (!c.toque) { if (!c.preso()) { try { tela.requestPointerLock()?.catch?.(() => {}); } catch { /* arrastar também serve */ } } else c.aoFazer(e.button === 2 ? 'fareja' : 'ladra'); dir = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
    if (e.clientX < innerWidth * .45 && !esq) { esq = { id: e.pointerId, x: e.clientX, y: e.clientY }; manipulo.hidden = false; manipulo.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; bola.style.transform = ''; } else if (!dir) dir = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  addEventListener('pointermove', e => {
    if (!c.activo) return; if (c.preso()) return olha(e.movementX, e.movementY, .0023);
    if (esq?.id === e.pointerId) { let dx = e.clientX - esq.x, dy = e.clientY - esq.y; const d = Math.hypot(dx, dy), R = 52; if (d > R) { esq.x += dx * (1 - R / d); esq.y += dy * (1 - R / d); dx *= R / d; dy *= R / d; manipulo.style.transform = `translate(${esq.x}px,${esq.y}px)`; } esq.dx = dx / R; esq.dy = dy / R; bola.style.transform = `translate(${dx}px,${dy}px)`; }
    else if (dir?.id === e.pointerId) { olha(e.clientX - dir.x, e.clientY - dir.y, c.toque ? .0062 : .0042); dir.x = e.clientX; dir.y = e.clientY; }
  });
  const larga = e => { if (esq?.id === e.pointerId) { esq = null; manipulo.hidden = true; } if (dir?.id === e.pointerId) dir = null; }; addEventListener('pointerup', larga); addEventListener('pointercancel', larga); tela.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('pointerlockchange', () => { if (!c.preso() && c.activo) c.aoFazer('pausa'); });
  c.solta = () => { c.activo = false; tec.clear(); esq = dir = null; manipulo.hidden = true; if (c.preso()) document.exitPointerLock(); };
  c.prende = () => { c.activo = true; if (!c.toque) { try { tela.requestPointerLock()?.catch?.(() => {}); } catch { /* arrastar também serve */ } } };
  c.le = dt => {
    const t = (...k) => k.some(q => tec.has(q)) ? 1 : 0; let x = t('KeyD') - t('KeyA'), y = t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown'); c.yaw += (t('ArrowLeft') - t('ArrowRight')) * 2.3 * dt; let corre = !t('ShiftLeft', 'ShiftRight');
    if (esq?.dx !== undefined) { x = esq.dx; y = -esq.dy; corre = true; } const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } c.x = l < .12 ? 0 : x; c.y = l < .12 ? 0 : y; c.corre = corre;
  };
  return c;
}
