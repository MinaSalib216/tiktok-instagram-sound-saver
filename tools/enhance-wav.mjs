// Runs the Save Sound enhancer on a WAV file on this computer (no service needed).
// Usage: node tools/enhance-wav.mjs in.wav out.wav ['{"strength":0.5}']
import fs from 'node:fs';
import { enhance } from '../service/lib/enhance.js';
const [inF, outF, tuneText] = process.argv.slice(2);
if (!inF || !outF) { console.log('Usage: node tools/enhance-wav.mjs in.wav out.wav [json settings]'); process.exit(1); }
const b = fs.readFileSync(inF);
let p = 12, rate = 0, channels = 0, bits = 0, off = 0, len = 0;
while (p + 8 <= b.length) {
  const id = b.toString('latin1', p, p + 4), size = b.readUInt32LE(p + 4);
  if (id === 'fmt ') { channels = b.readUInt16LE(p + 10); rate = b.readUInt32LE(p + 12); bits = b.readUInt16LE(p + 22); }
  if (id === 'data') { off = p + 8; len = Math.min(size, b.length - off) & ~3; break; }
  p += 8 + size + (size & 1);
}
if (channels !== 2 || bits !== 16 || !len) { console.log('This tool needs a 16-bit stereo WAV.'); process.exit(1); }
const pcm = new Int16Array(len / 2); b.copy(Buffer.from(pcm.buffer), 0, off, off + len);
const t0 = Date.now(); const r = enhance(pcm, rate, tuneText ? JSON.parse(tuneText) : {}); const ms = Date.now() - t0;
if (!r.changed) { console.log(`Left alone: ${r.why}`); process.exit(0); }
const f = (v) => v.toFixed(1);
console.log(`${inF.split(/[\\/]/).pop()}: loudness ${f(r.before.loudDb)} -> ${f(r.after.loudDb)}, peak ${f(r.before.peakDb)} -> ${f(r.after.peakDb)} dB | gain +${f(r.gainDb)} dB, bass +${f(r.eq.bassDb)}, clarity +${f(r.eq.presenceDb)}, air +${f(r.eq.airDb)} dB, width x${r.eq.width.toFixed(2)} | ${r.passes} passes, ${ms} ms`);
const out = Buffer.concat([b.subarray(0, off), Buffer.from(r.pcm.buffer, r.pcm.byteOffset, r.pcm.byteLength)]);
out.writeUInt32LE(r.pcm.byteLength, off - 4); out.writeUInt32LE(out.length - 8, 4);
fs.writeFileSync(outF, out);
