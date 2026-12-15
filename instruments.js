/* The instruments: pick one, read the fact, play a detailed 3D outline of it (three.js),
   or press the demo button for about twelve seconds of it played properly.
   All sound is made in the browser with Web Audio; nothing to download. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const INST = {
  guitar: { years: '5', unit: 'years on guitar', fact: 'The strings behind this page. A semi-hollow here, clean and warm, open-tuned to a lush R&B chord.', hint: 'Hold and drag across the strings to strum. Faster strums play louder.', tool: 'pick', cam: { t: [1.2, 0, 0], az: 0, el: 0.12, d: 13 } },
  bass:   { years: '4', unit: 'years on bass', fact: 'Four strings, E A D G, with the round, warm tone of a church bass.', hint: 'Hold and drag across the strings, or tap one.', tool: 'pick', cam: { t: [1.6, 0, 0], az: 0, el: 0.12, d: 14.5 } },
  piano:  { years: '2', unit: 'years on piano', fact: 'Two octaves of a warm, soft electric piano.', hint: 'Tap the keys, or hold and slide along them.', tool: 'finger', cam: { t: [0, 0, 0.3], az: 0, el: 0.8, d: 11 } },
  drums:  { years: '10', unit: 'years-ish on drums', fact: 'My first instrument, and my worst.', hint: 'Every drum and cymbal plays. Hit them.', tool: 'stick', cam: { t: [0, 1.9, 0], az: 0, el: 0.28, d: 10.5 } },
  dundun: { years: '1', unit: 'year on talking drum', fact: 'The gángan, a Yoruba talking drum. Squeeze the cords and the pitch rises.', hint: 'Hit the drum, then keep holding and drag up to squeeze the cords. Arrow keys squeeze too.', tool: 'hook', cam: { t: [0, 0.3, 0], az: 0.15, el: 0.16, d: 8.5 } },
};

/* ======================= sound ======================= */
let ac, comp, verb, bus, NOISE;
function A() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    comp = ac.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    const master = ac.createGain(); master.gain.value = 0.85; comp.connect(master).connect(ac.destination);
    const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    verb = ac.createConvolver(); verb.buffer = ir; verb.connect(comp);
    NOISE = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const nd = NOISE.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    newBus();
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
// every voice goes through a bus, so a demo can be silenced at once by swapping buses
function newBus() { bus = { dry: ac.createGain(), wet: ac.createGain() }; bus.dry.connect(comp); bus.wet.connect(verb); }
function hushBus() { if (!bus) return; const t = ac.currentTime; [bus.dry, bus.wet].forEach((g) => { g.gain.setTargetAtTime(0, t, 0.05); }); newBus(); }
const send = (node, wet) => { node.connect(bus.dry); const s = ac.createGain(); s.gain.value = wet; node.connect(s).connect(bus.wet); };
const now = () => A().currentTime;
function noise(t, dur, type, freq, q, gain, wet, decay = dur) {
  const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = NOISE;
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
  n.connect(f).connect(g); send(g, wet); n.start(t, Math.random()); n.stop(t + dur + 0.05);
}
function ks(f, secs, decay, soft) {
  const sr = A().sampleRate, n = Math.floor(sr * secs), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0);
  const p = Math.max(2, Math.round(sr / f)), r = new Float32Array(p);
  for (let i = 0; i < p; i++) r[i] = Math.random() * 2 - 1;
  for (let pass = 0; pass < soft; pass++) for (let i = 1; i < p; i++) r[i] = (r[i] + r[i - 1]) / 2;
  for (let i = 0, k = 0; i < n; i++) { const j = (k + 1) % p; d[i] = r[k]; r[k] = decay * (r[k] + r[j]); k = j; }
  return b;
}
// R&B guitar: clean neck pickup, warm, a slow chorus and a room. slide = semitones it slides up from
function guitar(f, vel = 0.7, t = now(), { slide = 0, mute = false } = {}) {
  const s = ac.createBufferSource(); s.buffer = ks(f, mute ? 0.5 : 3, 0.4993, 1);
  if (slide) { s.playbackRate.setValueAtTime(Math.pow(2, -slide / 12), t); s.playbackRate.exponentialRampToValueAtTime(1, t + 0.09); }
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 95;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = mute ? 1300 : 2600 + vel * 1400;
  const out = ac.createGain(); out.gain.setValueAtTime(0.2 + vel * 0.14, t);
  out.gain.setTargetAtTime(0.0001, t + (mute ? 0.05 : 1.6), mute ? 0.05 : 0.6);
  // chorus: a short delay wobbling under the dry note
  const dl = ac.createDelay(0.05), lfo = ac.createOscillator(), lg = ac.createGain(), cg = ac.createGain();
  dl.delayTime.value = 0.014; lfo.frequency.value = 0.8; lg.gain.value = 0.003; cg.gain.value = 0.5;
  lfo.connect(lg).connect(dl.delayTime); lfo.start(t); lfo.stop(t + 3.2);
  s.connect(hp).connect(lp).connect(out); out.connect(dl).connect(cg);
  send(out, 0.3); send(cg, 0.3); s.start(t);
}
// gospel bass: round fingerstyle tone, a little growl, slides into notes, long sustain unless dur says
function bass(f, vel = 0.7, t = now(), { slide = 0, dur = 2.6 } = {}) {
  const amp = ac.createGain(), lp = ac.createBiquadFilter();
  lp.type = 'lowpass'; lp.Q.value = 1.6; lp.frequency.setValueAtTime(600 + vel * 900, t); lp.frequency.exponentialRampToValueAtTime(240, t + 0.4);
  amp.gain.setValueAtTime(0.0001, t); amp.gain.exponentialRampToValueAtTime(0.42 + vel * 0.3, t + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.3 * (0.5 + vel * 0.5), t + 0.35);
  amp.gain.setTargetAtTime(0.0001, t + Math.max(0.1, dur - 0.1), dur > 1 ? 0.45 : 0.06);
  [['sine', 1, 1], ['triangle', 1, 0.45], ['sawtooth', 1, 0.16], ['sine', 2, 0.1]].forEach(([type, m, v]) => {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; g.gain.value = v;
    if (slide) { o.frequency.setValueAtTime(f * m * Math.pow(2, -slide / 12), t); o.frequency.exponentialRampToValueAtTime(f * m, t + 0.11); } else o.frequency.value = f * m;
    o.connect(g).connect(lp); o.start(t); o.stop(t + dur + 2.5);
  });
  lp.connect(amp); send(amp, 0.1);
  noise(t, 0.03, 'lowpass', 900, 0.7, 0.1 * vel, 0, 0.025);
}
// keys: warm, soft electric piano with a slow tape wobble and long sustain
function keys(f, vel = 0.6, t = now()) {
  const amp = ac.createGain(), lp = ac.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(2400 + vel * 1600, t); lp.frequency.exponentialRampToValueAtTime(900, t + 2.5);
  amp.gain.setValueAtTime(0.0001, t); amp.gain.exponentialRampToValueAtTime(0.16 + vel * 0.12, t + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.1, t + 0.5); amp.gain.exponentialRampToValueAtTime(0.0001, t + 5);
  const wob = ac.createOscillator(), wg = ac.createGain(); wob.frequency.value = 0.45; wg.gain.value = 5; wob.connect(wg); wob.start(t); wob.stop(t + 5.2);
  const trem = ac.createGain(), tl = ac.createOscillator(), tg = ac.createGain(); trem.gain.value = 0.85; tl.frequency.value = 3.2; tg.gain.value = 0.12; tl.connect(tg).connect(trem.gain); tl.start(t); tl.stop(t + 5.2);
  [[1, 1], [2, 0.36], [3, 0.1], [4, 0.05]].forEach(([m, v]) => [-5, 5].forEach((det) => {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = m === 1 ? 'triangle' : 'sine'; o.frequency.value = f * m; o.detune.value = det; wg.connect(o.detune);
    g.gain.setValueAtTime(v / 2, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 5 / m); o.connect(g).connect(lp); o.start(t); o.stop(t + 5.2);
  }));
  noise(t, 0.04, 'bandpass', 2500, 0.8, 0.018 * vel, 0, 0.03);
  lp.connect(amp).connect(trem); send(trem, 0.32);
}
function tom(f, t, vel) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.08); g.gain.setValueAtTime(0.7 * vel, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.7); o.connect(g); send(g, 0.12); o.start(t); o.stop(t + 0.75); noise(t, 0.05, 'lowpass', 1800, 0.7, 0.15 * vel, 0.05); }
function drum(kind, vel = 0.8, t = now()) {
  if (kind === 'kick') { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.25); g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); o.connect(g); send(g, 0.04); o.start(t); o.stop(t + 0.55); noise(t, 0.02, 'lowpass', 3000, 0.7, 0.2 * vel, 0); }
  if (kind === 'snare') { noise(t, 0.22, 'bandpass', 2000, 0.6, 0.6 * vel, 0.16, vel < 0.35 ? 0.08 : 0.22); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(230, t); o.frequency.exponentialRampToValueAtTime(175, t + 0.08); g.gain.setValueAtTime(0.4 * vel, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14); o.connect(g); send(g, 0.1); o.start(t); o.stop(t + 0.16); }
  if (kind === 'hat') noise(t, 0.07, 'highpass', 7500, 0.7, 0.3 * vel, 0.05, 0.05 + vel * 0.03);
  if (kind === 'open') noise(t, 0.45, 'highpass', 6500, 0.7, 0.25 * vel, 0.08);
  if (kind === 'tom1') tom(220, t, vel);
  if (kind === 'tom2') tom(165, t, vel);
  if (kind === 'floor') tom(105, t, vel);
  if (kind === 'crash') noise(t, 1.9, 'highpass', 3000, 0.5, 0.35 * vel, 0.25, 1.8);
  if (kind === 'ride') { noise(t, 1.1, 'bandpass', 6000, 1.5, 0.2 * vel, 0.15, 1); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'square'; o.frequency.value = vel > 0.7 ? 2400 : 3150; g.gain.setValueAtTime((vel > 0.7 ? 0.06 : 0.03) * vel, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.9); o.connect(g); send(g, 0.1); o.start(t); o.stop(t + 1); }
}
// gángan: one hit; its pitch follows how hard the cords are squeezed
const dunF = (sq) => 120 * Math.pow(2, sq * 1.1);
let dunVoices = [];
function dunHit(sq, vel = 0.8, t = now()) {
  const f = dunF(sq), g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.75 * vel, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
  const o1 = ac.createOscillator(), o2 = ac.createOscillator(), g2 = ac.createGain(); g2.gain.value = 0.25;
  o1.frequency.setValueAtTime(f * 1.3, t); o1.frequency.exponentialRampToValueAtTime(f, t + 0.06);
  o2.frequency.setValueAtTime(f * 1.95, t); o2.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.06);
  o1.connect(g); o2.connect(g2).connect(g); send(g, 0.12);
  o1.start(t); o2.start(t); o1.stop(t + 1.6); o2.stop(t + 1.6);
  dunVoices = [[o1, 1], [o2, 1.5]];
  noise(t, 0.08, 'lowpass', 1000, 0.7, 0.4 * vel, 0.05, 0.06);
  return dunVoices;
}
const dunBend = (sq, voices = dunVoices, t) => { if (!ac) return; const at = t ?? ac.currentTime + 0.065; voices.forEach(([o, r]) => o.frequency.setTargetAtTime(dunF(sq) * r, at, 0.05)); };

/* ======================= 3D ======================= */
const stage = document.getElementById('stage');
const demoBtn = document.getElementById('demo');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// token colours (oklch) turned into rgb through a canvas
const swatch = document.createElement('canvas').getContext('2d');
const tok = (name) => { swatch.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); swatch.fillRect(0, 0, 1, 1); const [r, g, b] = swatch.getImageData(0, 0, 1, 1).data; return new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace); };
const C = { line: tok('--color-accent'), dim: tok('--color-accent-2'), fill: tok('--color-paper-3'), deep: tok('--color-paper-2'), ink: tok('--color-ink') };

let renderer, scene, camera, root, rig = null;
let current = 'guitar', squeeze = 0, held = false, tool, timers = [], demoUntil = 0;
const animated = [];   // things that move after a hit: { update(dt, t) }

const fillMat = (c = C.fill) => new THREE.MeshBasicMaterial({ color: c, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const lineMat = (c = C.line) => new THREE.LineBasicMaterial({ color: c });
const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
function solid(geom, { edge = 24, fill = C.fill, line = C.line } = {}) {
  const m = new THREE.Mesh(geom, fillMat(fill));
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom, edge), lineMat(line)));
  return m;
}
const line = (points, c = C.line) => new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), lineMat(c));
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const at = (o, x, y, z = 0) => { o.position.set(x, y, z); return o; };
function flashLines(obj) {
  obj.traverse((o) => { if (o.material && (o.isLine || o.isLineSegments)) { o.material.color.copy(C.ink); clearTimeout(o._t); o._t = setTimeout(() => o.material.color.copy(o.userData.base || C.line), 160); } });
}
function remember(obj) { obj.traverse((o) => { if (o.material && (o.isLine || o.isLineSegments)) o.userData.base = o.material.color.clone(); }); }

/* ---------- strings that ring ---------- */
function makeString(a, b, width, info) {
  const N = 40, pts = []; for (let i = 0; i < N; i++) pts.push(a.clone().lerp(b, i / (N - 1)));
  const geo = new THREE.BufferGeometry().setFromPoints(pts), ln = new THREE.Line(geo, lineMat(C.ink));
  const g = new THREE.Group(); g.add(ln);
  const len = a.distanceTo(b), mid = a.clone().lerp(b, 0.5);
  const box = new THREE.Mesh(new THREE.BoxGeometry(len, width, 0.7), hitMat); box.position.copy(mid); box.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
  box.userData = { ...info, kind: 'string', ring: g }; g.add(box);
  const st = { amp: 0, t: 0 };
  g.userData.pluck = (v) => { st.amp = 0.05 + v * 0.07; st.t = 0; };
  animated.push({ update(dt) {
    if (st.amp < 0.001) return; st.t += dt; const amp = st.amp * Math.exp(-st.t * 2.2); if (amp < 0.001) { st.amp = 0; }
    const p = geo.attributes.position; for (let i = 0; i < N; i++) { const s = i / (N - 1); const base = a.clone().lerp(b, s); p.setXYZ(i, base.x, base.y + amp * Math.sin(Math.PI * s) * Math.sin(st.t * 55 + s), base.z); } p.needsUpdate = true;
  } });
  return g;
}
function shapeFrom(points) { const s = new THREE.Shape(); s.moveTo(points[0][0], points[0][1]); s.splineThru(points.slice(1).map(([x, y]) => new THREE.Vector2(x, y))); return s; }
function frets(group, x0, x1, w0, w1, z, n = 15) {
  for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * (1 - Math.pow(2, -i / 12)) * 1.55; if (x > x1 - 0.1) break; const w = w0 + ((w1 - w0) * (x - x0)) / (x1 - x0); group.add(line([V(x, -w / 2, z), V(x, w / 2, z)], C.dim)); if ([3, 5, 7, 9, 12, 15].includes(i)) { const px = (x + (x0 + (x1 - x0) * (1 - Math.pow(2, -(i - 1) / 12)) * 1.55)) / 2; const d = new THREE.Mesh(new THREE.CircleGeometry(0.05, 10), new THREE.MeshBasicMaterial({ color: C.dim })); d.position.set(px, i === 12 ? 0.12 : 0, z + 0.001); group.add(d); if (i === 12) { const d2 = d.clone(); d2.position.y = -0.12; group.add(d2); } } }
}

/* ---------- builders ---------- */
const BUILD = {
  guitar() {
    const g = new THREE.Group(), T = 0.5, top = T / 2 + 0.06;
    // semi-hollow double-cut body
    const up = [[-5, 0], [-4.9, 1.3], [-4.3, 2.05], [-3.3, 2.0], [-2.45, 1.45], [-1.6, 1.85], [-0.7, 2.0], [-0.15, 1.6], [-0.35, 1.05], [0, 0.65]];
    const s = new THREE.Shape(); s.moveTo(-5, 0); s.splineThru(up.slice(1).map(([x, y]) => new THREE.Vector2(x, y))); s.lineTo(0, -0.65); s.splineThru(up.slice(0, -1).reverse().map(([x, y]) => new THREE.Vector2(x, -y)));
    const body = solid(new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 40 }), { edge: 30 }); body.position.z = -T / 2; g.add(body);
    // f-holes, binding line, pickguard
    [1, -1].forEach((k) => g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3([V(-3.1, 1.25 * k, top), V(-2.5, 1.05 * k, top), V(-2.0, 1.25 * k, top), V(-1.4, 1.05 * k, top)]).getPoints(30)), lineMat())));
    const guard = shapeFrom([[-2.2, -0.75], [-1.6, -1.55], [-0.6, -1.7], [-0.25, -1.1], [-0.6, -0.7]]);
    g.add(at(new THREE.Line(new THREE.BufferGeometry().setFromPoints(guard.getPoints(30).map((p) => V(p.x, p.y, top))), lineMat(C.dim)), 0, 0, 0.001));
    // pickups, bridge, tailpiece, knobs, switch
    [-2.55, -1.3].forEach((x) => { g.add(at(solid(new THREE.BoxGeometry(0.42, 1.05, 0.14)), x, 0, top + 0.07)); for (let i = 0; i < 6; i++) g.add(at(new THREE.Mesh(new THREE.CircleGeometry(0.03, 8), new THREE.MeshBasicMaterial({ color: C.line })), x - 0.08, -0.4 + i * 0.16, top + 0.145)); });
    g.add(at(solid(new THREE.BoxGeometry(0.16, 0.95, 0.2)), -3.3, 0, top + 0.1));
    g.add(at(solid(new THREE.BoxGeometry(0.22, 0.85, 0.08)), -4.05, 0, top + 0.04));
    [[-3.7, -1.25], [-3.1, -1.55], [-3.9, -0.7], [-3.3, -0.95]].forEach(([x, y]) => g.add(at(solid(new THREE.CylinderGeometry(0.17, 0.19, 0.16, 18)).rotateX(Math.PI / 2), x, y, top + 0.08)));
    g.add(at(solid(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8)).rotateX(Math.PI / 2), -0.6, 1.55, top + 0.15));
    // neck, frets, headstock, tuners
    const neckS = new THREE.Shape(); neckS.moveTo(-0.6, -0.3); neckS.lineTo(6.2, -0.24); neckS.lineTo(6.2, 0.24); neckS.lineTo(-0.6, 0.3); neckS.closePath();
    const neck = solid(new THREE.ExtrudeGeometry(neckS, { depth: 0.3, bevelEnabled: false })); neck.position.z = top - 0.25; g.add(neck);
    frets(g, -0.2, 6.2, 0.6, 0.48, top + 0.051);
    const head = solid(new THREE.ExtrudeGeometry(shapeFrom([[6.2, -0.26], [6.9, -0.52], [7.7, -0.55], [7.95, -0.2], [7.85, 0.1], [7.95, 0.3], [7.7, 0.55], [6.9, 0.52], [6.2, 0.26]]), { depth: 0.18, bevelEnabled: false, curveSegments: 20 })); head.position.z = top - 0.2; g.add(head);
    [6.75, 7.15, 7.55].forEach((x) => [1, -1].forEach((k) => g.add(at(solid(new THREE.CylinderGeometry(0.07, 0.07, 0.35, 10)), x, 0.62 * k, top - 0.1))));
    g.add(at(solid(new THREE.BoxGeometry(0.06, 0.5, 0.06)), 6.2, 0, top + 0.03));
    // strings: an open lush chord (E B D# F# G# C#) for strumming
    const tune = [['E', 82.41], ['B', 123.47], ['D♯', 155.56], ['F♯', 185], ['G♯', 207.65], ['C♯', 277.18]];
    const strings = tune.map(([n, f], i) => { const k = (i - 2.5) / 2.5; const st = makeString(V(-3.3, k * 0.38, top + 0.22), V(6.2, k * 0.2, top + 0.08), 0.13, { f, i, name: n }); g.add(st); return st; });
    g.rotation.z = 0.17; g.rotation.y = -0.12;
    return { group: g, strings };
  },
  bass() {
    const g = new THREE.Group(), T = 0.5, top = T / 2 + 0.06;
    const up = [[-5, 0], [-4.85, 1.5], [-4.05, 2.15], [-3.0, 1.85], [-2.3, 1.35], [-1.5, 1.85], [-0.6, 2.4], [0.25, 2.25], [-0.15, 1.5], [0, 0.6]];
    const lo = [[0, -0.6], [-0.55, -1.3], [-1.0, -1.85], [-2.0, -1.75], [-2.9, -2.0], [-4.0, -2.2], [-4.8, -1.6], [-5, 0]];
    const s = new THREE.Shape(); s.moveTo(-5, 0); s.splineThru(up.slice(1).map(([x, y]) => new THREE.Vector2(x, y))); s.lineTo(0, -0.6); s.splineThru(lo.slice(1).map(([x, y]) => new THREE.Vector2(x, y)));
    const body = solid(new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2, curveSegments: 40 }), { edge: 30 }); body.position.z = -T / 2; g.add(body);
    // pickguard, two single-coil pickups, bridge, control plate, knobs
    const guard = shapeFrom([[-1.0, 1.2], [-0.4, 1.9], [0.05, 1.5], [0.05, -0.9], [-1.2, -1.6], [-2.6, -1.4], [-2.7, -0.5], [-1.8, 0.7], [-1.0, 1.2]]);
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(guard.getPoints(40).map((p) => V(p.x, p.y, top + 0.001))), lineMat(C.dim)));
    [-2.3, -1.25].forEach((x, k) => g.add(at(solid(new THREE.BoxGeometry(0.26, 1.15, 0.13)), x, k ? 0.02 : 0, top + 0.065)));
    g.add(at(solid(new THREE.BoxGeometry(0.5, 1.15, 0.16)), -3.6, 0, top + 0.08));
    const plate = shapeFrom([[-3.0, -1.0], [-2.5, -1.35], [-3.5, -2.0], [-4.1, -1.55], [-3.6, -1.15], [-3.0, -1.0]]);
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(plate.getPoints(30).map((p) => V(p.x, p.y, top + 0.001))), lineMat(C.dim)));
    [[-2.85, -1.3], [-3.3, -1.55], [-3.75, -1.75]].forEach(([x, y]) => g.add(at(solid(new THREE.CylinderGeometry(0.16, 0.18, 0.18, 18)).rotateX(Math.PI / 2), x, y, top + 0.09)));
    const neckS = new THREE.Shape(); neckS.moveTo(-0.6, -0.34); neckS.lineTo(8, -0.25); neckS.lineTo(8, 0.25); neckS.lineTo(-0.6, 0.34); neckS.closePath();
    const neck = solid(new THREE.ExtrudeGeometry(neckS, { depth: 0.3, bevelEnabled: false })); neck.position.z = top - 0.25; g.add(neck);
    frets(g, -0.2, 8, 0.68, 0.5, top + 0.051, 17);
    const head = solid(new THREE.ExtrudeGeometry(shapeFrom([[8, -0.26], [8.2, -0.45], [9.6, -0.3], [9.9, 0.05], [9.6, 0.55], [8.9, 0.62], [8.2, 0.5], [8, 0.26]]), { depth: 0.18, bevelEnabled: false, curveSegments: 20 })); head.position.z = top - 0.2; g.add(head);
    [8.4, 8.8, 9.2, 9.6].forEach((x) => { g.add(at(solid(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 10)).rotateX(Math.PI / 2), x, 0.38, top + 0.05)); g.add(at(solid(new THREE.BoxGeometry(0.2, 0.08, 0.3)), x, 0.75, top - 0.12)); });
    const tune = [['E', 41.2], ['A', 55], ['D', 73.42], ['G', 98]];
    const strings = tune.map(([n, f], i) => { const k = (i - 1.5) / 1.5; const st = makeString(V(-3.6, k * 0.4, top + 0.22), V(8, k * 0.19, top + 0.08), 0.2, { f, i, name: n }); g.add(st); return st; });
    g.rotation.z = 0.15; g.rotation.y = -0.12;
    return { group: g, strings };
  },
  piano() {
    // a suitcase-style electric piano, two octaves shown, on legs with a sustain pedal
    const g = new THREE.Group();
    const W = 7.9, D = 2.9;
    g.add(at(solid(new THREE.BoxGeometry(W + 0.8, 0.7, D)), 0, -0.35, 0));
    g.add(at(solid(new THREE.BoxGeometry(W + 0.8, 0.9, 0.5)), 0, 0.1, -D / 2 + 0.25));                 // back panel
    g.add(at(solid(new THREE.BoxGeometry(0.4, 0.45, D)), -W / 2 - 0.2, 0.2, 0)); g.add(at(solid(new THREE.BoxGeometry(0.4, 0.45, D)), W / 2 + 0.2, 0.2, 0)); // cheeks
    [-2.6, -2.0, -1.4, -0.8].forEach((x) => g.add(at(solid(new THREE.CylinderGeometry(0.14, 0.14, 0.14, 14)), x, 0.62, -D / 2 + 0.3)));    // knobs
    g.add(at(solid(new THREE.BoxGeometry(1.8, 0.04, 0.22)), 2.2, 0.56, -D / 2 + 0.3));                     // name rail
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => g.add(at(solid(new THREE.CylinderGeometry(0.09, 0.07, 3, 10)), a * (W / 2 - 0.1), -2.2, b * (D / 2 - 0.3))));
    g.add(at(solid(new THREE.BoxGeometry(0.7, 0.12, 0.9)).rotateX(-0.2), 0.6, -3.6, 0.9));               // pedal
    g.add(line([V(0.6, -3.55, 0.6), V(0.4, -1.1, 0.4), V(0, -0.7, 0)], C.dim));
    // keys C3..C5
    const whites = [], wn = ['C', 'D', 'E', 'F', 'G', 'A', 'B'], wSemi = [0, 2, 4, 5, 7, 9, 11];
    for (let o = 0; o < 2; o++) wn.forEach((n, k) => whites.push([n, 130.81 * Math.pow(2, (o * 12 + wSemi[k]) / 12)]));
    whites.push(['C', 523.25]);
    const kw = W / whites.length, keys = [];
    whites.forEach(([n, f], k) => { const m = solid(new THREE.BoxGeometry(kw - 0.04, 0.22, 1.9)); at(m, -W / 2 + kw / 2 + k * kw, 0.11, 0.35); m.userData = { kind: 'key', f, name: n, base: m.position.y }; g.add(m); keys.push(m); });
    const bl = [[0, 1], [1, 3], [3, 6], [4, 8], [5, 10]];
    for (let o = 0; o < 2; o++) bl.forEach(([after, semi]) => { const m = solid(new THREE.BoxGeometry(kw * 0.58, 0.26, 1.2), { fill: C.deep }); at(m, -W / 2 + (o * 7 + after + 1) * kw, 0.35, -0.02); m.userData = { kind: 'key', f: 130.81 * Math.pow(2, (o * 12 + semi) / 12), base: m.position.y }; g.add(m); keys.push(m); });
    return { group: g, keys };
  },
  drums() {
    const g = new THREE.Group(), pads = {};
    const drumShell = (r, h, { lugs = 8, head = true } = {}) => {
      const d = new THREE.Group(); d.add(solid(new THREE.CylinderGeometry(r, r, h, 36, 1, false), { edge: 20 }));
      for (let i = 0; i < lugs; i++) { const a = (i / lugs) * Math.PI * 2; d.add(at(solid(new THREE.BoxGeometry(0.05, h * 0.55, 0.06)), Math.cos(a) * (r + 0.03), 0, Math.sin(a) * (r + 0.03))); }
      if (head) d.add(at(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(new THREE.Path().absarc(0, 0, r * 0.94, 0, Math.PI * 2).getPoints(40).map((p) => V(p.x, h / 2 + 0.005, p.y))), lineMat(C.dim)), 0, 0, 0));
      return d;
    };
    const stand = (x, z, y1, y0 = 0) => { const s = new THREE.Group(); s.add(line([V(x, y0 + 0.5, z), V(x, y1, z)], C.dim)); [0, 2.1, 4.2].forEach((a) => s.add(line([V(x, y0 + 0.5, z), V(x + Math.cos(a) * 0.5, y0, z + Math.sin(a) * 0.5)], C.dim))); return s; };
    const cymbal = (r) => { const c = new THREE.Group(); c.add(solid(new THREE.ConeGeometry(r, 0.12, 40, 1, true), { edge: 60 })); c.add(at(solid(new THREE.CylinderGeometry(0.12, 0.2, 0.1, 16)), 0, 0.07, 0)); c.add(at(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(new THREE.Path().absarc(0, 0, r * 0.6, 0, Math.PI * 2).getPoints(40).map((p) => V(p.x, -0.02, p.y))), lineMat(C.dim)), 0, 0, 0)); return c; };
    const add = (name, obj) => { obj.traverse((o) => { if (o.isMesh) o.userData = { kind: 'pad', d: name, pad: obj }; }); obj.userData.base = obj.position.clone(); g.add(obj); pads[name] = obj; return obj; };
    // kick, front head toward you
    const kick = drumShell(1.15, 1.1, { lugs: 10 }); kick.rotation.x = Math.PI / 2; at(kick, 0, 1.15, 0);
    kick.add(at(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(new THREE.Path().absarc(0, 0, 0.35, 0, Math.PI * 2).getPoints(30).map((p) => V(p.x, -0.56, p.y))), lineMat()), 0, 0, 0));
    add('kick', kick);
    // rack toms on the kick, floor tom, snare
    const t1 = drumShell(0.5, 0.42); at(t1, -0.62, 2.62, -0.1); t1.rotation.x = 0.35; t1.rotation.z = 0.12; add('tom1', t1);
    const t2 = drumShell(0.56, 0.46); at(t2, 0.66, 2.62, -0.1); t2.rotation.x = 0.35; t2.rotation.z = -0.12; add('tom2', t2);
    g.add(line([V(0, 2.25, -0.1), V(-0.62, 2.4, -0.1)], C.dim)); g.add(line([V(0, 2.25, -0.1), V(0.66, 2.4, -0.1)], C.dim));
    const fl = drumShell(0.8, 0.85, { lugs: 10 }); at(fl, 2.15, 1.35, 0.8); fl.rotation.x = 0.12; add('floor', fl);
    [0, 2.1, 4.2].forEach((a) => g.add(line([V(2.15 + Math.cos(a) * 0.82, 1.2, 0.8 + Math.sin(a) * 0.82), V(2.15 + Math.cos(a) * 0.95, 0, 0.8 + Math.sin(a) * 0.95)], C.dim)));
    const sn = drumShell(0.68, 0.34, { lugs: 10 }); at(sn, -1.85, 1.75, 0.95); sn.rotation.x = 0.3; sn.rotation.z = 0.08; add('snare', sn); g.add(stand(-1.85, 0.95, 1.55));
    // hi-hat (two cymbals), crash, ride
    const hh = new THREE.Group(); const top = cymbal(0.72); top.position.y = 0.09; hh.add(top); const bot = cymbal(0.72); bot.rotation.x = Math.PI; hh.add(bot); at(hh, -3.05, 2.35, 0.55); add('hat', hh); g.add(stand(-3.05, 0.55, 2.3));
    const cr = cymbal(1.0); at(cr, -1.6, 3.65, -0.55); cr.rotation.x = 0.4; cr.rotation.z = 0.25; add('crash', cr); g.add(stand(-1.6, -0.55, 3.55));
    const rd = cymbal(1.2); at(rd, 2.75, 3.15, -0.25); rd.rotation.x = 0.35; rd.rotation.z = -0.2; add('ride', rd); g.add(stand(2.75, -0.25, 3.05));
    // throne and pedals
    g.add(line([V(-0.25, 0.05, 1.4), V(0, 0.35, 0.6)], C.dim));
    Object.values(pads).forEach((p) => { p.userData.pulse = 0; });
    animated.push({ update(dt, t) { Object.entries(pads).forEach(([k, p]) => { if (p.userData.pulse < 0.001) return; p.userData.pulse *= Math.exp(-dt * 7); const v = p.userData.pulse; if (['crash', 'ride', 'hat'].includes(k)) { p.rotation.y += dt * v * 2; p.position.y = p.userData.base.y - v * 0.06 * Math.sin(t * 30); } else { p.scale.set(1 + v * 0.03, 1 - v * 0.05, 1 + v * 0.03); } }); } });
    return { group: g, pads };
  },
  dundun() {
    // hourglass drum on its side, hanging from a strap, head turned three-quarters to you
    const g = new THREE.Group(), swing = new THREE.Group(); g.add(swing);
    const prof = []; for (let i = 0; i <= 24; i++) { const y = -2 + (i / 24) * 4; const r = 0.5 + 0.48 * Math.pow(Math.abs(y) / 2, 1.8); prof.push(new THREE.Vector2(r, y)); }
    const bodyR = (y) => 0.5 + 0.48 * Math.pow(Math.min(2, Math.abs(y)) / 2, 1.8);
    const drumG = new THREE.Group(); drumG.rotation.z = Math.PI / 2; swing.add(drumG);
    const body = solid(new THREE.LatheGeometry(prof, 36), { edge: 40, fill: C.deep }); drumG.add(body);
    [2.02, -2.02].forEach((y) => { drumG.add(at(solid(new THREE.CylinderGeometry(1.08, 1.08, 0.08, 40), { edge: 20 }), 0, y, 0)); drumG.add(at(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(new THREE.Path().absarc(0, 0, 0.8, 0, Math.PI * 2).getPoints(40).map((p) => V(p.x, y > 0 ? y + 0.045 : y - 0.045, p.y))), lineMat(C.dim)), 0, 0, 0)); });
    // the cords: each runs head to head; squeezing pulls them in against the body
    const cords = [], NC = 22, NP = 26;
    for (let c = 0; c < NC; c++) { const geo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: NP }, () => V(0, 0, 0))); const l = new THREE.Line(geo, lineMat()); drumG.add(l); cords.push(l); }
    const setCords = (sq) => cords.forEach((l, c) => { const a = (c / NC) * Math.PI * 2, p = l.geometry.attributes.position; for (let i = 0; i < NP; i++) { const y = -2 + (i / (NP - 1)) * 4; const straight = 1.04, hug = bodyR(y) + 0.04; const r = Math.max(hug, straight + (hug - straight) * (0.25 + 0.72 * sq) * Math.sin((Math.PI * i) / (NP - 1))); p.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r); } p.needsUpdate = true; });
    setCords(0);
    // strap from the two rims up to a hook
    [-0.12, 0.12].forEach((o) => swing.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3([V(-2.0, 0.95, o), V(-1.6, 2.4, o), V(0, 3.2, o), V(1.6, 2.4, o), V(2.0, 0.95, o)]).getPoints(50)), lineMat(C.dim))));
    g.add(at(solid(new THREE.TorusGeometry(0.14, 0.04, 8, 20)), 0, 3.3, 0));
    swing.position.y = 0; g.rotation.y = -0.65;
    const sw = { a: 0, v: 0 };
    animated.push({ update(dt) { sw.v += (-sw.a * 30 - sw.v * 3) * dt; sw.a += sw.v * dt; swing.rotation.z = sw.a * 0.05; swing.rotation.x = sw.a * 0.03; } });
    body.userData = { kind: 'dun' }; drumG.traverse((o) => { if (o.isMesh) o.userData = { kind: 'dun' }; });
    return { group: g, setCords, kick: () => { sw.v += 2.2; }, head: V(2, 0, 0) };
  },
};

/* ---------- scene, camera, loop ---------- */
const cam = { t: V(0, 0, 0), az: 0, el: 0, d: 10, focus: V(0, 0, 0), punch: 0, px: 0, py: 0 };
let visible = true, lastT = performance.now(), running = false;
function setupGL() {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch { return false; }
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(32, 2, 0.1, 100);
  const ro = new ResizeObserver(() => size()); ro.observe(stage);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) loop(); }).observe(stage);
  return true;
}
function size() { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
function placeCamera(t) {
  const p = INST[current].cam, aspect = camera.aspect || 1.6;
  const demo = performance.now() < demoUntil;
  const drift = reduce ? 0 : Math.sin(t * 0.25) * 0.06 + (demo ? Math.sin(t * 0.45) * 0.28 : 0);
  const az = p.az + cam.px * 0.55 + drift, el = p.el + cam.py * 0.3 + (reduce ? 0 : Math.sin(t * 0.21) * 0.03);
  const d = p.d * Math.max(1, 1.95 / aspect) * (1 - cam.punch * 0.05) * (demo && !reduce ? 0.94 + 0.05 * Math.sin(t * 0.3) : 1);
  const tgt = V(...p.t).lerp(cam.focus, cam.punch * 0.35);
  camera.position.set(tgt.x + d * Math.sin(az) * Math.cos(el), tgt.y + d * Math.sin(el), tgt.z + d * Math.cos(az) * Math.cos(el));
  camera.lookAt(tgt);
}
function loop() {
  if (running || !renderer) return; running = true;
  const tick = (now) => {
    if (!visible) { running = false; return; }
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    cam.punch *= Math.exp(-dt * 3);
    animated.forEach((a) => a.update(dt, now / 1000));
    placeCamera(now / 1000);
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  };
  lastT = performance.now(); requestAnimationFrame(tick);
}
function focusOn(obj) { if (!obj) return; obj.getWorldPosition(cam.focus); cam.punch = Math.min(1, cam.punch + 0.6); }

/* ---------- tools under the pointer ---------- */
const TOOLS = {
  pick: { tip: [8, 30], svg: '<path d="M18 4C28 4 33 8 33 14C33 22 23 32 18 35C13 32 3 22 3 14C3 8 8 4 18 4Z" transform="rotate(35 18 20)"/>' },
  finger: { tip: [16, 3], svg: '<path d="M16 2C20 2 22 5 22 9L22 40M10 40L10 9C10 5 12 2 16 2"/><path d="M13 8C14 6 18 6 19 8"/>' },
  stick: { tip: [3, 3], svg: '<line x1="4" y1="4" x2="40" y2="40" class="thick"/><circle class="fill" cx="4" cy="4" r="3.5"/>' },
  hook: { tip: [4, 4], svg: '<path class="thick" d="M4 4C2 18 10 34 40 38"/><circle class="fill" cx="4" cy="4" r="3"/>' },
};
const strike = () => { if (!tool) return; tool.classList.remove('strike'); void tool.offsetWidth; tool.classList.add('strike'); };

/* ---------- playing ---------- */
function hitString(st, vel, t) { const d = st.children[1].userData; (current === 'bass' ? bass : guitar)(d.f, vel, t); }
function showString(st, vel) { st.userData.pluck(vel); flashLines(st); focusOn(st); strike(); }
function pressKey(k, vel, t) { keys(k.userData.f, vel, t); }
function showKey(k) { k.position.y = k.userData.base - 0.08; clearTimeout(k._t); k._t = setTimeout(() => { k.position.y = k.userData.base; }, 180); flashLines(k); focusOn(k); strike(); }
function showPad(name) { const p = rig.pads[name === 'open' ? 'hat' : name]; if (!p) return; p.userData.pulse = 1; flashLines(p); focusOn(p); strike(); }
function showDun(sq) { squeeze = sq; rig.setCords(sq); rig.kick(); flashLines(rig.group); cam.punch = Math.min(1, cam.punch + 0.4); strike(); }

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pickAt(e) {
  const r = stage.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(rig.group.children, true).find((h) => h.object.userData && h.object.userData.kind);
  return hit ? hit.object : null;
}
function playObj(o, vel) {
  A(); const k = o.userData.kind;
  if (k === 'string') { const st = o.userData.ring; hitString(st, vel); showString(st, vel); return st; }
  if (k === 'key') { pressKey(o, vel); showKey(o); return o; }
  if (k === 'pad') { drum(o.userData.d, vel); showPad(o.userData.d); return o.userData.pad; }
  return null;
}

let down = false, last = null, startY = 0, startSq = 0, lastMove = { y: 0, t: 0 };
function bindPointer() {
  stage.addEventListener('pointermove', (e) => {
    const r = stage.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (tool) { const tp = TOOLS[INST[current].tool].tip; tool.style.setProperty('--x', `${x - tp[0]}px`); tool.style.setProperty('--y', `${y - tp[1]}px`); }
    cam.px = (x / r.width) - 0.5; cam.py = 0.5 - (y / r.height);
    const speed = Math.abs(e.clientY - lastMove.y) / Math.max(1, e.timeStamp - lastMove.t); lastMove = { y: e.clientY, t: e.timeStamp };
    if (current === 'dundun' && held) { squeeze = Math.min(1, Math.max(0, startSq + (startY - e.clientY) / 90)); rig.setCords(squeeze); dunBend(squeeze); return; }
    if (!down || !rig) return;
    const o = pickAt(e); if (!o || o.userData.kind === 'dun') return;
    const id = o.userData.ring || o.userData.pad || o;
    if (id !== last) { last = id; playObj(o, Math.min(1, 0.35 + speed * 0.5)); }
  });
  stage.addEventListener('pointerleave', () => { cam.px = 0; cam.py = 0; });
  stage.addEventListener('pointerdown', (e) => {
    if (!rig) return; const o = pickAt(e); if (!o) return;
    e.preventDefault(); stopDemo(); stage.setPointerCapture?.(e.pointerId);
    if (o.userData.kind === 'dun') { A(); held = true; startY = e.clientY; startSq = squeeze; dunHit(squeeze); showDun(squeeze); return; }
    down = true; last = playObj(o, 0.7);
  });
  const up = () => { down = false; last = null; if (held) { held = false; relax(); } };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  stage.addEventListener('keydown', (e) => {
    if (!rig) return;
    if (current === 'dundun') {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); squeeze = Math.min(1, Math.max(0, squeeze + (e.key === 'ArrowUp' ? 0.12 : -0.12))); rig.setCords(squeeze); dunBend(squeeze); }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); A(); dunHit(squeeze); showDun(squeeze); }
      return;
    }
    // keyboard: number keys 1-9 play strings, keys or drums in order
    const n = parseInt(e.key, 10); if (!n) return;
    const list = rig.strings ? rig.strings.map((s) => s.children[1]) : rig.keys ? rig.keys : Object.values(rig.pads).map((p) => { let m; p.traverse((o) => { if (!m && o.isMesh) m = o; }); return m; });
    if (list[n - 1]) { e.preventDefault(); playObj(list[n - 1], 0.7); }
  });
}
function relax() { const step = () => { if (held) return; squeeze *= 0.82; if (squeeze < 0.01) squeeze = 0; rig.setCords(squeeze); dunBend(squeeze); if (squeeze) requestAnimationFrame(step); }; requestAnimationFrame(step); }

/* ======================= demos, about twelve seconds each ======================= */
// each event: [seconds, play(audioTime), show()]; audio is scheduled on the audio clock, visuals by timer
function run(events) {
  A(); const t0 = ac.currentTime + 0.12; let end = 0;
  events.forEach(([s, play, show]) => { play(t0 + s); timers.push(setTimeout(show, (0.12 + s) * 1000)); end = Math.max(end, s); });
  demoUntil = performance.now() + (end + 2) * 1000;
  timers.push(setTimeout(stopDemo, (end + 2.2) * 1000));
}
const strOf = (f) => { const s = rig.strings; let best = s[0], d = 1e9; s.forEach((st) => { const sf = st.children[1].userData.f; const dd = Math.abs(Math.log2(f / sf)); if (f >= sf * 0.94 && dd < d) { d = dd; best = st; } }); return best; };
const keyOf = (f) => { let best = rig.keys[0], d = 1e9; rig.keys.forEach((k) => { const x = ((Math.log2(k.userData.f / f) * 12) % 12 + 12) % 12, dd = Math.min(x, 12 - x); if (dd < d) { d = dd; best = k; } }); return best; };
const DEMO = {
  guitar() { // neo-soul R&B, 78 bpm: rolled extended chords, stabs, double-stops, slides
    const B = 60 / 78, ev = [];
    const chord = (beat, fs, vel = 0.65, spread = 0.03) => fs.forEach((f, j) => ev.push([beat * B + j * spread, (t) => guitar(f, vel, t), () => showString(strOf(f), vel)]));
    const note = (beat, f, vel = 0.7, slide = 0) => ev.push([beat * B, (t) => guitar(f, vel, t, { slide }), () => showString(strOf(f), vel)]);
    const stab = (beat, fs) => fs.forEach((f, j) => ev.push([beat * B + j * 0.008, (t) => guitar(f, 0.5, t, { mute: true }), () => showString(strOf(f), 0.4)]));
    const prog = [[130.81, 164.81, 246.94, 293.66, 392], [123.47, 185, 220, 293.66, 369.99], [82.41, 146.83, 196, 246.94, 369.99], [110, 196, 277.18, 369.99]];
    const fills = [
      [[2, 392, 2], [2, 329.63, 2], [2.5, 440], [3, 392], [3.5, 329.63]],
      [[2, 293.66, 0], [2.25, 329.63, 2], [2.75, 369.99], [3.25, 440], [3.5, 493.88, 2]],
      [[2, 493.88, 2], [2, 392, 2], [2.5, 440], [2.75, 392], [3, 329.63], [3.5, 293.66]],
      [[2, 554.37, 2], [2.5, 440], [3, 369.99], [3.25, 329.63], [3.5, 277.18]],
    ];
    prog.forEach((c, bar) => { chord(bar * 4, c); stab(bar * 4 + 1.5, c.slice(2)); fills[bar].forEach(([b, f, s]) => note(bar * 4 + b, f, 0.72, s || 0)); });
    chord(16, prog[0], 0.55, 0.07);
    run(ev);
  },
  bass() { // a gospel line in F, 70 bpm: slides, octave pops, ghost notes, walk-ups, a long home note
    const B = 60 / 70, ev = [];
    const n = (beat, f, { vel = 0.75, slide = 0, dur = 0.9 } = {}) => ev.push([beat * B, (t) => bass(f, vel, t, { slide, dur: dur * B }), () => showString(strOf(f), vel)]);
    const F1 = 43.65, G1 = 49, A1 = 55, Bb1 = 58.27, B1 = 61.74, C2 = 65.41, D2 = 73.42, E2 = 82.41, F2 = 87.31, G2 = 98;
    n(0, F1, { slide: 2, dur: 1.4 }); n(1.5, C2, { dur: 0.5 }); n(2, F2, { vel: 0.9, dur: 0.4 }); n(2.5, E2, { vel: 0.3, dur: 0.2 }); n(3, D2, { dur: 0.45 }); n(3.5, C2, { dur: 0.4 });
    n(4, Bb1, { slide: 2, dur: 1.4 }); n(5.5, F2, { dur: 0.4 }); n(6, B1, { slide: 1, dur: 0.9 }); n(7, C2, { dur: 0.9 });
    n(8, D2, { dur: 0.7 }); n(8.75, A1, { vel: 0.3, dur: 0.2 }); n(9, G1, { slide: 2, dur: 0.7 }); n(9.75, Bb1, { dur: 0.25 }); n(10, C2, { dur: 0.45 }); n(10.5, E2, { dur: 0.25 }); n(10.75, G2, { dur: 0.25 }); n(11, F2, { slide: 1, dur: 0.45 }); n(11.5, C2, { dur: 0.45 });
    n(12, F1, { slide: 3, dur: 3, vel: 0.85 });
    run(ev);
  },
  piano() { // five soft extended chords, rolled, with a little melody answering each
    const B = 60 / 76, ev = [];
    const c = (beat, fs, vel = 0.5) => fs.forEach((f, j) => ev.push([beat * B + j * 0.04, (t) => keys(f, vel, t), () => showKey(keyOf(f))]));
    const m = (beat, f, vel = 0.55) => ev.push([beat * B, (t) => keys(f, vel, t), () => showKey(keyOf(f))]);
    const prog = [[87.31, 130.81, 164.81, 196, 220], [82.41, 146.83, 196, 246.94], [73.42, 130.81, 164.81, 174.61, 220], [98, 174.61, 220, 261.63, 329.63], [65.41, 123.47, 146.83, 164.81, 196, 293.66]];
    const mel = [[[1.5, 440], [2, 392], [2.5, 329.63]], [[1.5, 493.88], [1.75, 440], [2, 392], [2.5, 293.66]], [[1.5, 349.23], [2, 329.63], [2.25, 293.66], [2.5, 261.63]], [[1.5, 329.63], [1.75, 349.23], [2, 392], [2.5, 440]], [[0.75, 587.33], [1.25, 493.88], [1.75, 392]]];
    prog.forEach((ch, i) => { c(i * 3, ch); mel[i].forEach(([b, f]) => m(i * 3 + b, f)); });
    run(ev);
  },
  drums() { // four bars at 94: ghost notes, open hats, a ride bar, a tom fill, a crash
    const S = 60 / 94 / 4, ev = [];
    const h = (step, k, v = 0.8) => ev.push([step * S, (t) => drum(k, v, t), () => showPad(k)]);
    for (let bar = 0; bar < 4; bar++) for (let s = 0; s < 16; s++) {
      const st = bar * 16 + s;
      if (bar === 2) { if (s % 2 === 0) h(st, 'ride', s % 8 === 0 ? 0.85 : 0.45); }
      else if (!(bar === 3 && s >= 8)) { if (s === 14 && bar % 2 === 1) h(st, 'open', 0.6); else if (s % 2 === 0) h(st, 'hat', s % 4 === 0 ? 0.65 : 0.4); else if (s === 7 || s === 15) h(st, 'hat', 0.22); }
      const kicks = bar === 1 ? [0, 3, 7, 10] : bar === 3 ? [0, 6] : [0, 6, 10];
      if (kicks.includes(s)) h(st, 'kick', s === 0 ? 0.95 : 0.75);
      if ((s === 4 || s === 12) && !(bar === 3 && s === 12)) h(st, 'snare', 0.9);
      if ([7, 9, 15].includes(s) && bar < 3) h(st, 'snare', 0.22);
      if (bar === 1 && s === 2) h(st, 'snare', 0.2);
    }
    [[56, 'snare', 0.6], [57, 'snare', 0.4], [58, 'tom1'], [59, 'tom1', 0.7], [60, 'tom2'], [61, 'tom2', 0.7], [62, 'floor'], [63, 'floor', 0.9]].forEach(([s, k, v]) => h(s, k, v ?? 0.85));
    h(64, 'crash', 1); h(64, 'kick', 1); h(68, 'ride', 0.4); h(72, 'ride', 0.35);
    run(ev);
  },
  dundun() { // it talks: calls and answers, flams, a rising roll, squeezes and releases
    const ev = [];
    let voices = [];
    const hit = (s, sq, v = 0.8) => ev.push([s, (t) => { voices = dunHit(sq, v, t); }, () => showDun(sq)]);
    const glide = (s, a, b, dur) => ev.push([s, (t) => { const vs = voices; const steps = 8; for (let i = 1; i <= steps; i++) dunBend(a + ((b - a) * i) / steps, vs, t + (dur * i) / steps); }, () => { const t0 = performance.now(); const step = () => { const k = Math.min(1, (performance.now() - t0) / (dur * 1000)); squeeze = a + (b - a) * k; rig.setCords(squeeze); if (k < 1 && timers.length) requestAnimationFrame(step); }; step(); }]);
    hit(0, 0, 0.9); hit(0.25, 0, 0.5); hit(0.5, 0.6); glide(0.55, 0.6, 1, 0.2); hit(1.0, 0.3, 0.7); hit(1.3, 0.3, 0.5); hit(1.6, 0.8, 0.9); glide(1.65, 0.8, 0.2, 0.4);
    hit(2.6, 0, 0.9); hit(2.8, 0, 0.4); hit(3.0, 0, 0.4); hit(3.2, 0.5, 0.8); hit(3.5, 0.9, 0.9); glide(3.55, 0.9, 0.4, 0.5);
    hit(4.6, 0.2); hit(4.8, 0.2, 0.5); hit(5.0, 0.7); glide(5.05, 0.7, 1, 0.15); glide(5.3, 1, 0.1, 0.6);
    for (let i = 0; i < 9; i++) hit(6.4 + i * 0.1, i * 0.09, 0.5 + i * 0.04);
    hit(7.8, 0.4, 0.9); hit(8.1, 0.4, 0.5); hit(8.4, 0.9, 0.9); glide(8.45, 0.9, 0.6, 0.3); hit(8.9, 0.6, 0.7); hit(9.2, 0.2, 0.8); glide(9.25, 0.2, 0, 0.5); hit(9.9, 0, 1);
    run(ev);
  },
};
function stopDemo() {
  timers.forEach(clearTimeout); const wasPlaying = timers.length > 0; timers = []; demoUntil = 0;
  if (wasPlaying && ac) hushBus();
  if (demoBtn) { demoBtn.removeAttribute('aria-busy'); demoBtn.textContent = 'Play the demo'; }
}

/* ======================= switching ======================= */
function pick(name) {
  stopDemo(); current = name; squeeze = 0; const d = INST[name];
  document.querySelectorAll('[data-inst]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.inst === name)));
  document.getElementById('inst-years').textContent = d.years;
  document.getElementById('inst-unit').textContent = d.unit;
  document.getElementById('inst-fig').setAttribute('aria-label', `${d.years} ${d.unit}`);
  document.getElementById('inst-fact').textContent = d.fact;
  document.getElementById('stage-hint').textContent = d.hint;
  if (!renderer) return;
  if (root) { scene.remove(root); root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); }
  animated.length = 0;
  rig = BUILD[name](); root = rig.group; remember(root); scene.add(root);
  cam.focus.set(...d.cam.t); cam.punch = 0;
  stage.setAttribute('aria-label', `${name}, playable. ${d.hint}`);
  tool.innerHTML = TOOLS[d.tool].svg;
  loop();
}

if (stage) {
  stage.tabIndex = 0;
  stage.innerHTML = '<svg class="tool" viewBox="0 0 44 44" aria-hidden="true"></svg>';
  tool = stage.querySelector('.tool');
  if (setupGL()) { stage.prepend(renderer.domElement); renderer.domElement.setAttribute('aria-hidden', 'true'); size(); bindPointer(); }
  else stage.insertAdjacentHTML('afterbegin', '<p class="muted">This browser cannot draw the 3D instruments.</p>');
  document.querySelectorAll('[data-inst]').forEach((b) => b.addEventListener('click', () => pick(b.dataset.inst)));
  if (demoBtn) demoBtn.addEventListener('click', () => { if (timers.length) { stopDemo(); return; } if (!rig) return; A(); demoBtn.setAttribute('aria-busy', 'true'); demoBtn.textContent = 'Stop'; DEMO[current](); });
  // a new shade: reread the colours, then redraw the instrument in them
  addEventListener('shade-settled', () => { const was = C.line.getHex(); C.line = tok('--color-accent'); C.dim = tok('--color-accent-2'); C.fill = tok('--color-paper-3'); C.deep = tok('--color-paper-2'); C.ink = tok('--color-ink'); if (C.line.getHex() !== was) pick(current); });
  pick('guitar');
}
