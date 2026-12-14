# Steps for AI agents

This file is for an AI coding agent (Claude Code, Codex, Cursor, Gemini CLI and the like) that has been asked to set up, change or repair Save Sound for someone. The person is often not a developer. Read the whole file before acting.

## What this project is

Save Sound turns a public TikTok or Instagram Reel into an `.m4a` of the clip's own audio and delivers it to the person's Telegram bot chat, where the music player can repeat it in the background.

| Part | Where | Runs on |
| --- | --- | --- |
| iPhone shortcut | `shortcut/save-sound.cherri` (source), `shortcut/Save Sound.shortcut` (signed) | the phone |
| Enhancer and bot service | `service/` | Vercel, Node 22 |
| Helper scripts | `tools/` | your machine, Node 22+, no packages |

The shortcut fetches the video on the phone, extracts the audio, optionally sends it to the enhancer, saves it to iCloud Drive › Shortcuts › Sounds, and uploads it to Telegram with `sendAudio`. Bot mode is the same idea server-side: Telegram calls `service/api/telegram.js` for each message.

## Rules that are not negotiable

1. **Secrets stay out of files you commit, print or paste.** The bot token, chat ID and enhancer key live in a local `.env` (see `.env.example`), which is git-ignored. The scripts in `tools/` read `.env` and never print its values. Do not echo them, log them, put them in a URL you display, or write them into the shortcut source: the shortcut asks for them at import time.
2. **Never tell the person a `.shortcut` file is installable unless you have checked that it is signed.** The check is in step 4 below.
3. **Do not paste the person's token into a web form yourself.** For bot mode use fingerprint mode (step 3A below), which needs no token on the server. Otherwise give them click-by-click steps for Vercel's Environment Variables page and let them paste it.
4. **Plain web requests only.** Do not spoof a browser User-Agent, rotate proxies or log in to any account to fetch a video. If a source refuses, report it.
5. **The enhancer must not remove content.** No denoising, gating, trimming or source separation. Level and tone only. If asked for those, say it changes what the clip contains and confirm first.
6. **Never silently save the wrong thing.** Every failure path ends in a message that names the step.
7. For a non-developer, give instructions as numbered taps: which app, which button, in what order. Make reasonable choices yourself instead of offering menus.

## Setup runbook

### 1. Telegram bot (the person does this, about 2 minutes)

Ask them to: open Telegram, find **@BotFather**, send `/newbot`, choose a name and a username ending in `bot`, then open the new bot, tap **Start** and send it `hi`. Have them paste the token into `.env` after `TELEGRAM_BOT_TOKEN=` themselves.

Then:

```
node tools/telegram.mjs check      # confirms the token works, prints only the bot's name
node tools/telegram.mjs chatid     # reads the chat ID from the "hi" message and saves it to .env
```

`chatid` uses `getUpdates`, which Telegram disables while a webhook is set. If bot mode is already on, have the person send `/start` to the bot instead: the reply contains the chat ID.

### 2. Service (optional, needed for the enhancer and for bot mode)

1. Generate a key of 20 or more characters from `A-Z a-z 0-9 - _` and store it in `.env` as `BOOST_KEY`.
2. Deploy `service/` to Vercel as a project with no framework and Node 22. With the CLI: `cd service && npx vercel deploy --prod`. Without it, the person can use the Deploy button in the README.
3. Set the environment variable `BOOST_KEY` in the Vercel project (Production), or `BOOST_KEY_SHA256` with the key's SHA-256 in hex if the key itself should not sit on the server. Redeploy: environment variables only apply to new deployments.
4. The production address must be reachable without a Vercel login. If `GET /api/boost` returns a login page, set Deployment Protection to Standard Protection. Changing it is a security setting: ask the person first.
5. Put the address in `.env` as `SERVICE_URL=https://<app>.vercel.app/api/boost`.

Verify:

```
curl https://<app>.vercel.app/api/setup                  # says what is switched on, shows no secrets
node tools/enhancer-test.mjs --wrong-key clip.m4a        # must be HTTP 401
node tools/enhancer-test.mjs clip.m4a out.m4a            # must be SAVESOUND-OK with levelAfter near -8.5
node tools/enhancer-test.mjs --link "<a public TikTok link>" out.m4a
```

### 3. Bot mode (optional: Android, desktop, or no shortcut)

There are two ways to switch it on. Prefer the first when you are doing the setup for someone: nobody has to type the token into a web page, and the token is never stored on the server.

**A. Token kept off the server (fingerprint mode).** The server stores only the SHA-256 of the token. Telegram carries the token in its secret header with each message, and the service uses it only if it matches.

1. `node tools/telegram.mjs fingerprint` prints the fingerprint. It is not a secret and cannot be turned back into the token.
2. Set it in the Vercel project as `TELEGRAM_BOT_TOKEN_SHA256`. To keep the bot private, also set `ALLOWED_CHAT_IDS` (comma-separated chat IDs). Redeploy.
3. `/api/setup` must say `Telegram bot mode: ready, with the bot token kept off this server`.
4. `node tools/telegram.mjs connect-bot` points the bot at `SERVICE_URL` from `.env`. `bot-status` shows whether Telegram reports a problem; `disconnect-bot` switches it off.
5. `node tools/telegram.mjs test-bot "<a public TikTok link> Test name"` acts as if the person had sent that to the bot and prints what the bot sent back (`{"sent":"audio",...}`). The sound really arrives in their chat.
6. The person sends the bot a link from their phone. Only that proves Telegram's own delivery.

**B. Token stored on the server.** The simple way for someone following the README by themselves.

1. The person adds `TELEGRAM_BOT_TOKEN` to the Vercel project's environment variables. To keep the bot private, also `ALLOWED_CHAT_IDS`.
2. Redeploy, then open `/api/setup`. It registers the webhook and must answer `Telegram bot mode: on`.
3. The person sends the bot `/start`, then a TikTok link.

The webhook rejects any request without Telegram's secret header (HTTP 403), and answers 404 while no token is set. Instagram often refuses requests from cloud servers; when it does, the bot says so and asks for the video file instead. That is expected, not a bug to work around.

### 4. The shortcut

The signed file in `shortcut/` works for everyone as it is. Rebuild only if you changed the source. Building and signing happen in the Cherri playground, in a browser, with no Mac: follow `docs/build-the-shortcut.md`.

After signing, check the file:

```
node -e "const b=require('fs').readFileSync(process.argv[1]);console.log('signed:',b.slice(0,4).toString()==='AEA1'&&b.includes('SigningCertificateChain'))" "shortcut/Save Sound.shortcut"
```

Also confirm the compiled, unsigned property list contains no token, chat ID, key or personal address before you sign.

### 5. Deliver to the phone

```
node tools/telegram.mjs send-doc "shortcut/Save Sound.shortcut" "Save Sound (signed)"
node tools/telegram.mjs send-chatid     # the chat ID as a tap-to-copy message
node tools/telegram.mjs send-link       # the enhancer link (SERVICE_URL#BOOST_KEY) as a tap-to-copy message
```

Then tell the person, in this order: open the bot chat, tap the file, tap the share icon, tap **Shortcuts**, tap **Set Up Shortcut**, answer the three questions (token from BotFather, chat ID, enhancer link or leave `no-enhancer`), tap **Add Shortcut**. On the first run iOS asks to allow each connection: **Always Allow**.

### 6. Done means

The person shares one TikTok and one Reel from their phone, and for each an `.m4a` appears in Files › iCloud Drive › Shortcuts › Sounds and in their Telegram chat, and plays on repeat with TikTok and Instagram closed. Until they confirm that, say what you verified and what you could not.

## How to test what you cannot run

You have no iPhone. Test each piece separately and say so.

| Piece | How |
| --- | --- |
| Telegram upload exactly as the shortcut sends it | `node tools/telegram.mjs test-audio clip.m4a "Title" 13` |
| Enhancer logic, no service | `node tools/enhance-wav.mjs in.wav out.wav`, `node tools/measure.mjs in.wav` |
| Tone and level of a result | `node tools/wav-bands.mjs before.wav after.wav` |
| Live service | `node tools/enhancer-test.mjs ...` as above |
| Shortcut logic | read the compiled property list; check each web request's address and variables |

On Windows, `tools/to-wav.ps1` and `tools/to-m4a.ps1` convert with the decoders built into Windows, so no local ffmpeg is needed.

## Things that will bite you

- **TikTok placeholder files.** The CDN sometimes answers with HTTP 200, `video/mp4` and a 20-byte body. The address comes from the last lookup, so retrying the download alone does not help: look the video up again, then download. Both the shortcut and `service/lib/sources.js` do this. Bad answers come in streaks of two or three.
- **Lookup rate limit.** tikwm.com allows one request a second. Keep the waits.
- **Do not use the platform's "sound" or "music" URL.** It drops dialogue and edits. Always take the audio from the video file.
- **Vercel replies are capped at 4.5 MB**, and the shortcut gets the audio as base64 inside JSON. `service/lib/pipeline.js` lowers the bitrate for long clips and leaves clips over 200 seconds alone. The bot path has no such cap (Telegram accepts 50 MB from a bot).
- **A webhook and `getUpdates` cannot be used together** on the same bot.
- **Per-deployment Vercel addresses are behind a login** under Standard Protection. Test on the production address.
- **Loudness is measured with BS.1770 K-weighting, not plain RMS.** A change that looks louder in RMS can measure quieter; use `loudness()` from `enhance.js`.
- **AAC overshoots.** Peaks rise by up to about 1.5 dB when encoded, which is why the ceiling is -1.5 dBFS. Do not raise it.

## Changing the sound

All sound decisions are in `service/lib/enhance.js`, with every setting listed in `SETTINGS` and explained in `docs/enhancer.md`. Try a change on WAV files first with `tools/measure.mjs`, which reports loudness and distortion on voices and on bass, and compare against the table in `docs/enhancer.md`. The person's ears outrank the numbers: send them a before and after to listen to.

## Reporting back

Say plainly what works, what you tested and how, and what only the person can confirm on their phone. If something failed, quote the message and name the step.
