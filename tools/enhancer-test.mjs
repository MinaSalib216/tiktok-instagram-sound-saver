// Sends a clip to your Save Sound service the same way the shortcut does, and shows the answer.
// Usage: node tools/enhancer-test.mjs <in.m4a> [out.m4a]      (reads BOOST_KEY from .env, never prints it)
//        node tools/enhancer-test.mjs --wrong-key <in.m4a>    (checks that a wrong key is refused)
//        node tools/enhancer-test.mjs --tune '{"strength":0.5}' <in.m4a> [out.m4a]   (try other enhancer settings)
//        node tools/enhancer-test.mjs --link <TikTok or Instagram link> [out.m4a]    (the service fetches the clip itself)
// The service address comes from SERVICE_URL in .env.
import fs from 'node:fs';
const args = process.argv.slice(2);
const wrong = args[0] === '--wrong-key'; if (wrong) args.shift();
let tune = null; if (args[0] === '--tune') { args.shift(); tune = args.shift(); }
let link = null; if (args[0] === '--link') { args.shift(); link = args.shift(); args.unshift('link'); }
const [inF, outF] = args;
const env = fs.readFileSync(new URL('../.env', import.meta.url), 'utf8');
const URL_ = (env.match(/^SERVICE_URL=(.+)$/m) || [])[1]?.trim();
if (!URL_) { console.log('No SERVICE_URL in .env'); process.exit(1); }
const key = wrong ? 'definitely-not-the-key' : (env.match(/^BOOST_KEY=(.+)$/m) || [])[1]?.trim();
if (!key) { console.log('No BOOST_KEY in .env'); process.exit(1); }
const body = link ? Buffer.from(JSON.stringify({ link })) : fs.readFileSync(inF);
const t0 = Date.now();
const res = await fetch(URL_, { method: 'POST', headers: { 'X-Boost-Key': key, 'Content-Type': link ? 'application/json' : 'application/octet-stream', ...(tune ? { 'X-Tune': tune } : {}) }, body });
const txt = await res.text();
const ms = Date.now() - t0;
let j = null; try { j = JSON.parse(txt); } catch {}
const name = inF.split(/[\\/]/).pop();
if (!j) { console.log(`${name}: HTTP ${res.status}, not JSON (${res.headers.get('content-type')}), starts: ${txt.slice(0, 120).replace(/\s+/g, ' ')}`); process.exit(2); }
const { audio, ...rest } = j;
console.log(`${name}: HTTP ${res.status} in ${ms} ms, sent ${body.length} bytes, reply ${txt.length} chars, has SAVESOUND-OK = ${txt.includes('SAVESOUND-OK')}`);
console.log('   ', JSON.stringify(rest));
if (audio) {
  const buf = Buffer.from(audio, 'base64');
  console.log(`    audio: ${buf.length} bytes, base64 clean (no line breaks/spaces) = ${/^[A-Za-z0-9+/]+={0,2}$/.test(audio)}, file type box = ${buf.toString('latin1', 4, 8)}`);
  if (outF) fs.writeFileSync(outF, buf);
}
