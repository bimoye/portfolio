/* The six strings behind the page. They are not tuned like a guitar: they always hold one chord of a progression.
   A strum plays the chord and the next strum moves on. Scrolling picks through it a string at a time, then moves on. */

// Each chord is six notes, low string to high, as MIDI numbers.
export const STYLES = {
  rnb: [
    ['Fmaj9', [41, 52, 57, 60, 64, 67]], ['E7♯9', [40, 50, 56, 59, 62, 67]], ['Am9', [45, 52, 55, 60, 64, 71]], ['Gm9', [43, 53, 58, 62, 65, 69]],
    ['C13', [48, 55, 58, 64, 69, 74]], ['Fmaj9', [41, 52, 57, 60, 64, 67]], ['Fm9', [41, 51, 56, 60, 63, 67]], ['Cmaj9', [48, 55, 59, 62, 64, 67]],
  ],
  jazz: [
    ['Fm9', [41, 51, 56, 60, 63, 67]], ['B♭13', [46, 56, 62, 65, 67, 72]], ['E♭maj9', [51, 55, 62, 65, 70, 74]], ['A♭maj7♯11', [44, 55, 60, 62, 67, 72]],
    ['Dm7♭5', [50, 56, 60, 65, 68, 72]], ['G7♭9', [43, 53, 59, 63, 68, 71]], ['Cm9', [48, 55, 58, 62, 63, 67]], ['C7♭9', [48, 58, 64, 67, 70, 73]],
  ],
};

// Keeps track of where the progression is. Pure, so it can be tested without a page.
export class Player {
  constructor(style = 'rnb') { this.pick(style); }
  pick(style) { this.chords = STYLES[style]; this.at = 0; this.last = -1e9; this.dir = 0; this.count = 0; this.step = 0; }
  get name() { return this.chords[this.at][0]; }
  note(string) { return this.chords[this.at][1][string]; }
  next() { this.at = (this.at + 1) % this.chords.length; this.count = 0; this.step = 0; }
  // A string was crossed. A pause, or turning back after most of a strum, starts the next chord.
  strum(string, dir, t) {
    const fresh = t - this.last > 420 || (dir !== this.dir && this.count >= 4);
    if (fresh && this.count > 0) this.next();
    this.last = t; this.dir = dir; this.count++;
    return this.note(string);
  }
  // One step of scrolling: low to high going down the page, high to low going up, then the next chord.
  roll(dir) {
    if (this.step >= 6) this.next();
    const string = dir > 0 ? this.step : 5 - this.step;
    this.step++; this.count = 0;
    return string;
  }
}

function start() {
  const cvs = document.getElementById('strings');
  const ctx = cvs.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const player = new Player();
  const N = 72;
  let W = 0, H = 0, dpr = 1, rule, lit;
  // strings[0] is the lowest note and the lowest on screen, like tab
  const strings = Array.from({ length: 6 }, (_, i) => ({ i, y: 0, w: 1 + (5 - i) * 0.45, pos: new Float32Array(N), vel: new Float32Array(N), energy: 0 }));

  function colours() {
    const css = getComputedStyle(document.documentElement);
    rule = css.getPropertyValue('--color-rule-2').trim(); lit = css.getPropertyValue('--color-accent').trim();
  }
  const finger = matchMedia('(pointer: coarse)').matches;
  function layout() {
    // On phones the address bar slides in and out as you scroll. That changes the height a little, over and over: ignore it.
    if (finger && W === innerWidth && Math.abs(innerHeight - H) < 180) return;
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = finger ? cvs.offsetHeight || innerHeight : innerHeight;
    cvs.width = W * dpr; cvs.height = H * dpr;
    strings.forEach((s) => { s.y = H * 0.16 + ((H * 0.62) / 5) * (5 - s.i); });
    draw();
  }

  /* ---------- sound: a soft plucked string with a little room around it, only once the switch is on ---------- */
  let ac = null, dry, wet, on = false, ringing = [];
  const cache = new Map();
  function setup() {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const out = ac.createDynamicsCompressor(); out.threshold.value = -20; out.ratio.value = 3; out.connect(ac.destination);
    dry = ac.createGain(); dry.connect(out);
    const len = ac.sampleRate * 2.4, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.4; }
    const room = ac.createConvolver(); room.buffer = ir;
    wet = ac.createGain(); wet.gain.value = 0.22; wet.connect(room).connect(out);
  }
  function tone(midi) {
    if (cache.has(midi)) return cache.get(midi);
    const f = 440 * 2 ** ((midi - 69) / 12), sr = ac.sampleRate, p = Math.round(sr / f - 0.5), ring = new Float32Array(p), len = Math.floor(sr * 3);
    for (let i = 0; i < p; i++) ring[i] = Math.random() * 2 - 1;
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < p; i++) ring[i] = (ring[i] + ring[(i + p - 1) % p]) / 2; // a thumb, not a pick
    const buffer = ac.createBuffer(1, len, sr), d = buffer.getChannelData(0);
    let peak = 0;
    for (let i = 0, k = 0; i < len; i++) { const n = (k + 1) % p; d[i] = ring[k]; peak = Math.max(peak, Math.abs(d[i])); ring[k] = 0.4992 * (ring[k] + ring[n]); k = n; }
    for (let i = 0; i < len; i++) d[i] /= peak;
    const t = { buffer, rate: f / (sr / (p + 0.5)) };     // the loop is a whole number of samples, so nudge it exactly in tune
    cache.set(midi, t);
    return t;
  }
  function sound(midi, vel, chord) {
    if (!on || !ac) return;
    const t = ac.currentTime;
    ringing = ringing.filter((r) => { if (r.end < t) return false; if (r.chord !== chord) { r.g.gain.cancelScheduledValues(t); r.g.gain.setTargetAtTime(0, t, 0.16); r.end = Math.min(r.end, t + 1); } return r.chord === chord; });
    const { buffer, rate } = tone(midi), src = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain(), pan = ac.createStereoPanner();
    src.buffer = buffer; src.playbackRate.value = rate;
    lp.type = 'lowpass'; lp.frequency.value = 1500 + vel * 2200;
    pan.pan.value = (midi - 57) / 60;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.1 + vel * 0.14, t + 0.004); g.gain.setTargetAtTime(0, t + 1.3, 0.5);
    src.connect(lp).connect(g).connect(pan); pan.connect(dry); pan.connect(wet);
    src.start(t); src.stop(t + 3);
    ringing.push({ g, chord, end: t + 3 });
  }

  const name = document.getElementById('chord');
  let plays = 0, shown = '';
  function pluck(s, x, amt, midi) {
    const at = Math.max(2, Math.min(N - 3, Math.round((x / W) * (N - 1)))), a = Math.max(-26, Math.min(26, amt));
    for (let j = 1; j < N - 1; j++) { s.pos[j] += a * (j <= at ? j / at : (N - 1 - j) / (N - 1 - at)); s.vel[j] = 0; }
    s.energy = 1;
    if (midi) {
      if (player.name !== shown) { shown = player.name; plays++; name.textContent = shown; }
      sound(midi, Math.min(1, Math.abs(a) / 22), plays);
    }
    wake();
  }

  /* ---------- pointer and touch: crossing a string plays it ---------- */
  let px = null, py = null;
  function move(x, y) {
    if (px !== null && y !== py) {
      const crossed = strings.filter((s) => (py - s.y) * (y - s.y) < 0).sort((a, b) => (y > py ? a.y - b.y : b.y - a.y));
      for (const s of crossed) pluck(s, px + (x - px) * ((s.y - py) / (y - py)), (y - py) * 0.9 + (y > py ? 6 : -6), player.strum(s.i, Math.sign(y - py), performance.now()));
    }
    px = x; py = y;
  }
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') move(e.clientX, e.clientY); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { px = py = null; });
  // On a phone, dragging means scrolling, and scrolling already plays the chord. A tap near a string strums it.
  addEventListener('click', (e) => {
    if (!finger || e.target.closest('a, button, input, label, [tabindex]')) return;
    const near = strings.reduce((a, b) => (Math.abs(b.y - e.clientY) < Math.abs(a.y - e.clientY) ? b : a));
    if (Math.abs(near.y - e.clientY) > 60) return;
    player.next(); strings.forEach((s) => setTimeout(() => pluck(s, e.clientX, 10, player.note(s.i)), s.i * 45));
  });

  /* ---------- scrolling: one string every so many pixels, never faster than the ear can follow ---------- */
  let lastY = scrollY, travel = 0, lastRoll = 0;
  addEventListener('scroll', () => {
    const d = scrollY - lastY, t = performance.now(); lastY = scrollY;
    if (reduce || !d) return;
    if (Math.sign(d) !== Math.sign(travel)) travel = 0;
    travel += d;
    if (Math.abs(travel) < 55 || t - lastRoll < 95) return;
    const dir = Math.sign(travel), i = player.roll(dir);
    travel = 0; lastRoll = t;
    pluck(strings[i], W * (0.35 + 0.06 * i), dir * Math.min(13, 6 + Math.abs(d) * 0.12), player.note(i));
  }, { passive: true });

  /* ---------- drawing ---------- */
  function step() {
    let any = false;
    for (const s of strings) {
      if (s.energy < 0.002) continue;
      any = true;
      const k = 0.42, damp = 0.985 - (5 - s.i) * 0.002;
      for (let sub = 0; sub < 2; sub++) {
        for (let j = 1; j < N - 1; j++) s.vel[j] = (s.vel[j] + k * (s.pos[j - 1] + s.pos[j + 1] - 2 * s.pos[j])) * damp;
        for (let j = 1; j < N - 1; j++) s.pos[j] += s.vel[j];
      }
      let e = 0; for (let j = 0; j < N; j++) e = Math.max(e, Math.abs(s.pos[j]));
      s.energy = Math.min(1, e / 12);
      if (e < 0.05) { s.pos.fill(0); s.vel.fill(0); s.energy = 0; }
    }
    return any;
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (const s of strings) {
      ctx.beginPath();
      for (let j = 0; j < N; j++) { const x = (j / (N - 1)) * W, y = s.y + (reduce ? 0 : s.pos[j]); if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.lineWidth = s.w;
      ctx.strokeStyle = rule; ctx.globalAlpha = 1; ctx.stroke();
      if (s.energy > 0.01 && !reduce) { ctx.strokeStyle = lit; ctx.globalAlpha = Math.min(0.9, s.energy); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }
  let running = false;
  function frame() { const any = step(); draw(); if (any && !document.hidden) requestAnimationFrame(frame); else running = false; }
  function wake() { if (reduce || running) return; running = true; requestAnimationFrame(frame); }

  /* ---------- controls ---------- */
  const btn = document.getElementById('sound');
  btn.addEventListener('click', () => {
    on = !on;
    btn.setAttribute('aria-pressed', on); btn.textContent = on ? 'Sound on' : 'Sound off';
    if (on && !ac) setup();
    if (ac?.state === 'suspended') ac.resume();
    if (on) strings.forEach((s) => setTimeout(() => pluck(s, W * 0.7, 9, player.note(s.i)), s.i * 55)); // answer with a chord
    else { const t = ac.currentTime; ringing.forEach((r) => { r.g.gain.cancelScheduledValues(t); r.g.gain.setTargetAtTime(0, t, 0.05); }); ringing = []; }
  });
  const styles = document.querySelectorAll('[data-style]');
  styles.forEach((b) => b.addEventListener('click', () => {
    player.pick(b.dataset.style);
    styles.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    strings.forEach((s) => setTimeout(() => pluck(s, W * 0.7, 9, player.note(s.i)), s.i * 55));
  }));
  addEventListener('shade', () => { colours(); draw(); });
  addEventListener('resize', layout);
  name.textContent = shown = player.name;
  colours(); layout();
  // one silent strum on load so the strings announce themselves
  if (!reduce) setTimeout(() => strings.forEach((s) => setTimeout(() => pluck(s, W * 0.72, 7), (5 - s.i) * 70)), 500);
}
if (typeof document !== 'undefined') start();
