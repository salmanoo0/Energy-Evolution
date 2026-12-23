// Space missions, airships that work as cell towers, and problems you can click on.
'use strict';
/* ---------- missions beyond the first list ---------- */
const moonHas = (t, f) => S.comps.some(c => c.t === t && moonAt(c.x) && !c.s.broken && (!f || f(c)));
const MOREG = [ // id, name, how, reward, age it opens, done?, where the button goes
  ['ball', 'Release a weather balloon', 'Press Space, pick a height of 5 to 38 km and release one. You then hear about storms earlier.', 1e4, 4, () => skyN('ball') > 0, 30],
  ['eye', 'Put your first satellite in orbit', 'An Earth-watching satellite at 700 km pays every day and warns you of storms even earlier.', 1e6, 5, () => skyN('eye') > 0, 700],
  ['tv', 'Reach the height where satellites stand still', 'At 35,786 km a TV satellite hangs over one spot.', 6e6, 5, () => skyN('tv') > 0, 35786],
  ['ship', 'Cover a city from the sky', 'Fly a relay airship at 20 km above a city, with a data centre and a tower or dish connected below it.', 2e6, 6, () => shipTx().some(t => t.s.net && t.s.net.dc), 20],
  ['gps', 'Tell the world where it is', 'Four navigation satellites at 20,200 km give a position.', 1e7, 6, () => skyN('gps') >= 4, 20200],
  ['base', 'Open a space station', 'Between 340 and 460 km up. It speeds up your research.', 5e7, 6, () => skyN('base') > 0, 408],
  ['mhab', 'Live on the Moon', 'Land on the Moon and build a Moon base with 60 kW of power.', 6e7, 7, () => moonHas('mhab', c => c.s.on), 'moon'],
  ['mnet', 'Call home from the Moon', 'A satellite dish on the Moon and one on Earth, both powered, with a data centre connected to the one on Earth.', 3e7, 7, () => S.comps.some(c => c.t === 'sat' && moonAt(c.x) && c.s.net && c.s.net.dc), 'moon'],
  ['mnight', 'Survive the two-week night', 'Keep the base powered while the Sun is down. A Moon reactor does it.', 6e7, 7, () => moonSun() < -.5 && moonHas('mhab', c => c.s.on), 'moon'],
  ['mfuel', 'Sell rocket fuel from the Moon', 'Drill ice, run it through a fuel plant, and belt it to a cargo pad. The first ship takes three days to arrive.', 1.2e8, 7, () => moonHas('mpad', c => c.s.sent > 0), 'moon']
];
const moreNext = () => camp() ? MOREG.find(q => !(G.sg || {})[q[0]] && ageOf() >= q[4]) : null, moreLeft = () => MOREG.filter(q => (G.sg || {})[q[0]]).length;
const prizeOf = q => Math.round(q[3] * (G.biz ? Math.max(.05, eraF()) : 1));
function moreTick() { if (!camp()) return; G.sg = G.sg || {}; const a = ageOf(); for (const q of MOREG) { if (G.sg[q[0]] || a < q[4]) continue; let ok = false; try { ok = q[5](); } catch (_) {} if (!ok) continue; G.sg[q[0]] = 1; const v = prizeOf(q); pay('Missions', v); if (G.biz) { addRep(2); news(G.biz.name + ': ' + q[1].charAt(0).toLowerCase() + q[1].slice(1) + ', done.'); } if (S.onMission) S.onMission({ n: q[1], $: v }); break; } }
/* ---------- an airship is a tower 20 km tall ---------- */
const shipTx = () => { const M = shipTx.m = shipTx.m || new Map(), o = []; for (const s of S.sky || []) if (s.k === 'ship' && s.on && Number.isFinite(s.x)) { let t = M.get(s); if (!t) M.set(s, t = { id: -s.i, t: 'cell', f: false, p: { gen: '4G', mhz: 2100, dbm: 46 }, s: { on: true }, sky: 1 }); t.x = s.x - OX - 1.5; t.y = -s.h * 200; t.h = s.h; o.push(t); } return o; };
const shipDown = (t, x) => kmOf(t.x, x) < 150; // how far its link to the ground reaches

/* ---------- problems, as they happen ---------- */
const WATCH = { cell: 'Cell tower', radio: 'Radio station', dcenter: 'Data centre', exch: 'Telephone exchange', land: 'Landing station', sat: 'Satellite dish', leodish: 'Low-orbit dish', telegraph: 'Telegraph office', lab: 'Research lab', mhab: 'Moon base', mpad: 'Moon cargo pad', town: '' };
const TR = { L: [], was: new Map(), off: new Map(), hide: new Set(), g: null, told: new Set() };
function troubles() { // things that are broken, or that worked and stopped
  const key = G || S.mode + WL.id; if (TR.g !== key) { TR.g = key; TR.was.clear(); TR.off.clear(); TR.hide.clear(); TR.told.clear(); } const o = [], seen = new Set(), add = (id, s, c, l) => { seen.add(id); if (!TR.hide.has(id)) o.push({ id, s, c, l }); };
  for (const c of S.comps) { const w = c.s.tn !== undefined ? townName(c) : c.s.net !== undefined && c.s.tn === undefined && c.t === 'cell' ? 'Cell tower ' + c.p.gen : PARTS[c.t].n, at = c.s.tn !== undefined ? '' : placeName(c.x); if (c.s.site) { if (!c.s.site.m) add('s' + c.id, w + at + ' is waiting for a builder.', c); continue; } if (c.s.broken) { add('b' + c.id, w + at + ' is broken.', c); continue; } if (c.s.trip) { add('t' + c.id, w + at + ' has tripped.', c); continue; } if (c.s.scram) { add('t' + c.id, w + at + ' shut itself down.', c); continue; }
    if (!(c.t in WATCH)) continue; const on = c.t === 'town' ? !!c.s.ok : !!c.s.on; if (on) { TR.was.set(c.id, S.t); TR.off.delete(c.id); if (c.t === 'cell') { const k = 'n' + c.id; if (c.s.net && c.s.net.dc) TR.was.set(k, 1); else if (TR.was.has(k) && !['1G', '2G'].includes(c.p.gen)) add(k, w + at + ' lost its link to a data centre.', c); } } else if (TR.was.has(c.id)) { if (!TR.off.has(c.id)) TR.off.set(c.id, S.t); if (S.t - TR.off.get(c.id) > 4) add('p' + c.id, c.t === 'town' ? w + ' is not getting enough power.' : w + at + ' has no power.', c); } }
  for (const l of S.links) if (l.burst) add('l' + l.id, linkName(l) + (l.path ? placeName(l.path[0][0]) : '') + (l.k === 'elec' ? ' has melted or come down.' : ' has burst.'), null, l);
  for (const id of TR.told) if (!seen.has(id)) TR.told.delete(id); for (const id of TR.hide) if (!seen.has(id)) TR.hide.delete(id); return o;
}
const placeName = x => { if (moonAt(x)) return ' on the Moon'; const T = S.comps.filter(c => c.s.tn !== undefined); let b = null; for (const c of T) { const t = cityOf(c), d = t ? Math.max(0, t.a - x, x - t.b) : Math.abs(c.x + 6 - x); if (!b || d < b.d) b = { c, d }; } return b && b.d < (big() ? 600 : 30) ? ' in ' + townName(b.c) : ''; };
function goSee(c, l) { // from anywhere: the sky, the Moon, or the far side of the map
  const x = c ? c.x + PARTS[c.t].w / 2 : l.path ? l.path[l.path.length >> 1][0] : 0, y = c ? c.y + 2 : l.path ? l.path[l.path.length >> 1][1] : 0, X = x + OX, m = moonAt(x); for (const d of ['ofc', 'dlg']) if ($(d).open) $(d).close(); if (m) toMoon(X - OX - WL.moon.a); else { AN = null; SV.follow = null; if (U.moon) toEarth(); goTo(X - OX, Math.max(cam.z, isM() ? 10 : 13)); } cam.x = X - OX; cam.y = y - (isM() ? 2 : 4); bound(); select(c || null, c ? null : l); if (isM()) $('side').classList.add('shut'); act(); mapTick();
}
function drawTroubles() {
  if (S.prac || !$('menu').hidden) { $('alrt').hidden = true; return; } const L = TR.L = troubles(), b = $('abtn'), P = $('alst'); $('alrt').hidden = !L.length; if (!L.length) { P.hidden = true; return; } const s = L.length === 1 ? L[0].s : L.length + ' problems'; if (b.textContent !== s) b.textContent = s;
  const f = L.filter(q => !TR.told.has(q.id) && q.id[0] !== 's'); for (const q of L) TR.told.add(q.id); if (f.length) { SND.hit('no'); if (P.hidden && !SV.on) { const q = f[0]; if (q.id[0] === 'p' || q.id[0] === 'n') { toast(q.s + ' Show me'); const t = $('toast').lastChild; t.classList.add('und'); t.onclick = () => { goSee(q.c, q.l); t.remove(); }; } } }
  const h = L.slice(0, 30).map((q, i) => `<div><button data-tr="${esc(q.id)}">${esc(q.s)}</button><button data-th="${esc(q.id)}" aria-label="Hide this one">×</button></div>`).join(''); if (!P.hidden && P._h !== h) { P.innerHTML = h; P._h = h; }
}
$('abtn').onclick = () => { if (TR.L.length === 1) return goSee(TR.L[0].c, TR.L[0].l); $('alst').hidden = !$('alst').hidden; $('alst')._h = ''; drawTroubles(); };
$('alst').onclick = e => { const b = e.target.closest('[data-tr],[data-th]'); if (!b) return; if (b.dataset.th) { TR.hide.add(b.dataset.th); return drawTroubles(); } const q = TR.L.find(q => q.id === b.dataset.tr); if (q) { $('alst').hidden = true; goSee(q.c, q.l); } };
/* ---------- showing the missions ---------- */
function moreHTML() { const q = moreNext(); if (!q) return ''; return `<h3>Space mission ${moreLeft() + 1} of ${MOREG.length}</h3><div class="card"><b>${q[1]}</b><p>${q[2]}</p><p style="margin-top:6px"><b style="color:var(--ok)">${usd(prizeOf(q))}</b> when it is done</p><div class="row"><button class="b go" data-mg="${q[6]}">${q[6] === 'moon' ? 'Go to the Moon' : 'Go to ' + kmN(q[6]) + ' km'}</button></div></div>`; }
function moreSide() { const m = $('mis'); if (!m || U.tab !== 'story' || !camp()) return; let e = $('moreg'); if (!e) { e = document.createElement('div'); e.id = 'moreg'; (($('bzp') && $('bzp').parentNode === m.parentNode && getComputedStyle(m).display === 'none') ? $('bzp') : m).after(e); } const h = moreHTML(); if (e._h !== h) { e.innerHTML = h; e._h = h; } }
$('pane').addEventListener('click', e => { const b = e.target.closest('[data-mg]'); if (!b) return; e.stopImmediatePropagation(); const v = b.dataset.mg; if (v === 'moon') return U.moon || S.comps.some(c => moonAt(c.x)) ? toMoon() : goKm(MOON_KM); if (U.moon) toEarth(); SV.sel = null; SV.h = +v; goKm(+v); U.cat = 'Sky'; filter(); skyCard(); }, true);
setInterval(() => { moreTick(); moreSide(); drawTroubles(); }, 1000);
