// Signals: cables with loss, radio with path loss, horizon, noise and interference.
'use strict';
const LEO0 = 240, LEO1 = 640; // satellites needed for a first service, and for one with no gaps
const COM = { nodes: [], radio: [], cable: [], pk: [], acc: 0 };
const GEN = { '1G': { bw: .03, max: .0024, mimo: 1, col: '200,190,170', when: 'voice only' }, '2G': { bw: .2, max: .24, mimo: 1, col: '255,214,120' }, '3G': { bw: 5, max: 14, mimo: 1, col: '140,225,150' }, '4G': { bw: 20, max: 150, mimo: 1.4, col: '120,200,255' }, '5G': { bw: 100, max: 2000, mimo: 4, col: '255,140,225' } };
const GENS = Object.keys(GEN), genI = g => GENS.indexOf(g);
const isData = c => PARTS[c.t].data;
function buildComms() { COM.nodes = S.comps.filter(isData); COM.acc = 9; }
const antY = c => c.y + (isData(c).ant || 0), kmOf = (x1, x2) => moonAt(x1) !== moonAt(x2) ? 384400 : Math.max(.01, Math.abs(x1 - x2) * CELL / 1000);
const horizon = (h1, h2) => 4.12 * (Math.sqrt(Math.max(2, h1)) + Math.sqrt(Math.max(2, h2)));
function hgt(c) { const x = c.x + PARTS[c.t].w / 2, g = Math.min(ground(x), 0); return Math.max(2, (g - antY(c)) * CELL); }
const altOf = c => Math.max(2, -antY(c) * CELL);
// How much a signal fades on the way, in dB. Below 30 MHz it can follow the ground or bounce off the upper air.
// Above that: the Hata and COST-231 formulas engineers plan masts with, plus 10 dB for walls and bodies, and the denser 3GPP city model in towns.
const fadeE = (...a) => fade(...a);
function fade(f, d, hb, city) {
  const F = Math.max(150, f), l = Math.log10(F), h = Math.log10(clamp(hb, 20, 200)), D = Math.max(.05, d), free = 32.44 + 20 * Math.log10(f) + 20 * Math.log10(D);
  const land = (F <= 1500 ? 69.55 + 26.16 * l : 46.3 + 33.9 * l) - 13.82 * h + (44.9 - 6.55 * h) * Math.log10(D) - 2 * Math.log10(F / 28) ** 2 - 5.4 + 10;
  return Math.max(free, land, city ? 13.54 + 39.08 * Math.log10(D * 1000) + 20 * Math.log10(F / 1000) : 0);
}
function shortwave(f, d, wet) {
  const night = sunH() < .1, base = 32.44 + 20 * Math.log10(f) + 20 * Math.log10(Math.max(.05, d)), gnd = base + .3 * f ** 1.2 * d * (wet ? .35 : 1); if (S.flare) return { L: gnd + 20, why: 'solar storm, no bounce' };
  const fc = night ? 4 : 8, skip = f > fc ? 600 * Math.sqrt((f / fc) ** 2 - 1) : 0, hops = Math.ceil(d / (f < 3 ? 1200 : 3000)), up = night ? (f < 3 ? 30 : 0) : 300 / (f + .5) ** 1.9; // lowest layer soaks up low frequencies by day
  const sky = f > fc * 3.5 || d < Math.max(skip, 60) ? 1e3 : base + 15 + hops * (6 + up); if (sky < 1e3 && sky < gnd) return { L: sky, sky: true, why: 'bouncing off the ' + (night ? 'night' : 'day') + ' sky' };
  return { L: gnd, why: d < 30 ? 'along the ground' : f > fc * 3.5 ? 'too high a frequency to bounce ' + (night ? 'at night' : 'back') : d < skip ? 'in the dead zone, under the bounce' : !night && f < 3 ? 'daylight soaks up the bounce' : 'fading along the ground' };
}
const gainOf = t => (isData(t).g || 0) + (t.t === 'cell' && t.p.gen === '5G' && t.p.mhz >= 2300 ? 8 : 0); // 5G on high bands uses many small aerials to aim its beam
function rxPower(t, r, f) {
  const xa = t.x + PARTS[t.t].w / 2, xb = r.x + PARTS[r.t].w / 2, d = kmOf(xa, xb), D = isData(t), R = isData(r), mo = moonAt(xb), hor = horizon(altOf(t), altOf(r)) * (mo ? .45 : 1); let L, why = 'clear path', sky = false; if (d > 3e5) return { dbm: -400, d, hor, why: 'on another world. Only big dishes reach that far', sky };
  if (t.sky) { const sl = Math.hypot(d, t.h); L = 32.44 + 20 * Math.log10(f) + 20 * Math.log10(sl) + (big() && cityAt(xb) ? 9 : 0); if (d > hor) L += 90; why = d > hor ? 'below the horizon' : 'straight down from an airship ' + Math.round(t.h) + ' km up'; }
  else if (mo) { L = 32.44 + 20 * Math.log10(f) + 20 * Math.log10(d); if (d > hor) { L += Math.min(90, (d / hor - 1) * 70 + 8); why = 'below the horizon. The Moon has no upper air to bounce radio back'; } }
  else if (f < 30) { const w = shortwave(f, d, seaLen(xa, xb) > Math.abs(xb - xa) * .6); L = w.L; why = w.why; sky = !!w.sky; }
  else {
    const town = big() && !!cityAt(xb); L = fade(f, d, hgt(t), town); if (town) why = 'through the city';
    if (d > hor) { L += Math.min(90, (d / hor - 1) * 70 + 8); why = 'below the horizon'; }
    const y0 = antY(t), y1 = antY(r); let blk = 0;
    for (let i = 1; i < 24; i++) { const u = i / 24, over = lerp(y0, y1, u) - ground(lerp(xa, xb, u)); if (over > .3) blk = Math.max(blk, over); }
    if (blk) { L += Math.min(40, 10 + blk * 5); why = 'hills in the way'; }
    if (t.t === 'cell' && t.p.gen === '2G' && d > 35) { L += 99; why = 'past the 35 km timing limit of 2G'; }
  }
  return { dbm: D.tx(t) + gainOf(t) + (R.g || 0) - L, d, hor, why, sky };
}
// roughly how far a tower's signal is usable, in km
function cellRange(t, city) { const G = GEN[t.p.gen], mo = moonAt(t.x), hor = horizon(hgt(t), 2) * (mo ? .45 : 1), fade = mo ? (f, d) => 32.44 + 20 * Math.log10(f) + 20 * Math.log10(d) : fadeE; let d = .05; while (d < 80 && t.p.dbm + gainOf(t) - fade(t.p.mhz, d, hgt(t), city) - (d > hor ? (d / hor - 1) * 70 + 8 : 0) - noise(G.bw) > -4 && !(t.p.gen === '2G' && d > 35)) d *= 1.03; return d; }

/* ---------- how far a cable or a dish can go in one stretch ---------- */
const OPTIC = 80, DISH = 50; // km. Ordinary optics manage 80 km of fibre. Longer needs line amplifiers, which only big stations have
const isHaul = c => ['land', 'dcenter', 'exch', 'town'].includes(c.t), isJoin = c => ['joint', 'repeater'].includes(isData(c).name);
const SEEN = new Map();
function canSee(a, b) { // microwave dishes need a clear line, over hills and over the curve of the Earth
  const k = [WL.id, a.id, b.id, a.x + OX, b.x + OX, a.y, b.y].join(); if (SEEN.has(k)) return SEEN.get(k); if (SEEN.size > 3000) SEEN.clear();
  const xa = a.x + 1.5, xb = b.x + 1.5, d = kmOf(xa, xb), ya = antY(a) + 2, yb = antY(b) + 2; let ok = d <= DISH; for (let i = 1; ok && i < 90; i++) { const u = i / 90, x = lerp(xa, xb, u); if (Math.min(ground(x), waterAt(x) === null ? 1e9 : waterAt(x)) - d * u * d * (1 - u) / 17 / CELL * (moonAt(xa) ? 4.9 : 1) < lerp(ya, yb, u) + .3) ok = false; } SEEN.set(k, ok); return ok;
}
const mw = d => 10 ** (d / 10), dbm = m => 10 * Math.log10(Math.max(m, 1e-30));
const noise = bw => -174 + 10 * Math.log10(bw * 1e6) + 7;
function commsTick(dt) {
  for (const p of COM.pk) p.t += dt * p.v; COM.pk = COM.pk.filter(p => { if (p.t >= p.len) { p.done && p.done(); return false; } return true; });
  COM.acc += dt; if (COM.acc < .5) return; COM.acc = 0;
  const SH = typeof shipTx === 'function' ? shipTx() : [], N = COM.nodes, adj = new Map(N.concat(SH).map(c => [c, []])); COM.radio = [];
  const up = c => c.s.on && !c.s.broken && !(S.flare && (isData(c).sat || isData(c).leo));
  for (const l of S.links) if (l.k === 'data' && !l.burst) {
    const a = byId(l.a), b = byId(l.b), old = PARTS[a.t].data.old || PARTS[b.t].data.old, mx = (l.path[0][0] + l.path[l.path.length - 1][0]) / 2;
    const sea = big() ? l.long && seaLen(l.path[0][0], l.path[l.path.length - 1][0]) > 60 : l.long && (waterAt(mx) === 0 || waterAt(l.path[l.path.length >> 1][0]) === 0); l.km = l.cells * CELL / 1000; l.sea = sea; l.old = !!old;
    if (old) { l.db = 0; l.ok = true; l.mbps = 5e-5 * Math.min(1, (200 / Math.max(l.km, 1)) ** 2); l.wpm = Math.min(40, 25 * Math.min(1, (300 / Math.max(l.km, 1)) ** 2) + 1); } // Kelvin's law of squares
    else { const J = isJoin(a) || isJoin(b), H = (isHaul(a) || isJoin(a)) && (isHaul(b) || isJoin(b)); l.db = .2 * l.km + 1; l.rep = H ? Math.floor(l.km / OPTIC) : 0; if (l.rep) l.db = .2 * OPTIC + 1; l.ok = l.km <= OPTIC || H; l.short = !l.ok; /* long cables between big stations carry an amplifier every 80 km */ l.mbps = 2e7; }
    l.live = l.ok && up(a) && up(b); if (l.live) { const o = { l, km: l.km, ms: l.km / 204, mbps: l.mbps }; adj.get(a).push([b, o]); adj.get(b).push([a, o]); }
  }
  const T = COM.T = N.filter(c => isData(c).tx && up(c)).concat(SH);
  for (const r of N) if (isData(r).rx) { const x = r.s.rx = hear(r, T); if (x && x.bars) { COM.radio.push({ a: x.t, b: r, q: clamp(x.sinr / 30, .1, 1), gen: x.gen, sky: x.sky }); const o = { r: true, ms: x.gen ? { '1G': 300, '2G': 250, '3G': 60, '4G': 25, '5G': 5 }[x.gen] : 8, mbps: x.mbps }; adj.get(x.t).push([r, o]); if (r.t === 'phone') adj.get(r).push([x.t, o]); } }
  // towers pass calls to their nearest neighbours by microwave dish, if they can see each other
  COM.mw = []; const M = T.filter(c => c.t === 'cell' && !c.sky).sort((a, b) => a.x - b.x), had = new Set();
  for (const a of M) { let n = 0; for (const b of M.filter(b => b !== a && kmOf(a.x, b.x) <= DISH).sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x)).slice(0, 6)) { if (n >= 2) break; if (!canSee(a, b)) continue; n++; const k = Math.min(a.id, b.id) + '.' + Math.max(a.id, b.id); if (had.has(k)) continue; had.add(k); const d = kmOf(a.x, b.x), o = { mw: true, ms: .1 + d / 300, mbps: d < 15 ? 2000 : d < 30 ? 1000 : 400 }; adj.get(a).push([b, o]); adj.get(b).push([a, o]); COM.mw.push({ a, b, d }); } }
  // low-orbit dishes meet in the constellation overhead
  const leo = S.leo >= LEO0 ? N.filter(c => isData(c).leo && up(c)) : []; COM.leos = leo;
  for (let i = 0; i < leo.length; i++) for (let j = i + 1; j < leo.length; j++) { const o = { sat: true, leo: true, ms: 12 + kmOf(leo[i].x, leo[j].x) / 300, mbps: 220 }; adj.get(leo[i]).push([leo[j], o]); adj.get(leo[j]).push([leo[i], o]); }
  const sats = N.filter(c => isData(c).sat && up(c)); COM.sats = sats;
  for (let i = 0; i < sats.length; i++) for (let j = i + 1; j < sats.length; j++) { const ma = moonAt(sats[i].x), mb = moonAt(sats[j].x); if (ma && mb && !skyN('lun')) continue; const o = { sat: true, ms: ma !== mb ? 1282 : ma ? 12 : 240, mbps: ma !== mb ? 600 : 150 }; adj.get(sats[i]).push([sats[j], o]); adj.get(sats[j]).push([sats[i], o]); }
  for (const s of SH) { let b = null; for (const c of N) if ((c.t === 'cell' || c.t === 'sat' || c.t === 'dcenter') && up(c) && !moonAt(c.x) && shipDown(s, c.x)) { const o = { mw: true, ms: .5, mbps: 1000 }; adj.get(s).push([c, o]); adj.get(c).push([s, o]); } }
  COM.adj = adj;
  for (const s of SH) { const m = reach(s); let dc = null; for (const [o, v] of m) if (o !== s && isData(o).term && isData(o).net && (!dc || v.ms < dc.ms)) dc = v; s.s.net = { terms: 0, dc, far: null }; }
  for (const c of N) { c.s.net = null; if (!up(c)) continue; const m = reach(c); let terms = 0, dc = null, far = null; for (const [o, v] of m) if (o !== c && isData(o).term) { terms++; if (isData(o).net && (!dc || v.ms < dc.ms)) dc = v; const d = Math.abs(o.x - c.x); if (!far || d > far.d) far = { c: o, d, ...v }; } c.s.net = { terms, dc, far }; }
}
// what a receiver hears best: the fastest usable mast it supports
function hear(r, T) {
  const ph = r.t === 'phone', all = T.filter(t => ph === (t.t === 'cell') && (ph ? genI(t.p.gen) <= genI(r.p.gen) : Math.abs(isData(t).f(t) - r.p.mhz) < .06)).map(t => { const f = isData(t).f(t), bw = isData(t).bw(t); return { t, f, bw, gen: t.p.gen, ...rxPower(t, r, f) }; });
  let best = null;
  for (const b of all) {
    const nf = noise(b.bw) + (b.f < 30 ? 35 : 0); let I = 0;
    for (const t of T) if (t !== b.t && (t.t === 'cell') === ph) { const f = isData(t).f(t); if (Math.abs(f - b.f) < (isData(t).bw(t) + b.bw) / 2) I += mw(rxPower(t, r, f).dbm); }
    const G = GEN[b.gen], sinr = b.dbm - dbm(mw(nf) + I); b.sinr = sinr; b.noise = nf; b.jam = I > mw(nf) * 3 ? dbm(I) : null;
    b.mbps = G ? Math.min(G.max, b.bw * Math.min(7.4, Math.log2(1 + mw(sinr))) * .75 * G.mimo) : b.bw * Math.min(7.4, Math.log2(1 + mw(sinr))) * .1;
    b.bars = sinr < -4 ? 0 : clamp(Math.floor((b.dbm + 118) / 9), 1, 5);
    if (!best || (b.bars > 0) - (best.bars > 0) > 0 || ((b.bars > 0) === (best.bars > 0) && (ph ? b.mbps > best.mbps : b.dbm > best.dbm))) best = b;
  }
  return best;
}
function reach(c) { // Dijkstra on delay
  const D = new Map([[c, { ms: 0, mbps: 1e9, via: null, raw: 0 }]]), q = [c], fin = new Set();
  while (q.length) { q.sort((a, b) => D.get(a).ms - D.get(b).ms); const a = q.shift(); if (fin.has(a)) continue; fin.add(a); const da = D.get(a); for (const [b, o] of COM.adj.get(a) || []) { const J = isJoin(a), raw = (J ? da.raw : 0) + (o.km || 0), h = J ? da.h : isHaul(a); if (o.l && !o.l.old && raw > OPTIC && !(h && (isHaul(b) || isJoin(b)))) continue; const ms = da.ms + o.ms + .1; if (!D.has(b) || ms < D.get(b).ms) { D.set(b, { ms, mbps: Math.min(da.mbps, o.mbps), via: [a, o], raw, h }); q.push(b); } } }
  return D;
}
const mid = c => c.sky && typeof Yof === 'function' ? [c.x + 1.5, Yof(c.h)] : [c.x + PARTS[c.t].w / 2, c.y + (isData(c).ant !== undefined ? isData(c).ant + .3 : PARTS[c.t].h / 2)];
const msText = v => v < 1 ? 'under 1 ms' : v.toFixed(v < 10 ? 1 : 0) + ' ms';
function sendFrom(c, done) { // animate a message to the farthest place it can reach
  if (!COM.adj || !c.s.net || !c.s.net.far) return null;
  const to = c.s.net.far.c, D = reach(c); let n = to, segs = [], old = false, sat = false;
  while (n !== c) { const [a, o] = D.get(n).via; if (o.l) old = old || o.l.old; else if (o.sat) sat = true; let P; if (o.l) { P = o.l.path.slice(); if (byId(o.l.a) !== a) P.reverse(); } else if (o.sat) P = [mid(a), [(mid(a)[0] + mid(n)[0]) / 2, -84], mid(n)]; else P = [mid(a), mid(n)]; segs.unshift(P); n = a; }
  const path = segs.flat(), len = plen(path), mb = D.get(to).mbps, secs = old ? .5 : sat ? .25 : mb < .01 ? .4 : mb < 1 ? .28 : mb < 20 ? .16 : mb < 200 ? .08 : .05;
  // close to instant, with each generation a little quicker than the last
  COM.pk.push({ path, len, t: 0, v: len / secs, done: () => { COM.trail = { path, t: S.t }; if (typeof FLOAT !== 'undefined') FLOAT.push({ x: mid(to)[0], y: mid(to)[1] - 3, t: 0, slow: 1, s: old ? 'Telegram received' : 'Arrived in ' + msText(D.get(to).ms), c: '#ffd0f0' }); to.s.ping = S.t; done && done(to); } });
  return { to, ms: D.get(to).ms, mbps: D.get(to).mbps };
}
const rate = m => m >= 1e6 ? (m / 1e6).toFixed(0) + ' Tbit/s' : m >= 1000 ? (m / 1000).toFixed(1) + ' Gbit/s' : m >= 1 ? m.toFixed(m > 20 ? 0 : 1) + ' Mbit/s' : m >= .001 ? (m * 1000).toFixed(0) + ' kbit/s' : (m * 1e6).toFixed(0) + ' bit/s';
function commRd(c) {
  const r = [], x = c.s.rx, n = c.s.net, d = isData(c);
  if (c.t === 'cell') { const k = v => v < 3 ? v.toFixed(1) : v.toFixed(0), m = (COM.mw || []).filter(q => q.a === c || q.b === c); r.push(['Reaches phones up to', k(cellRange(c, false)) + ' km away in the open, ' + k(cellRange(c, true)) + ' km in a city'], ['Dish links', m.length ? m.map(q => q.d < 1 ? (q.d * 1000).toFixed(0) + ' m' : q.d.toFixed(0) + ' km').join(', ') : 'no other tower in sight within 50 km'], ['Network', !c.s.on ? 'off' : n && n.dc ? 'connected, ' + msText(n.dc.ms) + ' to a data centre' : 'cut off. It needs a cable to a data centre, or a tower in sight that has one']); }
  if (d.rx) { if (!x) r.push(['Signal', c.t === 'phone' ? 'no tower on the air' : 'nothing on ' + c.p.mhz + ' MHz']); else r.push(...(x.gen ? [['Network', x.gen]] : []), ['Signal', x.dbm.toFixed(0) + ' dBm, ' + (x.bars ? x.bars + ' of 5 bars' : 'lost')], ['Path', x.why], ['Distance', kmText(x.d * 200)], ['Signal over noise', x.sinr.toFixed(0) + ' dB'], ['Speed', x.bars ? rate(x.mbps) : 'none']); if (x && x.jam) r.push(['Interference', x.jam.toFixed(0) + ' dBm from another mast']); }
  if (n && d.term) r.push(['Can reach', n.terms ? n.terms + (n.terms > 1 ? ' places' : ' place') : 'nobody yet']);
  if (n && d.term && !d.net) { if (n.dc) r.push(['Internet', 'online, ' + (n.dc.ms * 2).toFixed(0) + ' ms round trip']); else if (!d.old && c.t !== 'rset') r.push(['Internet', 'no data centre in reach']); }
  return r;
}
