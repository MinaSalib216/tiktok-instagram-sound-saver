// Tone and loudness report for WAV files: how much energy sits in each frequency band,
// how wide the stereo is, how squashed the peaks are. Used to compare sounds before and after.
// Usage: node tools/wav-bands.mjs a.wav [b.wav ...]
import fs from 'node:fs';
import path from 'node:path';

const BANDS = [[20, 60], [60, 150], [150, 400], [400, 1000], [1000, 2500], [2500, 5000], [5000, 8000], [8000, 12000], [12000, 16000], [16000, 20000]];
const label = ([a, b]) => `${a < 1000 ? a : a / 1000 + 'k'}-${b < 1000 ? b : b / 1000 + 'k'}`;

function readWav(file) {
  const b = fs.readFileSync(file);
  let p = 12, ch = 0, rate = 0, off = 0, len = 0;
  while (p + 8 <= b.length) {
    const id = b.toString('latin1', p, p + 4), sz = b.readUInt32LE(p + 4);
    if (id === 'fmt ') { ch = b.readUInt16LE(p + 10); rate = b.readUInt32LE(p + 12); }
    if (id === 'data') { off = p + 8; len = Math.min(sz, b.length - off); break; }
    p += 8 + sz + (sz & 1);
  }
  const frames = Math.floor(len / 2 / ch);
  const L = new Float32Array(frames), R = new Float32Array(frames);
  for (let i = 0; i < frames; i++) { L[i] = b.readInt16LE(off + i * ch * 2) / 32768; R[i] = ch > 1 ? b.readInt16LE(off + (i * ch + 1) * 2) / 32768 : L[i]; }
  return { L, R, rate, frames };
}

function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b2 = a + len / 2, xr = re[b2] * cr - im[b2] * ci, xi = re[b2] * ci + im[b2] * cr;
        re[b2] = re[a] - xr; im[b2] = im[a] - xi; re[a] += xr; im[a] += xi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

export function report(file) {
  const { L, R, rate, frames } = readWav(file);
  const N = 4096, hop = 2048, win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  const power = new Float64Array(BANDS.length);
  let total = 0;
  for (let s = 0; s + N <= frames; s += hop) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = 0.5 * (L[s + i] + R[s + i]) * win[i];
    fft(re, im);
    for (let k = 1; k < N / 2; k++) {
      const f = k * rate / N, pw = re[k] * re[k] + im[k] * im[k];
      total += pw;
      for (let b = 0; b < BANDS.length; b++) if (f >= BANDS[b][0] && f < BANDS[b][1]) { power[b] += pw; break; }
    }
  }
  let mid = 0, side = 0, peak = 0, sq = 0, top = 0;
  for (let i = 0; i < frames; i++) {
    const m = 0.5 * (L[i] + R[i]), d = 0.5 * (L[i] - R[i]);
    mid += m * m; side += d * d; sq += 0.5 * (L[i] * L[i] + R[i] * R[i]);
    const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    if (a > peak) peak = a;
    if (a >= 0.985) top++;
  }
  const db = (x) => 10 * Math.log10(Math.max(x, 1e-15));
  const rms = db(sq / frames), pk = 20 * Math.log10(Math.max(peak, 1e-6));
  return {
    name: path.basename(file), rate, seconds: frames / rate, rms, peak: pk, crest: pk - rms,
    width: db(side / Math.max(mid, 1e-15)), atTop: 100 * top / frames,
    bands: Array.from(power, (pw) => db(pw / total)),
  };
}

if (process.argv[1] && process.argv[1].endsWith('wav-bands.mjs')) {
  const files = process.argv.slice(2);
  console.log(['file'.padEnd(26), 'level', 'peak', 'crest', 'width', 'at top', ...BANDS.map(label)].join(' | '));
  for (const f of files) {
    const r = report(f);
    console.log([r.name.slice(0, 26).padEnd(26), r.rms.toFixed(1), r.peak.toFixed(1), r.crest.toFixed(1), r.width.toFixed(1), r.atTop.toFixed(2) + '%', ...r.bands.map((v) => v.toFixed(1).padStart(6))].join(' | '));
  }
}
