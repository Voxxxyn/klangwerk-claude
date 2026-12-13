/*
 * Klangwerk – gemeinsamer Prototyp-Kern (Phase 1, Designfreigabe)
 * ------------------------------------------------------------------
 * Dieser Kern sorgt dafür, dass alle drei Designvarianten unter identischen
 * Bedingungen beurteilt werden können: gleiche Touch-Logik, gleiche Klänge,
 * gleiches Routing, gleiche Tag/Nacht- und Lernstufen-Mechanik.
 *
 * WICHTIG: Die Klänge hier sind bewusst eine leichte Synthese-Skizze zur
 * Designbeurteilung. Die produktive Audio-Engine (Phase 2) arbeitet mit
 * lizenzierten Multisamples – siehe README in design/phase1.
 */
window.KW = (() => {
  'use strict';

  /* ---------- Speicher (robust gegen gesperrten localStorage) ---------- */
  const store = {
    get(k, d) { try { const v = localStorage.getItem('kwp-' + k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('kwp-' + k, v); } catch (e) { /* ignoriert */ } }
  };

  /* ---------- Audio-Kontext ---------- */
  let ctx = null, master = null, noiseBuf = null;
  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* Safari < 17 */ }
      ctx = new AC({ latencyHint: 'interactive' });
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 6;
      comp.attack.value = 0.002; comp.release.value = 0.18;
      master = ctx.createGain();
      master.gain.value = 0.6;
      master.connect(comp).connect(ctx.destination);
      const len = ctx.sampleRate * 2;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return ctx;
  }
  // iPadOS: AudioContext erst nach Nutzergeste aktivieren
  ['pointerdown', 'touchend', 'keydown'].forEach(n => document.addEventListener(n, () => ac(), true));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) panic();
    else if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  });
  window.addEventListener('blur', () => panic());

  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const now = o => (o && o.t) || (ctx.currentTime + 0.003);
  const out = o => (o && o.dest) || master;

  function noise(t, dur, node) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf; s.connect(node);
    s.start(t, Math.random() * 1.2); s.stop(t + dur);
  }
  function filt(type, f, q) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; return b; }
  function gainEnv(t, peak, dec, node) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    g.connect(node); return g;
  }

  /* ---------- Klavier-Skizze (additiv, leicht inharmonisch) ---------- */
  function piano(m, o = {}) {
    const c = ac(); if (!c) return { stop() {} };
    const t = now(o), f = hz(m), v = o.v == null ? 0.8 : o.v;
    const bus = c.createGain(); bus.connect(out(o));
    const lp = filt('lowpass', Math.min(15000, f * (3 + v * 9)), 0.4); lp.connect(bus);
    const len = 0.9 + Math.max(0, 90 - m) / 16;
    const amp = [1, .5, .3, .2, .12, .07, .04];
    const oscs = [];
    amp.forEach((a, i) => {
      const n = i + 1; if (f * n > 14000) return;
      const os = c.createOscillator();
      os.frequency.value = f * n * Math.sqrt(1 + 0.0004 * n * n);
      if (i === 0) os.detune.value = (Math.random() - 0.5) * 5;
      const g = c.createGain(), pk = a * v * 0.3;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(pk, t + 0.004);
      g.gain.setTargetAtTime(pk * 0.3, t + 0.005, 0.06 + 0.2 / n);
      g.gain.setTargetAtTime(0.00001, t + 0.3, len / (1 + i * 0.7));
      os.connect(g).connect(lp); os.start(t); os.stop(t + len * 5);
      oscs.push(os);
    });
    const hb = filt('bandpass', Math.min(7000, f * 3), 0.9);
    hb.connect(gainEnv(t, v * 0.1, 0.035, bus));
    noise(t, 0.04, hb);
    let done = false;
    return {
      stop() {
        if (done) return; done = true;
        const n = c.currentTime;
        bus.gain.cancelScheduledValues(n); bus.gain.setValueAtTime(bus.gain.value, n);
        bus.gain.setTargetAtTime(0, n, 0.06);
        oscs.forEach(os => { try { os.stop(n + 0.4); } catch (e) { /* schon beendet */ } });
      }
    };
  }

  /* ---------- Gezupfte Saite (Karplus-Strong, vorab berechnet) ---------- */
  const ksCache = new Map();
  function ksBuffer(m, bright) {
    const key = m + '|' + bright;
    if (ksCache.has(key)) return ksCache.get(key);
    const sr = ctx.sampleRate, f = hz(m), N = Math.max(2, Math.round(sr / f));
    const t60 = m < 45 ? 2.8 : m < 70 ? 2.2 : 1.4, L = Math.floor(sr * t60 * 1.1);
    const b = ctx.createBuffer(1, L, sr), d = b.getChannelData(0);
    const ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    for (let k = 0; k < (bright ? 1 : 3); k++) for (let i = 1; i < N; i++) ring[i] = 0.5 * (ring[i] + ring[i - 1]);
    const rho = Math.pow(0.001, 1 / (f * t60));
    let p = 0, peak = 0;
    for (let i = 0; i < L; i++) {
      const q = p + 1 === N ? 0 : p + 1, val = ring[p];
      d[i] = val; if (Math.abs(val) > peak) peak = Math.abs(val);
      ring[p] = rho * 0.5 * (val + ring[q]); p = q;
    }
    for (let i = 0; i < L; i++) d[i] /= peak || 1;
    ksCache.set(key, b); return b;
  }
  function pluck(m, o = {}) {
    const c = ac(); if (!c) return;
    const t = now(o), s = c.createBufferSource();
    s.buffer = ksBuffer(m, !!o.bright);
    const g = c.createGain(); g.gain.value = (o.v == null ? 0.7 : o.v) * 0.55;
    const lp = filt('lowpass', o.cut || 6000, 0.5);
    s.connect(lp).connect(g).connect(out(o)); s.start(t);
    return { stop() { const n = c.currentTime; g.gain.setTargetAtTime(0, n, 0.05); try { s.stop(n + 0.3); } catch (e) { /* */ } } };
  }

  /* ---------- Schlägel (Xylophon-Skizze) ---------- */
  function mallet(m, o = {}) {
    const c = ac(); if (!c) return;
    const t = now(o), f = hz(m), v = o.v == null ? 0.7 : o.v;
    [[1, 1, 0.9], [3.93, 0.35, 0.12], [9.2, 0.12, 0.05]].forEach(([r, a, d]) => {
      const os = c.createOscillator(); os.frequency.value = f * r;
      os.connect(gainEnv(t, a * v * 0.4, d * (m < 70 ? 1.4 : 1), out(o)));
      os.start(t); os.stop(t + 1.5);
    });
    const hb = filt('bandpass', f * 2, 2); hb.connect(gainEnv(t, v * 0.08, 0.02, out(o))); noise(t, 0.03, hb);
  }

  /* ---------- Gehaltene Töne (Bläser-/Streicher-Skizze) ---------- */
  function tone(m, o = {}) {
    const c = ac(); if (!c) return { stop() {} };
    const t = now(o), f = hz(m), v = o.v == null ? 0.6 : o.v;
    const kind = o.kind || 'brass';
    const bus = c.createGain(); bus.gain.value = 0; bus.connect(out(o));
    const lp = filt('lowpass', f * 2, kind === 'brass' ? 2 : 0.7); lp.connect(bus);
    const os = c.createOscillator();
    os.type = kind === 'flute' ? 'triangle' : kind === 'reed' ? 'square' : 'sawtooth';
    os.frequency.value = f;
    const vib = c.createOscillator(), vg = c.createGain();
    vib.frequency.value = 5.2; vg.gain.value = kind === 'bow' ? f * 0.006 : f * 0.003;
    vib.connect(vg).connect(os.frequency);
    os.connect(lp);
    const a = kind === 'bow' ? 0.16 : kind === 'flute' ? 0.08 : 0.05;
    const lvl = v * (kind === 'reed' ? 0.12 : 0.22);
    bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(lvl, t + a);
    const open = kind === 'brass' ? 6 : kind === 'reed' ? 4 : kind === 'bow' ? 5 : 2.5;
    lp.frequency.setValueAtTime(f * 1.2, t); lp.frequency.linearRampToValueAtTime(Math.min(12000, f * open), t + a * 1.6);
    if (kind === 'flute') { const nb = filt('bandpass', f * 2, 1.5); const ng = c.createGain(); ng.gain.value = v * 0.05; nb.connect(ng).connect(bus); noise(t, (o.dur || 8), nb); }
    os.start(t); vib.start(t);
    let done = false;
    const stop = (at) => {
      if (done) return; done = true;
      const n = at || c.currentTime;
      bus.gain.cancelScheduledValues(n); bus.gain.setValueAtTime(bus.gain.value || lvl, n);
      bus.gain.setTargetAtTime(0, n, kind === 'bow' ? 0.12 : 0.06);
      os.stop(n + 0.8); vib.stop(n + 0.8);
    };
    if (o.dur) stop(t + o.dur);
    return { stop: () => stop() };
  }

  /* ---------- Schlagzeug-Skizze ---------- */
  function metal(t, base, dec, v, node, hp) {
    const h = filt('highpass', hp || 6000), g = gainEnv(t, v, dec, node);
    h.connect(g);
    [2, 3, 4.16, 5.43, 6.79, 8.21].forEach(r => { const os = ctx.createOscillator(); os.type = 'square'; os.frequency.value = base * r; os.connect(h); os.start(t); os.stop(t + dec + 0.1); });
  }
  const drum = {
    kick(o = {}) { const c = ac(); if (!c) return; const t = now(o), v = o.v || 1; const os = c.createOscillator(); os.frequency.setValueAtTime(150, t); os.frequency.exponentialRampToValueAtTime(44, t + 0.11); os.connect(gainEnv(t, v * 1.1, 0.5, out(o))); os.start(t); os.stop(t + 0.55); const h = filt('highpass', 3000); h.connect(gainEnv(t, v * 0.15, 0.012, out(o))); noise(t, 0.02, h); },
    snare(o = {}) { const c = ac(); if (!c) return; const t = now(o), v = o.v || 1, rim = o.rim; const os = c.createOscillator(); os.type = 'triangle'; os.frequency.setValueAtTime(rim ? 420 : 220, t); os.frequency.exponentialRampToValueAtTime(rim ? 380 : 170, t + 0.06); os.connect(gainEnv(t, v * (rim ? 0.5 : 0.45), rim ? 0.06 : 0.14, out(o))); os.start(t); os.stop(t + 0.2); if (!rim) { const h = filt('highpass', 1400); h.connect(gainEnv(t, v * 0.5, 0.2, out(o))); noise(t, 0.25, h); } else { const h = filt('bandpass', 2400, 3); h.connect(gainEnv(t, v * 0.5, 0.03, out(o))); noise(t, 0.04, h); } },
    hat(o = {}) { const c = ac(); if (!c) return; const t = now(o), v = o.v || 1, open = o.open; metal(t, 40, open ? 0.5 : 0.06, v * 0.22, out(o), 7000); const h = filt('highpass', 8000); h.connect(gainEnv(t, v * 0.18, open ? 0.45 : 0.05, out(o))); noise(t, open ? 0.5 : 0.07, h); },
    tom(o = {}) { const c = ac(); if (!c) return; const t = now(o), v = o.v || 1, f = o.f || 120; const os = c.createOscillator(); os.frequency.setValueAtTime(f * 1.5, t); os.frequency.exponentialRampToValueAtTime(f, t + 0.08); os.connect(gainEnv(t, v * 0.8, 0.45, out(o))); os.start(t); os.stop(t + 0.5); const h = filt('bandpass', f * 4, 1); h.connect(gainEnv(t, v * 0.12, 0.05, out(o))); noise(t, 0.06, h); },
    crash(o = {}) { const c = ac(); if (!c) return; const t = now(o), v = o.v || 1; metal(t, 46, 1.6, v * 0.16, out(o), 4000); const h = filt('highpass', 3500); h.connect(gainEnv(t, v * 0.3, 1.8, out(o))); noise(t, 1.9, h); },
    ride(o = {}) { const c = ac(); if (!c) return; const t = now(o), v = o.v || 1, bell = o.bell; metal(t, bell ? 78 : 62, bell ? 1.4 : 1.0, v * (bell ? 0.2 : 0.12), out(o), bell ? 2500 : 5000); const os = c.createOscillator(); os.frequency.value = bell ? 2100 : 3200; os.connect(gainEnv(t, v * (bell ? 0.12 : 0.04), bell ? 1.2 : 0.5, out(o))); os.start(t); os.stop(t + 1.3); }
  };

  /* ---------- Kurze Klangvorschau je Instrument ---------- */
  const preview = {
    gitarre() { [48, 52, 55, 60, 64].forEach((m, i) => pluck(m, { t: ac().currentTime + i * 0.035, v: 0.6 })); },
    geige() { const c = ac(); tone(69, { kind: 'bow', dur: 0.9 }); tone(76, { kind: 'bow', dur: 1.0, t: c.currentTime + 0.95 }); },
    harfe() { const c = ac(); [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79].forEach((m, i) => pluck(m, { t: c.currentTime + i * 0.06, v: 0.5, bright: true })); },
    ebass() { const c = ac(); [33, 33, 40, 43].forEach((m, i) => pluck(m, { t: c.currentTime + i * 0.25, v: 0.9, cut: 1200 })); },
    ukulele() { [67, 60, 64, 69].forEach((m, i) => pluck(m, { t: ac().currentTime + i * 0.03, v: 0.55, bright: true })); },
    trompete() { const c = ac(); tone(67, { kind: 'brass', dur: 0.45 }); tone(72, { kind: 'brass', dur: 0.8, t: c.currentTime + 0.5 }); },
    floete() { const c = ac(); tone(79, { kind: 'flute', dur: 0.5 }); tone(84, { kind: 'flute', dur: 0.8, t: c.currentTime + 0.55 }); },
    saxophon() { const c = ac(); tone(62, { kind: 'reed', dur: 0.4 }); tone(65, { kind: 'reed', dur: 0.8, t: c.currentTime + 0.45 }); },
    schlagzeug() { const c = ac(), t = c.currentTime; drum.kick({ t }); drum.hat({ t }); drum.hat({ t: t + 0.2 }); drum.snare({ t: t + 0.4 }); drum.hat({ t: t + 0.4 }); drum.hat({ t: t + 0.6 }); drum.kick({ t: t + 0.7 }); drum.crash({ t: t + 0.8 }); },
    xylophon() { const c = ac(); [72, 76, 79, 84].forEach((m, i) => mallet(m, { t: c.currentTime + i * 0.14 })); },
    klavier() { [60, 64, 67, 72].forEach(m => piano(m, { v: 0.6 })); },
    synthesizer() { synth(48, { dur: 1.2, sweep: true }); }
  };

  /* ---------- Synthesizer-Skizze (hier ausdrücklich elektronisch) ---------- */
  function synth(m, o = {}) {
    const c = ac(); if (!c) return { stop() {} };
    const t = now(o), f = hz(m);
    const bus = c.createGain(); bus.connect(out(o));
    const lp = filt('lowpass', 400, 8); lp.connect(bus);
    [-7, 7].forEach(dt => { const os = c.createOscillator(); os.type = o.wave || 'sawtooth'; os.frequency.value = f; os.detune.value = dt; os.connect(lp); os.start(t); os.stop(t + (o.dur || 1) + 0.6); });
    bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(0.18, t + 0.02);
    lp.frequency.setValueAtTime(300, t); lp.frequency.exponentialRampToValueAtTime(o.sweep ? 6000 : 2500, t + (o.dur || 1) * 0.6);
    bus.gain.setTargetAtTime(0, t + (o.dur || 1), 0.12);
    return { stop() {} };
  }

  /* ---------- Hängende Töne verhindern ---------- */
  const panics = new Set();
  function panic() { panics.forEach(fn => { try { fn(); } catch (e) { /* */ } }); }

  /* ---------- Multi-Touch-Spielfläche (Pointer Events) ---------- */
  function surface(root, sel, { down, up, glide = true }) {
    root.classList.add('play');
    const active = new Map();
    const hit = (x, y) => { const e = document.elementFromPoint(x, y); const k = e && e.closest(sel); return k && root.contains(k) ? k : null; };
    const release = (id) => { const el = active.get(id); active.delete(id); if (el && up) up(el); };
    root.addEventListener('pointerdown', e => {
      const el = e.target.closest(sel); if (!el || !root.contains(el)) return;
      e.preventDefault();
      try { root.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      active.set(e.pointerId, el); down(el, e);
    });
    root.addEventListener('pointermove', e => {
      if (!glide || !active.has(e.pointerId)) return;
      const el = hit(e.clientX, e.clientY), old = active.get(e.pointerId);
      if (el !== old) { if (old && up) up(old); if (el) down(el, e); active.set(e.pointerId, el); }
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => root.addEventListener(n, e => { if (active.has(e.pointerId)) release(e.pointerId); }));
    root.addEventListener('contextmenu', e => e.preventDefault());
    panics.add(() => [...active.keys()].forEach(release));
  }

  /* ---------- Noten & Tastatur ---------- */
  const NAMES = ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'Ais', 'H'];
  const ENH = { 1: 'Cis / Des', 3: 'Dis / Es', 6: 'Fis / Ges', 8: 'Gis / As', 10: 'Ais / B' };
  const COLORS = ['#e2453c', null, '#f08c2a', null, '#f2c718', '#58b04c', null, '#27b0bf', null, '#6f5bc8', null, '#e2559e'];
  const isBlack = m => [1, 3, 6, 8, 10].includes(m % 12);
  // Deutsche Oktavschreibweise: c' = C4 (eingestrichen)
  function noteName(m, full) {
    const pc = m % 12, o = Math.floor(m / 12) - 1;
    const base = full && ENH[pc] ? ENH[pc] : NAMES[pc];
    if (!full) return base;
    const mark = o >= 4 ? "'".repeat(o - 3) : o === 3 ? '' : ',';
    return (o >= 3 ? base.toLowerCase().replace(' / ', ' / ') : base) + mark;
  }
  const RANGE = { entdecker: [60, 72], musiker: [48, 72], komponist: [48, 84] };

  function keyboard(el, from, to) {
    const whites = []; for (let m = from; m <= to; m++) if (!isBlack(m)) whites.push(m);
    const W = whites.length, bw = 100 / W * 0.62;
    let html = '', wi = 0;
    for (let m = from; m <= to; m++) {
      if (isBlack(m)) {
        html += `<div class="k b" data-note="${m}" style="left:${wi * 100 / W - bw / 2}%;width:${bw}%"></div>`;
      } else {
        const c = COLORS[m % 12];
        html += `<div class="k w" data-note="${m}" style="--c:${c}"><span class="lab"><span class="dot"></span><span class="nm">${NAMES[m % 12]}</span></span></div>`;
        wi++;
      }
    }
    el.classList.add('kbd'); el.innerHTML = html;
  }

  // Spielt eine Tastatur: Glissando, Sustain, Velocity über Anschlagposition
  function bindPiano(el, opts = {}) {
    const voices = new Map(); let sustain = false; const held = new Set();
    const play = opts.play || ((m, v) => piano(m, { v }));
    surface(el, '.k', {
      down(k, e) {
        const m = +k.dataset.note; const r = k.getBoundingClientRect();
        const v = Math.min(1, 0.45 + 0.6 * ((e.clientY - r.top) / r.height));
        if (voices.has(m)) voices.get(m).stop();
        voices.set(m, play(m, v)); held.add(m);
        k.classList.add('on'); opts.onNote && opts.onNote(m, v);
      },
      up(k) {
        const m = +k.dataset.note; k.classList.remove('on'); held.delete(m);
        if (!sustain && voices.has(m)) { voices.get(m).stop(); voices.delete(m); }
      }
    });
    panics.add(() => { voices.forEach(v => v.stop()); voices.clear(); });
    return {
      setSustain(on) { sustain = on; if (!on) voices.forEach((v, m) => { if (!held.has(m)) { v.stop(); voices.delete(m); } }); },
      get sustain() { return sustain; }
    };
  }

  /* ---------- Notensystem (Violinschlüssel) ---------- */
  function staff(svg, m) {
    const pc = m % 12, oct = Math.floor(m / 12) - 1;
    const li = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][pc];
    const step = oct * 7 + li - 30; // 0 = e' (unterste Linie)
    const bottom = 78, gap = 10, x = 112, y = bottom - step * gap / 2;
    let s = '';
    for (let i = 0; i < 5; i++) s += `<line x1="6" x2="194" y1="${bottom - i * gap}" y2="${bottom - i * gap}" class="sl"/>`;
    s += `<text x="8" y="${bottom + 9}" class="clef">𝄞</text>`;
    if (m != null) {
      for (let k = -2; k >= step; k -= 2) s += `<line x1="${x - 12}" x2="${x + 12}" y1="${bottom - k * 5}" y2="${bottom - k * 5}" class="sl"/>`;
      for (let k = 10; k <= step; k += 2) s += `<line x1="${x - 12}" x2="${x + 12}" y1="${bottom - k * 5}" y2="${bottom - k * 5}" class="sl"/>`;
      if (isBlack(m)) s += `<text x="${x - 24}" y="${y + 6}" class="acc">♯</text>`;
      s += `<ellipse cx="${x}" cy="${y}" rx="6.6" ry="4.8" transform="rotate(-20 ${x} ${y})" class="nh"/>`;
      s += step < 4 ? `<line x1="${x + 6}" x2="${x + 6}" y1="${y}" y2="${y - 32}" class="st"/>` : `<line x1="${x - 6}" x2="${x - 6}" y1="${y}" y2="${y + 32}" class="st"/>`;
      s += `<text x="150" y="${bottom - 46 < 12 ? 12 : 22}" class="nn">${noteName(m, true)}</text>`;
    }
    svg.setAttribute('viewBox', '0 -20 200 140');
    svg.innerHTML = s;
  }

  /* ---------- Geführter Liedmodus: nächster Ton leuchtet ---------- */
  const SONGS = {
    entchen: { title: 'Alle meine Entchen', notes: [60, 62, 64, 65, 67, 67, 69, 69, 69, 69, 67, 69, 69, 69, 69, 67, 65, 65, 65, 65, 64, 64, 62, 62, 62, 62, 60] }
  };
  function guide(el, song, onDone, onStep) {
    let i = 0;
    const mark = () => { el.querySelectorAll('.k.next').forEach(k => k.classList.remove('next')); const k = el.querySelector(`.k[data-note="${song.notes[i]}"]`); if (k) k.classList.add('next'); onStep && onStep(i, song.notes.length); };
    mark();
    return {
      hit(m) { if (m === song.notes[i]) { i++; if (i >= song.notes.length) { i = 0; onDone && onDone(); } mark(); return true; } return false; },
      stop() { el.querySelectorAll('.k.next').forEach(k => k.classList.remove('next')); },
      refresh: mark
    };
  }

  /* ---------- Präziser Takt (Lookahead-Scheduler, unabhängig von der Bildrate) ---------- */
  function clock(bpm, steps, onStep, onUI) {
    let timer = null, next = 0, step = 0;
    const st = {
      bpm, steps, playing: false, step: 0,
      start() { const c = ac(); if (!c) return; next = c.currentTime + 0.08; step = 0; st.playing = true; clearInterval(timer); timer = setInterval(tick, 25); tick(); },
      stop() { clearInterval(timer); st.playing = false; onUI && onUI(-1); },
      toggle() { st.playing ? st.stop() : st.start(); return st.playing; }
    };
    function tick() {
      while (next < ctx.currentTime + 0.12) {
        const s = step, t = next;
        onStep(s, t);
        setTimeout(() => { if (st.playing) { st.step = s; onUI && onUI(s); } }, Math.max(0, (t - ctx.currentTime) * 1000));
        next += 60 / st.bpm / 4; step = (step + 1) % st.steps;
      }
    }
    panics.add(() => st.playing && st.stop());
    return st;
  }

  /* ---------- Mini-Studio: identische Logik in allen Varianten ---------- */
  function studio(root, cfg = {}) {
    const c = ac.bind(null);
    const DR = ['kick', 'snare', 'hat', 'ride'];
    const MEL = [81, 79, 76, 74, 72]; // a'' g'' e'' d'' c'' (Pentatonik)
    const BASS = { 0: 36, 3: 36, 6: 43, 8: 45, 11: 45, 14: 43 };
    const S = 16;
    const grid = {
      drums: DR.map((_, r) => Array.from({ length: S }, (_, s) => r === 0 ? s % 8 === 0 || s === 10 : r === 1 ? s % 8 === 4 : r === 2 ? s % 2 === 0 : false)),
      mel: MEL.map((_, r) => Array.from({ length: S }, (_, s) => ({ 0: 4, 2: 3, 4: 2, 6: 3, 8: 1, 12: 2, 14: 4 })[s] === r))
    };
    const tracks = { drums: { vol: 0.9, mute: false, solo: false }, mel: { vol: 0.8, mute: false, solo: false }, bass: { vol: 0.8, mute: false, solo: false } };
    const gains = {};
    function gainFor(id) { if (!gains[id]) { ac(); gains[id] = ctx.createGain(); gains[id].connect(master); } return gains[id]; }
    function mix() {
      if (!ctx) return; const anySolo = Object.values(tracks).some(t => t.solo);
      Object.entries(tracks).forEach(([id, t]) => { const on = anySolo ? t.solo : !t.mute; gainFor(id).gain.setTargetAtTime(on ? t.vol : 0, ctx.currentTime, 0.02); });
      root.querySelectorAll('[data-track]').forEach(el => { const t = tracks[el.dataset.track]; el.classList.toggle('muted', anySolo ? !t.solo : t.mute); el.querySelectorAll('[data-act=mute]').forEach(b => b.setAttribute('aria-pressed', t.mute)); el.querySelectorAll('[data-act=solo]').forEach(b => b.setAttribute('aria-pressed', t.solo)); });
    }
    function build(name, rows) {
      const el = root.querySelector(`[data-grid=${name}]`); if (!el) return;
      el.style.setProperty('--rows', rows); el.style.setProperty('--steps', S);
      el.innerHTML = grid[name].map((row, r) => row.map((on, s) => `<button class="cell${on ? ' sel' : ''}${s % 4 === 0 ? ' beat' : ''}" data-r="${r}" data-s="${s}" aria-pressed="${on}" aria-label="Reihe ${r + 1}, Schritt ${s + 1}"></button>`).join('')).join('');
      el.addEventListener('click', e => {
        const b = e.target.closest('.cell'); if (!b) return;
        const r = +b.dataset.r, s = +b.dataset.s, v = !grid[name][r][s];
        grid[name][r][s] = v; b.classList.toggle('sel', v); b.setAttribute('aria-pressed', v);
        if (v) name === 'drums' ? drum[DR[r]]({ dest: gainFor('drums') }) : mallet(MEL[r], { dest: gainFor('mel') });
      });
    }
    build('drums', DR.length); build('mel', MEL.length);
    let rec = false;
    const clk = clock(cfg.bpm || 96, S, (s, t) => {
      grid.drums.forEach((row, r) => { if (row[s]) drum[DR[r]]({ t, dest: gainFor('drums'), v: r === 2 ? (s % 4 === 0 ? 0.9 : 0.6) : 1 }); });
      grid.mel.forEach((row, r) => { if (row[s]) mallet(MEL[r], { t, dest: gainFor('mel') }); });
      if (BASS[s] != null) pluck(BASS[s], { t, dest: gainFor('bass'), v: 0.9, cut: 900 });
    }, s => {
      root.querySelectorAll('.cell.now').forEach(b => b.classList.remove('now'));
      if (s >= 0) root.querySelectorAll(`.cell[data-s="${s}"]`).forEach(b => b.classList.add('now'));
      root.style.setProperty('--step', s < 0 ? 0 : s);
      root.classList.toggle('playing', s >= 0);
    });
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const act = b.dataset.act, tr = b.closest('[data-track]');
      if (act === 'play') { ac(); mix(); const p = clk.toggle(); root.querySelectorAll('[data-act=play]').forEach(x => x.setAttribute('aria-pressed', p)); if (!p) { rec = false; root.querySelectorAll('[data-act=rec]').forEach(x => x.setAttribute('aria-pressed', false)); } }
      if (act === 'rec') { rec = !rec; root.querySelectorAll('[data-act=rec]').forEach(x => x.setAttribute('aria-pressed', rec)); if (rec && !clk.playing) { mix(); clk.start(); root.querySelectorAll('[data-act=play]').forEach(x => x.setAttribute('aria-pressed', true)); } }
      if (act === 'clear') { grid.mel.forEach(r => r.fill(false)); root.querySelectorAll('[data-grid=mel] .cell').forEach(x => { x.classList.remove('sel'); x.setAttribute('aria-pressed', false); }); }
      if (tr && (act === 'mute' || act === 'solo')) { const t = tracks[tr.dataset.track]; t[act] = !t[act]; ac(); mix(); }
    });
    root.addEventListener('input', e => {
      const el = e.target;
      if (el.dataset.vol) { tracks[el.dataset.vol].vol = +el.value; ac(); mix(); }
      if (el.dataset.bpm != null) { clk.bpm = +el.value; root.querySelectorAll('[data-bpm-out]').forEach(o => { o.textContent = el.value; }); }
    });
    const padRoot = root.querySelector('[data-pads]');
    if (padRoot) surface(padRoot, '[data-pad]', {
      glide: false,
      down(p) {
        const r = +p.dataset.pad; mallet(MEL[r], { dest: gainFor('mel') }); p.classList.add('on');
        if (rec && clk.playing) {
          const spb = 60 / clk.bpm / 4; const s = (clk.step + (ctx.currentTime % spb > spb / 2 ? 1 : 0)) % S;
          grid.mel[r][s] = true; const b = root.querySelector(`[data-grid=mel] .cell[data-r="${r}"][data-s="${s}"]`); if (b) { b.classList.add('sel'); b.setAttribute('aria-pressed', true); }
        }
      },
      up(p) { p.classList.remove('on'); }
    });
    return { clock: clk, tracks, grid, mix };
  }

  /* ---------- Vorlesen (Systemsprachausgabe als Prototyp) ---------- */
  function say(text) {
    const cap = document.getElementById('say');
    if (cap) { cap.textContent = text; cap.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => cap.classList.remove('on'), Math.max(2500, text.length * 70)); }
    const s = window.speechSynthesis; if (!s) return;
    try {
      s.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'de-DE'; u.rate = 0.95;
      const v = s.getVoices().find(x => x.lang && x.lang.toLowerCase().startsWith('de')); if (v) u.voice = v;
      s.speak(u);
    } catch (e) { /* Untertitel bleibt als Fallback */ }
  }

  /* ---------- Tag/Nacht, Lernstufe, Routing ---------- */
  const root = document.documentElement;
  // Sofort setzen, damit Module beim Laden schon Stufe und Modus kennen
  root.dataset.level = store.get('level', 'entdecker');
  root.dataset.mode = store.get('mode', (root.dataset.theme === 'dark' || (!root.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches)) ? 'night' : 'day');
  function setMode(m) { root.dataset.mode = m; store.set('mode', m); document.querySelectorAll('[data-mode-toggle]').forEach(b => b.setAttribute('aria-pressed', m === 'night')); dispatchEvent(new CustomEvent('kwmode', { detail: m })); }
  function setLevel(l) { root.dataset.level = l; store.set('level', l); document.querySelectorAll('[data-level]').forEach(b => { if (b !== root) b.setAttribute('aria-pressed', b.dataset.level === l); }); dispatchEvent(new CustomEvent('kwlevel', { detail: l })); }
  function initUI(def) {
    const sysNight = root.dataset.theme === 'dark' || (!root.dataset.theme && matchMedia('(prefers-color-scheme: dark)').matches);
    setMode(store.get('mode', sysNight ? 'night' : 'day'));
    setLevel(store.get('level', 'entdecker'));
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-mode-toggle],[data-level],[data-say],[data-preview]');
      if (!t || t === root) return;
      if (t.hasAttribute('data-mode-toggle')) setMode(root.dataset.mode === 'night' ? 'day' : 'night');
      else if (t.dataset.level) setLevel(t.dataset.level);
      if (t.dataset.say) say(t.dataset.say);
      if (t.dataset.preview && preview[t.dataset.preview]) preview[t.dataset.preview]();
    });
    const show = () => {
      const id = location.hash.slice(1) || def; const tgt = document.getElementById(id);
      const scr = tgt && tgt.classList.contains('screen') ? tgt : document.getElementById(def);
      panic();
      document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s === scr));
      root.dataset.screen = scr.id;
      document.querySelectorAll('[data-nav]').forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#' + scr.id ? 'page' : 'false'));
      dispatchEvent(new CustomEvent('kwscreen', { detail: scr.id }));
    };
    addEventListener('hashchange', show); show();
  }
  function profile(name) { if (name) store.set('profile', name); return store.get('profile', ''); }

  return { ac, hz, piano, pluck, mallet, tone, synth, drum, preview, surface, keyboard, bindPiano, staff, guide, SONGS, clock, studio, say, initUI, setMode, setLevel, noteName, NAMES, COLORS, isBlack, RANGE, store, profile, panic };
})();
