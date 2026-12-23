// Phones and touch: a full-screen map, drawers instead of side panels, and buttons in place of keys.
'use strict';
const isM = () => document.body.classList.contains('m'), isL = () => document.body.classList.contains('ml');
const coarse = matchMedia('(pointer:coarse)');
const fingers = () => !!U.touch || coarse.matches;
function layout() {
  const m = innerWidth <= 760 || (innerHeight <= 540 && coarse.matches), was = isM(); document.body.classList.toggle('m', m); document.body.classList.toggle('ml', m && innerWidth > innerHeight);
  if (m && !was) { $('side').classList.add('shut'); $('pal').classList.add('shut'); } if (!m && was) $('pal').classList.remove('shut');
}
layout();

/* ---------- one finger moves the map, two zoom, a tap picks ---------- */
function touchDown(X, Y, x, y) {
  const pan = { pan: 1, X, Y, cx: cam.x, cy: cam.y };
  if (U.ruler) { pan.rul = 1; drag = pan; return; }
  if (U.tool) { const G = view.ghost, d = PARTS[G.t], m = 16 / cam.z; drag = x > G.x - m && x < G.x + d.w + m && y > G.y - m && y < G.y + d.h + m ? { gh: 1, X, Y, dx: x - G.x, dy: y - G.y } : pan; return; }
  if (view.link && view.link.armed) { drag = pan; return; }
  const pin = pickPin(X, Y); if (pin) { drag = { pin, X, Y, dx: x - pin.x + OX, dy: y - pin.y }; return; }
  const p = pickPort(x, y); if (p && (view.sel === p.c || cam.z >= 17)) { view.link = { ...p, x, y }; drag = { link: 1, X, Y, fresh: 1 }; return; }
  const c = pickComp(x, y); if (c && c === view.sel) { drag = { c, X, Y, dx: x - c.x, dy: y - c.y, ox: c.x, oy: c.y }; return; }
  drag = pan; pan.tap = c; if (!c) pan.tapL = pickLink(x, y);
}
function touchUp(d, still, x, y) { // true when the touch has been dealt with
  if (d.gh) return true; if (d.rul || d.pin) return false;
  if (U.tool) { if (still) { const G = view.ghost; [G.x, G.y] = snap(G.t, x, y); } return true; }
  if (d.pan && view.link && view.link.armed) { if (still) { endLink(x, y); act(); } return true; }
  if (d.pan && still) { if (d.tap) { tapComp(d.tap); return true; } if (d.tapL) { select(null, d.tapL); return true; } }
  return d.pan && !still;
}
function tapComp(c) { SND.hit('link'); select(c); }
function centreGhost() { const G = view.ghost, i = inset(), x = ux(i.l + (CW - i.l - i.r) / 2), d = PARTS[G.t]; [G.x, G.y] = snap(G.t, x, (HANG.has(G.t) || d.tiny) ? ground(x) - 5 : ground(x) - d.h / 2); if (wy(G.y) < 10 || wy(G.y + d.h) > CH - 150) { cam.y = G.y + d.h / 2 + 40 / cam.z; bound(); } }
function placeGhost() {
  const G = view.ghost; if (!G) return; const t = G.t, d = PARTS[t], c = placeAt(t, G.x + d.w / 2, G.y + d.h / 2, G.f); if (!c) return;
  if (d.tiny || ['phone', 'lamp', 'pylon', 'street', 'gaslamp'].includes(t)) { const gx = G.x + (t === 'pylon' ? 14 : d.w + 1.5); [G.x, G.y] = snap(t, gx + d.w / 2, HANG.has(t) || d.tiny ? G.y + d.h / 2 : ground(gx + d.w / 2) - d.h / 2); act(); } else { setTool(null); select(c); }
}

/* ---------- the bar that says what your finger can do ---------- */
function act() {
  const A = $('act'); if (!A) return; let h = '', chip = false; const sheet = isM() && !$('side').classList.contains('shut') && !isL(), c = view.sel, l = view.selLink, B = (k, n, go) => `<button class="b${go ? ' go' : ''}" data-act="${k}">${n}</button>`;
  if (U.ruler) h = rulerBar(B);
  else if (fingers() || isM() || (big() && view.link && view.link.armed)) {
    if (U.tool) h = `<b>${esc(PARTS[U.tool].n)}${camp() ? ', ' + usd(costOf(U.tool)) : ''}</b><p>Drag it into place, or tap where it should go.</p><div class="row">${B('cancel', 'Cancel')}${B('flipg', 'Flip')}${B('place', 'Place it', 1)}</div>`;
    else if (view.link && view.link.armed) h = `<b>Connect ${NAMEK[view.link.k]}</b><p>${big() && (view.link.k === 'elec' || view.link.k === 'data') ? 'Travel as far as you like, then pick the other end. It must be the same colour.' : 'Tap another connection of the same colour, or an empty spot to make a corner.'}</p><div class="row">${B('unlink', 'Cancel')}${big() ? B('map', 'Travel with the map', 1) : ''}</div>`;
    else if (sheet) h = '';
    else if (c || l) {
      let r = null; try { r = c ? (c.n && PARTS[c.t].rd && !c.s.broken ? PARTS[c.t].rd(c)[0] : null) : l.path && linkRd(l)[0]; } catch (_) {}
      const bad = c ? c.s.broken || c.s.trip || c.s.scram : l.burst, own = !(c && fixed(c)), lone = c && PARTS[c.t].ports.length && !S.links.some(q => q.a === c.id || q.b === c.id);
      h = `<b>${esc(c ? cityOf(c) ? townName(c) : PARTS[c.t].n : linkName(l))}</b><p>${c && c.s.site ? siteStage(c.s.site) + (c.s.site.m ? ', ' + pc(c.s.site.p) : '') : bad ? 'It has stopped working.' : lone ? 'Tap one of its coloured dots, then a matching dot on another part.' : r ? esc(r[0]) + ': ' + esc(String(r[1])) : ''}</p><div class="row">${bad ? B('fix', c && c.s.site ? 'Project' : 'Repair', 1) : ''}${isM() ? B('info', 'Details', !bad) : ''}${c && own ? B('flip', 'Flip') + B('dup', 'Copy') : ''}${own ? B('del', 'Remove') : ''}</div>`;
    } else if (isM() && camp() && MISSIONS[G.mi] && $('pal').classList.contains('shut') && $('side').classList.contains('shut')) { chip = true; h = `<button data-act="mission"><small>Mission ${G.mi + 1} of ${MISSIONS.length}</small>${esc(MISSIONS[G.mi].n)}</button>`; }
  }
  if (A._h !== h) { A.innerHTML = h; A._h = h; } A.hidden = !h; A.classList.toggle('chip', chip);
  const open = isM() && !$('pal').classList.contains('shut'); A.style.bottom = (open ? $('pal').offsetHeight : 0) + 10 + 'px'; if (isL() && !$('side').classList.contains('shut')) { A.style.left = 'calc((100% - ' + $('side').offsetWidth + 'px) / 2)'; A.style.maxWidth = 'calc(100% - ' + ($('side').offsetWidth + 16) + 'px)'; } else { A.style.left = ''; A.style.maxWidth = ''; }
  $('m-build').setAttribute('aria-pressed', open); $('m-info').setAttribute('aria-pressed', isM() && !$('side').classList.contains('shut')); $('m-info').textContent = camp() ? 'Mission' : 'Story'; $('m-speed').textContent = (S.speed ? S.speed + '×' : 'Paused') + '  ' + $('clock').textContent;
}
$('act').onclick = e => {
  const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
  if (a === 'cancel') setTool(null); if (a === 'place') placeGhost(); if (a === 'flipg') view.ghost.f = !view.ghost.f; if (a === 'unlink') view.link = null; if (a === 'map') return mapDlg(); if (a === 'rclear') { U.ruler.a = U.ruler.b = U.ruler.live = null; } if (a === 'rdone') return setRuler(false);
  if (a === 'flip') flip(); if (a === 'dup') dup(); if (a === 'del') del(); if (a === 'info') openSide('part'); if (a === 'mission') openSide('story');
  if (a === 'fix') { if (view.sel) repair(view.sel); else { view.selLink.burst = false; view.selLink.hot = 0; S.dirty = true; } }
  act();
};
$('mb').onclick = e => {
  const i = e.target.id, sd = $('side'), pl = $('pal');
  if (i === 'm-build') { sd.classList.add('shut'); setTool(null); view.link = null; U.ruler = null; pl.classList.toggle('shut'); if (!pl.classList.contains('shut')) { view.sel = view.selLink = null; } }
  if (i === 'm-info') { if (sd.classList.contains('shut')) openSide(['co', 'report', 'air'].includes(U.tab) ? U.tab : 'story'); else sd.classList.add('shut'); }
  if (i === 'm-speed') setSpeed({ 0: 1, 1: 4, 4: 12, 12: 0 }[S.speed]);
  if (i === 'm-more') { const d = $('dlg'); d.className = 'big'; const b = (id, n) => `<button class="b" data-go="${id}">${n}</button>`; d.innerHTML = `<h2>More</h2><div class="more">${b('undo', 'Undo')}${camp() ? '' : b('redo', 'Redo')}${big() ? b('map', 'Map') : ''}${b('guide', 'Guide')}${b('sbtn', 'Space')}${b('copyb', 'Copy an area')}${b('photo', 'Hide the buttons')}${b('points', 'Points')}${b('ruler', 'Measure')}${b('world', 'World size')}${b('wx', 'Weather and rules')}${b('snd', SND.on ? 'Turn sound off' : 'Turn sound on')}${b('share', 'Share')}${b('files', 'Saves')}${b('help', 'Help')}${b('home', 'Main menu')}${document.fullscreenEnabled ? b('full', 'Full screen') : ''}<button class="b" data-x>Close</button></div>`; d.showModal(); }
  act();
};
$('shut').addEventListener('click', () => setTimeout(act)); addEventListener('orientationchange', () => setTimeout(sizeCv, 250));
document.addEventListener('gesturestart', e => e.preventDefault()); // stops Safari zooming the whole page

/* ---------- be kind to phones ---------- */
let slowN = 0, seen = 0; // drop the drawing resolution if frames keep arriving late
function tune(dt) { if (dt <= 0 || dt >= .1) return; seen++; if (dt > .03) slowN++; if (seen >= 90) { if (slowN > 55 && DPR > 1 && fingers()) { U.maxD = Math.max(1, DPR - .5); sizeCv(); } seen = slowN = 0; } }
document.addEventListener('visibilitychange', () => { SND.sleep(document.hidden); if (document.hidden && cv && cv._r) store.set(slotKey(), packV()); });
