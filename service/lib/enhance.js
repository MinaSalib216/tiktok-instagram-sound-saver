// Sound enhancement for Save Sound. Plain JavaScript, no dependencies, nothing hidden:
// every step is a textbook audio-engineering tool.
//
//   1. Tone      Shelving equalisers (the "Audio EQ Cookbook" filters) remove inaudible
//                rumble and lift bass, clarity and "air", only as far as the clip is short
//                of a balanced sound. Narrow stereo is widened a little (mid/side).
//   2. Loudness  One gain up to a loudness target measured the way ears hear (ITU-R BS.1770
//                weighting). A look-ahead limiter and soft rounding hold the peaks, and the
//                rounding is steered into the bass, so a heavy bass note gives way instead
//                of roughening the voices that play over it.
//
// Nothing is removed from the clip: no noise removal, no gating, no voice/music separation.
// Sound in and out is stereo, interleaved (left, right, left, right ...).

// Every setting: [lowest, highest, default]. A request may override them with the X-Tune
// header (a JSON object of numbers); anything outside the range is pulled back into it.
export const SETTINGS = {
  strength: [0, 2, 1],        // tone: 0 = leave the tone alone, 1 = normal, 2 = double
  rumble: [0, 80, 25],        // everything below this many Hz is removed (0 = off)
  bassBase: [0, 3, 0.8],      // bass lift every clip gets (dB); makes up for the bass giving way to voices
  bassMax: [0, 6, 2.5],       // most bass lift (dB)
  presenceBase: [0, 4, 1],    // clarity lift every clip gets (dB)
  presenceMax: [0, 8, 3],     // most clarity lift (dB)
  airBase: [0, 4, 1],         // "air" lift every clip gets (dB)
  airMax: [0, 8, 3],          // most "air" lift (dB)
  widthMax: [0, 6, 2.5],      // most stereo widening (dB added to the side signal)
  target: [-30, -3, -8.5],    // loudness to aim for, as ears hear it (see loudness() below)
  ceiling: [-6, -0.3, -1.5],  // no peak goes above this (dBFS)
  maxOver: [0, 16, 12],       // how far the loudest peak may be pushed past the ceiling (dB)
  maxGain: [0, 24, 18],       // never turn a clip up by more than this (dB)
  release: [10, 500, 150],    // how fast the limiter lets go again (ms)
  clipRoom: [0, 9, 5],        // peaks may stick out this far (dB) for the rounding step; the limiter takes the rest
  knee: [0.5, 9, 4],          // rounding starts this far under the ceiling (dB)
  rounds: [0, 12, 3],         // how many times the rounding is steered into the bass (0 = plain rounding)
  bassPull: [0.2, 4, 1],      // how strongly each round leans on the bass
  splitAt: [60, 400, 150],    // what counts as bass for that (Hz)
};

export function settings(given = {}) {
  const s = {};
  for (const [key, [low, high, standard]] of Object.entries(SETTINGS)) {
    const v = Number(given?.[key]);
    s[key] = Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : standard;
  }
  return s;
}

export function tuneFromHeader(text) {
  if (!text) return {};
  try { const o = JSON.parse(text); return o && typeof o === 'object' ? o : {}; } catch { return {}; }
}

const toDb = (power) => 10 * Math.log10(Math.max(power, 1e-12));
const fromDb = (db) => 10 ** (db / 20);

export function toFloat(pcm16) {
  const x = new Float32Array(pcm16.length);
  for (let i = 0; i < pcm16.length; i++) x[i] = pcm16[i] / 32768;
  return x;
}

export function toPcm16(x) {
  const pcm = new Int16Array(x.length);
  for (let i = 0; i < x.length; i++) pcm[i] = Math.round(Math.max(-1, Math.min(1, x[i])) * 32767);
  return pcm;
}

// ---- Measuring ----

// Level of the parts where something is actually playing: 100 ms blocks, ignoring
// silence and anything more than 10 dB below the clip's average.
export function measure(x, rate) {
  const frames = Math.floor(x.length / 2), block = Math.max(1, Math.round(rate * 0.1));
  const powers = [];
  let peak = 0;
  for (let start = 0; start < frames; start += block) {
    const end = Math.min(frames, start + block);
    let sum = 0;
    for (let i = start * 2; i < end * 2; i++) { const v = x[i]; sum += v * v; const a = v < 0 ? -v : v; if (a > peak) peak = a; }
    if (end - start >= block / 2) powers.push(sum / ((end - start) * 2));
  }
  const mean = (list) => list.reduce((a, b) => a + b, 0) / (list.length || 1);
  const audible = powers.filter((p) => p > 1e-5);
  const gate = mean(audible) / 10;
  const active = audible.filter((p) => p >= gate);
  return { peakDb: 20 * Math.log10(Math.max(peak, 1e-6)), activeDb: active.length ? toDb(mean(active)) : -120 };
}

// Loudness the way ears hear it: deep bass counts for less and the 2-5 kHz region for more
// (the K-weighting curve of the ITU-R BS.1770 loudness standard), measured over the parts
// where something is playing. x is left untouched.
export function loudness(x, rate) {
  const k = Float32Array.from(x);
  run(k, filterFor('highshelf', 1681.97, rate, 4, 0.7072));
  run(k, filterFor('highpass', 38.135, rate, 0, 0.5003));
  return measure(k, rate).activeDb;
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

// How the clip's energy is spread: bass, clarity ("presence") and air compared with the
// middle of the spectrum, and how wide the stereo is. All in dB.
export function tone(x, rate) {
  const N = 4096, frames = Math.floor(x.length / 2);
  const edges = [[60, 150], [150, 2500], [2500, 8000], [8000, 16000]]; // bass, middle, presence, air
  const power = [0, 0, 0, 0];
  const step = Math.max(N, Math.floor((frames - N) / 500));
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let s = 0; s + N <= frames; s += step) {
    for (let i = 0; i < N; i++) { re[i] = 0.5 * (x[(s + i) * 2] + x[(s + i) * 2 + 1]) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); im[i] = 0; }
    fft(re, im);
    for (let k = 1; k < N / 2; k++) {
      const f = (k * rate) / N;
      for (let b = 0; b < 4; b++) if (f >= edges[b][0] && f < edges[b][1]) { power[b] += re[k] * re[k] + im[k] * im[k]; break; }
    }
  }
  let mid = 0, side = 0;
  for (let i = 0; i < frames; i++) { const m = x[i * 2] + x[i * 2 + 1], d = x[i * 2] - x[i * 2 + 1]; mid += m * m; side += d * d; }
  const middle = Math.max(power[1], 1e-12);
  return {
    bassDb: toDb(power[0] / middle),
    presenceDb: toDb(power[2] / middle),
    airDb: toDb(power[3] / Math.max(power[2], 1e-12)),
    widthDb: toDb(side / Math.max(mid, 1e-12)),
  };
}

// How much of each tone change this clip gets. Each lift covers part of the gap between the
// clip and a balanced sound, and is capped, so a clip that is already bright stays as it is.
export function plan(t, s) {
  const between = (low, high, v) => Math.min(high, Math.max(low, v));
  const k = s.strength;
  return {
    bassDb: k * between(0, s.bassMax, s.bassBase + 0.4 * (-4 - t.bassDb)),
    presenceDb: k * between(0, s.presenceMax, s.presenceBase + 0.5 * (-9 - t.presenceDb)),
    airDb: k * between(0, s.airMax, s.airBase + 0.5 * (-6.5 - t.airDb)),
    width: t.widthDb < -40 ? 1 : fromDb(k * between(0, s.widthMax, 0.4 * (-10 - t.widthDb))),
  };
}

// ---- Filters (Robert Bristow-Johnson's Audio EQ Cookbook) ----

function filterFor(kind, hz, rate, gainDb = 0, q = Math.SQRT1_2) {
  const A = 10 ** (gainDb / 40), w = (2 * Math.PI * Math.min(hz, rate * 0.45)) / rate;
  const cos = Math.cos(w), alpha = Math.sin(w) / (2 * q), r = 2 * Math.sqrt(A) * alpha;
  let b0, b1, b2, a0, a1, a2;
  if (kind === 'lowpass') { b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = b0; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha; }
  else if (kind === 'highpass') { b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = b0; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha; }
  else if (kind === 'lowshelf') {
    b0 = A * (A + 1 - (A - 1) * cos + r); b1 = 2 * A * (A - 1 - (A + 1) * cos); b2 = A * (A + 1 - (A - 1) * cos - r);
    a0 = A + 1 + (A - 1) * cos + r; a1 = -2 * (A - 1 + (A + 1) * cos); a2 = A + 1 + (A - 1) * cos - r;
  } else { // highshelf
    b0 = A * (A + 1 + (A - 1) * cos + r); b1 = -2 * A * (A - 1 + (A + 1) * cos); b2 = A * (A + 1 + (A - 1) * cos - r);
    a0 = A + 1 - (A - 1) * cos + r; a1 = 2 * (A - 1 - (A + 1) * cos); a2 = A + 1 - (A - 1) * cos - r;
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

// Runs one filter over the sound, in place.
function run(x, [b0, b1, b2, a1, a2]) {
  for (let ch = 0; ch < 2; ch++) {
    let z1 = 0, z2 = 0;
    for (let i = ch; i < x.length; i += 2) {
      const v = x[i], y = b0 * v + z1;
      z1 = b1 * v - a1 * y + z2;
      z2 = b2 * v - a2 * y;
      x[i] = y;
    }
  }
  return x;
}

function applyTone(x, rate, eq, s) {
  if (s.rumble > 0) run(x, filterFor('highpass', s.rumble, rate));
  if (eq.bassDb > 0.05) run(x, filterFor('lowshelf', 100, rate, eq.bassDb));
  if (eq.presenceDb > 0.05) run(x, filterFor('highshelf', 3200, rate, eq.presenceDb, 0.6));
  if (eq.airDb > 0.05) run(x, filterFor('highshelf', 10000, rate, eq.airDb));
  if (eq.width > 1.01) {
    for (let i = 0; i + 1 < x.length; i += 2) {
      const mid = (x[i] + x[i + 1]) / 2, side = ((x[i] - x[i + 1]) / 2) * eq.width;
      x[i] = mid + side; x[i + 1] = mid - side;
    }
  }
  return x;
}

// ---- Loudness ----

// Look-ahead limiter, in place: turns the sound down just before a peak that would pass
// `top` and lets go again slowly, so the peak keeps its shape instead of being cut off.
function limit(y, rate, top, releaseMs) {
  const frames = y.length >> 1;
  const need = new Float32Array(frames);
  const letGo = Math.exp(-1 / ((releaseMs / 1000) * rate));
  let held = 1;
  for (let i = 0; i < frames; i++) {
    const l = Math.abs(y[i * 2]), r = Math.abs(y[i * 2 + 1]), pk = l > r ? l : r;
    const want = pk > top ? top / pk : 1;
    held = Math.min(want, 1 - (1 - held) * letGo);
    need[i] = held;
  }
  // Look 5 ms ahead (sliding minimum), then smooth, so the turn-down starts gently before the peak.
  const L = Math.max(1, Math.round(0.005 * rate));
  const ahead = new Float32Array(frames), queue = new Int32Array(frames);
  let head = 0, tail = 0;
  for (let i = frames - 1; i >= 0; i--) {
    while (tail > head && need[queue[tail - 1]] >= need[i]) tail--;
    queue[tail++] = i;
    while (queue[head] >= i + L) head++;
    ahead[i] = need[queue[head]];
  }
  let acc = 0;
  for (let i = 0; i < frames; i++) {
    acc += ahead[i]; if (i >= L) acc -= ahead[i - L];
    const k = acc / Math.min(i + 1, L);
    y[i * 2] *= k; y[i * 2 + 1] *= k;
  }
  return y;
}

// Soft rounding: everything under the knee is untouched, what is above bends towards `top`.
function rounded(v, top, knee) {
  const a = v < 0 ? -v : v;
  if (a <= knee) return v;
  const span = top - knee, bent = knee + span * Math.tanh((a - knee) / span);
  return v < 0 ? -bent : bent;
}

// Low-pass with no time shift: filtered forwards, then backwards.
function bassOf(e, rate, hz) {
  const lp = filterFor('lowpass', hz, rate);
  run(e, lp); e.reverse(); run(e, lp); e.reverse();
  return e;
}

// One pass: the whole clip turned up by gainDb and held under the ceiling.
//   1. A slow look-ahead limiter takes care of anything that would stick out by more than clipRoom.
//   2. What still sticks out has to be rounded off. Plain rounding puts the roughness on
//      everything at once, voices included. Instead, the amount to take away is worked out
//      and taken from the bass, a few rounds in a row: the bass note under a voice gives
//      way for an instant and the voice keeps its shape. The bass can only shrink, never
//      grow or flip over, so a clip without bass is not given any.
//   3. The little that is left (peaks of the voices and music themselves) is rounded off.
function louder(x, rate, gainDb, s, rounds) {
  const g = fromDb(gainDb), top = fromDb(s.ceiling), knee = top * fromDb(-s.knee);
  const y = new Float32Array(x.length);
  for (let i = 0; i < y.length; i++) y[i] = x[i] * g;
  limit(y, rate, top * fromDb(s.clipRoom), s.release);
  if (rounds > 0) {
    const bass = bassOf(Float32Array.from(y), rate, s.splitAt), e = new Float32Array(y.length);
    for (let round = 0; round < rounds; round++) {
      let any = false;
      for (let i = 0; i < y.length; i++) { e[i] = rounded(y[i], top, knee) - y[i]; if (e[i] !== 0) any = true; }
      if (!any) break;
      bassOf(e, rate, s.splitAt);
      for (let i = 0; i < y.length; i++) {
        const most = -bass[i];
        let c = e[i] * s.bassPull;
        if (most < 0) c = c > 0 ? 0 : (c < most ? most : c); else c = c < 0 ? 0 : (c > most ? most : c);
        y[i] += c; bass[i] += c;
      }
    }
  }
  for (let i = 0; i < y.length; i++) y[i] = rounded(y[i], top, knee);
  return y;
}

// x: the sound as numbers between -1 and 1. Returns the enhanced sound and what was done.
// x itself is used as working space and is not the original afterwards.
export function enhanceFloat(x, rate, tune = {}) {
  const s = settings(tune);
  const before = { ...measure(x, rate), loudDb: loudness(x, rate) };
  if (before.activeDb < -60) return { changed: false, why: 'the clip is silent' };
  const eq = plan(tone(x, rate), s);
  applyTone(x, rate, eq, s);
  const toned = { peakDb: measure(x, rate).peakDb, loudDb: loudness(x, rate) };

  // One gain towards the target. Holding the peaks takes a little back, so top up once or twice.
  const most = Math.max(0, Math.min(s.maxGain, s.ceiling + s.maxOver - toned.peakDb));
  let gainDb = Math.max(0, Math.min(most, s.target - toned.loudDb));
  let y, after, passes = 0;
  const pass = (rounds) => { y = louder(x, rate, gainDb, s, rounds); after = { ...measure(y, rate), loudDb: loudness(y, rate) }; passes++; return s.target - after.loudDb; };
  for (;;) {
    const short = pass(0);
    if (passes >= 4 || short < 0.25 || gainDb >= most - 0.05) break;
    gainDb = Math.min(most, gainDb + short * 1.2);
  }
  if (s.rounds > 0) {
    // The gain is known now: do it once more, properly, and make up what the bass gave away.
    // Long clips get one top-up at most, to stay quick.
    const topUps = x.length / 2 / rate > 120 ? 1 : 2;
    for (let n = 0; ; n++) {
      const short = pass(s.rounds);
      if (n >= topUps || short < 0.25 || gainDb >= most - 0.05) break;
      gainDb = Math.min(most, gainDb + short * 1.2);
    }
  }
  return { changed: true, y, before, after, gainDb, eq, passes };
}

// The same for 16-bit samples, which is what the service works with.
export function enhance(pcm16, rate, tune = {}) {
  const result = enhanceFloat(toFloat(pcm16), rate, tune);
  if (!result.changed) return result;
  const { y, ...rest } = result;
  return { ...rest, pcm: toPcm16(y) };
}
