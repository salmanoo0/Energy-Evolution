// Saved points you can jump back to, and a ruler. Both keep true map positions (X), so they survive the world being slid.
'use strict';
S.marks = S.marks || [];
const cleanMarks = k => (Array.isArray(k) ? k : []).slice(0, 60).filter(m => m && isFinite(m.x) && isFinite(m.y)).map(m => ({ x: +m.x, y: clamp(+m.y, -170, 100), z: clamp(+m.z || 12, .12, 90), n: String(m.n || 'Point').slice(0, 28) }));
const viewX = () => { const i = inset(); return ux(i.l + (CW - i.l - i.r) / 2); }, viewY = () => { const i = inset(); return uy((CH - i.b) / 2); };
const here = () => ({ x: Math.round(viewX() + OX), y: +viewY().toFixed(1), z: +cam.z.toFixed(2), n: 'Where you were' });
function newName(c) { const x = (c ? c.x : viewX()), t = big() ? WL.cities.reduce((b, q) => { const d = Math.max(q.a - x, x - q.b, 0); return d < 4000 && (!b || d < b.d) ? { d, n: q.name } : b; }, null) : null, base = (c ? (cityOf(c) ? townName(c) : PARTS[c.t].n + (t ? ', ' + t.n : '')) : t ? t.n : 'Point ' + (S.marks.length + 1)).slice(0, 25); let n = base, i = 2; while (S.marks.some(m => m.n === n)) n = base + ' ' + i++; return n; }
function addMark(c) {
  if (S.marks.length >= 60) return toast('That is 60 points already. Delete one first.'); const m = here(); m.n = newName(c); if (c) { m.x = c.x + OX + PARTS[c.t].w / 2; m.y = +(c.y - 1.9).toFixed(1); } else m.y = Math.min(m.y, +(ground(m.x - OX)).toFixed(1));
  S.marks.push(m); commit(); const k = S.marks.length; toast(`Saved “${m.n}”.` + (k < 10 && !fingers() ? ` Press ${k} to come back here from anywhere.` : ' A button at the edge of the screen brings you back.')); pointsTick(); return m;
}
function jump(m) { const b = here(); goTo(m.x - OX, m.z); cam.x = m.x - OX; const i = inset(); cam.x += (i.r - i.l) / 2 / cam.z; const Y = wy(m.y); if (Y < 90 || Y > CH - i.b - 40) cam.y = m.y + 4; bound(); U.back = b; SND.hit('link'); pointsTick(); mapTick(); }
const goBack = () => { if (U.back) jump(U.back); else toast('Nowhere to go back to yet. Jump to a point first.'); };
const away = X => { const d = X - OX - viewX(); return { d: Math.abs(d), right: d > 0 }; };

/* ---------- pins on the map, and buttons at the edge for the ones out of sight ---------- */
const PIN = 24; // pixels from the tip to the middle of the head
function drawPoints() {
  const u = 1 / cam.z; S.marks.forEach((m, i) => { const x = m.x - OX, X = wx(x); if (X < -80 || X > CW + 80) return; const y = m.y; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 8 * u, y - 17 * u); g.lineTo(x + 8 * u, y - 17 * u); g.closePath(); g.fillStyle = '#d23a12'; g.fill(); disc(x, y - PIN * u, 13 * u, '#fff'); disc(x, y - PIN * u, 11 * u, '#d23a12'); label(i < 9 ? String(i + 1) : '•', x, y - PIN * u, 13, '#fff'); label(m.n, x, y - 46 * u, 14, '#ffe2d6'); });
  const R = U.ruler; if (!R || !R.a) return; const b = R.b || R.live; ends(R.a, u); if (!b) return; ends(b, u); const ax = R.a.X - OX, bx = b.X - OX, l = Math.min(ax, bx), r = Math.max(ax, bx), v0 = Math.max(l, ux(-20)), v1 = Math.min(r, ux(CW + 20)), at = x => r - l < .01 ? b.y : lerp(R.a.y, b.y, (x - ax) / (bx - ax)); if (v1 < v0) return;
  for (const [c, w] of [['rgba(10,18,26,.75)', 6], ['#ffe14d', 3]]) { g.beginPath(); if (r - l < .01) { g.moveTo(ax, R.a.y); g.lineTo(bx, b.y); } else { g.moveTo(v0, at(v0)); g.lineTo(v1, at(v1)); } g.strokeStyle = c; g.lineWidth = w * u; g.stroke(); }
  const M = measure(R.a, b), i = inset(), m = clamp((v0 + v1) / 2, ux(i.l + 60), ux(CW - i.r - 60)); label(M.slant, clamp(m, l, r), at(clamp(m, l, r)) - 16 * u, 17, '#ffe14d');
}
function ends(p, u) { disc(p.X - OX, p.y, 8.5 * u, 'rgba(10,18,26,.9)'); disc(p.X - OX, p.y, 6 * u, '#ffe14d'); }
const pickPin = (X, Y) => S.marks.slice().reverse().find(m => Math.hypot(wx(m.x - OX) - X, wy(m.y) - PIN - Y) < (fingers() ? 22 : 13));
function pointsTick() {
  const E = $('edge'), i = inset(), busy = isM() && (i.b > CH * .4 || U.tool || U.ruler); let h = ''; if (!busy) {
    const L = S.marks.map((m, k) => ({ m, k: k + 1, ...away(m.x) })).concat(U.back && !S.marks.some(m => Math.abs(m.x - U.back.x) < 40) ? [{ m: U.back, k: 0, ...away(U.back.x) }] : []).filter(q => { const X = wx(q.m.x - OX); return X < i.l - 6 || X > CW - i.r + 6; }).sort((a, b) => a.d - b.d), max = isM() ? 2 : 4;
    for (const side of [false, true]) h += `<div class="${side ? 'er' : 'el'}">${L.filter(q => q.right === side).slice(0, max).map(q => `<button data-j="${q.k}">${side ? '' : '<i>‹</i>'}<span><b>${esc(q.m.n)}</b>${kmText(q.d)}</span>${side ? '<i>›</i>' : ''}</button>`).join('')}</div>`;
  } if (E._h !== h) { E.innerHTML = h; E._h = h; } E.style.left = i.l + 8 + 'px'; E.style.right = i.r + 8 + 'px'; $('ruler').setAttribute('aria-pressed', !!U.ruler);
}
$('edge').onclick = e => { const b = e.target.closest('[data-j]'); if (!b) return; const k = +b.dataset.j; k ? jump(S.marks[k - 1]) : goBack(); };

/* ---------- the list ---------- */
function pointsDlg() {
  const d = $('dlg'); d.className = 'big'; const c = view.sel; d.innerHTML = `<h2>Points</h2><p>Save a spot, then come back to it from anywhere.</p><div class="row" style="margin:12px 0"><button class="b go" data-pt="add">Save this spot</button>${c ? `<button class="b" data-pt="sel">Save ${esc(cityOf(c) ? townName(c) : 'this ' + PARTS[c.t].n.toLowerCase())}</button>` : ''}${U.back ? '<button class="b" data-pt="back">Back to where I was</button>' : ''}</div>
  ${S.marks.length ? `<div class="pts">${S.marks.map((m, i) => { const a = away(m.x); return `<div class="pt"><span class="no">${i + 1}</span><input data-nm="${i}" maxlength="28" value="${esc(m.n)}" aria-label="Name of point ${i + 1}"><button class="b go" data-pt="go" data-i="${i}">Go<small>${a.d < 4 ? 'here' : kmText(a.d)}</small></button><button class="b" data-pt="del" data-i="${i}" aria-label="Delete ${esc(m.n)}">×</button></div>`; }).join('')}</div>` : '<p class="note">No points yet.</p>'}
  <p class="note" style="margin-top:12px">${fingers() ? 'Drag a pin on the map to move it, or tap it to go there.' : 'Keys: <kbd>P</kbd> saves a point, <kbd>1</kbd> to <kbd>9</kbd> jump to one, <kbd>B</kbd> goes back. Drag a pin on the map to move it.'}</p><div class="row" style="margin-top:12px"><button class="b" data-x>Close</button></div>`; if (!d.open) d.showModal();
}
$('dlg').addEventListener('click', e => { const b = e.target.closest('[data-pt]'); if (!b) return; const a = b.dataset.pt, i = +b.dataset.i; if (a === 'add' || a === 'sel') { const m = addMark(a === 'sel' ? view.sel : null); if (m) { pointsDlg(); const n = $('dlg').querySelector(`[data-nm="${S.marks.length - 1}"]`); if (n && !fingers()) { n.focus(); n.select(); } } } if (a === 'del') { S.marks.splice(i, 1); commit(); pointsDlg(); pointsTick(); } if (a === 'go') { $('dlg').close(); jump(S.marks[i]); } if (a === 'back') { $('dlg').close(); goBack(); } });
$('dlg').addEventListener('change', e => { const i = e.target.dataset.nm; if (i === undefined || !S.marks[i]) return; S.marks[i].n = e.target.value.trim().slice(0, 28) || 'Point ' + (+i + 1); commit(); pointsTick(); });
$('dlg').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.nm !== undefined) { e.preventDefault(); e.target.blur(); } });

/* ---------- the ruler ---------- */
function setRuler(on) { if (on) { setTool(null); view.link = null; if (isM()) { $('side').classList.add('shut'); $('pal').classList.add('shut'); } } U.ruler = on ? { a: null, b: null, live: null } : null; act(); pointsTick(); }
function rulerPoint(x, y) { const c = pickComp(x, y); if (!c) return { X: x + OX, y }; const d = PARTS[c.t]; return { X: c.x + OX + d.w / 2, y: d.data && d.data.ant !== undefined ? antY(c) : c.y + d.h / 2, c, n: cityOf(c) ? townName(c) : d.n }; }
function rulerTap(x, y) { const R = U.ruler, p = rulerPoint(x, y); if (!R.a || R.b) { R.a = p; R.b = R.live = null; } else { R.b = p; R.live = null; } SND.hit('link'); act(); }
const mast = p => p.c && p.c.t === 'cell' ? p.c : { t: 'cell', id: 'm', x: p.X - OX - 1.5, y: +(Math.min(ground(p.X - OX), waterAt(p.X - OX) === null ? 1e9 : waterAt(p.X - OX)) - 11).toFixed(1), p: { gen: '4G' } };
function measure(a, b) {
  const xa = a.X - OX, xb = b.X - OX, w = Math.abs(xa - xb), dh = a.y - b.y, s = Math.hypot(w, dh), km = w * CELL / 1000, wet = seaLen(xa, xb), rows = [];
  if (Math.abs(s - w) > w * .01) rows.push(['Across', kmText(w)]); if (Math.abs(dh) >= .5) rows.push(['Second point', Math.round(Math.abs(dh) * CELL) + ' m ' + (dh > 0 ? 'higher' : 'lower')]); if (wet > 2) rows.push(['Under water', kmText(wet)]);
  if (w > 10) {
    const see = km <= DISH && canSee(mast(a), mast(b)); rows.push(['Two towers here', km > DISH ? 'too far to link by dish, the limit is 50 km' : see ? 'could link by dish' : 'cannot link by dish, land is in the way']); const t = [a, b].find(p => p.c && p.c.t === 'cell'); if (t) { const o = t === a ? xb : xa, R = cellRange(t.c, big() && !!cityAt(o)); rows.push(['Phones at the other end', km <= R ? 'should get a signal from this tower' : 'are out of reach. It covers about ' + (R < 3 ? R.toFixed(1) : R.toFixed(0)) + ' km']); }
    rows.push(['Fibre', (km <= OPTIC ? 'any cable reaches, ' : 'only between big stations, with ' + Math.floor(km / OPTIC) + (km < OPTIC * 2 ? ' amplifier, ' : ' amplifiers, ')) + msText(km / 204)]);
  } return { slant: kmText(s), rows };
}
function rulerBar(B) { // the box at the bottom while measuring
  const R = U.ruler, b = R.b || R.live, btn = `${R.a ? B('rclear', 'Start again') : ''}${big() ? B('map', 'Map') : ''}${B('rdone', 'Done', 1)}`; if (!R.a) return `<b>Measure</b><p>${fingers() ? 'Tap' : 'Click'} the first point. ${fingers() ? 'Tap' : 'Click'} a part to measure from it exactly.</p><div class="row">${btn}</div>`;
  if (!b) return `<b>Measure</b><p>Now ${fingers() ? 'tap' : 'click'} the second point. You can travel as far as you like first.</p><div class="row">${btn}</div>`; const M = measure(R.a, b), nm = p => p.n ? esc(p.n) : 'point';
  return `<b>${M.slant}</b><p>${R.a.n || b.n ? nm(R.a) + ' to ' + nm(b) : 'Straight line'}${R.b ? '' : '. Click to fix the second point.'}</p><table class="rul">${M.rows.map(([k, v]) => `<tr><td>${k}</td><td>${esc(v)}</td></tr>`).join('')}</table><div class="row">${btn}</div>`;
}
$('ruler').onclick = () => setRuler(!U.ruler); $('points').onclick = pointsDlg;
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || $('dlg').open || !$('menu').hidden || (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox')) return; const k = e.key.toLowerCase();
  if (k === 'r') setRuler(!U.ruler); else if (k === 'escape' && U.ruler) setRuler(false); else if (k === 'p') addMark(view.sel && view.sel.t ? view.sel : null); else if (k === 'b') goBack(); else if (/^[1-9]$/.test(k)) { const m = S.marks[k - 1]; m ? jump(m) : toast('There is no point ' + k + ' yet. Press P to save one here.'); }
});
