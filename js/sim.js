// Physics engine. World Y points DOWN, 1 square = 5 m, sea level is Y = 0.
// Five kinds of network: water, steam, gas, shaft, elec. Data links are in comms.js.
'use strict';
const CELL = 5, RHO = 1000, GR = 9.81, ATM = 101325, TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- steam properties (fits to steam tables) ---------- */
const psat = T => ATM * Math.exp(12.75 * (1 - 373.15 / T));           // Pa, T in kelvin
const tsat = P => 373.15 / (1 - Math.log(P / ATM) / 12.75);           // K
const hfg = T => 2257e3 * Math.pow(clamp((647 - T) / 274, .01, 2), .38); // J/kg
const expand = (P1, P2, T) => P1 <= P2 ? 0 : 2050 * T * (1 - Math.pow(P2 / P1, .2308)); // J/kg, ideal

/* ---------- terrain ---------- */
let OX = 0; // how far the world has been slid, see world.js
let TP = [[-40,-47],[0,-44],[8,-41],[15,-30],[30,-27],[41,-30],[46,-37.4],[51,-37],[62,-26],[74,-16],[83,-9],[87,-7.4],[89.5,-3.6],[96.5,-3.6],[99,-6.6],[101,-8],[188,-8],[196,-3],[204,1],[214,8],[230,16],[250,20],[262,15],[276,19],[288,9],[296,0],[300,-4],[304,-5],[345,-5],[352,-1],[357,6],[368,6],[374,-2],[380,-7],[482,-7],[492,-16],[520,-30],[560,-34]];
const WORLD = { x0: -30, x1: 510, y0: -90, y1: 40 };
function ground(x) {
  let lo = 0, hi = TP.length - 1; if (x <= TP[0][0]) return TP[0][1]; if (x >= TP[hi][0]) return TP[hi][1];
  while (hi - lo > 1) { const m = lo + hi >> 1; if (TP[m][0] < x) lo = m; else hi = m; }
  const a = TP[lo], b = TP[hi], t = (x - a[0]) / (b[0] - a[0]), X = x + OX;
  const rough = Math.abs(b[1] - a[1]) > 1.5 && !b[2] && !(X > 87 && X < 101) ? (Math.sin(X * 1.7) * .22 + Math.sin(X * .63 + 2) * .4) * Math.sin(t * Math.PI) : 0;
  return lerp(a[1], b[1], t * t * (3 - 2 * t) * .5 + t * .5) + rough;
}
// surface level of open water at x, or null on dry land
function waterAt(x) {
  const gy = ground(x);
  if (WL.moon && x > WL.moon.a - 900) return null; if (big()) { const l = lakeAt(x); return l && gy > l.s ? l.s : null; }
  if (x > 8 && x < 47 && gy > -36.5) return -36.5;
  if (x > 86 && x < 101 && gy > -6) return -6;
  if (x > 190 && gy > 0) return 0;
  return null;
}
const inWater = (x, y) => { const s = waterAt(x); return s !== null && y > s && y < ground(x) + .3; };

/* ---------- the workshop ---------- */
const S = {
  mode: 'sandbox', leo: 0, heat: 1, dry: 1, comps: [], links: [], nextId: 1, dirty: true, t: 0, hour: 17.6, dayRun: true, fail: true,
  env: { wind: 9, cloud: .15, rain: .5 }, events: [], rep: {}, isl: {}, speed: 1,
  tot: { co2: 0, gen: 0, used: 0, loss: 0, heat: 0 }, test: null
};
const byId = id => S.map.get(id);
S.map = new Map();
const DAY = 360; // stores (dam, battery, energy totals) run 360x: one day in four minutes
function say(msg, c) { S.events.unshift({ msg, id: c && c.id, t: S.t }); S.events.length = Math.min(S.events.length, 30); if (S.onEvent) S.onEvent(msg, c); }

const portOf = (c, name) => PARTS[c.t].ports.find(p => p.n === name);
function portPos(c, name) {
  const d = PARTS[c.t], p = portOf(c, name);
  return [c.x + (c.f ? d.w - p.x : p.x), c.y + p.y];
}
function portDir(c, name) { const d = portOf(c, name).d || 'u'; return c.f ? (d === 'l' ? 'r' : d === 'r' ? 'l' : d) : d; }

function addComp(t, x, y, p, f) {
  const d = PARTS[t], c = { id: S.nextId++, t, x, y, f: !!f, p: {}, s: {} };
  for (const k in d.p) c.p[k] = d.p[k].v;
  Object.assign(c.p, p || {});
  if (d.init) d.init(c);
  S.comps.push(c); S.map.set(c.id, c); S.dirty = true;
  return c;
}
function delComp(c) {
  S.comps = S.comps.filter(o => o !== c); S.map.delete(c.id);
  S.links = S.links.filter(l => l.a !== c.id && l.b !== c.id); S.dirty = true;
}
function addLink(a, ap, b, bp, o) {
  const k = portOf(a, ap).k;
  if (k === 'item' && portOf(b, bp).k === k) { const x = portOf(a, ap).io, y = portOf(b, bp).io; if (x && x === y) return null; if (x === 'in' || y === 'out') [a, ap, b, bp] = [b, bp, a, ap]; }
  if (a === b || portOf(b, bp).k !== k) return null;
  if (S.links.some(l => (l.a === a.id && l.ap === ap && l.b === b.id && l.bp === bp) || (l.b === a.id && l.bp === ap && l.a === b.id && l.ap === bp))) return null;
  const l = Object.assign({ id: S.nextId++, k, a: a.id, ap, b: b.id, bp, q: 0 }, LINKDEF[k](a, b), o || {});
  S.links.push(l); S.dirty = true; return l;
}
const LINKDEF = {
  water: () => ({ dia: 1 }), steam: () => ({ dia: .5 }), gas: () => ({ dia: .3 }), shaft: () => ({}), data: () => ({}), item: () => ({ items: [] }),
  elec: (a, b) => ({ heavy: !!(PARTS[a.t].big || PARTS[b.t].big || a.t === 'pylon' || b.t === 'pylon') })
};
const PIPE_BAR = { water: 220, steam: 270, gas: 100 }; // rating of a 0.3 m pipe, falls with diameter (hoop stress)
const pipeRating = l => clamp(PIPE_BAR[l.k] * .45 / Math.max(.2, l.dia), 12, 260);

/* ---------- link geometry ---------- */
const DV = { l: [-1, 0], r: [1, 0], u: [0, -1], d: [0, 1] };
function linkPath(l) {
  const a = byId(l.a), b = byId(l.b), p = portPos(a, l.ap), q = portPos(b, l.bp);
  return route(l.k, p, portDir(a, l.ap), q, portDir(b, l.bp), a.t === 'pylon' && b.t === 'pylon');
}
const free = new Set(['*']);
function route(k, p, dp, q, dq, pyl) {
  const dx = q[0] - p[0], dy = q[1] - p[1], dist = Math.hypot(dx, dy), fr = isFar(k, dx, pyl); if (fr) return farRoute(p, q, fr === 'air');
  if (k === 'shaft') return [p, q];
  if (k === 'item') { const o = (r, d) => d === '*' ? r : [r[0] + DV[d][0] * .7, r[1] + DV[d][1] * .7]; return [p, o(p, dp), o(q, dq), q].filter((v, i, A) => !i || Math.abs(v[0] - A[i - 1][0]) + Math.abs(v[1] - A[i - 1][1]) > .01); }
  if (k === 'elec' && (pyl || dist <= 16)) {
    const sag = pyl ? Math.min(3.2, Math.abs(dx) * .09) : Math.min(1.1, dist * .13), out = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14; out.push([p[0] + dx * t, p[1] + dy * t + sag * 4 * t * (1 - t)]); }
    return out;
  }
  if ((k === 'data' && dist > 10) || k === 'elec') { // long cables are laid in the ground and along the seabed
    const out = [p], s = Math.sign(dx) || 1, n = Math.floor(Math.abs(dx));
    for (let i = 1; i < n; i++) { const x = p[0] + s * i; out.push([x, ground(x) + (inWater(x, ground(x) - .2) ? .05 : .55)]); }
    out.push(q); return out;
  }
  if (dp === '*' && dq === '*') return [p, q]; // joint to joint runs straight, so a pipe can follow a slope
  const st = .45, a = dp === '*' ? p : [p[0] + DV[dp][0] * st, p[1] + DV[dp][1] * st], b = dq === '*' ? q : [q[0] + DV[dq][0] * st, q[1] + DV[dq][1] * st];
  const ha = dp === '*' ? Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) : DV[dp][1] === 0, hb = dq === '*' ? !ha : DV[dq][1] === 0;
  const pts = [p, a];
  if (ha && hb) { const m = (a[0] + b[0]) / 2; pts.push([m, a[1]], [m, b[1]]); }
  else if (!ha && !hb) { const m = (a[1] + b[1]) / 2; pts.push([a[0], m], [b[0], m]); }
  else if (ha) pts.push([b[0], a[1]]); else pts.push([a[0], b[1]]);
  pts.push(b, q);
  return pts.filter((v, i) => !i || Math.abs(v[0] - pts[i - 1][0]) + Math.abs(v[1] - pts[i - 1][1]) > .01);
}
const plen = P => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s; };

/* ---------- topology ---------- */
const FL = ['water', 'steam', 'gas'];
let NET = null;
function build() {
  S.dirty = false;
  const old = NET, N = NET = { nodes: { water: [], steam: [], gas: [], elec: [] }, edges: { water: [], steam: [], gas: [], elec: [] }, isl: {}, groups: [] };
  const linked = new Set();
  for (const l of S.links) { linked.add(l.a + '.' + l.ap); linked.add(l.b + '.' + l.bp); }
  S.linked = linked;
  const mk = (c, name, k, x, y) => {
    const z = -y * CELL * RHO * GR, prev = c.n && c.n[name];
    const n = { c, name, k, z, P: prev ? prev.P : k === 'water' ? z : ATM, V: prev ? prev.V || 0 : 0, fix: false, q: 0 };
    N.nodes[k].push(n); return n;
  };
  for (const c of S.comps) {
    const d = PARTS[c.t], on = {};
    for (const p of d.ports) if (N.nodes[p.k]) { const [x, y] = portPos(c, p.n); on[p.n] = mk(c, p.n, p.k, x, y); on[p.n].v = p.v || 'any'; on[p.n].open = !linked.has(c.id + '.' + p.n); }
    const A = {
      c, n: on,
      int: (name, k, y) => on[name] = mk(c, name, k, c.x, c.y + y),
      edge: (k, a, b, o) => { const e = Object.assign({ a, b, K: 0, G: null, dir: 0, boost: 0, q: 0, c }, o); N.edges[k].push(e); return e; },
      src: (n, o) => { const s = Object.assign({ E: 0, g: 0, I: 0 }, o); (n.src || (n.src = [])).push(s); s.n = n; return s; },
      load: n => { const s = { g: 0, n }; (n.ld || (n.ld = [])).push(s); return s; }
    };
    c.n = on; c.e = {};
    if (d.build && !c.s.broken) d.build(c, A);
  }
  for (const l of S.links) {
    const a = byId(l.a), b = byId(l.b);
    l.path = linkPath(l); l.cells = plen(l.path); l.long = l.k === 'data' ? l.cells > 10 : l.k === 'elec' && (l.cells > 17 || (a.t === 'pylon' && b.t === 'pylon')); l.e = null;
    l.far = l.path.length > 5 ? isFar(l.k, l.path[l.path.length - 1][0] - l.path[0][0], a.t === 'pylon' && b.t === 'pylon') : null;
    if (l.burst) continue;
    if (l.k === 'elec') {
      // AC cannot run far under water: the cable itself soaks up the current, filling and emptying 100 times a second. Past 80 km it is HVDC
      l.hvdc = l.long && big() && seaLen(l.path[0][0], l.path[l.path.length - 1][0]) > 16000; l.nohv = l.hvdc && S.mode === 'campaign' && G && ageOf() < 5; if (l.nohv) continue;
      // ohms: 16 mm2 copper, heavy bar, or 400 mm2 line at .07 ohm/km. Converter stations add about 1 ohm
      const R = l.long ? l.cells * CELL / 1000 * (l.heavy ? .0175 : .07) + 1e-3 + (l.hvdc ? 1 : 0) : l.heavy ? l.cells * CELL * 4e-6 + 2e-6 : l.cells * CELL * 1.1e-3 + 2e-4;
      l.e = { a: a.n[l.ap], b: b.n[l.bp], g: 1 / R, q: 0 }; l.R = R; l.amp = l.long ? l.heavy ? 3200 : 800 : l.heavy ? 45000 : 110;
      N.edges.elec.push(l.e);
    } else if (FL.includes(l.k)) {
      const L = l.cells * CELL, Ar = Math.PI * l.dia * l.dia / 4, loss = .02 * L / l.dia + 1.5;
      const K = l.k === 'water' ? Ar * Math.sqrt(2 / (RHO * loss)) : Ar / Math.sqrt((l.k === 'steam' ? 461 * 520 : 518 * 288) * loss);
      l.e = { a: a.n[l.ap], b: b.n[l.bp], K, G: null, dir: 0, boost: 0, q: l.q || 0 };
      N.edges[l.k].push(l.e);
    }
  }
  // islands
  for (const k of ['water', 'steam', 'gas', 'elec']) {
    const ns = N.nodes[k], es = N.edges[k]; ns.forEach((n, i) => { n.i = i; n.root = i; });
    const find = i => { while (ns[i].root !== i) i = ns[i].root = ns[ns[i].root].root; return i; };
    for (const e of es) { const r = find(e.a.i), s = find(e.b.i); if (r !== s) ns[r].root = s; }
    const m = new Map(), list = [];
    for (const n of ns) { const r = find(n.i); if (!m.has(r)) { const I = { k, nodes: [], edges: [], T: 453, f: 0, gens: [], conv: [] }; m.set(r, I); list.push(I); } n.isl = m.get(r); n.isl.nodes.push(n); }
    for (const e of es) e.a.isl.edges.push(e);
    N.isl[k] = list;
  }
  for (const I of N.isl.elec) {
    const kinds = new Set(I.nodes.map(n => n.v));
    I.dc = kinds.has('dc'); I.ac = kinds.has('ac'); I.fault = I.dc && I.ac;
    const c = I.nodes.find(n => n.v === 'dc');
    if (I.fault && c) say('AC and DC are joined on one wire. Put an inverter or rectifier between them.', c.c);
  }
  // shafts: rigid groups with gear ratios
  const adj = new Map(), key = (c, p) => c.id + '.' + p, add = (a, b, r) => { (adj.get(a) || adj.set(a, []).get(a)).push([b, r]); (adj.get(b) || adj.set(b, []).get(b)).push([a, 1 / r]); };
  for (const c of S.comps) {
    const sp = PARTS[c.t].ports.filter(p => p.k === 'shaft').map(p => p.n);
    if (PARTS[c.t].tq || sp.length) { if (!sp.length) sp.push('sh'); }
    c.sp = sp; for (const p of sp) if (!adj.has(key(c, p))) adj.set(key(c, p), []);
    if (sp.length > 1) add(key(c, sp[0]), key(c, sp[1]), c.t === 'gear' ? c.p.ratio : 1);
  }
  for (const l of S.links) if (l.k === 'shaft') add(l.a + '.' + l.ap, l.b + '.' + l.bp, 1);
  const seen = new Map();
  for (const k0 of adj.keys()) if (!seen.has(k0)) {
    const g = { w: 0, m: [], jam: false }, q = [k0]; seen.set(k0, 1);
    while (q.length) { const a = q.pop(); for (const [b, r] of adj.get(a)) { const v = seen.get(a) * r; if (!seen.has(b)) { seen.set(b, v); q.push(b); } else if (Math.abs(seen.get(b) / v - 1) > .01) g.jam = true; } g.m.push(a); }
    N.groups.push(g);
    let wE = 0, wJ = 0; const done = new Set();
    g.parts = [];
    for (const a of g.m) { const [id, p] = a.split('.'), c = byId(+id); c.r = c.r0 === N ? c.r : {}; c.r0 = N; c.r[p] = seen.get(a); if (!done.has(c)) { done.add(c); g.parts.push([c, p, seen.get(a)]); const w = (c.w || 0) / seen.get(a), J = (PARTS[c.t].J || 10) * seen.get(a) ** 2; wE += w * J; wJ += J; } }
    g.w = wJ ? wE / wJ : 0;
    if (g.jam) say('Those shafts are geared at two different ratios, so they lock solid.', g.parts[0][0]);
    g.parts.forEach(([c]) => c.grp = g);
  }
  if (typeof buildItems === 'function') buildItems();
  if (typeof buildComms === 'function') buildComms();
}

/* ---------- linear solver: Cholesky on the free nodes ---------- */
let M = new Float64Array(0), B = new Float64Array(0);
function chol(n) {
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = M[i * n + j]; const a = i * n, b = j * n;
    for (let k = 0; k < j; k++) s -= M[a + k] * M[b + k];
    if (i === j) M[a + i] = Math.sqrt(Math.max(s, 1e-30)); else M[a + j] = s / M[b + j];
  }
  for (let i = 0; i < n; i++) { let s = B[i]; for (let k = 0; k < i; k++) s -= M[i * n + k] * B[k]; B[i] = s / M[i * n + i]; }
  for (let i = n - 1; i >= 0; i--) { let s = B[i]; for (let k = i + 1; k < n; k++) s -= M[k * n + i] * B[k]; B[i] = s / M[i * n + i]; }
}
const room = n => { if (M.length < n * n) M = new Float64Array(n * n); else M.fill(0, 0, n * n); if (B.length < n) B = new Float64Array(n); else B.fill(0, 0, n); };

function solveFluid(I) {
  if (!I.edges.length) return;
  const water = I.k === 'water', eps = water ? 2 : 20, fr = I.nodes.filter(n => !n.fix), n = fr.length;
  fr.forEach((v, i) => v.u = i);
  for (let it = 0; it < 7; it++) {
    room(n);
    for (const v of fr) { // tiny leak to surroundings keeps dead ends defined
      let g = water ? 1e-12 : 1e-13, ref = water ? v.z : ATM;
      if (water && v.P < v.z - 98000) { g = 1e-3; ref = v.z - 98000; v.vac = true; } else v.vac = false; // water boils in a vacuum: a siphon cannot pull harder
      M[v.u * n + v.u] += g; B[v.u] += g * ref;
    }
    for (const e of I.edges) {
      const dP = e.a.P - e.b.P + e.boost; let g;
      if (e.dir === 2 || (e.dir === 1 && dP < 0) || (e.dir === -1 && dP > 0)) g = 1e-15;
      else if (e.G !== null) g = e.G;
      else g = e.K * Math.sqrt((water ? 1 : Math.max(2000, e.a.P + e.b.P)) / (Math.abs(dP) + eps));
      e.g = g = Math.max(g, 1e-15);
      const a = e.a, b = e.b;
      if (!a.fix) { M[a.u * n + a.u] += g; B[a.u] -= g * e.boost; if (b.fix) B[a.u] += g * b.P; else M[a.u * n + b.u] -= g; }
      if (!b.fix) { M[b.u * n + b.u] += g; B[b.u] += g * e.boost; if (a.fix) B[b.u] += g * a.P; else M[b.u * n + a.u] -= g; }
    }
    chol(n); for (const v of fr) v.P = water ? B[v.u] : Math.max(500, B[v.u]);
  }
  for (const v of I.nodes) v.q = 0;
  for (const e of I.edges) { e.q = e.g * (e.a.P - e.b.P + e.boost); if (e.g <= 1e-14) e.q = 0; e.a.q += e.q; e.b.q -= e.q; }
}
function solveElec(I) {
  const ns = I.nodes, n = ns.length;
  if (I.fault) { ns.forEach(v => v.V = 0); I.edges.forEach(e => e.q = 0); return; }
  ns.forEach((v, i) => v.u = i);
  const nl = ns.some(v => v.src && v.src.some(s => s.fn));
  for (let it = 0; it < (nl ? 6 : 1); it++) {
    room(n);
    for (const v of ns) {
      const d = v.u * n + v.u; M[d] += 1e-9;
      if (v.src) for (const s of v.src) { if (s.fn) { const [i, g] = s.fn(v.V); s.I = i + g * v.V; s.g = g; s.E = 0; } M[d] += s.g; B[v.u] += s.g * s.E + s.I; }
      if (v.ld) for (const s of v.ld) M[d] += s.g;
    }
    for (const e of I.edges) { const a = e.a.u, b = e.b.u, t = e.turn || 1; M[a * n + a] += e.g / t / t; M[b * n + b] += e.g; M[a * n + b] -= e.g / t; M[b * n + a] -= e.g / t; }
    chol(n); for (const v of ns) v.V = nl ? clamp(lerp(v.V, B[v.u], it < 3 ? 1 : .6), 0, 1900) : B[v.u];
  }
  for (const e of I.edges) e.q = e.g * (e.a.V / (e.turn || 1) - e.b.V); // amps, on side b
}

/* ---------- shared component behaviour ---------- */
const outI = s => s.g * (s.E - s.n.V) + s.I;
function governor(c, w, w0, dt, lo = 0) {
  const s = c.s; if (s.i === undefined) s.i = .3;
  const err = 1 - w / w0 - .01 * ((s.u || 0) - .5);
  s.i = clamp(s.i + err * dt * 1.1, lo, 1); s.u = clamp(s.i + err * 5, lo, 1); return s.u;
}
// synchronous generator: EMF follows speed, regulator trims it
function syncGen(c, port, P0, V0, w0, dt) {
  const s = c.s, src = c.e.src, w = c.w || 0, I = c.n[port].isl;
  s.f = 50 * w / w0; const others = I.prev && I.prev.some(g => g[0] !== c); // join a live grid only once in step
  const live = !s.trip && (s.sync ? w > .35 * w0 : others ? Math.abs(s.f - I.f) < 1.2 : w > .5 * w0);
  s.ex = clamp((s.ex || 1) + (live ? (V0 - c.n[port].V) / V0 * dt * 1.5 : 0), .7, 1.18);
  src.g = live ? P0 / (V0 * V0 * .07) : 0; src.E = V0 * s.ex * Math.min(1.25, w / w0);
  s.sync = live; if (live && I) I.gens.push([c, P0]);
}
function genPost(c, port, P0, dt) {
  const s = c.s, i = outI(c.e.src); s.P = c.e.src.g ? i * c.n[port].V : 0; s.Psh = c.e.src.g ? i * c.e.src.E / .985 : 0; s.A = i;
  s.over = clamp((s.over || 0) + (Math.abs(s.P) > P0 * 1.35 ? dt : -dt), 0, 4);
  if (s.over >= 4) { s.trip = true; s.over = 0; say(PARTS[c.t].n + ' tripped: more current than its windings can take.', c); }
  if (s.P > 0) REP.gen += s.P;
}
// power-electronics source (wind, tidal, inverter): follows the grid, or makes its own when alone
function converter(c, port, Pav, P0, V0, dt) {
  const s = c.s, I = c.n[port].isl, V = c.n[port].V, src = c.e.src;
  s.form = !I.hasSync && I.master === c; I.conv.push([c, (s.form ? 1.5 : 1) * (c.t === 'inv' ? (c.n.d.V > 1250 ? 1e10 : 0) : Pav) + 1]); if (s.lim === undefined) s.lim = 0;
  if (s.form) {
    src.I = 0; const P = s.P || 0;
    s.lim = clamp(s.lim + (P > Pav ? -(P / Math.max(Pav, 1) - 1) * dt * 2 - .02 * dt : dt * .5), 0, 1);
    src.g = Pav > P0 * .002 ? P0 / (V0 * V0 * .05) : 0; src.E = V0 * 1.02 * s.lim;
    s.df = clamp((s.df || 0) + ((c.t === 'inv' ? c.n.d.V > 1625 : P < 0) ? .6 : -.3) * dt, 0, 1.1); // nudges frequency up to tell the others to ease off
  } else { s.lim = 0; s.df = 0; const cut = clamp(1 - (I.f - 50.4) / .8); src.g = 0; src.E = 0; src.I = V > V0 * .5 && V < V0 * 1.25 ? Pav * cut / V : 0; }
}
const VC = [110, 230, 1500, 11000];
const vclass = V => { let b = 230, m = 9; for (const k of VC) { const d = Math.abs(Math.log(Math.max(V, 1) / k)); if (d < m) { m = d; b = k; } } return b; };
const REP = { gen: 0, load: 0, loss: 0, heat: 0, co2: 0, want: 0, got: 0 };
const useP = (c, P) => { c.s.P = P; REP.load += P; };
function breakPart(c, why) { if (!S.fail || c.s.broken) return; c.s.broken = true; c.s.boom = S.t; S.dirty = true; say(why, c); }

/* ---------- environment ---------- */
const sunH = () => Math.sin((S.hour - 6) / 12 * Math.PI);
const sunG = () => Math.max(0, sunH()) ** 1.15 * (1 - .78 * S.env.cloud) * (1 - .97 * eclS());
const windAt = y => { const h = Math.max(2, (-y * CELL) - 35); return S.env.wind * Math.pow(h / 50, 1 / 7) * (1 + .1 * Math.sin(S.t * .37) + .05 * Math.sin(S.t * 1.13)); };
const tide = () => 3.1 * Math.sin(S.hour / 12.42 * TAU);

/* ---------- one step ---------- */
function step(dt) {
  if (S.dirty) build();
  S.t += dt; if (S.dayRun) S.hour = (S.hour + dt * DAY / 3600) % 24;
  for (const k in REP) REP[k] = 0;
  for (const c of S.comps) if (!c.s.broken) { const d = PARTS[c.t]; if (d.pre) d.pre(c, dt); }
  for (const k of FL) for (const I of NET.isl[k]) solveFluid(I);
  // shafts
  for (const g of NET.groups) {
    let T = 0, D = 0, J = 0;
    for (const [c, p, r] of g.parts) {
      const d = PARTS[c.t]; c.w = g.w * r;
      if (d.tq && !c.s.broken) { const [t, k, j] = d.tq(c, c.w, dt); T += t * r; D += k * r * r; J += j * r * r; } else J += (d.J || 1) * r * r;
    }
    D += J * .004; T -= g.w * J * .004;
    if (g.jam) g.w = 0; else g.w = Math.max(0, g.w + dt * T / (Math.max(J, 1e-3) + dt * D));
    for (const [c, , r] of g.parts) { c.w = g.w * r; c.a = ((c.a || 0) + c.w * dt) % (TAU * 1000); }
  }
  // electricity
  for (const I of NET.isl.elec) {
    let s = 0, w = 0; for (const [c, P] of I.gens) { s += P * c.s.f; w += P; }
    I.hasSync = w > 0; I.master = null; let bs = 1; if (!w) for (const [c, k] of I.conv) if (k > bs) { bs = k; I.master = c; } I.f = w ? s / w : I.master ? 50 + (I.master.s.df || 0) : 0; I.prev = I.gens; I.gens = []; I.conv = [];
  }
  for (const c of S.comps) if (!c.s.broken) { const d = PARTS[c.t]; if (d.el) d.el(c, dt); }
  for (const I of NET.isl.elec) solveElec(I);
  for (const c of S.comps) if (!c.s.broken) { const d = PARTS[c.t]; if (d.post) d.post(c, dt); }
  // links: readings, losses, failures
  for (const l of S.links) {
    if (!l.e) { l.q = 0; continue; } l.q = l.e.q;
    if (l.k === 'elec') {
      l.W = l.q * l.q * l.R; REP.loss += l.W; const o = Math.abs(l.q) / l.amp;
      l.hot = clamp((l.hot || 0) + ((o > 1 ? (o * o - 1) * .25 : -.3) * dt), 0, 1);
      if (l.hot >= 1 && S.fail) { l.burst = true; l.hot = 0; l.boom = S.t; S.dirty = true; say('A wire melted at ' + Math.round(Math.abs(l.q)) + ' A. Use a heavier one, or raise the voltage.', byId(l.a)); }
    } else {
      const bar = l.k === 'water' ? Math.max(l.e.a.P - l.e.a.z, l.e.b.P - l.e.b.z) / 1e5 : (Math.max(l.e.a.P, l.e.b.P) - ATM) / 1e5;
      l.bar = bar; const R = pipeRating(l); l.hot = clamp((l.hot || 0) + (bar > R ? .5 : -.5) * dt);
      if (l.hot >= 1 && S.fail) { l.burst = true; l.hot = 0; l.boom = S.t; S.dirty = true; say('A pipe burst at ' + bar.toFixed(0) + ' bar. It was rated for ' + R.toFixed(0) + '.', byId(l.a)); }
    }
  }
  const h = dt * DAY / 3600, a = 1 - Math.exp(-dt * 2), R = S.rep;
  for (const k in REP) R[k] = lerp(R[k] || 0, REP[k], a);
  S.tot.gen += REP.gen * h; S.tot.used += REP.load * h; S.tot.loss += REP.loss * h; S.tot.co2 += REP.co2 * h; S.tot.heat += REP.heat * h; // Wh, and kg
  if (S.test) { const T = S.test; T.h += h; T.want += REP.want * h; T.got += REP.got * h; T.gen += REP.gen * h; T.loss += REP.loss * h; T.co2 += REP.co2 * h; T.heat += REP.heat * h; }
  if (typeof itemsTick === 'function') itemsTick(dt);
  if (typeof commsTick === 'function') commsTick(dt);
  worldTick(dt); if (typeof skyStep === 'function') skyStep(dt); if (typeof gameTick === 'function') gameTick(dt);
}

/* ---------- save format ---------- */
const KEEP = ['lv', 'q', 'st', 'hw', 'T', 'kg', 'fu', 'tn', 'lit', 'inv', 'oq', 'broken', 'boom', 'gs', 'site', 'wr', 'xw', 'trk', 'sk', 'go', 'air', 'tr', 'sent'];
const keepS = c => { const o = {}; let n = 0; for (const k of KEEP) if (c.s[k] !== undefined && c.s[k] !== false) { o[k] = typeof c.s[k] === 'number' ? +c.s[k].toPrecision(6) : c.s[k]; n++; } return n ? o : 0; };
const pack = share => ({ v: 2, r: 1, k: share || !S.marks || !S.marks.length ? undefined : S.marks, w: big() ? [WL.km, WL.seed] : undefined, m: share ? 'sandbox' : S.mode, leo: S.leo, sk: packSky(), jk: S.junk > 1 ? Math.round(S.junk) : undefined, lu: S.lun === undefined ? undefined : Math.round(S.lun), g: !share && S.mode === 'campaign' && typeof packGame === 'function' ? packGame() : undefined, h: +S.hour.toFixed(2), env: S.env, c: S.comps.map(c => [c.id, c.t, c.x + OX, c.y, c.f ? 1 : 0, c.p].concat(share ? big() && c.s.tn !== undefined ? [{ tn: c.s.tn }] : [] : [keepS(c)])), l: S.links.map(l => [l.k, l.a, l.ap, l.b, l.bp, l.dia || 0, l.heavy ? 1 : 0].concat(l.k === 'item' && (l.f || l.pr || l.sh > 1) ? [[l.f || '', l.pr || 0, l.sh || 1]] : [])) });
function unpack(o, keep) {
  const st = keep ? new Map(S.comps.map(c => [c.id, c])) : new Map();
  S.comps = []; S.links = []; S.map = new Map(); let m = 1; S.nextId = 1e9; setWorld(...okWorld(o.w)); if (!keep && typeof U !== 'undefined') U.v = Array.isArray(o.v) && o.v.length === 3 && o.v.every(Number.isFinite) ? o.v : null;
  S.sky = openSky_(o.sk); S.junk = clamp(+o.jk || 0, 0, 400); S.lun = Number.isFinite(o.lu) ? clamp(o.lu, 0, LUNAR) : undefined; S.mode = o.m === 'campaign' ? 'campaign' : 'sandbox'; S.leo = clamp((+o.leo || 0) * (o.r ? 1 : 4), 0, 5000); // older saves counted satellites in groups of four
  for (const [id, t, x, y, f, p, ks] of (o.c || []).slice(0, 1500)) {
    if (!Object.hasOwn(PARTS, t) || typeof x !== 'number' || typeof y !== 'number' || !isFinite(x) || !isFinite(y) || !Number.isInteger(id)) continue;
    const c = addComp(t, x - OX, y, null, f); S.map.delete(c.id); c.id = id; S.map.set(id, c); m = Math.max(m, id);
    for (const k in PARTS[t].p) if (p && p[k] !== undefined && typeof p[k] === typeof PARTS[t].p[k].v) { const q = PARTS[t].p[k]; if (q.opts ? q.opts.includes(p[k]) : typeof p[k] !== 'number' || isFinite(p[k])) c.p[k] = q.min !== undefined ? clamp(p[k], t === 'town' ? .05 : q.min, t === 'town' ? 5000 : q.max) : p[k]; }
    if (ks && typeof ks === 'object') for (const k of KEEP) if (ks[k] !== undefined) c.s[k] = ks[k];
    if (c.s.tn !== undefined && !(Number.isInteger(c.s.tn) && c.s.tn >= 0 && c.s.tn < (big() ? WL.cities.length : 4))) delete c.s.tn;
    const old = st.get(id); if (old && old.t === t) { c.s = old.s; c.w = old.w; c.a = old.a; c.n = old.n; }
  }
  S.nextId = m + 1; spawnTowns(); S.marks = typeof cleanMarks === 'function' ? cleanMarks(o.k) : []; if (!keep && typeof U !== 'undefined') U.back = null;
  for (const [k, a, ap, b, bp, dia, hv, ex] of (o.l || []).slice(0, 3000)) {
    const A = byId(a), Bb = byId(b); if (!A || !Bb || !portOf(A, ap) || !portOf(Bb, bp)) continue;
    addLink(A, ap, Bb, bp, k === 'elec' ? { heavy: !!hv } : dia ? { dia: clamp(+dia, .05, 6) } : k === 'item' && Array.isArray(ex) ? { f: Object.hasOwn(ITEMS, ex[0]) ? ex[0] : '', pr: clamp(Math.round(+ex[1] || 0), -1, 1), sh: clamp(Math.round(+ex[2] || 1), 1, 10) } : {});
  }
  if (!keep) { if (isFinite(o.h)) S.hour = o.h; for (const k of ['wind', 'cloud', 'rain']) if (o.env && isFinite(o.env[k])) S.env[k] = clamp(+o.env[k], 0, k === 'wind' ? 30 : 1); S.tot = { co2: 0, gen: 0, used: 0, loss: 0, heat: 0 }; }
  S.dirty = true; if (!keep && typeof unpackGame === 'function') unpackGame(o.g);
}
