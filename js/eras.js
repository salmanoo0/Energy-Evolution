// The story: eight eras, each with goals to hit and a working example to load.
'use strict';
const any = (t, f) => S.comps.some(c => (Array.isArray(t) ? t.includes(c.t) : c.t === t) && !c.s.broken && (!f || f(c)));
const cnt = (t, f) => S.comps.filter(c => (Array.isArray(t) ? t.includes(c.t) : c.t === t) && !c.s.broken && (!f || f(c))).length;
// blueprint helpers: at() stands a part on the ground, L() links "a.port" to "b.port"
function kit() {
  const o = {
    at: (t, x, p, f, up = 0) => addComp(t, x, Math.round((ground(x + PARTS[t].w / 2) - PARTS[t].h - up) * 2) / 2, p, f),
    xy: (t, x, y, p, f) => addComp(t, x, y, p, f),
    L: (a, ap, b, bp, q) => { const l = addLink(a, ap, b, bp, q); if (!l) console.warn('link failed', a.t, ap, b.t, bp); return l; },
    chain: (list, q) => { for (let i = 1; i < list.length; i++) o.L(list[i - 1][0], list[i - 1][2] || list[i - 1][1], list[i][0], list[i][1], q); },
    // intake in the mountain lake, a tunnel through the rim and a pipe down the slope
    lake: dia => { const a = addComp('wend', 40, -33), b = addComp('wjoint', 60.5, -27), c = addComp('wjoint', 83, -11); o.L(a, 'a', b, 'a', { dia }); o.L(b, 'a', c, 'a', { dia }); return c; }
  }; return o;
}
const ERAS = [
  { id: 'water-and-wind', name: 'Water and wind', when: 'Before 1700', col: '#23779f', cam: [88, -30, 134, -2], hour: 9,
    text: ['For most of history, work meant muscle: people, oxen, horses. Then someone put a paddle in a river and let the river do it.',
      'Roman writers describe geared watermills about 2,000 years ago. By the 800s, millers in Persia were grinding grain with wind. The physics has not changed since: falling water and moving air carry energy, and a wheel takes some of it.'],
    facts: [['3rd century BC', 'Archimedes’ name is tied to the water-lifting screw'], ['1st century BC', 'Vitruvius writes down how a geared watermill works'], ['800s', 'Windmills grind grain in Persia'], ['1086', 'England’s Domesday Book counts thousands of watermills']],
    goals: [['Turn a waterwheel', () => any('wheel', c => c.w > .3)], ['Grind 100 kg of flour', () => any('millstone', c => c.s.kg > 100)], ['Catch the wind with a windmill', () => any('windmill', c => c.w > .5)], ['Run a fountain over 15 m using only height', () => any('fountain', c => c.s.jet > 15) && !any(['epump', 'spump'])]],
    make({ at, xy, L, lake }) {
      const wh = xy('wheel', 90, -10), g = at('gear', 101, { ratio: 10 }), m = at('millstone', 105);
      L(wh, 'sh', g, 'a'); L(g, 'b', m, 'sh');
      const w = at('windmill', 110), g2 = at('gear', 116, { ratio: 5 }), m2 = at('millstone', 120); L(w, 'sh', g2, 'a'); L(g2, 'b', m2, 'sh');
      const lk = lake(.4), u = xy('wjoint', 85.5, -3), v = xy('wjoint', 101, -3), q = xy('wjoint', 126.5, -4.5), t = at('wtank', 125, 0, 0, 6), f = at('fountain', 131); t.s.lv = .8; L(lk, 'a', u, 'a', { dia: .4 }); L(u, 'a', v, 'a', { dia: .4 }); L(v, 'a', q, 'a', { dia: .4 }); L(q, 'a', t, 'a', { dia: .4 }); L(t, 'a', f, 'a', { dia: .5 });
    } },
  { id: 'steam', name: 'Steam', when: '1712 to 1880', col: '#7b5a48', cam: [93, -25, 143, -2], hour: 11,
    text: ['Rivers only flow where they flow. Coal could be carried anywhere. In 1712 Thomas Newcomen’s engine started pumping water out of a coal mine, and factories no longer had to sit beside a stream.',
      'Boiling water swells to about 1,600 times its size. Trap it and it pushes, hard. James Watt’s separate condenser cut the coal needed by well over half. Pressure is also dangerous: early boilers burst often, which is why the safety valve matters.'],
    facts: [['1712', 'Newcomen’s engine drains a mine'], ['1769', 'Watt patents the separate condenser'], ['1807', 'Gas lamps are shown off on Pall Mall, London'], ['1804', 'Trevithick puts a steam engine on rails']],
    goals: [['Raise steam to 5 bar', () => any('boiler', c => (c.s.Pd - ATM) / 1e5 > 5)], ['Run a steam engine at 75 rpm', () => any('sengine', c => Math.abs(c.w - 7.854) < .5)], ['Pump water with steam power', () => any('spump', c => c.e.m && c.e.m.q > .01)], ['Fit a safety valve', () => any('safety', c => S.linked && S.linked.has(c.id + '.a'))], ['Light three gas lamps', () => cnt('gaslamp', c => c.s.lit > .5) >= 3]],
    make({ at, xy, L }) {
      const wi = xy('wend', 94, -5.5), p = xy('spump', 96, -8, { bar: 12, q: .1 }), e = at('sengine', 101, {}, 1), b = at('boiler', 111), sj = xy('sjoint', 110, -13.5);
      L(wi, 'a', p, 'in', { dia: .4 }); L(e, 'sh', p, 'sh'); L(b, 'out', sj, 'a', { dia: .3 }); L(sj, 'a', e, 'in', { dia: .3 });
      const sv = xy('safety', 113, -16.5, { set: 10 }), sg = xy('sgauge', 116, -15.5, { full: 16 }), wj = xy('wjoint', 109, -7), v = at('wvalve', 117, { open: 3 }), t = at('wtank', 121, 0, 0, 5), f = at('faucet', 126);
      L(b, 'out', sv, 'a', { dia: .2 }); L(b, 'out', sg, 'a', { dia: .2 }); L(p, 'out', wj, 'a', { dia: .3 }); L(wj, 'a', b, 'feed', { dia: .2 }); L(wj, 'a', v, 'a', { dia: .3 }); L(v, 'b', t, 'a', { dia: .3 }); L(t, 'a', f, 'a', { dia: .2 });
      const w = at('gwell', 130), gv = at('gvalve', 134, { open: 30 }), l = [137, 139.5, 142].map(x => at('gaslamp', x)); L(w, 'out', gv, 'a', { dia: .2 }); L(gv, 'b', l[0], 'a', { dia: .15 }); L(l[0], 'a', l[1], 'a', { dia: .15 }); L(l[1], 'a', l[2], 'a', { dia: .15 });
    } },
  { id: 'first-sparks', name: 'First sparks', when: '1800 to 1882', col: '#a55a1f', cam: [101, -24, 151, -3], hour: 19.4,
    text: ['Alessandro Volta stacked zinc, copper and salty cardboard in 1800 and got the first steady electric current. Thirty years later Michael Faraday found the other way: move a magnet near a wire. Every power station since is a bigger version of that trick.',
      'The first big use was not light but messages. A telegraph needs only a trickle of current. Lighting needs real power, and in 1882 Edison’s Pearl Street station in New York sold it: steam engines, dynamos and 110 V direct current.'],
    facts: [['1800', 'Volta’s pile makes the first steady current'], ['1831', 'Faraday discovers induction'], ['1844', 'Morse sends a telegram from Washington to Baltimore'], ['1882', 'Pearl Street station starts selling light']],
    goals: [['Light an Edison lamp', () => any('lamp', c => c.s.br > .5)], ['Light six at once from one dynamo', () => any('dynamo', c => c.s.P > 400) && cnt('lamp', c => c.s.br > .5) >= 6], ['Power a telegraph with a voltaic pile', () => any('telegraph', c => c.s.on && c.n.e.isl.nodes.some(n => n.c.t === 'pile'))], ['Join two telegraph offices', () => cnt('telegraph', c => c.s.net && c.s.net.terms) >= 2]],
    make({ at, xy, L, lake }) {
      const lk = lake(.2), b = at('boiler', 103), e = at('sengine', 110), g = at('gear', 118, { ratio: 10 }), d = at('dynamo', 121), sv = xy('safety', 104, -16.5, { set: 10 });
      L(lk, 'a', b, 'feed', { dia: .15 }); L(b, 'out', e, 'in', { dia: .3 }); L(b, 'out', sv, 'a', { dia: .2 }); L(e, 'sh', g, 'a'); L(g, 'b', d, 'sh');
      const sw = xy('sw', 123, -14, { amp: 100 }), M = xy('meter', 126.5, -14); L(d, 'e', sw, 'a', { heavy: true }); L(sw, 'b', M, 'a'); let pr = [M, 'b'];
      for (let i = 0; i < 6; i++) { const l = xy('lamp', 131 + i * 2.5, -13); L(pr[0], pr[1], l, 'e'); pr = [l, 'e']; }
      const p1 = at('pile', 128, { cells: 60 }), t1 = at('telegraph', 130), p2 = at('pile', 144, { cells: 60 }), t2 = at('telegraph', 146, {}, 0); L(p1, 'e', t1, 'e'); L(p2, 'e', t2, 'e'); L(t1, 'd', t2, 'd');
    } },
  { id: 'the-grid', name: 'The grid', when: '1884 to 1930', col: '#c2452f', cam: [95, -27, 157, -1], hour: 17.8,
    text: ['Direct current at 110 V fades within a couple of kilometres. The fix was alternating current, because a transformer can change its voltage. Push the same power at ten times the voltage and the wires waste a hundred times less.',
      'In 1896 Niagara Falls lit Buffalo, 35 km away. Once every generator on a network had to spin in step, frequency became its pulse: it sags when people use more than is made, and climbs when they use less.'],
    facts: [['1884', 'Parsons builds a practical steam turbine'], ['1885', 'The modern transformer arrives in Budapest'], ['1888', 'Tesla’s induction motor patents'], ['1896', 'Niagara Falls powers Buffalo']],
    goals: [['Make 10 MW from falling water', () => any('balt', c => c.s.P > 1e7 && c.grp && c.grp.parts.some(p => p[0].t === 'hturb'))], ['Hold 50 Hz to within 0.5', () => any(['balt', 'alt'], c => c.s.P > 1e4 && Math.abs(c.s.f - 50) < .5)], ['Send power at 132 kV', () => S.links.some(l => l.k === 'elec' && l.long && l.e && l.e.a.V > 1e5 && Math.abs(l.q) > 10)], ['Keep a town properly lit', () => any('town', c => c.s.ok)], ['Give the town running water', () => any('town', c => c.s.wet)]],
    make({ at, xy, L, lake }) {
      const lk = lake(3), t = at('hturb', 102), of = xy('wend', 96, -5.5), a = at('balt', 107), up = at('trafo', 114), p1 = at('pylon', 119), p2 = at('pylon', 131), dn = at('trafo', 136, {}, 1), M = xy('meter', 139.5, -14), tw = at('town', 143, { k: 40 });
      L(lk, 'a', t, 'in', { dia: 3 }); L(t, 'out', of, 'a', { dia: 3 }); L(t, 'sh', a, 'sh'); L(a, 'e', up, 'a'); L(up, 'b', p1, 'e'); L(p1, 'e', p2, 'e'); L(p2, 'e', dn, 'b'); L(dn, 'a', M, 'a', { heavy: true }); L(M, 'b', tw, 'e', { heavy: true });
      const wi = xy('wend', 91, -5.5), pu = xy('epump', 92.5, -7.4, { bar: 6, q: .3 }), wj = xy('wjoint', 101, -6), wj2 = xy('wjoint', 141, -6); L(wi, 'a', pu, 'in', { dia: .6 }); L(pu, 'out', wj, 'a', { dia: .6 }); L(wj, 'a', wj2, 'a', { dia: .6 }); L(wj2, 'a', tw, 'w', { dia: .6 });
      const bj = xy('ejoint', 101, -13.5); L(a, 'e', bj, 'a'); L(bj, 'a', pu, 'e');
      const lt = at('trafo', 125.5, { r: '230 V to 11 kV' }), s1 = at('street', 124), s2 = at('street', 129.5); const bj2 = xy('ejoint', 112, -14); L(a, 'e', bj2, 'a'); L(bj2, 'a', lt, 'b', { heavy: true }); L(lt, 'a', s1, 'e'); L(s1, 'e', s2, 'e');
    } },
  { id: 'across-the-sea', name: 'Across the water', when: '1858 to 1960', col: '#256d6a', cam: [164, -34, 326, 24], hour: 20.6,
    text: ['In 1858 a copper cable across the Atlantic carried messages for about three weeks, then died. The one laid in 1866 lasted. News that had taken ten days by ship took minutes.',
      'Then the wire itself went away. In 1901 Marconi reported hearing three dots of Morse from Cornwall in Newfoundland, beyond the horizon. It worked because low radio frequencies bounce off a charged layer high in the air, and they do it best after dark.'],
    facts: [['1858', 'First Atlantic telegraph cable, which failed in weeks'], ['1866', 'The first lasting one'], ['1901', 'Marconi’s signal crosses the Atlantic'], ['1956', 'TAT-1 carries phone calls under the ocean']],
    goals: [['Lay a telegraph cable to the island', () => S.links.some(l => l.k === 'data' && l.sea && l.live && l.old)], ['Send a telegram across it', () => S.sentSea], ['Put a radio station on the air', () => any('radio', c => c.s.on)], ['Hear it on the island', () => any('rset', c => c.x > 290 && c.s.rx && c.s.rx.bars && c.s.rx.t.x < 210)]],
    make({ at, xy, L }) {
      const d = at('diesel', 166), t = at('telegraph', 172), r = at('radio', 178, { mhz: 6, kw: 50 }), d2 = at('diesel', 307), t2 = at('telegraph', 304, {}, 1), rs = at('rset', 314), sl = at('street', 317), sl2 = at('street', 170, {}, 1);
      L(d, 'e', t, 'e'); L(d, 'e', r, 'e', { heavy: true }); L(d, 'e', sl2, 'e'); L(t, 'd', t2, 'd'); L(d2, 'e', t2, 'e'); L(d2, 'e', sl, 'e');
    } },
  { id: 'atoms-and-jets', name: 'Atoms and jets', when: '1939 to 1980', col: '#5b6b2e', cam: [135, -27, 192, 0], hour: 6.9,
    text: ['One kilogram of uranium fuel gives the heat of tens of thousands of kilograms of coal. Yet a nuclear plant is still a kettle: it boils water, and steam spins a turbine. Two thirds of the heat goes up the cooling tower, because physics sets a ceiling on how much heat can become work.',
      'The gas turbine is a jet engine on a concrete floor. It can go from cold to full power in minutes, so it covers the evening peak while nuclear hums along underneath.'],
    facts: [['1939', 'A gas turbine makes public power in Neuchâtel'], ['1954', 'Obninsk, first reactor on a public grid'], ['1962', 'Telstar relays live television'], ['1966', 'La Rance begins making power from tides']],
    goals: [['Make 50 MW from a reactor', () => any('reactor') && any('sturb', c => c.s.P > 5e7)], ['Pull a vacuum under 0.1 bar', () => any('condenser', c => c.s.P < 1e4 && c.e.s && c.e.s.q > 5)], ['Run a gas turbine', () => any('gturb', c => c.s.P > 2e6)], ['Make 100 MW in all', () => S.rep.gen > 1e8], ['Link two satellite dishes', () => COM.sats && COM.sats.length > 1]],
    make({ at, xy, L }) {
      const r = at('reactor', 139), t = at('sturb', 151, {}, 0, 4), c = xy('condenser', 152.5, -11), a = at('balt', 158, {}, 0, 4), ct = at('ctower', 168);
      L(r, 'out', t, 'in', { dia: 1.4 }); L(t, 'ex', c, 'in', { dia: 5 }); L(t, 'sh', a, 'sh');
      const cp = xy('epump', 178, -10, { bar: 4, q: 10 }), j1 = xy('wjoint', 182, -5), j2 = xy('wjoint', 150, -5); L(c, 'cout', ct, 'in', { dia: 2 }); L(ct, 'out', cp, 'in', { dia: 2 }); L(cp, 'out', j1, 'a', { dia: 2 }); L(j1, 'a', j2, 'a', { dia: 2 }); L(j2, 'a', c, 'cin', { dia: 2 });
      const fp = xy('epump', 147, -5, { bar: 95, q: .5 }, 1), fj = xy('wjoint', 137, -6.5); L(c, 'cw', fp, 'in', { dia: .6 }); L(fp, 'out', fj, 'a', { dia: .4 }); L(fj, 'a', r, 'feed', { dia: .4 });
      const bus = xy('ejoint', 164, -18); L(a, 'e', bus, 'a'); L(bus, 'a', cp, 'e', { heavy: true }); L(a, 'e', fp, 'e', { heavy: true });
      const up = at('trafo', 163), p1 = at('pylon', 183); L(bus, 'a', up, 'a'); L(up, 'b', p1, 'e'); const p2 = at('pylon', 127), dn = at('trafo', 121, {}, 1); const pm = xy('pylon', 146, -26); L(up, 'b', pm, 'e'); L(pm, 'e', p2, 'e'); L(p2, 'e', dn, 'b'); const tw = at('town', 106, { k: 100 }, 1); L(dn, 'a', tw, 'e', { heavy: true });
    } },
  { id: 'going-mobile', name: 'Going mobile', when: '1979 to 2010s', col: '#8a3b74', cam: [100, -30, 182, 4], hour: 21.3,
    text: ['A cell network is an answer to scarcity. There is only so much radio spectrum, so a city is cut into cells and each frequency is used again a few cells away. Put two neighbours on the same frequency and they shout over each other. Try it.',
      'Your phone’s signal travels only a few kilometres by radio. After that it is light in glass. Well over 95% of data between continents goes through undersea fibre, not satellites, with a repeater every 100 km or so to brighten it.'],
    facts: [['1979', 'Tokyo gets the first commercial cell network'], ['1988', 'TAT-8, first fibre cable across the Atlantic'], ['1991', 'The first GSM call is made in Finland'], ['2019', '5G networks open to the public']],
    goals: [['Give a phone a signal', () => any('phone', c => c.s.rx && c.s.rx.bars)], ['Get a phone online', () => any('phone', c => c.s.net && c.s.net.dc)], ['Reach 100 Mbit/s on a phone', () => any('phone', c => c.s.rx && c.s.rx.mbps > 100)], ['Run two towers with no interference', () => cnt('cell', c => c.s.on) >= 2 && any('phone') && !any('phone', c => c.s.rx && c.s.rx.jam)], ['Connect the island by fibre', () => { const d = S.comps.find(c => c.t === 'dcenter' && c.s.on && c.s.net); return d && [...reach(d).keys()].some(c => c.x > 290) && S.links.some(l => l.sea && l.live && !l.old); }]],
    make({ at, xy, L }) {
      const w = at('gwell', 102), g = at('gturb', 107), a = at('balt', 116), bus = xy('ejoint', 122.5, -14); L(w, 'out', g, 'gas', { dia: .6 }); L(g, 'sh', a, 'sh'); L(a, 'e', bus, 'a');
      const dc = at('dcenter', 125, { mw: 10 }), tr = at('trafo', 135, { r: '230 V to 11 kV' }, 1); L(bus, 'a', dc, 'e', { heavy: true }); L(bus, 'a', tr, 'b', { heavy: true });
      const c1 = at('cell', 142, { mhz: 900, gen: '4G' }), c2 = at('cell', 166, { mhz: 3500, gen: '5G' }), ph = [139, 147, 154, 160, 171].map(x => at('phone', x)), ls = at('land', 180), tr2 = at('trafo', 174, { r: '230 V to 11 kV' }); L(tr, 'a', c1, 'e'); L(bus, 'a', tr2, 'b', { heavy: true }); L(tr2, 'a', c2, 'e'); L(tr2, 'a', ls, 'e', { heavy: true });
      const j = xy('djoint', 137, -7); L(dc, 'd', j, 'a'); L(j, 'a', c1, 'd'); L(c1, 'd', c2, 'd'); L(c2, 'd', ls, 'd2'); let pr = [ls, 'd'];
      const l2 = at('land', 303), d2 = at('diesel', 309), c3 = at('cell', 316, { mhz: 900 }), p3 = at('phone', 321); L(pr[0], pr[1], l2, 'd2'); L(d2, 'e', l2, 'e'); L(d2, 'e', c3, 'e', { heavy: true }); L(l2, 'd', c3, 'd');
    } },
  { id: 'sun-wind-and-storage', name: 'Sun, wind and storage', when: '1954 to today', col: '#a86c08', cam: [100, -34, 172, 0], hour: 12.5,
    text: ['In 1954 Bell Labs showed a silicon cell that turned about 6% of sunlight straight into electricity. No steam, no spinning. Wind, the oldest source of all, came back with carbon-fibre blades longer than a football pitch.',
      'The hard part is time. Sun peaks at noon, people peak at eight in the evening. So the grid now needs somewhere to put energy: batteries, or water pumped back uphill. Run the 24-hour test and see whether yours makes it to morning.'],
    facts: [['1904', 'Larderello, Italy lights lamps from geothermal steam'], ['1954', 'Bell Labs’ silicon solar cell'], ['1991', 'Vindeby, Denmark, first offshore wind farm'], ['2017', 'A 100 MW battery opens in South Australia']],
    goals: [['Make 10 MW from sunlight', () => S.comps.filter(c => c.t === 'solar').reduce((s, c) => s + (c.s.P || 0), 0) > 1e7], ['Power a town with wind', () => any('wturb', c => c.s.P > 1e5) && any('town', c => c.s.ok)], ['Run a town at night with no fuel', () => sunG() < .01 && any('town', c => c.s.ok) && S.rep.co2 < .5 && !any('reactor', c => c.s.Q > 1e6)], ['Pass the 24-hour test with 95% served and under 50 g of CO₂ for each kWh', () => S.best && S.best.served >= .95 && S.best.g < 50]],
    make({ at, xy, L }) {
      const s1 = at('solar', 102, { mw: 30 }), s2 = at('solar', 111, { mw: 30 }), b = at('battery', 121, { mwh: 200 }), dcb = xy('ejoint', 118, -12.5), iv = at('inv', 129, { mw: 30 }), bus = xy('ejoint', 133, -14); b.s.q = .6;
      L(s1, 'e', dcb, 'a'); L(s2, 'e', dcb, 'a'); L(b, 'e', iv, 'd'); L(dcb, 'a', b, 'e'); L(iv, 'a', bus, 'a');
      const w1 = at('wturb', 151, { mw: 5 }), w2 = at('wturb', 162, { mw: 5 }), M = xy('meter', 134.5, -13.5), tw = at('town', 137, { k: 20 }); L(w1, 'e', bus, 'a'); L(w2, 'e', bus, 'a'); L(bus, 'a', M, 'a', { heavy: true }); L(M, 'b', tw, 'e', { heavy: true });
    } }
];
function loadEra(i) { setWorld(0, 1); S.sky = []; S.lun = 90; S.marks = []; S.comps = []; S.links = []; S.map = new Map(); S.nextId = 1; S.tot = { co2: 0, gen: 0, used: 0, loss: 0, heat: 0 }; ERAS[i].make(kit()); S.hour = ERAS[i].hour; S.dirty = true; COM.pk = []; }
