// Bot mode: share a TikTok or Instagram link (or send a video file) to your Telegram bot and
// it answers with the sound, enhanced, as a song you can put on repeat. Works from any phone
// or computer that has Telegram, so this is the Android path. Telegram calls this address
// (a "webhook") for every message.
//
// Two ways to switch it on:
//   1. Set TELEGRAM_BOT_TOKEN in the settings and open /api/setup, which connects the bot.
//   2. Keep the token off this server: set TELEGRAM_BOT_TOKEN_SHA256 (the token's fingerprint,
//      from `node tools/telegram.mjs fingerprint`) and connect the bot from your own computer
//      with `node tools/telegram.mjs connect-bot`. Telegram then carries the token with each
//      message, and it is used only if it matches the fingerprint.
import { timingSafeEqual } from 'node:crypto';
import { tg, sendAudio, downloadFile, webhookSecret, tokenAsSecret, tokenFromSecret, tokenFingerprint } from '../lib/telegram.js';
import { findLink, fromLink, StepError } from '../lib/sources.js';
import { makeSound, plainAudio } from '../lib/pipeline.js';

const TELEGRAM_UPLOAD = 45_000_000; // bots may send files up to 50 MB

const allowedChats = () => (process.env.ALLOWED_CHAT_IDS || '').split(/[\s,]+/).filter(Boolean);
const isAllowed = (chatId) => { const list = allowedChats(); return !list.length || list.includes(String(chatId)); };
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

// Is this request really from Telegram, and for which bot? Gives the bot token, or a refusal.
function tokenFor(request) {
  const given = request.headers.get('x-telegram-bot-api-secret-token') || '';
  const stored = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  if (stored) return same(given, webhookSecret(stored)) || same(given, tokenAsSecret(stored)) ? { token: stored } : { refuse: 403 };
  const fingerprint = (process.env.TELEGRAM_BOT_TOKEN_SHA256 || '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(fingerprint)) return { refuse: 404 };
  const carried = tokenFromSecret(given);
  return carried && same(tokenFingerprint(carried), fingerprint) ? { token: carried } : { refuse: 403 };
}

// A title from whatever text is at hand: no hashtags, no links, no line breaks, 60 characters at most.
function tidy(text) {
  return String(text || '').replace(/https?:\/\/\S+/g, ' ').replace(/[#@]\S+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
}

function help(chatId) {
  const lines = [
    'Save Sound',
    '',
    'Send me a TikTok or Instagram link and I send back its sound: the clip\'s own audio, voices included, made clearer and louder. Put it on repeat with the repeat button in the player.',
    '',
    'To name a sound, type the name after the link.',
    'You can also send me a video file and I will take the sound out of it.',
    '',
    `Your chat ID: ${chatId}`,
  ];
  if (!allowedChats().length) lines.push('', 'This bot is open: anyone who finds it can use it. To keep it to yourself, add ALLOWED_CHAT_IDS with your chat ID to the service settings and redeploy.');
  return lines.join('\n');
}

// Does the work for one message and says, in a few plain fields, what it sent.
async function handle(token, message) {
  const chat = message.chat.id;
  const replyTo = message.message_id;
  const say = async (text) => {
    await tg(token, 'sendMessage', { chat_id: chat, text, reply_parameters: replyTo ? { message_id: replyTo, allow_sending_without_reply: true } : undefined, link_preview_options: { is_disabled: true } });
    return { sent: 'message', text: text.split('\n')[0].slice(0, 120) };
  };
  const text = String(message.text || message.caption || '').trim();

  if (/^\/(start|help|id)\b/i.test(text)) return say(help(chat));
  if (!isAllowed(chat)) return say('This Save Sound bot is private. You can set up your own: see the Save Sound project page.');

  const attachment = message.video || message.audio || message.video_note || (/^(video|audio)\//.test(message.document?.mime_type || '') ? message.document : null);
  const found = findLink(text);
  if (!found && !attachment) return say('Send me a TikTok or Instagram link, or a video file. Type /help to see what I can do.');

  let step = 'Getting the clip';
  try {
    tg(token, 'sendChatAction', { chat_id: chat, action: 'upload_document' }).catch(() => {});
    let source, platform, name;
    if (found) {
      platform = found.platform;
      source = await fromLink(found);
      name = tidy(found.rest);
    } else {
      platform = 'Telegram';
      if ((attachment.file_size || 0) > 20_000_000) throw new StepError(step, 'that file is over 20 MB, which is the most Telegram lets a bot download');
      source = { video: await downloadFile(token, attachment.file_id), title: attachment.file_name || '', author: '' };
      name = tidy(text);
    }
    name = name || tidy(source.title) || `${platform} sound`;

    step = 'Making the sound';
    const made = await makeSound(source.video, { maxBytes: TELEGRAM_UPLOAD });
    const audio = made.audio || await plainAudio(source.video);

    step = 'Sending it to you';
    const performer = source.author || platform;
    await sendAudio(token, {
      chat_id: chat, title: name, performer, duration: made.seconds,
      caption: made.audio ? undefined : `Sent as it is (${made.why}).`,
      reply_to_message_id: replyTo, allow_sending_without_reply: replyTo ? true : undefined,
    }, audio, `${name.replace(/[\\/:*?"<>|]+/g, '-')}.m4a`);
    return { sent: 'audio', title: name, performer, seconds: made.seconds, enhanced: Boolean(made.audio), bytes: audio.length };
  } catch (e) {
    const why = e instanceof StepError ? `${e.step}: ${e.message}` : `${step} failed: ${String(e.message || e).slice(0, 200)}`;
    await say(`Nothing was saved. ${why}`).catch(() => {});
    return { sent: 'error', text: why };
  }
}

export async function POST(request) {
  const { token, refuse } = tokenFor(request);
  if (refuse === 404) return new Response('Bot mode is off: neither TELEGRAM_BOT_TOKEN nor TELEGRAM_BOT_TOKEN_SHA256 is set.', { status: 404 });
  if (refuse) return new Response('forbidden', { status: 403 });

  const message = (await request.json().catch(() => null))?.message;
  if (!message?.chat?.id) return new Response('ok');

  // For testing only: with ?wait=1 the answer waits for the work and says what was sent.
  // Telegram never adds it, and the request still has to carry the secret.
  if (new URL(request.url).searchParams.get('wait') === '1') {
    const done = await handle(token, message).catch((e) => ({ sent: 'error', text: String(e.message || e).split(token).join('<token>').slice(0, 200) }));
    return Response.json(done);
  }

  // Answer Telegram straight away and keep working, so Telegram does not send the message twice.
  const work = handle(token, message).catch(() => {});
  const context = globalThis[Symbol.for('@vercel/request-context')]?.get?.();
  if (context?.waitUntil) context.waitUntil(work); else await work;
  return new Response('ok');
}
