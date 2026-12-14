// Open /api/setup in a browser after deploying (and again after changing a setting).
// It connects your Telegram bot to this service and says what is switched on.
// It shows no secrets and can be opened as often as you like.
import { tg, webhookSecret } from '../lib/telegram.js';

export async function GET(request) {
  const lines = ['Save Sound service', ''];
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || request.headers.get('x-forwarded-host') || new URL(request.url).host;

  const hasKey = (process.env.BOOST_KEY || '').trim().length >= 20 || /^[0-9a-f]{64}$/i.test((process.env.BOOST_KEY_SHA256 || '').trim());
  lines.push(hasKey
    ? `iPhone shortcut: ready. Its "enhancer link" is https://${host}/api/boost#YOUR-KEY (put your own key after the #).`
    : 'iPhone shortcut: no key set. Add BOOST_KEY (any 20 or more letters and digits) to the settings, redeploy, and open this page again.');

  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const fingerprintOnly = !token && /^[0-9a-f]{64}$/i.test((process.env.TELEGRAM_BOT_TOKEN_SHA256 || '').trim());
  const whoMayUse = (process.env.ALLOWED_CHAT_IDS || '').trim() ? 'The bot is private (ALLOWED_CHAT_IDS is set).' : 'The bot is open to anyone who finds it. Send it /start to see your chat ID, add that as ALLOWED_CHAT_IDS, and redeploy to make it private.';
  if (fingerprintOnly) {
    // The token is not stored here, so this page cannot talk to Telegram. The bot is connected
    // from the owner's computer instead.
    lines.push('Telegram bot mode: ready, with the bot token kept off this server (only its fingerprint, TELEGRAM_BOT_TOKEN_SHA256, is stored).',
      'Connect the bot once from a computer that has this project and your .env file: node tools/telegram.mjs connect-bot',
      whoMayUse);
  } else if (!token) {
    lines.push('Telegram bot mode: off. To switch it on, add TELEGRAM_BOT_TOKEN (from @BotFather) to the settings, redeploy, and open this page again.');
  } else {
    try {
      const me = await tg(token, 'getMe');
      // Messages that were waiting from before the bot was connected are dropped on the first
      // connection only, so opening this page again never loses anything.
      const address = `https://${host}/api/telegram`;
      const now = await tg(token, 'getWebhookInfo');
      await tg(token, 'setWebhook', { url: address, secret_token: webhookSecret(token), allowed_updates: ['message'], drop_pending_updates: now.url !== address });
      lines.push(`Telegram bot mode: on. @${me.username} is connected.`, `Next: open Telegram, find @${me.username}, press Start, then send it a TikTok or Instagram link.`);
      lines.push(whoMayUse);
    } catch (e) {
      lines.push(`Telegram bot mode: could not connect (${String(e.message || e).slice(0, 200)}).`);
    }
  }
  return new Response(lines.join('\n'), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}
