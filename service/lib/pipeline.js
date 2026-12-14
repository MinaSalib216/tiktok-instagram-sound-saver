// From a downloaded file (a video, or audio) to the finished sound.
// ffmpeg (open source) reads the file and writes the result; lib/enhance.js does the sound work.
// Nothing is kept: the temporary files are deleted before the function returns.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { writeFile, readFile, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ffmpegPath from 'ffmpeg-static';
import { enhance } from './enhance.js';

export const MAX_SECONDS = 240;            // longer clips are not enhanced
export const SHORTCUT_REPLY = 3_200_000;   // keeps a base64 reply under Vercel's 4.5 MB limit
const BITRATES = [256, 192, 160, 128];     // kbps, best first

function ffmpeg(args, input) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpegPath, ['-hide_banner', '-loglevel', 'error', ...args], { stdio: ['pipe', 'pipe', 'pipe'] });
    const out = []; let err = '';
    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => { err = (err + d).slice(-2000); });
    child.stdin.on('error', () => {});
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(`ffmpeg stopped (${code}): ${err.trim().slice(-300)}`))));
    child.stdin.end(input);
  });
}

function readWav(buf) {
  let p = 12, rate = 0;
  while (p + 8 <= buf.length) {
    const id = buf.toString('latin1', p, p + 4), size = buf.readUInt32LE(p + 4);
    if (id === 'fmt ') rate = buf.readUInt32LE(p + 12);
    if (id === 'data') {
      // A WAV written to a pipe has no real length in its header: take everything that follows.
      const rest = buf.length - (p + 8);
      const bytes = (size === 0 || size > rest ? rest : size) & ~3;
      if (!rate || bytes < 8) break;
      const pcm = new Int16Array(bytes / 2);
      buf.copy(Buffer.from(pcm.buffer), 0, p + 8, p + 8 + bytes);
      return { pcm, rate };
    }
    p += 8 + size + (size & 1);
  }
  throw new Error('could not read the decoded audio');
}

const temp = (ext) => join(tmpdir(), `${randomUUID()}.${ext}`);
const remove = (file) => unlink(file).catch(() => {});

// Only the MP4/MOV reader and local files: nothing in an upload can make ffmpeg open anything else.
const SAFE_INPUT = ['-protocol_whitelist', 'file,pipe', '-f', 'mov'];

// file: an .mp4 / .mov / .m4a as a Buffer. Returns { seconds, audio, ... } when the sound was
// enhanced, or { seconds, why } when it was left alone.
export async function makeSound(file, { tune = {}, maxBytes = SHORTCUT_REPLY } = {}) {
  const inPath = temp('mp4'), outPath = temp('m4a');
  try {
    await writeFile(inPath, file);
    const { pcm, rate } = readWav(await ffmpeg([...SAFE_INPUT, '-i', inPath, '-vn', '-t', String(MAX_SECONDS + 10), '-ac', '2', '-c:a', 'pcm_s16le', '-f', 'wav', 'pipe:1']));
    const seconds = Math.max(1, Math.round(pcm.length / 2 / rate));
    if (seconds > MAX_SECONDS) return { seconds, why: 'too long to enhance' };
    const kbps = BITRATES.find((k) => seconds * k * 125 <= maxBytes);
    if (!kbps) return { seconds, why: 'too long to send back at full quality' };
    const result = enhance(pcm, rate, tune);
    if (!result.changed) return { seconds, why: result.why };
    const samples = Buffer.from(result.pcm.buffer, result.pcm.byteOffset, result.pcm.byteLength);
    await ffmpeg(['-f', 's16le', '-ar', String(rate), '-ac', '2', '-i', 'pipe:0', '-c:a', 'aac', '-b:a', `${kbps}k`, '-movflags', '+faststart', '-y', outPath], samples);
    const audio = await readFile(outPath);
    if (audio.length < 1000 || audio.length > maxBytes + 300_000) return { seconds, why: 'the enhanced copy came out the wrong size' };
    const { before, after, gainDb, eq, passes } = result;
    return { seconds, audio, kbps, before, after, gainDb, eq, passes };
  } finally {
    await remove(inPath); await remove(outPath);
  }
}

// The audio track exactly as it is, taken out of the video without re-encoding.
export async function plainAudio(file) {
  const inPath = temp('mp4'), outPath = temp('m4a');
  try {
    await writeFile(inPath, file);
    await ffmpeg([...SAFE_INPUT, '-i', inPath, '-vn', '-c:a', 'copy', '-movflags', '+faststart', '-y', outPath]);
    return await readFile(outPath);
  } finally {
    await remove(inPath); await remove(outPath);
  }
}
