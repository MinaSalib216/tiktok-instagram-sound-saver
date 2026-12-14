// Telegram helper for the Save Sound project. Reads the bot token and chat ID
// from .env and never prints either of them.
//
//   node tools/telegram.mjs check                      is the token valid?
//   node tools/telegram.mjs chatid                     find your chat ID (after you message the bot) and save it to .env
//   node tools/telegram.mjs send-chatid                message your chat ID to you, so you can copy it on the phone
//   node tools/telegram.mjs send-link                  message your enhancer link to you (SERVICE_URL + # + BOOST_KEY from .env), tap-to-copy
//   node tools/telegram.mjs test-audio <file> <title>  upload an .m4a exactly the way the shortcut does
//   node tools/telegram.mjs send-doc <file> [caption]  send any file as a document (used to deliver the .shortcut)
//
// Bot mode with the token kept off the server (the server stores only the token's fingerprint):
//   node tools/telegram.mjs fingerprint                print the fingerprint to store as TELEGRAM_BOT_TOKEN_SHA256
//   node tools/telegram.mjs connect-bot                point the bot at your service (SERVICE_URL in .env)
//   node tools/telegram.mjs bot-status                 is the bot connected, and did Telegram report an error?
//   node tools/telegram.mjs test-bot <link or text>    act as if you had sent this to the bot; shows what it sent back
//   node tools/telegram.mjs disconnect-bot             switch bot mode off again
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ENV_PATH = path.resolve('.env');

function readEnv() {
  const env = {};
  if (!fs.existsSync(ENV_PATH)) return env;
  for (const line of fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return env;
}

function writeEnvValue(key, value) {
  const lines = fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/);
  const i = lines.findIndex((l) => l.startsWith(key + '='));
  if (i >= 0) lines[i] = `${key}=${value}`; else lines.push(`${key}=${value}`);
  fs.writeFileSync(ENV_PATH, lines.join('\n'));
}

const env = readEnv();
const token = env.TELEGRAM_BOT_TOKEN || '';
// The token the way Telegram's secret header can carry it (that header allows no colon).
const tokenAsSecret = token.replace(':', '-');
const scrub = (s) => String(s).split(token || '\u0000').join('<token>').split(tokenAsSecret || '\u0000').join('<token>').split(env.TELEGRAM_CHAT_ID || '\u0000').join('<chat id>').split(env.BOOST_KEY || '\u0000').join('<boost key>');

function fail(msg) { console.error(scrub(msg)); process.exit(1); }
if (!token) fail('No bot token in .env yet. Paste it after TELEGRAM_BOT_TOKEN= and save the file.');
if (!/^\d{6,12}:[A-Za-z0-9_-]{30,}$/.test(token)) fail('The value after TELEGRAM_BOT_TOKEN= does not look like a bot token (digits, a colon, then about 35 letters and digits).');

async function api(method, { query, body, headers } = {}) {
  const url = new URL(`https://api.telegram.org/bot${token}/${method}`);
  for (const [k, v] of Object.entries(query || {})) url.searchParams.set(k, v);
  // Retry when the connection never opened (nothing was sent). A reset is only
  // retried for reads, because a send that was reset may already have arrived.
  let res;
  for (let attempt = 1; ; attempt++) {
    try {
      res = await fetch(url, body ? { method: 'POST', body, headers } : undefined);
      break;
    } catch (e) {
      const code = e.cause?.code || e.message;
      const neverSent = ['UND_ERR_CONNECT_TIMEOUT', 'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN'].includes(code);
      const safeToRepeat = neverSent || (!body && code === 'ECONNRESET');
      if (safeToRepeat && attempt < 4) { await new Promise((r) => setTimeout(r, 3000)); continue; }
      fail(`Could not reach Telegram (${code})${body && !neverSent ? '. The upload may or may not have arrived; check the chat before repeating.' : '.'}`);
    }
  }
  const json = await res.json().catch(() => ({ ok: false, description: `HTTP ${res.status}` }));
  if (!json.ok) fail(`Telegram refused ${method}: ${json.description}`);
  return json.result;
}

function needChat() {
  if (!env.TELEGRAM_CHAT_ID) fail('No chat ID in .env yet. Send your bot a message, then run: node tools/telegram.mjs chatid');
  return env.TELEGRAM_CHAT_ID;
}

const [cmd, ...args] = process.argv.slice(2);

if (cmd === 'check') {
  const me = await api('getMe');
  console.log(`Token works. Bot: @${me.username} ("${me.first_name}")`);
} else if (cmd === 'chatid') {
  const updates = await api('getUpdates', { query: { allowed_updates: '["message"]' } });
  const msgs = updates.map((u) => u.message).filter((m) => m && m.chat && m.chat.type === 'private');
  if (!msgs.length) fail('No messages found. Open your bot in Telegram, tap Start, send it "hi", then run this again.');
  const people = new Set(msgs.map((m) => m.chat.id));
  const last = msgs[msgs.length - 1];
  writeEnvValue('TELEGRAM_CHAT_ID', String(last.chat.id));
  console.log(`Chat ID saved to .env (from a message by ${last.from?.first_name || 'you'}). People who have messaged this bot: ${people.size}.`);
} else if (cmd === 'send-chatid') {
  const chat = needChat();
  await api('sendMessage', { query: { chat_id: chat, parse_mode: 'HTML', text: `Your chat ID for Save Sound. Tap the number to copy it:\n<code>${chat}</code>` } });
  console.log('Sent your chat ID to your Telegram chat.');
} else if (cmd === 'send-link') {
  const chat = needChat();
  const key = env.BOOST_KEY || '', service = env.SERVICE_URL || '';
  if (!/^[A-Za-z0-9_-]{20,}$/.test(key)) fail('No usable BOOST_KEY in .env (20 or more letters, digits, - or _).');
  if (!/^https:\/\/[A-Za-z0-9.-]+\/api\/boost$/.test(service)) fail('SERVICE_URL in .env should look like https://your-app.vercel.app/api/boost');
  // Sent in the request body, not in the address, so the key is not part of any URL.
  await api('sendMessage', { body: JSON.stringify({ chat_id: chat, parse_mode: 'HTML', text: `Your enhancer link for Save Sound. Tap it to copy:\n<code>${service}#${key}</code>` }), headers: { 'Content-Type': 'application/json' } });
  console.log('Sent your enhancer link to your Telegram chat.');
} else if (cmd === 'pull-audio') {
  // Downloads the most recent sounds the shortcut sent to the chat, for checking
  // on the PC. A bot cannot list its own messages, so this forwards recent
  // messages to the same chat silently, reads them, and deletes the copies.
  const chat = needChat();
  const outDir = args[0];
  const want = Number(args[1] || 2);
  if (!outDir) fail('Usage: pull-audio <folder> [how many]');
  fs.mkdirSync(outDir, { recursive: true });
  const probe = await api('sendMessage', { query: { chat_id: chat, text: 'Checking your saved sounds…', disable_notification: 'true' } });
  await api('deleteMessage', { query: { chat_id: chat, message_id: probe.message_id } });
  let got = 0;
  for (let id = probe.message_id - 1; id > probe.message_id - 25 && id > 0 && got < want; id--) {
    const url = new URL(`https://api.telegram.org/bot${token}/forwardMessage`);
    url.searchParams.set('chat_id', chat); url.searchParams.set('from_chat_id', chat);
    url.searchParams.set('message_id', id); url.searchParams.set('disable_notification', 'true');
    const fwd = await fetch(url).then((r) => r.json()).catch(() => ({ ok: false }));
    if (!fwd.ok) continue;
    await api('deleteMessage', { query: { chat_id: chat, message_id: fwd.result.message_id } });
    const a = fwd.result.audio;
    if (!a || /test tone/i.test(a.title || '')) continue;
    const file = await api('getFile', { query: { file_id: a.file_id } });
    const bytes = Buffer.from(await (await fetch(`https://api.telegram.org/file/bot${token}/${file.file_path}`)).arrayBuffer());
    got++;
    fs.writeFileSync(path.join(outDir, `saved-${got}.m4a`), bytes);
    console.log(`saved-${got}.m4a: title="${a.title}", performer=${a.performer}, Telegram length=${a.duration}s, ${bytes.length} bytes, type=${a.mime_type}`);
  }
  if (!got) console.log('No saved sounds found in the last 25 messages.');
} else if (cmd === 'send-text') {
  const chat = needChat();
  if (!args[0]) fail('Usage: send-text <file with the message text>');
  await api('sendMessage', { query: { chat_id: chat, text: fs.readFileSync(args[0], 'utf8') } });
  console.log('Sent the message to your Telegram chat.');
} else if (cmd === 'test-audio') {
  const chat = needChat();
  const [file, title = 'Save Sound test', seconds] = args;
  if (!file) fail('Usage: test-audio <file> <title> [length in seconds]');
  // Same bytes the shortcut sends: one multipart part named "audio", fixed boundary,
  // chat_id / title / performer in the address.
  const boundary = 'SaveSoundBoundaryx';
  const head = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="audio"; filename="sound.m4a"\r\nContent-Type: audio/mp4\r\n\r\n`);
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  const body = Buffer.concat([head, fs.readFileSync(file), tail]);
  const msg = await api('sendAudio', {
    query: { chat_id: chat, title, performer: 'Save Sound', ...(seconds ? { duration: String(Math.round(Number(seconds))) } : {}) },
    body,
    headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
  });
  const a = msg.audio || {};
  console.log(`Telegram accepted the upload as ${msg.audio ? 'AUDIO (music player)' : 'something else: ' + Object.keys(msg).join(',')}. title="${a.title}", duration=${a.duration}s, type=${a.mime_type}, size=${a.file_size} bytes`);
} else if (cmd === 'send-doc') {
  const chat = needChat();
  const [file, caption = ''] = args;
  if (!file) fail('Usage: send-doc <file> [caption]');
  const form = new FormData();
  form.set('chat_id', chat);
  if (caption) form.set('caption', caption);
  form.set('document', new Blob([fs.readFileSync(file)], { type: 'application/octet-stream' }), path.basename(file));
  // Keep it a plain file: without this, Telegram turns an .m4a into a music-player message.
  form.set('disable_content_type_detection', 'true');
  const msg = await api('sendDocument', { body: form });
  if (msg.document) console.log(`Sent "${msg.document.file_name}" (${msg.document.file_size} bytes) to your Telegram chat as a FILE.`);
  else console.log(`Sent, but Telegram shows it as: ${Object.keys(msg).filter((k) => ['audio', 'video', 'voice', 'animation'].includes(k)).join(',') || 'something else'}`);
} else if (cmd === 'fingerprint') {
  console.log('Fingerprint of your bot token. It is safe to store on the server as TELEGRAM_BOT_TOKEN_SHA256, because it cannot be turned back into the token:');
  console.log(createHash('sha256').update(token).digest('hex'));
} else if (cmd === 'connect-bot') {
  const address = botAddress();
  const me = await api('getMe');
  const now = await api('getWebhookInfo');
  // Messages that were waiting from before the first connection are dropped; reconnecting loses nothing.
  await api('setWebhook', {
    body: JSON.stringify({ url: address, secret_token: tokenAsSecret, allowed_updates: ['message'], drop_pending_updates: now.url !== address }),
    headers: { 'Content-Type': 'application/json' },
  });
  console.log(`@${me.username} is connected to ${new URL(address).host}. Messages sent to the bot now go to your service.`);
  console.log('While it is connected, "chatid" cannot read messages. Send the bot /start to see a chat ID.');
} else if (cmd === 'bot-status') {
  const info = await api('getWebhookInfo');
  if (!info.url) console.log('The bot is not connected to any service.');
  else {
    console.log(`Connected to ${new URL(info.url).host}${info.url === botAddress() ? ' (the service in .env)' : ' (NOT the service in .env)'}. Messages waiting: ${info.pending_update_count}.`);
    if (info.last_error_message) console.log(`Last problem Telegram had reaching it, ${Math.round((Date.now() / 1000 - info.last_error_date) / 60)} minutes ago: ${info.last_error_message}`);
    else console.log('Telegram has reported no problem reaching it.');
  }
} else if (cmd === 'disconnect-bot') {
  await api('deleteWebhook');
  console.log('The bot is disconnected. Messages sent to it now wait at Telegram.');
} else if (cmd === 'test-bot') {
  // Sends your service the same thing Telegram would send if you had typed this to the bot,
  // and waits for the answer. Whatever the bot sends really arrives in your chat.
  const chat = needChat();
  const wrong = args[0] === '--wrong-secret';
  const text = (wrong ? args.slice(1) : args).join(' ');
  if (!text) fail('Usage: test-bot [--wrong-secret] <a TikTok or Instagram link, optionally followed by a name>');
  const res = await fetch(`${botAddress()}?wait=1`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Telegram-Bot-Api-Secret-Token': wrong ? `1${'x'.repeat(40)}` : tokenAsSecret },
    body: JSON.stringify({ update_id: 0, message: { chat: { id: Number(chat), type: 'private' }, text } }),
  }).catch((e) => fail(`Could not reach the service (${e.cause?.code || e.message}).`));
  console.log(`HTTP ${res.status}: ${scrub((await res.text()).slice(0, 400))}`);
} else {
  console.log('Commands: check | chatid | send-chatid | send-link | send-text <file> | test-audio <file> <title> | send-doc <file> [caption] | fingerprint | connect-bot | bot-status | test-bot <link> | disconnect-bot');
}

// The bot's address on your service, from SERVICE_URL in .env.
function botAddress() {
  const service = env.SERVICE_URL || '';
  if (!/^https:\/\/[A-Za-z0-9.-]+\/api\/boost$/.test(service)) fail('SERVICE_URL in .env should look like https://your-app.vercel.app/api/boost');
  return service.replace(/\/api\/boost$/, '/api/telegram');
}
