// Worlds of any size. The starting valley is always the same; everything past it is generated from a size and a map number.
// Far from home the whole world is slid back towards x = 0 (see slide), because canvas drawing loses precision at huge coordinates.
'use strict';
const SIZES = [[0, 'Original', 'The hand-made map: one valley, one lake, four towns.'], [25, 'Small'], [100, 'Country'], [500, 'Region'], [2000, 'Continent'], [5000, 'Ocean']];
const HOMELAKES = () => [{ a: 8, b: 48, s: -36.5, dp: 9.5 }, { a: 86, b: 101.5, s: -6, dp: 3, river: 1 }];
const WL = { km: 0, seed: 1, id: 0, x0: -25, x1: 500, lakes: [...HOMELAKES(), { a: 198, b: 299, s: 0, dp: 22, sea: 1 }, { a: 351, b: 375, s: 0, dp: 7, sea: 1 }], streams: [{ a: 47, b: 88 }], cities: [], acc: 0 };
const CLASSIC = { TP: TP.map(p => p.slice()), lakes: WL.lakes.map(l => ({ ...l })), dep: null };
const big = () => WL.km > 0;
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const okWorld = w => Array.isArray(w) && SIZES.some(s => s[0] === w[0]) ? [w[0], clamp(Math.floor(+w[1]) || 1, 1, 999999)] : [0, 1];

/* ---------- names ---------- */
const NAMES = 'Marsa Noor,Sandhaven,Kingsford,Al Safina,Lowbridge,Pearl Bay,Qasr Hills,Westmere,Dawnport,Rasheeda,Coppergate,Ferndale,Umm Reeh,Silverton,Oakridge,Al Waha,Stonebrook,Highmoor,Safwat City,Redcliff,Millbrook,Jabal Town,Northwick,Bayt Nakhl,Clearwater,Ashford Cross,Al Durra,Ironvale,Summerfield,Zahra,Eastmarch,Blackwater,Ras Hilal,Greenhollow,Fairhaven,Al Marjan,Thornbury,Lakeview,Dar Salwa,Whitestone,Harrowgate,Al Yasmin,Coldspring,Sunmere,Nahda,Longreach,Windmere,Al Fanar'.split(',');
const QUARTERS = 'Al Noor,Garden Quarter,Old Town,Palm Court,Hillside,Riverside,Al Rawda,Station Road,Orchard End,Al Salam,Market Street,Northside,Lantern Hill,Al Reem,Westgate,Mill Lane,Sunrise,Al Hana,Kiteside,Cedar Park'.split(',');

/* ---------- what lives in a neighbourhood, and what it wants ---------- */
const SITE = { // w: width of the landmark, use: loads a day, needs: what it takes to run well, pay: contract
  homes: { n: 'Homes', use: { food: .6 } }, flats: { n: 'Apartments', use: { food: 1.2 } }, centre: { n: 'City centre', use: { food: .8, glass: .4, chip: .05 } }, park: { n: 'Park', w: 0, use: {} },
  hospital: { n: 'Hospital', w: 27, use: { med: .8, glass: .3 }, needs: ['power', 'water', 'med', 'glass'], pay: 900 },
  school: { n: 'School', w: 17, use: { food: .3 }, needs: ['power', 'food'], pay: 300 },
  works: { n: 'Factory', w: 32, use: { steel: 1.2, wire: .8 }, needs: ['power', 'steel', 'wire'], pay: 1000 },
  mall: { n: 'Shopping centre', w: 26, use: { food: 1, phone: .06 }, needs: ['power', 'food', 'phone'], pay: 800 },
  stadium: { n: 'Stadium', w: 32, use: { food: .5 }, needs: ['power', 'mobile', 'food'], pay: 900 },
  uni: { n: 'University', w: 30, use: { chip: .08, glass: .2 }, needs: ['power', 'net', 'chip'], pay: 700 },
  airport: { n: 'Airport', w: 130, use: { wire: .3, steel: .3 }, needs: ['power', 'net', 'steel'], pay: 1800 },
  port: { n: 'Harbour', w: 40, use: { steel: .6, log: .6 }, needs: ['power', 'steel', 'log'], pay: 1000 }
};
const NEEDN = { power: 'power', water: 'water', net: 'a data cable', mobile: 'a cell tower nearby' };

/* ---------- the generator ---------- */
function generate(km, seed) {
  const R = rng(seed * 7919 + km), r = (a, b) => a + (b - a) * R(), W = km * 200, P = CLASSIC.TP.filter(p => p[0] <= 101).map(p => [p[0], p[1], p[0] > 87 ? 1 : 0]), lakes = HOMELAKES(), streams = [{ a: 47, b: 88 }], cities = [], dep = [[103, 124, 'coal'], [128, 143, 'iron'], [162, 174, 'copper'], [189, 201, 'sand'], [212, 234, 'coal']], f = 1 + Math.min(2.5, km / 900), names = NAMES.slice();
  for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  let x = 101, y = -8; const to = (dx, ny, flat) => { x += dx; y = ny; P.push([x, y, flat ? 1 : 0]); }, flat = n => to(n, y, 1);
  const city = (name, w, o = {}) => { flat(26); const a = x; flat(w); cities.push(quarter({ i: cities.length, name: name || names.pop(), a, b: x, gate: a - 14, pop: Math.max(12, Math.round(4.8 * (w / 200) ** 2)), ...o }, R)); flat(26); };
  const hills = () => { const y0 = clamp(y + r(-3, 3), -13, -5), n = 3 + Math.floor(R() * 5); for (let i = 0; i < n; i++) to(r(30, 90) * f, y0 - r(1, 15)); to(r(30, 70), y0); };
  const plain = () => { let L = r(130, 380) * f; const n = 1 + (R() < .5); for (let i = 0; i < n; i++) { const g = r(16, 60), w = r(14, 26); if (L < g + w + 20) break; flat(g); dep.push([Math.round(x), Math.round(x + w), ['coal', 'iron', 'copper', 'sand', 'coal'][Math.floor(R() * 5)]]); flat(w); L -= g + w; } flat(Math.max(20, L)); };
  const inland = () => { const y0 = y, s = y + .8, a = x, w = r(80, 420) * f, d = r(6, 16); to(8, y0 + .4); to(18, y0 + d * .5); to(w * .5, y0 + d); to(w * .5, y0 + d * r(.6, 1)); to(18, y0 + d * .4); to(9, y0); lakes.push({ a, b: x, s, dp: d }); flat(40); };
  const range = room => { // a mountain with its own high lake and river, so you can build hydropower far from home
    const y0 = y, dy = y + 8; flat(20); const L = r(80, 200) * f; if (room > 1400 && R() < .7) { to(L * .5, y0 - r(20, 50)); const n = 2 + Math.floor(R() * 4); for (let i = 0; i < n; i++) to(r(60, 160) * f, y0 - r(45, 118)); to(r(60, 120), -44 + dy); } else { to(L * .5, y0 - 17); to(L * .5, -44 + dy); }
    const o = x; for (const p of CLASSIC.TP) if (p[0] > 0 && p[0] <= 101) P.push([o + p[0], p[1] + dy, p[0] > 87 ? 1 : 0]); lakes.push({ a: o + 8, b: o + 47, s: -36.5 + dy, dp: 9.5 }, { a: o + 86, b: o + 101, s: -6 + dy, dp: 3, river: 1 }); streams.push({ a: o + 47, b: o + 88 }); x = o + 101; y = -8 + dy; flat(60);
  };
  const country = len => { const end = x + len; let last = ''; while (end - x > 90) { const m = end - x, q = R(); let k = m > 620 && q < .2 ? 'm' : m > 260 && q < .34 ? 'l' : q < .66 && m > 200 ? 'h' : 'p'; if (k === last && k !== 'p') k = 'p'; last = k; k === 'm' ? range(m) : k === 'l' ? inland() : k === 'h' ? hills() : plain(); } };
  const sea = (len, isles, dmax) => { // isles: [where along the sea, name, city width]
    const a = x, end = x + len; to(8, -3); to(8, 1); to(11, 8); to(16, 15); const st = clamp(len / 34, 45, 2600); let k = 0;
    while (x < end - st) { const I = isles[k]; if (I && (x - a) / len > I[0]) { k++; to(50, 9); to(16, 2); to(9, -4.6); flat(12); I[2] ? city(I[1], I[2], { isle: 1 }) : flat(r(60, 200)); to(9, -1); to(9, 3); to(40, 12); } to(st * r(.6, 1.3), r(10, dmax)); }
    to(40, 13); to(14, 5); to(9, -1); to(9, -6); lakes.push({ a, b: x, s: 0, dp: dmax * .8, sea: 1, len: x - a }); flat(20);
  };
  const S1 = km === 25, wm = km >= 500 ? 4200 : 2600;
  flat(119); city('Rivertown', S1 ? 420 : 800); country(S1 ? 330 : clamp(W * .03, 500, 3000)); city('Port Haven', S1 ? 430 : 1100, { port: 1 });
  sea(W * (S1 ? .36 : .43), [[.42, 'Palm Island', S1 ? 260 : 700]].concat(km >= 500 ? [[.2, '', 0], [.68, '', 0]] : []), km >= 2000 ? 72 : km >= 500 ? 52 : km >= 100 ? 36 : 24); city('Eastbank', S1 ? 440 : 1500);
  const n = { 25: 1, 100: 4, 500: 12, 2000: 24, 5000: 38 }[km], ws = []; for (let i = 0; i < n; i++) ws.push(i === Math.floor(n * .4) && !S1 ? wm : Math.round(S1 ? 340 : 400 + (wm - 900) * R() ** 1.8));
  const two = km >= 500 ? (W - x) * .22 : 0, gap = Math.max(200, (W - x - two - ws.reduce((a, b) => a + b, 0)) / (n + 1));
  for (let i = 0; i < n; i++) { country(gap * r(.75, 1.2)); if (two && i === Math.floor(n * .6)) { sea(two, [[.5, names.pop(), 900]], 48); } city('', ws[i]); } country(gap * .7);
  to(60, -20); to(80, -40); to(90, -46); to(60, -46);
  return { TP: P, lakes: lakes.sort((a, b) => a.a - b.a), streams, cities: cities.sort((a, b) => a.a - b.a), dep, x1: x - 40 };
}
function quarter(c, R) { // split a city into neighbourhoods
  const w = c.b - c.a, n = clamp(Math.round(w / 145), 3, 28), K = Array(n).fill('homes'), m = Math.floor(n / 2); K[m] = 'centre'; if (n >= 8) K[m - 1] = K[m + 1] = 'flats'; if (n >= 16) K[m + 2] = 'centre'; if (n >= 20) K[m - 2] = 'flats'; K[n > 3 ? 1 : 2] = 'hospital';
  const want = []; if (c.port && n > 4) K[n - 1] = 'port'; else if (w > 1300) K[n - 1] = 'airport';
  const pool = ['school', 'works', 'mall', 'stadium', 'uni', 'park', 'hospital', 'school', 'works', 'mall', 'park', 'hospital', 'school', 'uni', 'works']; for (let i = 0; i < Math.floor((n - 2) * .5); i++) want.push(pool[i]); for (const k of want) { const free = K.map((v, i) => v === 'homes' && i ? i : -1).filter(i => i > 0); if (free.length < 2) break; K[free[Math.floor(R() * free.length)]] = k; }
  const wt = K.map(k => k === 'airport' ? 1.6 : k === 'park' ? .6 : .8 + R() * .4), sum = wt.reduce((a, b) => a + b, 0); let u = 0; const q0 = Math.floor(R() * QUARTERS.length);
  c.d = K.map((k, i) => { const a = u / sum * w; u += wt[i]; const S_ = SITE[k], nm = k === 'homes' || k === 'flats' ? QUARTERS[(q0 + i) % QUARTERS.length] : k === 'centre' ? 'City centre' : k === 'park' ? QUARTERS[(q0 + i) % QUARTERS.length] + ' park' : c.name + ' ' + (k === 'hospital' ? 'Hospital' : S_.n); return { i, k, name: nm, a, b: u / sum * w, cum: (i / n) ** 1.6 }; }); c.lots = null; c.use = {}; return c;
}

/* ---------- switching worlds ---------- */
function setWorld(km, seed) {
  if (km === WL.km && (seed === WL.seed || !km)) return false; if (!CLASSIC.dep) CLASSIC.dep = DEPOSITS.map(d => ({ ...d }));
  const g = km ? generate(km, seed) : { TP: CLASSIC.TP.map(p => p.slice()), lakes: CLASSIC.lakes.map(l => ({ ...l })), streams: [{ a: 47, b: 88 }], cities: [], x1: 500 };
  OX = 0; TP = g.TP; Object.assign(WL, { km, seed, id: WL.id + 1, x0: -25, x1: g.x1, lakes: g.lakes, streams: g.streams, cities: g.cities, len: g.x1 }); DEPOSITS.length = 0; DEPOSITS.push(...(km ? g.dep.map(d => ({ x0: d[0], x1: d[1], t: d[2], h: d[0] })) : CLASSIC.dep.map(d => ({ ...d }))));
  CHUNK.clear(); TRIPS.length = 0; if (typeof COM !== 'undefined') { COM.pk = []; COM.trail = null; } if (typeof PT !== 'undefined') PT.length = 0; if (typeof newLand === 'function') newLand(); return true;
}
function slide(d) { // move every x by -d. Nothing else changes
  OX += d; const seen = new Set(), pt = p => { if (!seen.has(p)) { seen.add(p); p[0] -= d; } }; TP.forEach(p => p[0] -= d); for (const l of WL.lakes) { l.a -= d; l.b -= d; } for (const l of WL.streams) { l.a -= d; l.b -= d; } for (const c of WL.cities) { c.a -= d; c.b -= d; c.gate -= d; } for (const q of DEPOSITS) { q.x0 -= d; q.x1 -= d; } WL.x0 -= d; WL.x1 -= d;
  for (const c of S.comps) c.x -= d; for (const l of S.links) if (l.path) l.path.forEach(pt); for (const p of COM.pk) p.path.forEach(pt); if (COM.trail) COM.trail.path.forEach(pt); for (const v of CHUNK.values()) { for (const t of v.t) t.x -= d; for (const q of v.r) q[0] -= d; } for (const t of TRIPS) { t.x0 -= d; t.x1 -= d; }
  if (typeof cam !== 'undefined') { cam.x -= d; for (const p of PT) p.x -= d; for (const q of FLOAT) q.x -= d; if (view.link) view.link.x -= d; if (view.ghost) view.ghost.x -= d; newLand(); } if (S.bolt) S.bolt.x -= d;
}
const lakeAt = x => { const L = WL.lakes; let lo = 0, hi = L.length - 1; while (lo <= hi) { const m = lo + hi >> 1; if (x < L[m].a) hi = m - 1; else if (x > L[m].b) lo = m + 1; else return L[m]; } return null; };
const isRiver = x => { const l = lakeAt(x); return !!(l && l.river); };
const seaLen = (a, b) => { if (a > b) [a, b] = [b, a]; let n = 0; for (const l of WL.lakes) if (l.sea) n += Math.max(0, Math.min(b, l.b) - Math.max(a, l.a)); return n; };
const cityOf = c => big() && c.s.tn !== undefined ? WL.cities.find(q => q.i === c.s.tn) : null;
const cityAt = (x, m = 0) => WL.cities.find(c => x > c.a - m - 14 && x < c.b + m);
const townName = c => { const t = cityOf(c); return t ? t.name : TOWNS[c.s.tn][0]; };
const fixed = c => c.s.tn !== undefined && (S.mode === 'campaign' || big());
const kmText = sq => { const k = sq * CELL / 1000; return k < 1 ? Math.round(k * 1000) + ' m' : k.toLocaleString('en', { maximumFractionDigits: k < 20 ? 1 : 0 }) + ' km'; };
function spawnTowns(ks) {
  if (!big()) return; const has_ = new Set(S.comps.filter(c => c.s.tn !== undefined).map(c => c.s.tn));
  for (const t of WL.cities) if (!has_.has(t.i)) { const c = addComp('town', Math.round(t.gate), +(ground(t.gate + 6) - 7).toFixed(1)); c.s.tn = t.i; c.p.k = ks && ks[t.i] ? Math.min(ks[t.i], t.pop) : S.mode === 'campaign' ? [.2, .16, .12, .16][t.i] || .12 : Math.min(20, t.pop); }
}
// move to another world: what stands in the home valley comes along, the rest is sold back at full price
function changeWorld(km, seed) {
  const ox = OX, pays = S.mode === 'campaign', ks = {}; for (const c of S.comps) if (c.s.tn !== undefined) ks[c.s.tn] = c.p.k;
  const stay = c => c.s.tn === undefined && c.x + ox + PARTS[c.t].w <= 187, ids = new Set(S.comps.filter(stay).map(c => c.id)); let sold = 0; for (const l of S.links) if (!(ids.has(l.a) && ids.has(l.b)) && pays) spend(-linkCost(l)); for (const c of S.comps) if (!ids.has(c.id) && c.s.tn === undefined) { sold++; if (pays) spend(-refundOf(c)); }
  S.links = S.links.filter(l => ids.has(l.a) && ids.has(l.b)); S.comps = S.comps.filter(c => ids.has(c.id)); S.map = new Map(S.comps.map(c => [c.id, c])); for (const c of S.comps) c.x += ox; setWorld(km, seed); if (big()) spawnTowns(ks); else if (pays) classicTowns(ks); S.marks = (S.marks || []).filter(m => m.x <= 187); if (typeof U !== 'undefined') U.back = null; S.dirty = true; build(); return sold;
}

/* ---------- trees and stones, made as you go ---------- */
const CHUNK = new Map(), h1 = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
function chunk(i) {
  let v = CHUNK.get(i); if (v) return v; v = { t: [], r: [] }; CHUNK.set(i, v); const wood = .12 + .75 * h1(Math.floor(i / 5) + WL.seed * 3), sd = WL.seed * 13;
  for (let j = i * 51; j < i * 51 + 51; j++) { const X = j * 1.25 + h1(j + sd) * 1.1, x = X - OX, y = ground(x); if (X < -30 || waterAt(x) !== null || y > -2.2 || y < -39 || Math.abs(ground(x + 1) - ground(x - 1)) > 3.4 || cityAt(x, 6) || moonAt(x)) continue; if (h1(j + 9 + sd) > (X < 101 ? 1 : X < 250 ? .32 : wood)) continue; const L = y > -6.5 && lakeAt(x - 60) !== lakeAt(x + 60); v.t.push({ x, y, k: L ? 'palm' : y < -16 ? 'pine' : 'oak', s: .8 + h1(j + 3) * .8, i: j }); }
  for (let j = 0; j < 38; j++) { const k = i * 38 + j, x = (i + h1(k + 50)) * 63.75 - OX; v.r.push([x, ground(x) + 2 + h1(k + 77) * 30, .15 + h1(k) * .5, h1(k + 5)]); } return v;
}
function near2(a, b, k) { const o = []; for (let i = Math.floor((a + OX) / 63.75); i <= Math.floor((b + OX) / 63.75); i++) for (const q of chunk(i)[k]) o.push(q); return o; }
const treeRange = (a, b) => big() ? near2(a, b, 't') : typeof trees === 'undefined' ? null : trees;

/* ---------- lines that run for kilometres ---------- */
const SPAN = 60; // pylons every 300 m
function lineY(x, air) { const g0 = ground(x); if (!air || waterAt(x) === 0) return g0 + (inWater(x, g0 - .2) ? .05 : .55); const X = x + OX, a = Math.floor(X / SPAN) * SPAN - OX, u = (x - a) / SPAN, top = q => Math.min(ground(q), waterAt(q) === null ? 1e9 : waterAt(q)) - 7.4; return Math.min(g0 - 2.2, lerp(top(a), top(a + SPAN), u) + 2.8 * 4 * u * (1 - u)); }
function farRoute(p, q, air) { const o = [p], n = Math.min(500, Math.ceil(Math.abs(q[0] - p[0]) / 12)); for (let i = 1; i < n; i++) { const x = lerp(p[0], q[0], i / n); o.push([x, lineY(x, air)]); } o.push(q); return o; }
const isFar = (k, dx, pyl) => big() && (k === 'water' || k === 'gas') && Math.abs(dx) > 200 ? 'bury' : big() && (k === 'data' || k === 'elec') && Math.abs(dx) > (pyl ? 70 : 600) ? pyl ? 'air' : 'bury' : null;

/* ---------- lorries and ships ---------- */
const TRIPS = [];
function dispatch(c) { if (c.t === 'station') return sendTrain(c);
  const t = WL.cities.find(q => q.i === c.p.to) || WL.cities.reduce((b, q) => { const d = x => c.x < x.a ? x.a - c.x : c.x > x.b ? c.x - x.b : 0; return !b || d(q) < d(b) ? q : b; }, null); if (!t) return false;
  const x0 = c.x + 3.5, x1 = x0 < t.a ? t.a + 30 : x0 > t.b ? t.b - 30 : x0 + 40, wet = seaLen(x0, x1), dry_ = Math.abs(x1 - x0) - wet; TRIPS.push({ x0, x1, t: 0, T: 3 + dry_ / 1800 + wet / 900, i: t.i, items: c.s.st.splice(0, 4) }); c.s.sent = (c.s.sent || 0) + 1; c.s.dest = t.name; c.s.eta = 3 + dry_ / 1800 + wet / 900; return true;
}
// Railways: a yard needs its own track to each city, on dry land. One train carries what six lorries do, almost three times as fast
const railTo = c => WL.cities.find(q => q.i === c.p.to) || WL.cities.reduce((b, q) => !b || Math.abs(q.a - c.x) < Math.abs(b.a - c.x) ? q : b, null);
const railX = (c, t) => { const x0 = c.x + 6; return x0 < t.a ? t.a - 6 : x0 > t.b ? t.b + 6 : t.b + 6; };
const trackCost = (c, t) => Math.round(Math.abs(railX(c, t) - c.x) * CELL / 1000 * 9e5 * (S.mode === 'campaign' && G && G.biz ? Math.max(.02, eraF()) : 1));
function layTrack(c) { const t = railTo(c); if (!t) return 'There is no city to reach.'; if (seaLen(c.x, railX(c, t)) > 0) return 'Trains cannot cross the sea.'; c.s.trk = c.s.trk || []; if (c.s.trk.includes(t.i)) return ''; const v = trackCost(c, t); if (S.mode === 'campaign') { if (!afford(v)) return 'That track costs ' + usd(v) + '.'; spend(v); if (G.biz) G.biz.d.Building = (G.biz.d.Building || 0) - v; } c.s.trk.push(t.i); return ''; }
function sendTrain(c) { const t = railTo(c); if (!t || !(c.s.trk || []).includes(t.i)) return false; const x0 = c.x + 6, x1 = railX(c, t), T = 3 + Math.abs(x1 - x0) / 5200; TRIPS.push({ x0, x1, t: 0, T, i: t.i, rail: 1, items: c.s.st.splice(0, 24) }); c.s.sent = (c.s.sent || 0) + 1; c.s.dest = t.name; c.s.eta = T; return true; }
const tripX = t => { const u = t.t / t.T; return lerp(t.x0, t.x1, u < .5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2); };
function deliver(i, k) {
  const c = S.comps.find(q => q.s.tn === i), t = WL.cities.find(q => q.i === i); if (!c || !t) return; const gs = c.s.gs = c.s.gs || {}, u = t.use[k] || 0, want_ = u > 0 && (gs[k] || 0) < u * 3; gs[k] = Math.min((gs[k] || 0) + 1, 400); if (S.mode !== 'campaign' || !G) return; if (onSell) onSell(c, k); if (want_) pay('City deliveries', ITEMS[k].$ * 1.5 * (typeof gf === 'function' ? gf() : 1));
}

/* ---------- city life ---------- */
function worldTick(dt) {
  if (!big()) return; for (let i = TRIPS.length - 1; i >= 0; i--) { const t = TRIPS[i]; t.t += dt; if (t.t >= t.T) { for (const k of t.items) deliver(t.i, k); TRIPS.splice(i, 1); } }
  WL.acc += dt; if (WL.acc < .5) return; const d = WL.acc * DAY / 86400; WL.acc = 0; let unis = 0; const cells = S.comps.filter(c => c.t === 'cell' && c.s.on);
  for (const c of S.comps) {
    const t = cityOf(c); if (!t) continue; const sh = c.p.k / t.pop, gs = c.s.gs = c.s.gs || {}, use = {}; let on = 0, tot = 0, got = 0;
    const have = { power: !!c.s.ok, water: !!c.s.wet, net: !!(c.s.net && c.s.net.terms > 0), mobile: cells.some(q => q.x > t.a - 400 && q.x < t.b + 400) };
    for (const q of t.d) { q.reach = q.cum < sh; q.on = q.reach && c.s.on; if (!q.reach) { q.ok = 0; continue; } on++; const U_ = SITE[q.k].use; for (const k in U_) use[k] = (use[k] || 0) + U_[k]; }
    t.use = use; t.on = on; if (c.s.on) for (const k in use) if (gs[k]) gs[k] = Math.max(0, gs[k] - use[k] * d);
    for (const q of t.d) { const s = SITE[q.k]; if (!q.reach || !s.needs) continue; tot++; q.miss = s.needs.filter(n => n in NEEDN ? !have[n] : !(gs[n] > 0)); q.ok = have.power ? 1 - q.miss.length / s.needs.length : 0; got += q.ok; if (q.k === 'uni' && q.ok > .6) unis++; if (S.mode === 'campaign' && G && G.co.p && q.ok) pay('City services', s.pay * q.ok * [1, 1, 2, 5, 15, 45, 150, 300][ageOf()] * (G.biz ? .35 * Math.min(1, TWN(t.i).sp * 2) : 1) * d); }
    c.s.serve = tot ? got / tot : 0;
  }
  WL.unis = unis; if (S.mode === 'campaign' && G && S.links.some(l => l.nohv) && ageOf() >= 5) S.dirty = true;
}
const coverPts = c => { const t = cityOf(c); if (!t) return [c.x + 5.5]; const n = Math.max(1, t.on || 1), o = [], k = Math.min(n, 9); for (let i = 0; i < k; i++) { const q = t.d[Math.floor(i * n / k)]; o.push(t.a + (q.a + q.b) / 2); } return o; };
const capOf = (c, age) => { const t = cityOf(c); return t ? Math.min(t.pop, [.3, .5, .9, Math.max(14, t.pop * .1), Math.max(30, t.pop * .25), Math.max(60, t.pop * .45), Math.max(100, t.pop * .7), t.pop][age]) : 0; };
const goodsN = k => ITEMS[k] ? ITEMS[k].n.toLowerCase() : NEEDN[k];
