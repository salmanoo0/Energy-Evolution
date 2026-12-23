// Solid things: deposits, trees, conveyor belts and the machines that turn one item into another.
'use strict';
// one load is 5 tonnes. gj is the heat in a load, $ is what the trading post pays
const ITEMS = {
  log: { n: 'Logs', c: '#8a5a2e', $: 20, gj: 75 }, charcoal: { n: 'Charcoal', c: '#3a3432', $: 60, gj: 145 }, coal: { n: 'Coal', c: '#22262b', $: 70, gj: 120 }, crush: { n: 'Crushed coal', c: '#4b5057', $: 95, gj: 132 }, briq: { n: 'Briquettes', c: '#15181c', $: 240, gj: 290 },
  iron: { n: 'Iron ore', c: '#a4604a', $: 60 }, steel: { n: 'Iron bars', c: '#b9c4cd', $: 280 }, copper: { n: 'Copper ore', c: '#4f9a86', $: 80 }, wire: { n: 'Copper wire', c: '#d9834a', $: 400 },
  sand: { n: 'Quartz sand', c: '#e6d3a0', $: 15 }, chip: { n: 'Microchips', c: '#3f8f5a', $: 9000 }, phone: { n: 'Phones', c: '#2f6fd0', $: 40000 }
};
const DEPOSITS = [[103, 124, 'coal'], [128, 143, 'iron'], [162, 174, 'copper'], [189, 201, 'sand'], [303, 313, 'coal'], [334, 346, 'copper'], [384, 400, 'iron'], [404, 418, 'copper'], [422, 440, 'coal'], [468, 481, 'sand']].map(d => ({ x0: d[0], x1: d[1], t: d[2] }));
const depAt = x => DEPOSITS.find(d => x >= d.x0 && x <= d.x1);
const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; if (o[k] <= 0) delete o[k]; };
let onSell = null; // the campaign listens here

function buildItems() {
  for (const c of S.comps) c.o = null;
  for (const l of S.links) if (l.k === 'item') { l.items = l.items || []; const a = byId(l.a); (a.o = a.o || {})[l.ap] = (a.o[l.ap] || []).concat(l); }
}
const BELT = 2.6, GAP = .62;
// Which belt gets the next load: only belts set to carry it, "first" belts before the rest, "leftover" belts last. Belts of equal rank take turns by the size of their share
function push(c, port, type) {
  const L = c.o && c.o[port]; if (!L) return false; let b = null, lo = Infinity; for (const l of L) if (l.vt !== undefined) lo = Math.min(lo, l.vt); if (lo === Infinity) lo = 0;
  for (const l of L) { if (l.vt === undefined) l.vt = lo; const n = l.items.length; if (l.burst || (l.f && l.f !== type) || (n && l.items[n - 1].p < GAP)) continue; if (!b || (l.pr || 0) < (b.pr || 0) || ((l.pr || 0) === (b.pr || 0) && l.vt < b.vt)) b = l; }
  if (!b) return false; for (const l of L) if (l !== b && l.vt < b.vt) l.vt = b.vt; b.items.push({ t: type, p: 0 }); b.vt += 1 / (b.sh || 1); return true;
}
/* ---------- places that hold loads and let them out the way you ask ---------- */
const MODES = ['All the time', 'In batches', 'Only when I press'], stockN = c => Object.values(c.s.sk || {}).reduce((a, b) => a + b, 0);
const holdP = { mode: { ...pick('Send loads out', MODES, MODES[0]), hide: 1 }, keep: { ...num('Always keep', 0, 200, 5, 0, 'of each'), hide: 1 }, batch: { ...num('Loads in a batch', 1, 100, 1, 10, ''), hide: 1 }, every: { ...num('A batch every', .5, 24, .5, 2, 'hours'), hide: 1 }, what: { n: 'What to send', v: 'any', hide: 1 } };
function stockIn(c, t, cap) { if (stockN(c) >= cap) return false; inc(c.s.sk = c.s.sk || {}, t); return true; }
function stockOut(c, outs) { // called every tick
  const s = c.s, p = c.p, sk = s.sk = s.sk || {}, go = s.go = s.go || {}, T = Object.keys(sk); if (!T.length) return; if (p.mode === MODES[1] && !(S.t < (s.nx || 0))) { s.nx = S.t + p.every * 3600 / DAY; let n = p.batch; for (const t of T) if (n > 0 && (p.what === 'any' || p.what === t)) { const q = Math.min(n, Math.max(0, sk[t] - p.keep)); if (q > 0) { go[t] = Math.max(go[t] || 0, q); n -= q; } } }
  const auto = p.mode === MODES[0]; for (const o of outs) for (let i = 0; i < T.length; i++) { const t = T[(i + (s.ro || 0)) % T.length]; if (!(sk[t] > 0) || !(go[t] > 0 || (auto && sk[t] > p.keep)) || !push(c, o, t)) continue; inc(sk, t, -1); if (go[t] > 0) inc(go, t, -1); s.ro = (s.ro || 0) + 1; break; }
}
function sendStock(c, t, n) { const s = c.s, q = Math.min(n, (s.sk || {})[t] || 0); if (q > 0) (s.go = s.go || {})[t] = Math.min((s.sk[t] || 0), (s.go[t] || 0) + q); return q; }
function sellStock(c, t, n) { const s = c.s, q = Math.min(n, (s.sk || {})[t] || 0); for (let i = 0; i < q; i++) { inc(s.sk, t, -1); inc(s.inv = s.inv || {}, t); if (onSell) onSell(c, t); } if (s.go && s.go[t] > (s.sk[t] || 0)) s.go[t] = s.sk[t] || 0; return q; }
function itemsTick(dt) {
  for (const l of S.links) if (l.k === 'item' && l.items.length) {
    const I = l.items, b = byId(l.b), d = PARTS[b.t]; l.moved = false; let lim = l.cells;
    for (const it of I) { const n = Math.min(it.p + BELT * dt, lim); if (n > it.p + 1e-4) l.moved = true; it.p = n; lim = n - GAP; }
    if (I[0].p >= l.cells - .001 && !b.s.broken && d.take && d.take(b, I[0].t, l.bp)) { I.shift(); l.n = (l.n || 0) + 1; }
  }
}
const firstOut = (c, port) => { const st = c.s.st, seen = new Set(); for (let i = 0; i < st.length; i++) { if (seen.has(st[i])) continue; seen.add(st[i]); if (push(c, port, st[i])) { st.splice(i, 1); return; } } };
const list = o => Object.entries(o || {}).map(([k, n]) => Math.ceil(n) + ' ' + ITEMS[k].n.toLowerCase()).join(', ') || 'none';
// a machine: recipes, how fast it runs, and where the power comes from
function machine(recipes, rate, extra = {}) {
  const wants = new Set(recipes.flatMap(r => Object.keys(r.in)));
  return {
    init: c => { c.s.inv = {}; c.s.oq = {}; }, take(c, t) { if (!wants.has(t) || (c.s.inv[t] || 0) >= 8) return false; inc(c.s.inv, t); return true; },
    post(c, dt) {
      const s = c.s, r = clamp(rate(c), 0, 1.5); s.rate = r; if (extra.post) extra.post(c, dt);
      for (const t in s.oq) if (push(c, 'out', t)) { inc(s.oq, t, -1); break; }
      if (!s.job) { const full = Object.values(s.oq).reduce((a, b) => a + b, 0) >= 6; s.job = full ? null : recipes.find(q => Object.entries(q.in).every(([k, n]) => (s.inv[k] || 0) >= n)) || null; if (s.job) { for (const [k, n] of Object.entries(s.job.in)) inc(s.inv, k, -n); s.pr = 0; } }
      s.busy = !!s.job && r > .02; if (s.job) { s.pr += dt * r / s.job.t; if (s.pr >= 1) { for (const [k, n] of Object.entries(s.job.out)) inc(s.oq, k, n); s.made = (s.made || 0) + 1; s.job = null; } }
    },
    rd: c => [['Working', c.s.busy ? 'yes, at ' + pc(c.s.rate) + ' speed' : c.s.rate <= .02 ? 'needs power' : Object.keys(c.s.oq || {}).length > 0 ? 'output is blocked' : 'waiting for material'], ['Waiting inside', list(c.s.inv)], ['Ready to leave', list(c.s.oq)], ['Finished', c.s.made || 0]].concat(extra.rd ? extra.rd(c) : [])
  };
}
const vf = c => { const V = c.n.e.V; return V > 60 ? clamp(V / vclass(V) * 1.25 - .25, 0, 1.05) : 0; };
const eload = P => ({ build(c, A) { c.e.l = A.load(A.n.e); }, el(c) { const V = Math.max(c.n.e.V, 0), Vr = vclass(V); c.e.l.g = V > 60 ? P * (c.s.busy === false ? .08 : 1) / (Vr * Vr) : 1e-7; } });
const eUse = c => useP(c, c.e.l.g * c.n.e.V ** 2);
const digger = (per, kw) => ({ // pulls loads out of whatever lies underneath
  init: c => c.s.oq = {}, dig(c, dt, r) { const s = c.s, d = depAt(c.x + PARTS[c.t].w / 2); s.dep = d && d.t; for (const t in s.oq) if (push(c, 'out', t)) { inc(s.oq, t, -1); break; } const full = Object.values(s.oq).reduce((a, b) => a + b, 0) >= 4; s.rate = r; s.busy = !!d && !full && r > .02; if (s.busy) { s.pr = (s.pr || 0) + dt * r / per; if (s.pr >= 1) { s.pr = 0; inc(s.oq, d.t); s.made = (s.made || 0) + 1; } } },
  rd: c => [['Digging', c.s.dep ? ITEMS[c.s.dep].n.toLowerCase() : 'nothing here, move it over a coloured seam'], ['Speed', c.s.busy ? (c.s.rate * 60 / per).toFixed(1) + ' loads a minute' : c.s.dep && Object.keys(c.s.oq || {}).length ? 'output is blocked' : 'stopped'], ['Dug up', c.s.made || 0]].concat(kw ? [['Power taken', si(c.s.P || 0, 'W')]] : [])
});
const sig = (P, d) => { const s = signal(P, 170); return { ...s, ...d }; };
const BEAMS = digger(8), DRILL = digger(1.3, 1);

Object.assign(PARTS, {
  lumber: { n: 'Lumber camp', cat: 'Industry', era: 0, w: 5, h: 3, ports: [IT('out', 5, 2.4, 'r', 'out')], desc: 'Fells trees within 16 squares and sends the logs down a belt. Trees grow back, slowly.', init: c => c.s.oq = {},
    post(c, dt) { const s = c.s, m = c.x + 2.5, F = treeRange(m - 16, m + 16); for (const t in s.oq) if (push(c, 'out', t)) { inc(s.oq, t, -1); break; } s.busy = (s.oq.log || 0) < 4; if (!s.busy) return; s.pr = (s.pr || 0) + dt / 6; if (s.pr < 1) return; s.pr = 0; if (F) { let b = null; for (const t of F) if (Math.abs(t.x - m) < 16 && !(t.cut > S.t) && (!b || Math.abs(t.x - m) < Math.abs(b.x - m))) b = t; s.none = !b; if (!b) return; b.cut = S.t + 80; b.fell = S.t; } inc(s.oq, 'log'); s.made = (s.made || 0) + 1; }, rd: c => [['Logs cut', c.s.made || 0], ['State', c.s.none ? 'no grown trees nearby' : c.s.busy ? 'felling' : 'output is blocked']] },
  mine: { n: 'Mine shaft', cat: 'Industry', era: 0, w: 4, h: 5, ports: [IT('out', 4, 4.4, 'r', 'out'), SH('sh', 0, 1.2, 'l')], J: 400, desc: 'Must stand over a coloured seam. Miners dig by hand, or three times faster with a turning shaft to wind the cage.', ...BEAMS,
    tq(c, w) { return [-160 * w, 160, 400]; }, post(c, dt) { BEAMS.dig(c, dt, .8 + 2 * clamp((c.w || 0) / 4)); } },
  drill: { n: 'Electric drill', cat: 'Industry', era: 3, w: 4, h: 6, ports: [IT('out', 4, 5.2, 'r', 'out'), EL('e', 0, 5.2, 'l')], desc: 'Chews through rock six times faster than miners. Wants 300 kW at any voltage.', ...DRILL, ...eload(3e5), post(c, dt) { DRILL.dig(c, dt, vf(c)); eUse(c); } },
  kiln: { n: 'Charcoal kiln', cat: 'Industry', era: 0, w: 3, h: 3, ports: [IT('in', 0, 2.4, 'l', 'in'), IT('out', 3, 2.4, 'r', 'out')], desc: 'Bakes logs without air. Two loads of logs make one of charcoal, which burns far hotter.', ...machine([{ in: { log: 2 }, out: { charcoal: 1 }, t: 5 }], () => 1) },
  crusher: { n: 'Coal crusher', cat: 'Industry', era: 1, w: 4, h: 4, ports: [IT('in', 0, .6, 'l', 'in'), IT('out', 4, 3.4, 'r', 'out'), SH('sh', 0, 2.4, 'l'), EL('e', 3, 0, 'u')], J: 600, desc: 'Steel jaws break coal into powder that burns better. Turn it with a shaft, or feed it electricity.', ...machine([{ in: { coal: 1 }, out: { crush: 1 }, t: 1.2 }], c => Math.max(clamp((c.w || 0) / 4), vf(c)), { post: eUse }), ...eload(6e4), tq(c, w) { const k = c.s.busy ? 700 : 60; return [-k * w, k, 600]; } },
  press: { n: 'Briquette press', cat: 'Industry', era: 1, w: 4, h: 5, ports: [IT('in', 0, 2, 'l', 'in'), IT('out', 4, 4.4, 'r', 'out'), W('w', 0, 4.2, 'l')], desc: 'Squeezes crushed coal into briquettes with water pressure. Needs 6 bar to move at all and runs flat out at 12, so pipe it from the mountain lake or a pump.', ...machine([{ in: { crush: 2 }, out: { briq: 1 }, t: 2 }], c => clamp((bar(c.n.w) - 6) / 6 + .15 * (bar(c.n.w) > 6)), { rd: c => [['Ram pressure', bar(c.n.w).toFixed(1) + ' bar']] }), build(c, A) { c.e.m = spill(A, A.n.w, 'water'); }, pre(c) { c.e.m.K = c.s.busy ? 4e-4 : 2e-5; } },
  smelter: { n: 'Smelter', cat: 'Industry', era: 1, w: 5, h: 6, ports: [IT('in', 0, 1.6, 'l', 'in'), IT('out', 5, 5.2, 'r', 'out')], desc: 'Send ore and fuel down the same belt. It makes iron bars from iron ore, and copper wire from copper ore.', ...machine([{ in: { iron: 1 }, out: { steel: 1 }, t: 2.4 }, { in: { copper: 1 }, out: { wire: 1 }, t: 2.4 }], c => c.s.fu > 0 || c.s.inv.charcoal || c.s.inv.briq || c.s.inv.crush || c.s.inv.coal || c.s.inv.log ? 1 : 0, { rd: c => [['Fire', c.s.fu > 0 ? 'burning' : 'out, needs fuel']] }),
    take(c, t) { const g = ITEMS[t].gj; if (!g && t !== 'iron' && t !== 'copper') return false; if ((c.s.inv[t] || 0) >= (g ? 3 : 8)) return false; inc(c.s.inv, t); return true; } },
  silo: { n: 'Storage silo', cat: 'Industry', era: 1, w: 3, h: 6, ports: [IT('in', 0, .8, 'l', 'in'), IT('out', 3, 5.4, 'r', 'out')], desc: 'Holds 80 loads, first in, first out. Keeps a boiler lit when the mine stops.', init: c => c.s.st = [], take(c, t) { if (c.s.st.length >= 80) return false; c.s.st.push(t); return true; }, post(c) { firstOut(c, 'out'); }, rd: c => { const o = {}; c.s.st.forEach(t => inc(o, t)); return [['Holding', c.s.st.length + ' of 80'], ['Inside', list(o)]]; } },
  whouse: { n: 'Warehouse', cat: 'Industry', era: 0, w: 7, h: 4, ports: [IT('in', 0, 3.4, 'l', 'in'), IT('in2', 0, 1.6, 'l', 'in'), IT('out', 7, 3.4, 'r', 'out'), IT('out2', 7, 2.4, 'r', 'out'), IT('out3', 7, 1.4, 'r', 'out')], p: holdP, desc: 'Holds 400 loads of anything, sorted by kind. Send them out all the time, in batches, or when you press the button. Each belt that leaves can carry just one thing.', init: c => { c.s.sk = {}; c.s.go = {}; }, take: (c, t) => stockIn(c, t, 400), post(c) { stockOut(c, ['out', 'out2', 'out3']); }, rd: c => [['Holding', stockN(c) + ' of 400'], ['Waiting to leave', list(c.s.go)]] },
  ijoint: { n: 'Belt junction', cat: 'Industry', era: 0, w: 1, h: 1, tiny: true, ports: [{ n: 'a', k: 'item', x: .5, y: .5, d: '*' }], desc: 'Merges belts, or splits one belt between several. Choose what each belt carries and which one fills first.', init: c => c.s.st = [], take(c, t) { if (c.s.st.length > 1) return false; c.s.st.push(t); return true; }, post(c) { firstOut(c, 'a'); }, rd: () => [] },
  depot: { n: 'Trading post', cat: 'Industry', era: 0, w: 5, h: 3, ports: [IT('in', 0, 2.4, 'l', 'in'), IT('out', 5, 2.4, 'r', 'out')], p: { sell: { ...tog('Sell everything as it arrives', true), hide: 1 }, ...holdP }, desc: 'Buys anything that arrives by belt. Or switch selling off, and it keeps up to 200 loads for you to sell or send on later.', init: c => { c.s.inv = {}; c.s.sk = {}; c.s.go = {}; }, take(c, t) { if (!c.p.sell) return stockIn(c, t, 200); inc(c.s.inv, t); c.s.sold = S.t; if (onSell) onSell(c, t); return true; }, post(c) { stockOut(c, ['out']); }, rd: c => (c.p.sell && !stockN(c) ? [] : [['Holding', stockN(c) + ' of 200'], ['Waiting to leave', list(c.s.go)]]).concat(Object.entries(c.s.inv || {}).map(([k, n]) => ['Sold: ' + ITEMS[k].n.toLowerCase(), n + ' loads'])).concat(Object.keys(c.s.inv || {}).length ? [] : [['Sold so far', 'nothing yet']]) },
  chipfab: { n: 'Chip factory', cat: 'Industry', era: 5, w: 8, h: 4, big: true, ports: [IT('in', 0, 2.8, 'l', 'in'), IT('out', 8, 3.2, 'r', 'out'), EL('e', 6.5, 0, 'u', 'ac')], desc: 'Two loads of quartz sand and one of copper wire become microchips. Needs 3 MW of steady power.', ...machine([{ in: { sand: 2, wire: 1 }, out: { chip: 1 }, t: 4 }], vf, { post: eUse }), ...eload(3e6) },
  phonefab: { n: 'Phone factory', cat: 'Industry', era: 6, w: 9, h: 5, big: true, ports: [IT('in', 0, 3.8, 'l', 'in'), IT('out', 9, 4.2, 'r', 'out'), EL('e', 7.5, 0, 'u', 'ac')], desc: 'Chips, iron bars and copper wire go in, a thousand phones at a time come out. In the campaign it builds your own design.', ...machine([{ in: { chip: 1, steel: 1, wire: 1 }, out: { phone: 1 }, t: 5 }], vf, { post: eUse }), ...eload(4e6) },
  rod: { n: 'Lightning rod', cat: 'Grid', era: 1, w: 1, h: 10, ports: [], desc: 'Benjamin Franklin’s idea from 1752. Lightning within 16 squares takes the rod instead of your pylons.', rd: c => [['Strikes caught', c.s.hits || 0]] },
  exch: { n: 'Telephone exchange', cat: 'Signals', era: 4, w: 5, h: 4, ports: [EL('e', 0, 3.2, 'l'), DT('d', 5, 1.6, 'r'), DT('d2', 0, 1.2, 'l')], desc: 'Connects calls. In the campaign, towns and 1G and 2G towers need a cable to one.', ...sig(20000), data: { name: 'exchange', ex: true, term: true } },
  leodish: { n: 'Low-orbit dish', cat: 'Signals', era: 7, w: 2, h: 2, ports: [EL('e', 0, 1.6, 'l'), DT('d', 2, 1.6, 'r')], desc: 'Tracks satellites 550 km up, sixty times nearer than the old kind, so replies come back in 25 to 60 ms. Each one covers a circle about 1,900 km wide and races past in minutes, so you need at least 240 in orbit.', ...sig(300), data: { name: 'leo', leo: true, term: true } },
  pad: { n: 'Rocket pad', cat: 'Company', era: 7, w: 8, h: 4, big: true, ports: [EL('e', 0, 3, 'l', 'ac')], desc: 'Each launch puts 60 internet satellites into low orbit.', ...eload(4e6), post(c) { eUse(c); c.s.on = vf(c) > .7; }, rd: c => [['Pad power', c.s.on ? 'ready' : 'needs 4 MW'], ['Satellites in orbit', S.leo]] },
  lab: { n: 'Research lab', cat: 'Company', era: 0, w: 4, h: 4, ports: [EL('e', 0, 3.2, 'l')], desc: 'Works out new inventions. Electric light and instruments make it run 2.5 times faster.', build(c, A) { c.e.l = A.load(A.n.e); }, el(c) { c.e.l.g = 5000 / (230 * 230); }, post(c) { const v = c.n.e.V; useP(c, c.e.l.g * v * v); c.s.on = v > 90; c.s.br = c.s.on ? .9 : .35; if (v > 700) breakPart(c, 'The lab was wired to ' + si(v, 'V') + '. It wants 230 V.'); }, rd: c => [['Speed', c.s.on ? '2.5×, powered' : '1×, no electricity'], ['Supply', si(c.n.e.V, 'V')]] },
  hq: { n: 'Headquarters', cat: 'Company', era: 3, w: 7, h: 5, big: true, ports: [EL('e', 0, 4.2, 'l')], desc: 'The home of your companies. Each floor you add makes research faster and every deal worth more.', ...eload(4e4), post(c) { eUse(c); c.s.on = c.n.e.V > 60; c.s.br = c.s.on ? 1 : .2; }, rd: c => [['Lights', c.s.on ? 'on' : 'no power']] },
  fusion: { n: 'Fusion reactor', cat: 'Steam', era: 7, w: 10, h: 9, big: true, ports: [W('feed', 0, 7.4, 'l'), ST('out', 10, 2, 'r')], p: { set: num('Steam pressure', 40, 80, 5, 70, 'bar'), fire: num('Plasma', 0, 100, 1, 100, '%') }, desc: 'Squeezes hydrogen until it fuses, as the Sun does. Nobody has built a power station like this yet, so this one is a guess.', ...boilerCore(9e8, 9e4, 0, 130, 0, 1) }
});
{ const f = PARTS.smelter.post; PARTS.smelter.post = (c, dt) => { const s = c.s; s.fu = Math.max(0, (s.fu || 0) - (s.job ? dt * 11 : 0)); if (s.fu <= 0 && (s.job || s.inv.iron || s.inv.copper)) for (const k of ['charcoal', 'coal', 'crush', 'briq', 'log']) if (s.inv[k]) { inc(s.inv, k, -1); s.fu = ITEMS[k].gj; break; } f(c, dt); }; }
for (const k of ['boiler', 'hboiler']) PARTS[k].take = (c, t) => { const j = ITEMS[t].gj, cap = k === 'boiler' ? 400 : 2400; if (!j || (c.s.fu || 0) > cap) return false; c.s.fu = (c.s.fu || 0) + j; return true; };
for (const k in PARTS) { const d = PARTS[k]; d.id = k; d.p = d.p || {}; }
