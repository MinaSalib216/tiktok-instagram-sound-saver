// The few Telegram Bot API calls the service needs. The bot token never appears in an error.
import { createHash } from 'node:crypto';

const api = (token, method) => `https://api.telegram.org/bot${token}/${method}`;

async function answer(method, res) {
  const data = await res.json().catch(() => null);
  if (!data?.ok) throw new Error(`Telegram ${method} failed: ${data?.description || `error ${res.status}`}`);
  return data.result;
}

export async function tg(token, method, payload = {}) {
  const res = await fetch(api(token, method), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  return answer(method, res);
}

export async function sendAudio(token, fields, audio, fileName) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) if (value !== undefined && value !== '') form.set(key, String(value));
  form.set('audio', new Blob([audio], { type: 'audio/mp4' }), fileName);
  return answer('sendAudio', await fetch(api(token, 'sendAudio'), { method: 'POST', body: form }));
}

// A file someone sent to the bot (Telegram lets bots download files up to 20 MB).
export async function downloadFile(token, fileId) {
  const info = await tg(token, 'getFile', { file_id: fileId });
  const res = await fetch(`https://api.telegram.org/file/bot${token}/${info.file_path}`);
  if (!res.ok) throw new Error(`Telegram file download failed: error ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

// Telegram sends this value back with every update, which proves the update is from Telegram.
// It is derived from the bot token, so there is nothing extra to configure.
export const webhookSecret = (token) => createHash('sha256').update(`save-sound-webhook:${token}`).digest('hex').slice(0, 48);

// For keeping the bot token off the server altogether. The server stores only the token's
// fingerprint; Telegram carries the token itself in that same secret header, written without
// the colon (the header allows letters, digits, _ and - only).
export const tokenAsSecret = (token) => token.replace(':', '-');
export const tokenFromSecret = (secret) => (/^\d{6,12}-[A-Za-z0-9_-]{30,}$/.test(secret) ? secret.replace('-', ':') : '');
export const tokenFingerprint = (token) => createHash('sha256').update(token).digest('hex');
