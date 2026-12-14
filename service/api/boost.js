// Save Sound enhancer, for the iPhone shortcut and for anything else that can make a web request.
//
//   POST /api/boost   header X-Boost-Key: <your key>
//     body = an .m4a or .mp4 file            -> the phone already has the clip (what the shortcut does)
//     body = {"link": "<TikTok/Instagram>"}  -> the service fetches the clip itself ("link mode")
//
// The reply is JSON, every value is text, and the word SAVESOUND-OK is what the shortcut looks for:
//   {"status":"SAVESOUND-OK","boosted":"yes","seconds":"13",...,"audio":"<the enhanced .m4a as base64>"}
//   {"status":"SAVESOUND-OK","boosted":"no","seconds":"13","why":"..."}   -> keep your own copy
//   {"status":"SAVESOUND-ERROR","error":"..."}
// Nothing is stored.
import { createHash, timingSafeEqual } from 'node:crypto';
import { makeSound } from '../lib/pipeline.js';
import { tuneFromHeader } from '../lib/enhance.js';
import { findLink, fromLink, StepError } from '../lib/sources.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const sha256 = (text) => createHash('sha256').update(text).digest('hex');

// The key is checked against BOOST_KEY (the key itself, 20 characters or more) or, if you would
// rather not store the key on the server, against BOOST_KEY_SHA256 (its SHA-256, in hex).
export function keyIsValid(request) {
  const plain = (process.env.BOOST_KEY || '').trim();
  const want = plain.length >= 20 ? sha256(plain) : (process.env.BOOST_KEY_SHA256 || '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(want)) return false;
  return timingSafeEqual(Buffer.from(sha256(request.headers.get('x-boost-key') || '')), Buffer.from(want));
}

export function GET() {
  return new Response('Save Sound service is running.', { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}

export async function POST(request) {
  if (!keyIsValid(request)) return json({ status: 'SAVESOUND-ERROR', error: 'wrong or missing key' }, 401);
  try {
    let file;
    if ((request.headers.get('content-type') || '').includes('application/json')) {
      const found = findLink(String((await request.json().catch(() => ({})))?.link || ''));
      if (!found) return json({ status: 'SAVESOUND-ERROR', error: 'no TikTok or Instagram link in the request' }, 400);
      file = (await fromLink(found)).video;
    } else {
      file = Buffer.from(await request.arrayBuffer());
      if (file.length < 1000) return json({ status: 'SAVESOUND-ERROR', error: 'no audio received' }, 400);
    }
    const r = await makeSound(file, { tune: tuneFromHeader(request.headers.get('x-tune')) });
    if (!r.audio) return json({ status: 'SAVESOUND-OK', boosted: 'no', seconds: String(r.seconds), why: r.why });
    return json({
      status: 'SAVESOUND-OK', boosted: 'yes', seconds: String(r.seconds),
      louderByDb: (r.after.loudDb - r.before.loudDb).toFixed(1), levelBefore: r.before.loudDb.toFixed(1), levelAfter: r.after.loudDb.toFixed(1),
      peakAfter: r.after.peakDb.toFixed(1), gainDb: r.gainDb.toFixed(1), bassDb: r.eq.bassDb.toFixed(1), clarityDb: r.eq.presenceDb.toFixed(1), airDb: r.eq.airDb.toFixed(1),
      width: r.eq.width.toFixed(2), passes: String(r.passes), kbps: String(r.kbps),
      audio: r.audio.toString('base64'),
    });
  } catch (e) {
    if (e instanceof StepError) return json({ status: 'SAVESOUND-ERROR', error: `${e.step}: ${e.message}` }, 502);
    return json({ status: 'SAVESOUND-ERROR', error: String(e.message || e).slice(0, 300) }, 500);
  }
}
