// Measures what the enhancer does to WAV files: how loud the result is, and how much
// distortion the loudness step adds to the voices and music (above 200 Hz) and to the bass.
// It runs the enhancer twice, with its normal settings and with plain rounding
// ({"rounds":0}), so the two can be compared at the same loudness.
//
// Usage: node tools/measure.mjs a.wav [b.wav ...]        (16-bit stereo WAV files)
//
// How distortion is measured: the reference is the same clip with only the tone step applied
// (run at 5% volume, where the limiter and the rounding never act). The result and the
// reference are both split at 200 Hz. Block by block (20 ms above 200 Hz, 100 ms below), the
// best plain volume change of the reference is taken away from the result; what is left over
// is distortion, given in dB relative to the signal. Lower is cleaner: -20 dB means 1%.
import fs from 'node:fs';
import { enhanceFloat, toFloat } from '../service/lib/enhance.js';

function readWav(file) {
  const b = fs.readFileSync(file);
  let p = 12, rate = 0, channels = 0, bits = 0;
  while (p + 8 <= b.length) {
    const id = b.toString('latin1', p, p + 4), size = b.readUInt32LE(p + 4);
    if (id === 'fmt ') { channels = b.readUInt16LE(p + 10); rate = b.readUInt32LE(p + 12); bits = b.readUInt16LE(p + 22); }
    if (id === 'data') {
      if (channels !== 2 || bits !== 16) throw new Error(`${file}: this tool needs a 16-bit stereo WAV`);
      const len = Math.min(size, b.length - p - 8) & ~3;
      const pcm = new Int16Array(len / 2);
      b.copy(Buffer.from(pcm.buffer), 0, p + 8, p + 8 + len);
      return { pcm, rate };
    }
    p += 8 + size + (size & 1);
  }
  throw new Error(`${file}: no audio found`);
}

// Second-order Butterworth filters, run twice (so 24 dB per octave).
function filterFor(kind, hz, rate) {
  const w = (2 * Math.PI * hz) / rate, c = Math.cos(w), al = Math.sin(w) / Math.SQRT2, a0 = 1 + al;
  return kind === 'low'
    ? [(1 - c) / 2 / a0, (1 - c) / a0, (1 - c) / 2 / a0, (-2 * c) / a0, (1 - al) / a0]
    : [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, (-2 * c) / a0, (1 - al) / a0];
}
function run(x, [b0, b1, b2, a1, a2]) {
  for (let ch = 0; ch < 2; ch++) {
    let z1 = 0, z2 = 0;
    for (let i = ch; i < x.length; i += 2) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; x[i] = y; }
  }
  return x;
}
const band = (x, rate, kind) => { const c = filterFor(kind, 200, rate); return run(run(Float32Array.from(x), c), c); };

function distortionDb(ref, y, rate, blockMs) {
  const n = Math.round((rate * blockMs) / 1000) * 2;
  let left = 0, signal = 0;
  for (let s = 0; s + n <= ref.length; s += n) {
    let rr = 0, ry = 0;
    for (let i = s; i < s + n; i++) { rr += ref[i] * ref[i]; ry += ref[i] * y[i]; }
    if (rr < 1e-9 * n) continue;
    const g = ry / rr;
    let e = 0;
    for (let i = s; i < s + n; i++) { const d = y[i] - g * ref[i]; e += d * d; }
    left += e; signal += g * g * rr;
  }
  return 10 * Math.log10(left / signal);
}

const f1 = (v) => v.toFixed(1).padStart(6);
const files = process.argv.slice(2);
if (!files.length) { console.log('Usage: node tools/measure.mjs a.wav [b.wav ...]'); process.exit(1); }
for (const file of files) {
  const { pcm, rate } = readWav(file);
  const x = toFloat(pcm);
  console.log(`${file.split(/[\\/]/).pop()} (${(pcm.length / 2 / rate).toFixed(1)} s)`);
  const reference = enhanceFloat(Float32Array.from(x, (v) => v * 0.05), rate, { maxGain: 0 }).y;
  const refHigh = band(reference, rate, 'high'), refLow = band(reference, rate, 'low');
  for (const [label, tune] of [['normal settings', {}], ['plain rounding ', { rounds: 0 }]]) {
    const r = enhanceFloat(Float32Array.from(x), rate, tune);
    if (!r.changed) { console.log(`  ${label}: left alone (${r.why})`); continue; }
    console.log(`  ${label}: loudness ${f1(r.before.loudDb)} -> ${f1(r.after.loudDb)}, peak ${f1(r.after.peakDb)} dB | distortion on voices and music ${f1(distortionDb(refHigh, band(r.y, rate, 'high'), rate, 20))} dB, on bass ${f1(distortionDb(refLow, band(r.y, rate, 'low'), rate, 100))} dB`);
  }
}
