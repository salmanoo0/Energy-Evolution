// The campaign: you own the companies. Towns grow when you serve them and pay you for it.
'use strict';
const usd = v => { const a = Math.abs(v), s = v < 0 ? '−$' : '$'; return a >= 1e9 ? s + (a / 1e9).toFixed(2) + 'B' : a >= 1e6 ? s + (a / 1e6).toFixed(a >= 1e8 ? 0 : 2) + 'M' : a >= 1e4 ? s + (a / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'k' : s + Math.round(a).toLocaleString('en'); };
const COST = { wend: 10, wjoint: 5, wvalve: 20, wgauge: 20, faucet: 30, fountain: 120, wtank: 250, screw: 200, spump: 600, epump: 4000, dam: 6e5, wheel: 200, windmill: 450, gear: 60, flywheel: 400, millstone: 80, hammer: 160, sengine: 2500, hturb: 12e4, sturb: 2e5, gturb: 8e5, motor: 3000, boiler: 2500, hboiler: 3e5, reactor: 6e6, geo: 3e6, condenser: 5e4, ctower: 9e5, svalve: 80, safety: 200, whistle: 80, sjoint: 20, sgauge: 60, gwell: 3500, gvalve: 100, gtank: 2000, gaslamp: 150, gjoint: 20, ggauge: 60, pile: 200, dynamo: 4000, alt: 8000, balt: 15e4, diesel: 3e4, solar: 2e6, wturb: 2.5e6, tidal: 3e6, ejoint: 20, pylon: 2500, sw: 300, trafo: 7000, battery: 4e6, inv: 1.5e6, rect: 4e5, meter: 150, lamp: 50, street: 300, tesla: 1e4, works: 1.5e6, telegraph: 2000, radio: 12e4, rset: 500, cell: 25e4, phone: 200, land: 5e4, amp: 4e4, dcenter: 5e6, sat: 5e5, djoint: 30, lumber: 150, whouse: 250, mine: 600, drill: 3e4, kiln: 250, crusher: 1500, press: 3000, smelter: 1500, silo: 400, depot: 100, chipfab: 3e6, phonefab: 5e6, ijoint: 5, rod: 600, lab: 150, hq: 2e4, exch: 8e4, pad: 3e7, leodish: 1e5, fusion: 8e7 };
const LCOST = { water: 5, steam: 10, gas: 10, shaft: 5, elec: 8, data: 15, item: 4 };
const TOWNS = [['Rivertown', 146, .2], ['Port Haven', 176, .16], ['Palm Island', 316, .12], ['Eastbank', 452, .16]];
const ARPU = [3, 5, 10, 18, 30];

/* ---------- inventions ---------- */
const T_ = (id, age, n, cost, work, req, un, txt, fx) => ({ id, age, n, cost, work, req, un, txt, fx });
const START = ['freight', 'wend', 'wjoint', 'wheel', 'gear', 'millstone', 'lab', 'lumber', 'depot', 'whouse', 'ijoint'];
const TECH = [
  T_('plumb', 0, 'Aqueducts and taps', 300, 20, [], ['faucet', 'fountain', 'wtank', 'wvalve'], 'Rome moved water by slope alone. Height is free pressure.'),
  T_('sail', 0, 'Windmill', 500, 25, [], ['windmill', 'screw'], 'Power anywhere the wind blows, river or not.'),
  T_('forge', 0, 'Trip hammer', 400, 20, [], ['hammer'], 'A cam, a beam and a heavy head. Towns buy the tools it makes.'),
  T_('kiln', 0, 'Charcoal', 500, 25, [], ['kiln'], 'Wood baked without air burns hot enough to melt metal.'),
  T_('farm', 0, 'Farming', 350, 20, [], ['farm'], 'Grain from your own fields. Cities eat a lot.'),
  T_('mine', 0, 'Mining', 900, 30, [], ['mine'], 'Coal, iron and copper lie under your plains in coloured seams.'),
  T_('smelt', 1, 'Smelting', 2500, 35, ['mine', 'kiln'], ['smelter', 'silo'], 'Iron bars and copper wire. Everything later is made of them.'),
  T_('steam', 1, 'Steam engine', 4000, 45, ['mine'], ['boiler', 'sengine', 'sjoint', 'spump', 'flywheel'], 'Coal becomes motion. Newcomen did it in 1712.'),
  T_('glass', 1, 'Glassworks', 3000, 35, ['mine', 'kiln'], ['glass'], 'Sand and a very hot fire. Windows, bottles and lenses.'),
  T_('food', 1, 'Food factory', 5000, 40, ['farm', 'steam'], ['foodfab'], 'Canned food keeps for years, so a city can grow far from its fields.'),
  T_('safe', 1, 'Safety valve', 1500, 25, ['steam'], ['safety', 'sgauge', 'wgauge', 'svalve', 'whistle'], 'Know your pressure, and have a way out for it.'),
  T_('crush', 1, 'Coal crusher', 3000, 35, ['steam'], ['crusher'], 'Powder burns faster than lumps.'),
  T_('press', 1, 'Hydraulic press', 5000, 40, ['crush'], ['press'], 'Joseph Bramah’s 1795 press: a little water pressure, an enormous squeeze.'),
  T_('gas', 1, 'Gas light', 6000, 40, ['steam'], ['gwell', 'gvalve', 'gjoint', 'ggauge', 'gaslamp', 'gtank'], 'Streets that stay open after sunset.'),
  T_('rod', 1, 'Lightning rod', 2000, 25, ['smelt'], ['rod'], 'Franklin, 1752. Storms are coming, so get this early.'),
  T_('pile', 2, 'Voltaic pile', 6000, 40, ['smelt'], ['pile', 'ejoint', 'meter'], 'The first steady current. Weak, but steady.'),
  T_('rail', 2, 'Railways', 14000, 50, ['steam', 'smelt'], ['station'], 'Stockton to Darlington, 1825. Heavy loads, far away, in hours.'),
  T_('tele', 2, 'Telegraph', 9000, 50, ['pile'], ['telegraph', 'djoint'], 'Messages at the speed of electricity. Towns pay well for news.'),
  T_('dyn', 2, 'Dynamo', 12000, 50, ['pile', 'steam'], ['dynamo', 'sw'], 'Faraday’s trick, scaled up. Any shaft can now make current.'),
  T_('lamp', 2, 'Electric lamp', 15000, 50, ['dyn'], ['lamp'], 'People will pay for every bulb you keep lit.'),
  T_('ac', 3, 'Alternating current', 40000, 60, ['lamp'], ['alt', 'trafo', 'street', 'tesla'], 'Transformers change its voltage, so it can travel to a whole town.'),
  T_('med', 3, 'Medicine', 60000, 60, ['ac', 'glass'], ['pharma'], 'Aspirin, 1897, was made from coal tar. Hospitals have been waiting for this.'),
  T_('motor', 3, 'Motors and pumps', 40000, 50, ['ac'], ['motor', 'epump', 'drill'], 'Electricity turns things. Drills dig six times faster than miners.'),
  T_('grid', 3, 'High-voltage lines', 60000, 60, ['ac'], ['pylon', 'diesel'], 'Ten times the voltage, a hundredth of the loss.'),
  T_('hydro', 3, 'Hydropower', 12e4, 70, ['ac'], ['hturb', 'balt', 'dam'], 'Your mountain lake is 140 m above the plains. That is a power station.'),
  T_('turb', 3, 'Steam turbine', 2e5, 80, ['hydro', 'press'], ['sturb', 'hboiler', 'condenser'], 'Parsons, 1884. Most of the world’s electricity still comes from one.'),
  T_('sea', 4, 'Underwater cable', 2e5, 80, ['tele', 'grid'], ['land'], 'A cable on the lake bed reaches Palm Island.'),
  T_('exch', 4, 'Telephone exchange', 25e4, 80, ['sea'], ['exch'], 'Voices instead of dots. Every home with power wants a line.'),
  T_('radio', 4, 'Radio', 3e5, 80, ['exch'], ['radio', 'rset'], 'One mast, a million listeners, and advertisers who pay for them.'),
  T_('gt', 5, 'Gas turbine', 6e5, 90, ['turb', 'gas'], ['gturb', 'works'], 'A jet engine on a concrete floor. Steelworks start asking for power.'),
  T_('atom', 5, 'Nuclear power', 4e6, 120, ['turb'], ['reactor', 'ctower'], 'A few grams of uranium for a tonne of coal.'),
  T_('chip', 5, 'Microchips', 3e6, 110, ['radio', 'smelt'], ['chipfab', 'rect'], 'The transistor, 1947, then thousands on one sliver of sand.'),
  T_('sat', 5, 'Satellites', 2e6, 100, ['radio'], ['sat'], 'A mirror in the sky, 35,786 km up.'),
  T_('g1', 6, '1G: cell towers', 4e6, 110, ['chip', 'exch'], ['cell', 'phone'], 'Analogue voice, about 2.4 kbit/s if you force data through it. Tokyo, 1979.', { gen: 1, prize: 6e6 }),
  T_('g2', 6, '2G: digital', 9e6, 110, ['g1'], [], 'Calls become numbers, and text messages arrive. Up to about 240 kbit/s.', { gen: 2, prize: 15e6 }),
  T_('fibre', 6, 'Fibre and data centres', 8e6, 110, ['g1'], ['dcenter'], 'Light in glass. The internet needs somewhere to live, and 3G onward needs a cable to it.'),
  T_('g3', 6, '3G: mobile internet', 2e7, 120, ['g2', 'fibre'], [], 'Up to 14 Mbit/s. Maps, photos and the first real smartphones.', { gen: 3, prize: 35e6 }),
  T_('phones', 6, 'Phone design', 15e6, 110, ['g2'], ['phonefab'], 'Stop connecting other people’s phones. Build your own.'),
  T_('g4', 6, '4G: broadband in your pocket', 45e6, 130, ['g3'], [], 'Up to 150 Mbit/s here. Video anywhere.', { gen: 4, prize: 9e7 }),
  T_('g5', 6, '5G: wide open spectrum', 1.1e8, 140, ['g4'], [], '100 MHz of spectrum and many antennas at once. Up to 2 Gbit/s here, with replies in about 5 ms.', { gen: 5, prize: 2.2e8 }),
  T_('sun', 7, 'Solar and inverters', 2e7, 110, ['chip'], ['solar', 'inv'], 'Light straight into current. No moving parts.'),
  T_('wind', 7, 'Wind turbines', 2e7, 110, ['atom'], ['wturb', 'tidal'], 'The windmill returns, a hundred times bigger.'),
  T_('batt', 7, 'Grid batteries', 3e7, 110, ['sun'], ['battery', 'geo'], 'Keep noon for the evening.'),
  T_('leo', 7, 'Low-orbit internet', 1.8e8, 150, ['g5', 'sat'], ['pad', 'leodish'], 'Hundreds of small satellites 550 km up. Coverage for everyone, everywhere.'),
  T_('fus', 7, 'Fusion', 3e8, 170, ['batt', 'atom'], ['fusion'], 'A star in a bottle.'),
  T_('moon', 7, 'Moon landing', 2.5e8, 170, ['leo', 'g5'], ['mhab', 'mfuel', 'mforge', 'mpad', 'mnuke'], 'Twelve people walked there between 1969 and 1972. This time, stay.'),
  T_('mega', 7, 'Megaprojects', 5e8, 180, ['fus', 'leo'], [], 'You have more money than most countries. Time to do something ridiculous with it.')
];
const tech = id => TECH.find(t => t.id === id);
const MEGA = [
  { id: 'gold', n: 'Gold-plated headquarters', $: 2e8, txt: 'Completely pointless. Visible from space.' },
  { id: 'rain', n: 'Weather control', $: 4e8, txt: 'Unlocks the wind, cloud and rain sliders, and no storm will touch you again.' },
  { id: 'moon', n: 'Moon base', $: 8e8, txt: 'Lights on the Moon, and $5M a day from helium mining. Look up at night.' },
  { id: 'swarm', n: 'Swarm around the Sun', $: 2e9, txt: 'Millions of mirrors in orbit. This is how a civilisation finishes the story that began with your waterwheel.' }
];
/* ---------- partners: invented companies ---------- */
const DEALS = [
  { id: 'news', who: 'Meridian News', what: 'Sends its stories over your cables', need: 'A live telegraph cable to Palm Island', ok: () => S.links.some(l => l.sea && l.live), cash: 1.5e5, day: 15e3 },
  { id: 'norA', who: 'Nordwave Networks', what: 'Licenses your 1G and 2G patents for its country', need: '2G invented', ok: () => G.done.g2, cash: 4e6, day: 6e5 },
  { id: 'dro2', who: 'Droidia', what: 'Builds 2G and 3G phones that work on your network', need: '3G invented and two towns covered', ok: () => G.done.g3 && LIVE.cov >= 2, cash: 8e6, day: 0, hs: [0, .3, .3, 0, 0] },
  { id: 'pom3', who: 'Pomelo', what: 'Its first smartphone runs on your 3G', need: '3G reaching two towns', ok: () => LIVE.by[2] >= 2, cash: 12e6, day: 3e5, hs: [0, .1, .3, 0, 0] },
  { id: 'cloud', who: 'Cloudpeak', what: 'Rents space in your data centres', need: 'A powered data centre with a cable to a town', ok: () => any('dcenter', c => c.s.ok && c.s.net && c.s.net.terms > 0), cash: 6e6, day: 7e5 },
  { id: 'titan', who: 'Titan Telecom', what: 'Licenses your 3G and 4G patents worldwide', need: '4G invented', ok: () => G.done.g4, cash: 3e7, day: 5e6 },
  { id: 'dro4', who: 'Droidia', what: 'Puts your 4G in every phone it makes', need: '4G reaching two towns', ok: () => LIVE.by[3] >= 2, cash: 2e7, day: 6e5, hs: [0, .1, .1, .35, 0] },
  { id: 'pom4', who: 'Pomelo', what: 'Supports your 4G', need: '4G reaching three towns', ok: () => LIVE.by[3] >= 3, cash: 3e7, day: 8e5, hs: [0, .1, .1, .3, 0] },
  { id: 'ev', who: 'Voltera Motors', what: 'Charges its electric cars from your grid', need: '100 MW being made', ok: () => S.rep.gen > 1e8, cash: 2e7, day: 1.2e6 },
  { id: 'dro5', who: 'Droidia', what: 'Launches a 5G phone with you', need: '5G reaching a town', ok: () => LIVE.by[4] >= 1, cash: 4e7, day: 1e6, hs: [0, .1, .1, .2, .35] },
  { id: 'pom5', who: 'Pomelo', what: 'Makes 5G standard on every model', need: '5G reaching three towns', ok: () => LIVE.by[4] >= 3, cash: 9e7, day: 2e6, hs: [0, .1, .1, .2, .35] },
  { id: 'glob', who: 'Global Carriers Alliance', what: 'Licenses your 5G patents in 120 countries', need: '5G invented and Titan Telecom signed', ok: () => G.done.g5 && G.deals.titan, cash: 1.5e8, day: 2e7 },
  { id: 'ship', who: 'Atlas Shipping', what: 'Puts your low-orbit internet on every ship', need: '480 satellites in orbit', ok: () => S.leo >= 480, cash: 8e7, day: 4e6 }
];
/* ---------- missions ---------- */
const near = c => { if (big()) { const q = cityAt(c.x, 22); return q && S.comps.find(t => t.s.tn === q.i); } return S.comps.find(t => t.s.tn !== undefined && Math.abs(t.x + 6 - c.x) < 22); };
const M_ = (n, how, $, find, ok) => ({ n, how, $, find, ok });
const MISSIONS = [
  M_('Chop five trees', 'Click or tap any tree on the land. Each one pays for a day’s work.', 100, null, () => G.n.chop >= 5),
  M_('Put a waterwheel in the river', 'The river is at the foot of the mountain. Set the wheel so its lower paddles sit in the water.', 60, 'wheel', () => any('wheel', c => c.w > .3)),
  M_('Grind your first flour', 'Drag from the wheel’s grey hub to the left side of a gearbox, then from its right side to the millstones. Rivertown buys the flour.', 250, 'gear', () => G.n.flour >= 50),
  M_('Invent something', 'Build a research lab, then open Research and choose. Mining is the quickest way to real money.', 400, 'lab', () => Object.keys(G.done).length >= 1),
  M_('Start a logging business', 'Place a lumber camp near trees and a trading post beside it. Drag a belt between their green connections.', 500, 'lumber', () => (G.sold.log || 0) >= 5),
  M_('Sell five loads of coal', 'Invent Mining. Coal lies under the left end of the plains: look for the dark seam in the ground.', 1000, 'mine', () => (G.sold.coal || 0) >= 5),
  M_('Earn $4,000 a day', 'More mines, more mills. A mine shaft digs three times faster when a wheel or windmill turns it.', 1500, 'mine', () => LIVE.inc >= 4000),
  M_('Raise steam', 'A coal boiler needs two things: fuel by belt, and water above its own pressure. A pipe from the mountain lake gives 14 bar for nothing.', 3000, 'boiler', () => any('boiler', c => (c.s.Pd - ATM) / 1e5 > 5)),
  M_('Put a steam engine to work', 'Steam from the boiler into the engine, then its flywheel to a mine, crusher, pump or gearbox.', 4000, 'sengine', () => any('sengine', c => c.w > 4 && c.grp && c.grp.parts.length > 1)),
  M_('Press coal into briquettes', 'Mine, then crusher, then press, then trading post. The press needs over 6 bar of water pressure.', 6000, 'press', () => (G.sold.briq || 0) >= 5),
  M_('Smelt and sell metal', 'Merge ore and fuel onto one belt with a belt junction, and run it into a smelter.', 7000, 'smelter', () => (G.sold.steel || 0) + (G.sold.wire || 0) >= 5),
  M_('Light the streets with gas', 'A gas well, a valve and four lamps. Lamps within 20 squares of a town earn money.', 7000, 'gaslamp', () => cnt('gaslamp', c => c.s.lit > .5) >= 4),
  M_('Found your power company', 'Open the Company tab and give it a name. Until you do, nobody will pay you for electricity.', 12000, null, () => G.co.p),
  M_('Keep six electric lamps lit', 'Steam engine, gearbox at 10×, dynamo, then a string of lamps near a town.', 15000, 'dynamo', () => cnt('lamp', c => c.s.br > .5) >= 6),
  M_('Join two towns by telegraph', 'One office near Rivertown, one near Port Haven, a voltaic pile at each and a cable between.', 30000, 'telegraph', () => LIVE.wire >= 2),
  M_('Switch on Rivertown', 'Small alternator at 1500 rpm, a transformer up to 11 kV, then the town’s orange connection. Rivertown needs about 150 kW.', 60000, 'alt', () => any('town', c => c.s.ok)),
  M_('Make 5 MW', 'The lake can do this alone: a wide pipe, a water turbine and a power station alternator.', 2e5, 'hturb', () => S.rep.gen > 5e6),
  M_('Power two towns', 'Run a line on pylons. Step up to 132 kV if you are losing too much.', 3e5, 'pylon', () => cnt('town', c => c.s.ok) >= 2),
  M_('Build a headquarters', 'It appears in the Company tab once it stands. Add floors as you grow.', 2e5, 'hq', () => any('hq')),
  M_('Found your telecom company', 'Company tab again. This one will make you rich.', 25e4, null, () => G.co.t),
  M_('Cable to Palm Island', 'Lay a data cable across the big lake between two telegraph offices or landing stations.', 6e5, 'land', () => S.links.some(l => l.sea && l.live)),
  M_('Connect calls in two towns', 'Cable each powered town to a telephone exchange.', 9e5, 'exch', () => LIVE.tel >= 2),
  M_('Broadcast to three towns', 'Low frequencies follow the ground. For towns across a sea, try 6 MHz after dark or 15 MHz by day.', 1.2e6, 'radio', () => LIVE.rad >= 3),
  M_('Make 60 MW', 'Coal, gas, nuclear or more water. Towns are growing fast now.', 4e6, 'sturb', () => S.rep.gen > 6e7),
  M_('Discover 1G', 'Microchips first, then cell towers. The patent alone pays millions.', 2e6, null, () => G.done.g1),
  M_('Two towns on your mobile network', 'Each tower needs 230 V. Cable one to an exchange, and towers in sight of it, up to 50 km away, join in by themselves.', 5e6, 'cell', () => LIVE.cov >= 2),
  M_('Sign a phone maker', 'People need handsets that speak your language. See Partners in the Company tab.', 6e6, null, () => DEALS.some(d => d.hs && G.deals[d.id])),
  M_('Bring 3G to a town', 'Set a tower to 3G and cable it to a data centre.', 12e6, 'dcenter', () => LIVE.by[2] + LIVE.by[3] + LIVE.by[4] >= 1),
  M_('Sell your own phone', 'Found a device company, design a phone, and feed the factory chips, iron bars and copper wire.', 2e7, 'phonefab', () => (G.sold.phone || 0) >= 1),
  M_('4G in three towns', 'Give neighbouring towers different frequencies.', 5e7, 'cell', () => LIVE.by[3] + LIVE.by[4] >= 3),
  M_('5G at 500 Mbit/s', 'High frequencies carry more but fade sooner. Put the tower close to town.', 1e8, 'cell', () => LIVE.top >= 500),
  M_('Clean power', 'Make 50 MW or more with under 50 g of CO₂ for each kWh.', 1e8, 'solar', () => S.rep.gen > 5e7 && S.rep.co2 * 1e6 / Math.max(S.rep.load, 1) < 50),
  M_('Light all four towns', 'Eastbank is past Palm Island, far to the right.', 1.5e8, 'pylon', () => cnt('town', c => c.s.ok) >= 4),
  M_('Launch your satellites', 'A rocket pad with 4 MW, then press Launch four times. Service starts at 240 satellites.', 2e8, 'pad', () => S.leo >= LEO0),
  M_('Catch the Sun', 'Research Megaprojects and build the swarm.', 0, null, () => G.mega.swarm)
];

/* ---------- state ---------- */
let G = null;
const LIVE = { inc: 0, out: 0, rate: {}, cov: 0, by: [0, 0, 0, 0, 0], top: 0, tel: 0, rad: 0, wire: 0, subs: 0, labs: 0 };
const newG = () => ({ cash: 600, done: {}, cur: null, pr: 0, queue: [], mi: 0, n: { chop: 0, flour: 0 }, sold: {}, co: {}, hq: 0, deals: {}, hs: [0, 0, 0, 0, 0], made: [0, 0, 0, 0, 0], tariff: 100, dev: { n: 'Falcon One', gen: 2, scr: 1, bat: 1, cam: 1, price: 220 }, day: 1, hrs: 0, mega: {}, dis: 0, won: false });
const packGame = () => { const { cash, done, cur, pr, queue, mi, n, sold, co, hq, deals, hs, made, tariff, dev, day, hrs, mega, dis, won } = G; return { biz: G.biz, sg: G.sg, cash: Math.round(cash), done, cur, pr, queue, mi, n, sold, co, hq, deals, hs, made, tariff, dev, day, hrs, mega, dis, won }; };
function unpackGame(g) {
  if (S.mode !== 'campaign') { G = null; return; }
  const d = newG(), num = (v, f) => typeof v === 'number' && isFinite(v) ? v : f, o = g && typeof g === 'object' ? g : {};
  for (const k of ['cash', 'pr', 'mi', 'hq', 'tariff', 'day', 'hrs', 'dis']) d[k] = num(o[k], d[k]);
  for (const k of ['done', 'deals', 'mega']) for (const q in o[k] || {}) d[k][q] = 1;
  for (const k of ['n', 'sold']) for (const q in o[k] || {}) d[k][q] = num(o[k][q], 0);
  for (const k of ['hs', 'made']) if (Array.isArray(o[k])) d[k] = d[k].map((v, i) => num(o[k][i], 0));
  for (const q of ['p', 't', 'd']) if (o.co && typeof o.co[q] === 'string') d.co[q] = o.co[q].slice(0, 26);
  if (o.dev) for (const k in d.dev) if (typeof o.dev[k] === typeof d.dev[k]) d.dev[k] = k === 'n' ? o.dev.n.slice(0, 22) : num(o.dev[k], d.dev[k]);
  d.cur = tech(o.cur) ? o.cur : null; d.queue = (Array.isArray(o.queue) ? o.queue : []).filter(tech); if (o.biz && o.biz.v === 1 && Array.isArray(o.biz.con) && Array.isArray(o.biz.ep)) d.biz = o.biz; d.sg = o.sg && typeof o.sg === 'object' ? { ...o.sg } : {}; d.won = !!o.won; d.mi = clamp(Math.floor(d.mi), 0, MISSIONS.length); d.hq = clamp(Math.floor(d.hq), 0, 5); G = d;
}
function classicTowns(ks) { TOWNS.forEach(([, x, k], i) => { const c = addComp('town', x, +(ground(x + 6) - 7).toFixed(1)); c.p.k = ks && ks[i] || k; c.s.tn = i; }); }
function newCampaign(km = 0, seed = 1) {
  setWorld(km, seed); S.mode = 'campaign'; S.comps = []; S.links = []; S.map = new Map(); S.nextId = 1; S.leo = 0; S.sky = []; S.lun = 90; S.heat = S.dry = 1; S.fail = true; S.dayRun = true; S.hour = 8; Object.assign(S.env, { wind: 8, cloud: .15, rain: .5 }); S.tot = { co2: 0, gen: 0, used: 0, loss: 0, heat: 0 }; S.rep = {}; G = newG(); LIVE.rate = {}; LIVE.inc = 0; COM.pk = []; endDisaster();
  S.marks = []; if (big()) spawnTowns(); else classicTowns(); CHUNK.clear(); if (typeof trees !== 'undefined') trees.forEach(t => t.cut = 0); S.dirty = true;
}
const camp = () => S.mode === 'campaign' && G;
const locked = c => c.s.tn !== undefined;
const has = t => PARTS[t].hide || ((t === 'freight' || t === 'station') && !big()) ? false : !camp() || START.includes(t) || TECH.some(q => G.done[q.id] && q.un.includes(t));
const ageOf = () => { let a = 0; for (const t of TECH) if (G.done[t.id]) a = Math.max(a, t.age); return a; };
const genMax = () => !camp() ? 5 : TECH.reduce((m, t) => G.done[t.id] && t.fx ? Math.max(m, t.fx.gen) : m, 0);
const costOf = t => t === 'lab' && camp() ? 150 * 3 ** Math.min(6, cnt2('lab')) : COST[t] || 0;
const cnt2 = t => S.comps.filter(c => c.t === t).length;
const refundOf = c => typeof biz === 'function' && biz() && c.t !== 'lab' ? c.s.site ? siteRefund(c) : Math.round((COST[c.t] || 0) * (COST[c.t] >= 2000 ? .5 * (c.s.wr ?? 1) : 1)) : c.t === 'lab' ? 150 * 3 ** Math.min(6, cnt2('lab') - 1) : c.t === 'hq' ? COST.hq : COST[c.t] || 0;
const linkCost = l => Math.ceil((big() && l.cells > 60 && l.k !== 'item' && l.k !== 'shaft' ? 60 + (l.cells - 60) * .1 : l.cells || 1) * LCOST[l.k] * (l.k === 'elec' && l.heavy ? 3 : 1)) + (l.hvdc ? 5e6 : 0) + (typeof biz === 'function' && biz() && big() && l.cells > 200 && KMC[l.k] ? Math.ceil((l.cells - 200) * CELL / 1000 * KMC[l.k] * Math.max(.02, eraF())) : 0);
const KMC = { elec: 9e4, data: 2e4, water: 12e4, gas: 12e4 }; // building a line for real, by the kilometre
const afford = v => !camp() || G.cash >= v;
const spend = v => { if (camp()) G.cash -= v; };
function pay(cat, v) { if (!G || !v) return; const a = v > 0 ? v * (1 + .1 * G.hq) : v; G.cash += a; ACC[cat] = (ACC[cat] || 0) + a; if (G.biz) G.biz.d[cat] = (G.biz.d[cat] || 0) + a; }
const ACC = {}; let accT = 0, slow = 0;
onSell = (c, t) => { if (!camp()) return; G.sold[t] = (G.sold[t] || 0) + 1; if (t === 'phone') { const d = phoneStats(), n = 1000 * d.fill; G.made[d.gen - 1] += n; pay('Phones', G.co.d ? n * (G.dev.price - d.cost) : 9000); } else if (!G.biz) pay('Goods', ITEMS[t].$); else if (!bizSold(t)) pay('Goods', ITEMS[t].$ * (G.biz.mk[t] || 1) * gf()); c.s.cash = S.t; if (typeof SND !== 'undefined') SND.hit('coin', c.x); };
// your phone: what it costs to make, what people think it is worth, how many of each batch sell
function phoneStats(d = G.dev) { const gen = clamp(Math.round(d.gen), 1, Math.max(1, genMax())), cost = 25 + gen * 22 + d.scr * 32 + d.bat * 14 + d.cam * 26, worth = 60 + gen * 55 + d.scr * 75 + d.bat * 42 + d.cam * 62 + (gen >= genMax() ? 60 : -40 * (genMax() - gen)); return { gen, cost, worth, fill: clamp(1.7 - d.price / worth, 0, 1) }; }

/* ---------- money, twice a second ---------- */
function gameTick(dt) {
  if (camp()) {
    const h = dt * DAY / 3600; G.hrs += h; if (G.hrs >= 24) { G.hrs -= 24; G.day++; } accT += h;
    if (G.cur) { const t = tech(G.cur); G.pr += dt * LIVE.labs / t.work; if (G.pr >= 1) invent(t); }
    slow += dt; if (slow >= .5) { const d = slow * DAY / 3600 / 24; slow = 0; nextTech(); economy(d); skyTick(d); if (G.biz) bizTick(d); } // fraction of a day
  }
  disasterTick(dt);
}
function invent(t) { G.done[t.id] = 1; G.cur = null; G.pr = 0; if (t.fx && t.fx.prize) { pay('Patents', t.fx.prize); G.hs[t.fx.gen - 1] = Math.max(G.hs[t.fx.gen - 1], .05); } if (S.onInvent) S.onInvent(t); }
// queue an invention, along with anything it depends on
function want(id) { if (G.done[id] || G.cur === id || G.queue.includes(id)) return; for (const r of tech(id).req) want(r); G.queue.push(id); nextTech(); }
function nextTech() { if (G.cur || !G.queue.length) return; if (G.done[G.queue[0]]) G.queue.shift(); else if (startTech(G.queue[0])) G.queue.shift(); }
const canTech = t => !G.done[t.id] && t.req.every(r => G.done[r]);
function startTech(id) { const t = tech(id); if (!t || !canTech(t) || G.done[id]) return false; if (G.cur || G.cash < t.cost) return false; G.cash -= t.cost; G.cur = id; G.pr = 0; return true; }
const price = () => { const k = S.comps.reduce((s, c) => s + (locked(c) ? c.p.k : 0), 0); return (G.biz && G.biz.era === 'new' ? 150 : 220 * clamp(40 / (1 + k * 1.2), 1, 18)) * G.tariff / 100; }; // $ per MWh: early electricity was a luxury
function economy(d) {
  const age = ageOf(), T = S.comps.filter(c => locked(c) && !c.s.broken), L = LIVE; let mill = 0, forge = 0, gas = 0, lamp = 0, st = 0; const P$ = price();
  L.labs = 0; let labs = 0;
  for (const c of S.comps) { const s = c.s; if (s.broken) continue;
    pay('Upkeep', (G.biz ? -.0012 : -.008) * (COST[c.t] || 0) * d * (locked(c) ? 0 : 1));
    if (c.t === 'millstone' && mill < 6) { mill++; const kg = s.P / 1000 / .06 * 24 * d || 0; G.n.flour += kg; pay('Flour and tools', kg * .28); }
    if (c.t === 'hammer' && forge < 4 && c.w > .2) { forge++; pay('Flour and tools', 420 * clamp(c.w / 1.5) * d); }
    if (c.t === 'gaslamp' && s.lit > .5 && gas < 12 && near(c)) { gas++; pay('Lighting', 260 * d); }
    if (c.t === 'lamp' && s.br > .5 && s.br < 1.5 && lamp < 24 && near(c) && G.co.p) { lamp++; pay('Lighting', 700 * d); }
    if (c.t === 'street' && s.br > .5 && s.br < 1.5 && st < 24 && near(c) && G.co.p) { st++; pay('Lighting', 1200 * d); }
    if (c.t === 'lab' && labs < 6) { labs++; L.labs += s.on ? 2.5 : 1; }
    if (c.t === 'diesel' && s.P > 0) pay('Fuel', -s.P / 1e6 * 24 * d * 260); if (c.t === 'reactor' && s.Q > 0) pay('Fuel', -s.Q / 1e6 * .33 * 24 * d * 9);
    if (G.co.p && (c.t === 'works' || c.t === 'dcenter') && s.ok) pay('Electricity', s.P / 1e6 * 24 * d * P$ * .8);
    if (c.t === 'dcenter' && s.ok && s.net && s.net.terms) pay('Hosting', (G.biz ? 9e3 : 5e4) * c.p.mw * d);
  }
  L.labs *= (1 + .2 * G.hq) * (1 + .1 * Math.min(6, WL.unis || 0));
  if (G.co.p) for (const c of T) if (c.s.P > 0 && c.n) { pay('Electricity', Math.max(0, Math.min(c.s.P, c.s.P0) - (c.s.xw || 0)) / 1e6 * 24 * d * P$ * (c.s.ok ? 1 : .35)); if (c.s.wet) pay('Water', c.p.k * 1000 * .25 * d); }
  // signals
  const wire = new Set(); for (const c of S.comps) if (c.t === 'telegraph' && c.s.on && c.s.net) { const m = near(c); if (!m) continue; const far = [...reach(c).keys()].some(o => o.t === 'telegraph' && near(o) && near(o) !== m); if (far) wire.add(m.s.tn); }
  L.wire = wire.size; pay('Telegrams', L.wire * (age >= 6 ? 1500 : 5500) * (wire.has(2) ? 1.6 : 1) * d);
  for (const c of S.comps) if (c.t === 'station' && !c.s.broken && c.s.trk) for (const i of c.s.trk) { const t = S.comps.find(q => q.s.tn === i); if (t) pay('Train tickets', (G.biz ? popOf(t) * 45 * Math.max(.05, eraF()) : t.p.k * 45) * d); }
  L.tel = 0; const ex = S.comps.filter(c => c.t === 'exch' && c.s.on && !c.s.broken), dc = S.comps.filter(c => c.t === 'dcenter' && c.s.ok), rex = new Set(ex.flatMap(c => COM.adj && COM.adj.has(c) ? [...reach(c).keys()] : [])), rdc = new Set(dc.flatMap(c => COM.adj && COM.adj.has(c) ? [...reach(c).keys()] : []));
  L.rad = 0; L.cov = 0; L.by = [0, 0, 0, 0, 0]; L.top = 0; L.subs = 0; L.towns = [];
  const RT = S.comps.filter(c => c.t === 'radio' && c.s.on && !c.s.broken), CT = S.comps.filter(c => c.t === 'cell' && c.s.on && !c.s.broken).concat(typeof shipTx === 'function' ? shipTx().filter(t => COM.adj && COM.adj.has(t)) : []), tot = T.reduce((s, c) => s + c.p.k * 1000, 0);
  for (const c of T) {
    const pop = c.p.k * 1000, I = { c, gens: [0, 0, 0, 0, 0], part: [1, 1, 1, 1, 1], fix: '', sub: 0 }, xs = coverPts(c), CN = big() ? CT.filter(t => Math.abs(t.x - xs[0]) < 14000 || Math.abs(t.x - xs[xs.length - 1]) < 14000) : CT; L.towns.push(I); const tco = G.co.t ? 1 : 0;
    if (rex.has(c)) { L.tel++; if (!G.biz) pay('Phone lines', pop * 1.1 * tco * d + 6000 * tco * d); I.fix = 'phone lines'; } if (rdc.has(c)) { if (!G.biz) pay('Broadband', pop * .35 * 9 * tco * d); I.fix = 'fibre broadband'; }
    const hear1 = t => { const r = { t: 'phone', x: c.x + 5.5, y: ground(c.x + 6) - 2, p: { gen: '5G' } }; return t.t === 'cell' ? null : rxPower(t, { ...r, t: 'rset' }, t.p.mhz); };
    if (RT.some(t => { const q = hear1(t); return q.dbm - noise(.01) - (t.p.mhz < 30 ? 35 : 0) > 3; })) { L.rad++; pay('Radio adverts', (G.biz ? (2000 + popOf(c) * 40) * eraF() : 8000 + pop * .5) * tco * d); I.radio = true; }
    for (let g = 0; g < 5; g++) { const gen = GENS[g], net = CN.filter(t => t.p.gen === gen && (g < 2 ? rex.has(t) || rdc.has(t) : rdc.has(t))); if (!net.length) continue; let hit = 0, top = 0; for (const x of xs) { const b = hearOf({ t: 'phone', x, y: ground(x + .5) - 2, p: { gen } }, net, CN); if (b && b.bars) { hit++; top = Math.max(top, b.mbps); } } if (hit / xs.length > .2) { I.gens[g] = top; I.part[g] = hit / xs.length; } }
    if (G.biz) { const mx = cityOf(c), m0 = mx ? (mx.a + mx.b) / 2 : c.x + 6, hw = mx ? (mx.b - mx.a) / 2 + 600 : 900; I.near = CT.filter(t => Math.abs(t.x - m0) < (t.sky ? 2e4 : hw) && (rdc.has(t) || (genI(t.p.gen) < 2 && rex.has(t)))); }
    let left = 0; if (!G.biz) for (let g = 4; g >= 0; g--) { const share = Math.max(0, G.hs[g] - (g < 4 ? G.hs[g + 1] : 0)); if (!share) continue; let u = g; while (u >= 0 && !I.gens[u]) u--; if (u >= 0) { const n = pop * share * I.part[u]; I.sub += n; pay('Mobile', n * ARPU[u] * tco * d); } else left += pop * share; }
    I.best = I.gens.reduce((m, v, g) => v ? g : m, -1); if (I.best >= 0) { L.cov++; L.by[I.best]++; L.top = Math.max(L.top, ...I.gens); } if (!G.biz) L.subs += I.sub;
    if (S.leo >= LEO0 && !S.flare) { const n = pop * (I.best < 0 ? .4 : .08) * Math.min(1, S.leo / LEO1); pay('Low-orbit internet', n * 9 * tco * d); I.leo = n; }
    if (G.biz) { bizTown(c, I, d); continue; }
    // towns grow when they are looked after
    const cap = capOf(c, age) || [.3, .5, .9, 14, 30, 60, 100, 160][age] * [1, .85, .7, .9][c.s.tn], sv = .12 + (c.s.ok ? .5 : 0) + (c.s.wet ? .15 : 0) + (I.fix || wire.has(c.s.tn) ? .12 : 0) + (I.best >= 0 ? .2 : 0) + .25 * (c.s.serve || 0) - Math.max(0, G.tariff - 110) / 150 * (c.s.ok ? 1 : 0);
    const cut = big() && c.s.lit && !c.s.ok; if (c.s.ok) c.s.lit = 1; c.s.sv = clamp(sv); const lim = c.s.lit ? cap : Math.min(cap, .22); // a hamlet stays small until the lights come on
    c.p.k = clamp(c.p.k * (1 + (cut ? -.12 : sv) * .9 * d * Math.max(-.6, 1 - c.p.k / lim)), .12, big() ? 5000 : 200);
  }
  if (S.leo >= LEO0 && !S.flare) pay('Low-orbit internet', S.leo * 9e3 * d);
  if (!G.biz) for (const q of DEALS) if (G.deals[q.id]) pay('Partners', q.day * d); if (G.mega.moon) pay('Moon base', 5e6 * d);
  const gm = genMax(); for (let g = 0; g < gm; g++) { let t = g < gm - 1 ? .45 : .22; for (const q of DEALS) if (G.deals[q.id] && q.hs) t += q.hs[g]; for (let j = g; j < 5; j++) t += G.made[j] / Math.max(tot, 1) * .5; t = Math.min(1, t); G.hs[g] += (t - G.hs[g]) * Math.min(1, d * 1.2); } for (let g = 3; g >= 0; g--) G.hs[g] = Math.max(G.hs[g], G.hs[g + 1]);
  if (accT >= .6) { let i = 0, o = 0; for (const k of new Set([...Object.keys(L.rate), ...Object.keys(ACC)])) { const r = (ACC[k] || 0) / accT * 24; L.rate[k] = k in L.rate ? lerp(L.rate[k], r, .25) : r; if (Math.abs(L.rate[k]) < .5 && !ACC[k]) delete L.rate[k]; else if (k !== 'Patents') L.rate[k] > 0 ? i += L.rate[k] : o += L.rate[k]; ACC[k] = 0; } L.inc = i; L.out = o; delete L.rate.Patents; accT = 0; }
  // missions
  const m = MISSIONS[G.mi]; if (m) { let ok = false; try { ok = m.ok(); } catch (_) {} if (ok) { G.cash += m.$; G.mi++; if (S.onMission) S.onMission(m); } }
  if (!G.mega.rain && !DIS.cur) { const E = S.env, t = S.t * .02; E.wind = lerp(E.wind, 9 + 5 * Math.sin(t * 1.3) + 2 * Math.sin(t * 3.1), .02); E.cloud = lerp(E.cloud, clamp(.28 + .4 * Math.sin(t * .8 + 2)), .02); E.rain = lerp(E.rain, clamp(.5 + .3 * Math.sin(t * .5)), .02); }
}
function hearOf(r, net, all) { const b = hear(r, all.filter(t => net.includes(t) || t.p.gen !== r.p.gen)); if (b && net.includes(b.t)) return b; let best = null; for (const t of net) { const q = hear({ ...r }, [t, ...all.filter(o => o !== t && Math.abs(o.p.mhz - t.p.mhz) < 60)]); if (q && q.t === t && q.bars && (!best || q.mbps > best.mbps)) best = q; } return best; }
function sign(id) { const q = DEALS.find(d => d.id === id); if (!q || G.deals[id] || !q.ok()) return false; G.deals[id] = 1; pay('Partners', q.cash); return true; }
function found(k, name) { const c = { p: 5000, t: 1e5, d: 1e7 }[k]; if (G.co[k] || G.cash < c || !name.trim()) return false; G.cash -= c; G.co[k] = name.trim().slice(0, 26); return true; }
const FLOOR = [0, 2e5, 2e6, 2e7, 1.5e8, 0];
function launch(c) { if (c.s.fly && S.t - c.s.fly < 9 || !c.s.on || !afford(5e6)) return false; spend(5e6); c.s.fly = S.t; c.s.due = S.t + 7; return true; }

/* ---------- disasters ---------- */
const warnT = () => 18 + (typeof skyN === 'function' ? 14 * Math.min(2, skyN('ball')) + 24 * Math.min(1, skyN('eye')) : 0);
const DIS = { cur: null, next: 0, soon: null, auto: false };
const DISASTERS = [
  { id: 'storm', n: 'Lightning storm', age: 1, dur: 30, msg: 'Lightning goes for the tallest thing around. Lightning rods protect 16 squares each side.', on() { hold({ wind: 15, cloud: .95, rain: 1 }); }, tick(D, dt) { D.k = (D.k || 1.5) - dt; if (D.k <= 0) { D.k = 2.2 + Math.random() * 2.6; strike(); } } },
  { id: 'gale', n: 'Gale', age: 1, dur: 28, msg: 'Modern turbines shut themselves down above 25 m/s. Old windmills may lose their sails.', on() { hold({ wind: 29.5, cloud: .7, rain: .8 }); }, tick(D, dt) { for (const c of S.comps) if (c.t === 'windmill' && !c.s.broken && Math.random() < dt * .02) breakPart(c, 'The gale tore the sails off a windmill.'); } },
  { id: 'drought', n: 'Drought', age: 0, dur: 70, msg: 'The river has shrunk to a trickle. Waterwheels slow down and reservoirs stop filling.', on() { hold({ cloud: 0, rain: 0 }); S.dry = .3; } },
  { id: 'heat', n: 'Heatwave', age: 3, dur: 70, msg: 'Everyone switches on the air conditioning. Demand is up by almost half.', on() { hold({ cloud: 0, wind: 4 }); S.heat = 1.45; } },
  { id: 'quake', n: 'Earthquake', age: 2, dur: 6, msg: 'Pipes, lines and cables may have snapped. Check your network.', on() { S.shake = 1; const L = S.links.filter(l => !l.burst && l.k !== 'item' && l.k !== 'shaft' && l.cells > 3); for (const l of L) if (Math.random() < Math.min(.2, 5 / L.length)) snapLink(l); } },
  { id: 'anchor', n: 'Boat anchor', age: 4, dur: 8, need: () => S.links.some(l => l.sea && !l.burst), msg: 'A boat dragged its anchor along the lake bed and cut your cable. Click it to repair it.', on() { const l = S.links.filter(l => l.sea && !l.burst); if (l.length) snapLink(l[Math.floor(Math.random() * l.length)]); } },
  { id: 'eclipse', n: 'Solar eclipse', age: 0, dur: 30, need: () => sunH() > .5 && S.lun > 490 && S.lun < 570, msg: 'The Moon slides in front of the Sun. Solar farms fade for about three hours, so something else has to fill in. In 1999 Europe’s grid prepared for months.', on() { S.lun = 531; if (sunH() < .3) S.hour = 10.5; }, tick() {} },
  { id: 'blood', n: 'Lunar eclipse', age: 7, dur: 36, need: () => S.comps.some(c => moonAt(c.x)) && S.lun > 137 && S.lun < 217, msg: 'The Earth blocks the Sun. From here the Moon turns red, and Moon bases lose their solar power for a few hours.', on() { S.lun = 177; }, tick() {} },
  { id: 'meteor', n: 'Meteorites on the Moon', age: 7, dur: 24, need: () => S.comps.some(c => moonAt(c.x)), msg: 'With no air to burn them up, even small stones hit the Moon at full speed. Moon bases are buried for this reason.', on() { }, tick(D, dt) { if (Math.random() > dt * .4) return; const L = S.comps.filter(c => moonAt(c.x)); if (!L.length) return; const c = L[Math.floor(Math.random() * L.length)], hit = Math.random() < .3 && c.t !== 'mhab', x = c.x + PARTS[c.t].w / 2 + (hit ? 0 : (Math.random() < .5 ? -1 : 1) * (12 + Math.random() * 30)); if (S.onMeteor) S.onMeteor(x, hit ? c.y : ground(x)); if (hit) breakPart(c, 'A meteorite hit your ' + PARTS[c.t].n.toLowerCase() + ' on the Moon.'); } },
  { id: 'flare', n: 'Solar storm', age: 3, dur: 32, msg: 'Aurora over the plains. Satellites and long-distance radio are out, and transformers are overheating. In 1859 one of these set telegraph offices sparking.', on() { S.flare = 1; const t = S.comps.filter(c => c.t === 'trafo' && !c.s.broken); if (t.length > 1 && Math.random() < .7) breakPart(t[Math.floor(Math.random() * t.length)], 'The solar storm burned out a transformer.'); } }
];
let held = null; function hold(e) { held = held || { ...S.env }; Object.assign(S.env, e); }
function snapLink(l) { if (!S.fail) return; l.burst = true; l.boom = S.t; S.dirty = true; }
function startDisaster(id) { const d = DISASTERS.find(q => q.id === id); if (!d || DIS.cur) return false; DIS.cur = { d, t: 0 }; DIS.soon = null; d.on(); if (typeof SND !== 'undefined') SND.hit(id === 'quake' ? 'rumble' : 'alarm'); return true; }
function endDisaster() { if (held) { Object.assign(S.env, held); held = null; } S.heat = S.dry = 1; S.flare = 0; S.shake = 0; DIS.cur = null; }
function disasterTick(dt) {
  const D = DIS; if (D.cur) { D.cur.t += dt; if (D.cur.d.tick) D.cur.d.tick(D.cur, dt); if (S.shake) S.shake = Math.max(0, S.shake - dt / 5); if (D.cur.t >= D.cur.d.dur) endDisaster(); return; }
  const run = camp() ? G.mi >= 8 && !G.mega.rain && S.dis !== false : D.auto; if (!run) { D.next = 0; D.soon = null; return; }
  if (!D.next) D.next = S.t + 300 + Math.random() * 420;
  if (!D.soon && S.t > D.next - warnT()) { const a = camp() ? ageOf() : 7, L = DISASTERS.filter(d => d.age <= a && (!d.need || d.need())); D.soon = L[Math.floor(Math.random() * L.length)]; }
  if (S.t >= D.next) { const s = D.soon; D.next = 0; if (s) startDisaster(s.id); }
}
function strike() {
  const tall = S.comps.filter(c => !moonAt(c.x) && ['pylon', 'wturb', 'cell', 'radio', 'windmill', 'wtank', 'rod', 'hq', 'gwell', 'ctower'].includes(c.t) && !c.s.broken); let c = tall[Math.floor(Math.random() * tall.length)];
  if (!c) { const x = 90 + Math.random() * 100 - OX; S.bolt = { x, y: ground(x), t: S.t }; return; }
  const rod = S.comps.find(o => o.t === 'rod' && Math.abs(o.x - c.x - PARTS[c.t].w / 2) < 16); if (rod) c = rod; S.bolt = { x: c.x + PARTS[c.t].w / 2, y: c.y + .1, t: S.t }; if (typeof SND !== 'undefined') SND.hit('thunder', c.x);
  if (c.t === 'rod') { c.s.hits = (c.s.hits || 0) + 1; return; } if (Math.random() < .55) { if (c.t === 'pylon') { const l = S.links.find(l => (l.a === c.id || l.b === c.id) && !l.burst); if (l) { snapLink(l); say('Lightning brought down a power line.', c); } } else if (c.t !== 'hq' && c.t !== 'ctower') breakPart(c, 'Lightning hit the ' + PARTS[c.t].n.toLowerCase() + '.'); }
}
const fixCost = () => { let v = 0; for (const c of S.comps) if (c.s.broken && !c.s.site) v += .15 * (COST[c.t] || 0) * (typeof fixPart === 'function' ? fixPart() : 1); for (const l of S.links) if (l.burst) v += .4 * linkCost(l); return Math.ceil(v); };
