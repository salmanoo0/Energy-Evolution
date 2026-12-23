// All sound is synthesised here, no audio files. It starts after the first click, as browsers require.
'use strict';
const SND = (() => {
  let ac, out, nb, V = {}, on = true, vol = .6, T = 0; const last = {};
  const noiseSrc = () => { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; return s; };
  function voice(k, src, type, f, q) { const fl = ac.createBiquadFilter(), v = ac.createGain(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || .7; v.gain.value = 0; src.connect(fl).connect(v).connect(out); src.start(); V[k] = { src, fl, v }; }
  function init() {
    if (ac) { if (ac.state !== 'running') ac.resume(); return; } try { ac = new AudioContext(); } catch (_) { return; }
    const lim = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = on ? vol : 0; out.connect(lim).connect(ac.destination);
    nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const o = (t, f) => { const s = ac.createOscillator(); s.type = t; s.frequency.value = f; return s; };
    voice('hum', o('sawtooth', 100), 'lowpass', 260); voice('whine', o('triangle', 300), 'lowpass', 2400); voice('steam', noiseSrc(), 'bandpass', 4200, .6); voice('water', noiseSrc(), 'lowpass', 620); voice('wind', noiseSrc(), 'bandpass', 320, .8); voice('rain', noiseSrc(), 'highpass', 2600); voice('fire', noiseSrc(), 'lowpass', 190);
  }
  const set = (k, g, f) => { const v = V[k]; if (!v) return; v.v.gain.setTargetAtTime(g, ac.currentTime, .18); if (f && v.src.frequency) v.src.frequency.setTargetAtTime(f, ac.currentTime, .15); };
  const nearby = x => { if (x === undefined) return 1; const hw = CW / 2 / cam.z; return clamp(1.35 - Math.abs(x - cam.x) / hw) * clamp(cam.z / 13, .3, 1.1); };
  function blip(f0, f1, len, g, type = 'sine', t0 = 0) { const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + t0; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0005, t + len); o.connect(v).connect(out); o.start(t); o.stop(t + len + .02); }
  function burst(type, f0, f1, len, g, t0 = 0) { const s = noiseSrc(), fl = ac.createBiquadFilter(), v = ac.createGain(), t = ac.currentTime + t0; fl.type = type; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + len); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(fl).connect(v).connect(out); s.start(t, Math.random()); s.stop(t + len + .02); }
  const HIT = {
    coin: n => { blip(1180, 1190, .09, .07 * n, 'triangle'); blip(1760, 1770, .2, .06 * n, 'triangle', .07); }, place: () => { blip(190, 85, .13, .22, 'triangle'); burst('lowpass', 900, 200, .08, .16); }, link: () => blip(420, 640, .09, .09, 'triangle'), del: () => blip(300, 110, .14, .12, 'triangle'),
    chop: () => { burst('bandpass', 1300, 500, .09, .5); blip(150, 70, .12, .22, 'triangle'); }, clank: n => { blip(820, 760, .22, .07 * n, 'square'); blip(1730, 1690, .3, .04 * n, 'triangle'); burst('bandpass', 2400, 900, .05, .25 * n); }, chuff: n => burst('bandpass', 900, 380, .13, .2 * n),
    thunder: n => { burst('lowpass', 2400, 90, .35, .8 * (.4 + n)); burst('lowpass', 260, 45, 2.6, .9 * (.4 + n), .08); }, boom: () => { burst('lowpass', 1400, 60, .9, .8); blip(120, 32, .6, .5); }, rumble: () => { burst('lowpass', 120, 40, 4.5, 1.1); }, alarm: () => { for (let i = 0; i < 3; i++) { blip(620, 620, .16, .09, 'square', i * .36); blip(470, 470, .16, .09, 'square', i * .36 + .18); } },
    invent: () => [523, 659, 784, 1047].forEach((f, i) => blip(f, f, .34, .11, 'triangle', i * .1)), mission: () => [392, 523, 659, 784].forEach((f, i) => blip(f, f, .28, .12, 'triangle', i * .085)), rocket: () => { burst('lowpass', 300, 900, 1.4, .5); burst('lowpass', 900, 120, 6, 1, 1.2); }, no: () => blip(170, 130, .16, .12, 'square')
  };
  return {
    init, get on() { return on; }, get vol() { return vol; }, get live() { return !!ac; },
    sleep(b) { if (ac) b ? ac.suspend() : ac.resume(); },
    set(o, v) { on = o; vol = v; if (ac) out.gain.setTargetAtTime(on ? vol : 0, ac.currentTime, .05); },
    hit(k, x) { if (!ac || !on || !HIT[k]) return; const n = nearby(x), t = ac.currentTime; if (n < .03 || t - (last[k] || -9) < .055) return; last[k] = t; HIT[k](n); },
    update(dt) {
      if (!ac || !on) return; T += dt; if (T < .1) return; T = 0; let hum = 0, wh = 0, wf = 0, st = 0, wa = 0, fi = 0;
      if (S.speed) for (const c of S.comps) { const n = nearby(c.x + PARTS[c.t].w / 2), s = c.s; if (n <= 0 || s.broken) continue; const p = Math.abs(s.P || 0);
        if (c.t === 'trafo' || c.t === 'balt' || c.t === 'alt' || c.t === 'dynamo') hum += n * clamp(Math.log10(p + 1) / 8);
        if (['hturb', 'sturb', 'gturb', 'balt'].includes(c.t) && c.w > 2) { const a = n * clamp(p / 3e7 + .15) * (c.t === 'gturb' ? 1.6 : 1); wh += a; wf += a * (c.t === 'hturb' ? 120 : c.t === 'balt' ? 100 : 260) * clamp(c.w / (PARTS[c.t].w0 || s.w0 || 314), .1, 1.3); }
        if ((c.t === 'safety' && s.o > .05) || (c.t === 'whistle' && s.o)) st += n; if (c.t === 'sturb' || c.t === 'condenser' || c.t === 'geo') st += n * .12;
        if (['wheel', 'faucet', 'fountain', 'hturb', 'ctower'].includes(c.t)) wa += n * clamp((c.w || 0) * .4 + (s.q || 0) * 8 + (s.jet || 0) / 40); if (['boiler', 'hboiler', 'smelter', 'kiln'].includes(c.t)) fi += n * (s.fire || (s.fu > 0 || s.busy ? .5 : 0));
        if (c.t === 'sengine' && c.w > .4) { const k = Math.floor((c.a || 0) / Math.PI); if (k !== c._ch) { c._ch = k; this.hit('chuff', c.x); } } if (c.t === 'hammer' && s.hit !== c._ht) { c._ht = s.hit; this.hit('clank', c.x); } }
      for (const l of S.links) if (l.burst && S.t - l.boom < 8 && FL.includes(l.k)) st += nearby(l.path ? l.path[0][0] : 0) * .7;
      wa += nearby(92 - OX) * .25 + ((big() ? waterAt(cam.x) === 0 : cam.x > 195 && cam.x < 380) ? .35 : 0); const W2 = S.env.wind, r = DIS.cur && (DIS.cur.d.id === 'storm' || DIS.cur.d.id === 'gale');
      set('hum', Math.min(.075, hum * .035)); set('whine', Math.min(.05, wh * .022), wh ? clamp(wf / wh * 2.4, 60, 1400) : 200); set('steam', Math.min(.3, st * .2)); set('water', Math.min(.3, wa * .16)); set('wind', clamp((W2 - 3) / 30) ** 1.5 * .55 + .012); set('rain', r ? .13 : 0); set('fire', Math.min(.4, fi * .22));
    }
  };
})();
