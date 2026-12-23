// Signals: cables with loss, radio with path loss, horizon, noise and interference.
'use strict';
const COM = { nodes: [], radio: [], cable: [], pk: [], acc: 0 };
const GEN = { '1G': { bw: .03, max: .0024, mimo: 1, col: '200,190,170', when: 'voice only' }, '2G': { bw: .2, max: .24, mimo: 1, col: '255,214,120' }, '3G': { bw: 5, max: 14, mimo: 1, col: '140,225,150' }, '4G': { bw: 20, max: 150, mimo: 1.4, col: '120,200,255' }, '5G': { bw: 100, max: 2000, mimo: 4, col: '255,140,225' } };
const GENS = Object.keys(GEN), genI = g => GENS.indexOf(g);
const isData = c => PARTS[c.t].data;
function buildComms() { COM.nodes = S.comps.filter(isData); COM.acc = 9; }
const antY = c => c.y + (isData(c).ant || 0), kmOf = (x1, x2) => Math.max(.05, Math.abs(x1 - x2) * (big() ? .005 : 1)); // squares on the original map, true kilometres in big worlds
const horizon = (h1, h2) => 4.12 * (Math.sqrt(Math.max(2, h1)) + Math.sqrt(Math.max(2, h2)));
function hgt(c) { const x = c.x + PARTS[c.t].w / 2, g = Math.min(ground(x), 0); return Math.max(2, (g - antY(c)) * CELL); }
const altOf = c => Math.max(2, -antY(c) * CELL);
// received power in dBm between a transmitter and a receiver. range is counted in squares so that mast placement matters
function rxPower(t, r, f) {
  const d = kmOf(t.x + PARTS[t.t].w / 2, r.x + PARTS[r.t].w / 2), D = isData(t), R = isData(r), hor = horizon(altOf(t), altOf(r));
  let L = 32.44 + 20 * Math.log10(f) + 20 * Math.log10(d), why = 'clear path';
  if (f < 30) { if (S.flare) { L += 60; why = 'solar storm'; } else if (d > 40) { const night = sunH() < .1; L += f < 3 ? (night ? 12 : 55) : (night ? 8 : 18); why = night ? 'bouncing off the night sky' : 'daylight soaks up the bounce'; } }
  else {
    L += big() ? 12 + d * (1 + f / 600) : 12 + Math.max(0, d - 2) * .55; // clutter
    if (d > hor) { L += Math.min(80, (d / hor - 1) * 70 + 8); why = 'too far from the mast'; }
    const x0 = t.x + PARTS[t.t].w / 2, x1 = r.x + PARTS[r.t].w / 2, y0 = antY(t), y1 = antY(r); let blk = 0;
    for (let i = 1; i < 20; i++) { const u = i / 20, over = lerp(y0, y1, u) - ground(lerp(x0, x1, u)); if (over > .3) blk = Math.max(blk, over); }
    if (blk) { L += Math.min(40, 10 + blk * 5); why = 'hills in the way'; }
  }
  return { dbm: D.tx(t) + (D.g || 0) + (R.g || 0) - L, d, hor, why };
}
const mw = d => 10 ** (d / 10), dbm = m => 10 * Math.log10(Math.max(m, 1e-30));
const noise = bw => -174 + 10 * Math.log10(bw * 1e6) + 7;
function commsTick(dt) {
  for (const p of COM.pk) p.t += dt * p.v; COM.pk = COM.pk.filter(p => { if (p.t >= p.len) { p.done && p.done(); return false; } return true; });
  COM.acc += dt; if (COM.acc < .5) return; COM.acc = 0;
  const N = COM.nodes, adj = new Map(N.map(c => [c, []])); COM.radio = [];
  const up = c => c.s.on && !c.s.broken && !(S.flare && (isData(c).sat || isData(c).leo));
  for (const l of S.links) if (l.k === 'data' && !l.burst) {
    const a = byId(l.a), b = byId(l.b), old = PARTS[a.t].data.old || PARTS[b.t].data.old, mx = (l.path[0][0] + l.path[l.path.length - 1][0]) / 2;
    const sea = big() ? l.long && seaLen(l.path[0][0], l.path[l.path.length - 1][0]) > 60 : l.long && (waterAt(mx) === 0 || waterAt(l.path[l.path.length >> 1][0]) === 0); l.km = l.cells * CELL / 1000; l.sea = sea; l.old = !!old;
    if (old) { l.db = 0; l.ok = true; l.mbps = 5e-5 * Math.min(1, (200 / Math.max(l.km, 1)) ** 2); l.wpm = Math.min(40, 25 * Math.min(1, (300 / Math.max(l.km, 1)) ** 2) + 1); } // Kelvin's law of squares
    else { l.db = .2 * l.km + 1; l.rep = big() ? Math.floor(l.km / 80) : 0; if (l.rep) l.db = .2 * 80 + 1; l.ok = l.db <= 26; /* long cables carry an amplifier every 80 km */ l.mbps = 2e7; }
    l.live = l.ok && up(a) && up(b); if (l.live) { const o = { l, ms: l.km / 204, mbps: l.mbps }; adj.get(a).push([b, o]); adj.get(b).push([a, o]); }
  }
  const T = COM.T = N.filter(c => isData(c).tx && up(c));
  for (const r of N) if (isData(r).rx) { const x = r.s.rx = hear(r, T); if (x && x.bars) { COM.radio.push({ a: x.t, b: r, q: clamp(x.sinr / 30, .1, 1), gen: x.gen }); const o = { r: true, ms: x.gen ? { '1G': 300, '2G': 250, '3G': 60, '4G': 25, '5G': 5 }[x.gen] : 8, mbps: x.mbps }; adj.get(x.t).push([r, o]); if (r.t === 'phone') adj.get(r).push([x.t, o]); } }
  // low-orbit dishes meet in the constellation overhead
  const leo = S.leo >= 20 ? N.filter(c => isData(c).leo && up(c)) : []; COM.leos = leo;
  for (let i = 0; i < leo.length; i++) for (let j = i + 1; j < leo.length; j++) { const o = { sat: true, leo: true, ms: 25, mbps: 220 }; adj.get(leo[i]).push([leo[j], o]); adj.get(leo[j]).push([leo[i], o]); }
  const sats = N.filter(c => isData(c).sat && up(c)); COM.sats = sats;
  for (let i = 0; i < sats.length; i++) for (let j = i + 1; j < sats.length; j++) { const o = { sat: true, ms: 240, mbps: 150 }; adj.get(sats[i]).push([sats[j], o]); adj.get(sats[j]).push([sats[i], o]); }
  COM.adj = adj;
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
  const D = new Map([[c, { ms: 0, mbps: 1e9, via: null }]]), q = [c], fin = new Set();
  while (q.length) { q.sort((a, b) => D.get(a).ms - D.get(b).ms); const a = q.shift(); if (fin.has(a)) continue; fin.add(a); const da = D.get(a); for (const [b, o] of COM.adj.get(a) || []) { const ms = da.ms + o.ms + .1; if (!D.has(b) || ms < D.get(b).ms) { D.set(b, { ms, mbps: Math.min(da.mbps, o.mbps), via: [a, o] }); q.push(b); } } }
  return D;
}
const mid = c => [c.x + PARTS[c.t].w / 2, c.y + (isData(c).ant !== undefined ? isData(c).ant + .3 : PARTS[c.t].h / 2)];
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
  if (d.rx) { if (!x) r.push(['Signal', c.t === 'phone' ? 'no tower on the air' : 'nothing on ' + c.p.mhz + ' MHz']); else r.push(...(x.gen ? [['Network', x.gen]] : []), ['Signal', x.dbm.toFixed(0) + ' dBm, ' + (x.bars ? x.bars + ' of 5 bars' : 'lost')], ['Path', x.why], ['Distance', big() ? kmText(x.d * 200) : (x.d * CELL).toFixed(0) + ' m'], ['Signal over noise', x.sinr.toFixed(0) + ' dB'], ['Speed', x.bars ? rate(x.mbps) : 'none']); if (x && x.jam) r.push(['Interference', x.jam.toFixed(0) + ' dBm from another mast']); }
  if (n && d.term) r.push(['Can reach', n.terms ? n.terms + (n.terms > 1 ? ' places' : ' place') : 'nobody yet']);
  if (n && d.term && !d.net) { if (n.dc) r.push(['Internet', 'online, ' + (n.dc.ms * 2).toFixed(0) + ' ms round trip']); else if (!d.old && c.t !== 'rset') r.push(['Internet', 'no data centre in reach']); }
  return r;
}
