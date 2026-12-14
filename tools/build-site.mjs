// Builds the project's web page (docs/index.html), which GitHub Pages serves.
// The questions and answers are written once here and come out twice: as text people read,
// and as structured data search engines and answer engines read. Run: node tools/build-site.mjs
import fs from 'node:fs';
import path from 'node:path';

const SITE = 'https://minasalib216.github.io/tiktok-instagram-sound-saver/';
const REPO = 'https://github.com/MinaSalib216/tiktok-instagram-sound-saver';
const DOWNLOAD = `${REPO}/raw/main/shortcut/Save%20Sound.shortcut`;
const GUIDE = `${REPO}#set-it-up-on-an-iphone`;
const ANDROID = `${REPO}#android-and-computers-share-a-link-to-your-telegram-bot`;
const ENHANCER = `${REPO}#make-it-sound-better-the-enhancer`;

const TITLE = 'Save TikTok and Instagram Reel sounds on iPhone | Save Sound';
const DESCRIPTION = 'Free iPhone Shortcut that saves the audio of any TikTok or Instagram Reel, voices included, as a file and loops it in the background. Android through Telegram.';

// Each answer is plain HTML. Keep answers short and direct: the first sentence should answer the question.
const FAQ = [
  ['How do I save a TikTok sound that is not on Spotify or Apple Music?',
    `Share the TikTok to Save Sound. It downloads that video, keeps only the audio track, and saves it as an <code>.m4a</code> file in the Files app and in your own Telegram chat. Because it uses the video's own audio, it works for remixes, fan edits and voice-overs that no music service has.`],
  ['How do I download the audio of an Instagram Reel on an iPhone?',
    `Share the Reel to Save Sound, or copy its link and run the shortcut. It works for public Reels and video posts. Private accounts do not work.`],
  ['How can I listen to a TikTok sound on repeat with TikTok closed?',
    `Save the sound with Save Sound, open it in your Telegram bot chat, and tap the repeat button in Telegram's music player until it shows repeat-one. It keeps playing with the screen locked or while you use other apps, such as a game.`],
  ['Does it keep the talking, or only the music?',
    `It keeps everything you hear in the video. Tools that use TikTok's "original sound" link get only the music track, which often drops the dialogue or the edit. Save Sound never uses that link.`],
  ['Is this a TikTok to MP3 converter?',
    `It does the same job, but saves M4A (AAC) instead of MP3. M4A sounds better at the same size and plays on every iPhone, Android phone and computer. If you need an MP3, any converter can turn the <code>.m4a</code> into one.`],
  ['Can I use a saved TikTok sound as my ringtone?',
    `Yes. The saved <code>.m4a</code> is an ordinary audio file in the Files app. On an iPhone, open GarageBand, import the file from Files, and share the project as a ringtone (ringtones can be up to 30 seconds long). On Android, pick the file as a ringtone in the sound settings.`],
  ['Does it work on Android?',
    `Yes, through bot mode: you share the TikTok or Instagram link to your own Telegram bot and it replies with the sound. The Shortcut itself is iPhone-only, because Shortcuts is an Apple app. <a href="${ANDROID}">How to set up bot mode</a>.`],
  ['Is it free? Are there ads?',
    `It is free and has no ads and no sign-up with this project. The code is open source under the MIT license, so anyone can read exactly what it does. Telegram bots and Vercel's free plan cost nothing for personal use like this.`],
  ['Do I need a Mac or a computer?',
    `No. Using it needs only the phone, the Shortcuts app that comes with every iPhone, and Telegram. The shortcut file is already signed.`],
  ['Why does it use Telegram?',
    `A Telegram bot chat is free, private storage that syncs to all your devices, and Telegram already has a background music player with a repeat button. You do not need to talk to anyone on Telegram to use it.`],
  ['Why does a saved sound seem quieter than inside TikTok?',
    `It is the same audio, but the apps play it loud, and saved files sit next to professionally mastered music, which is much louder. The optional <a href="${ENHANCER}">enhancer</a> fixes the level and the tone without cutting anything out. It cannot add back detail the platform's compression removed.`],
  ['Does it work with private videos, Stories or YouTube Shorts?',
    `No. It works with public TikTok videos and public Instagram Reels or video posts only.`],
];

const STEPS = [
  ['Make your own Telegram bot', 'In Telegram, open @BotFather, send /newbot and follow the two questions. It takes about two minutes and gives you a private chat where your sounds will live.'],
  ['Add the shortcut', 'Download the signed Save Sound shortcut on your iPhone, tap Set Up Shortcut and paste your bot token and chat ID.'],
  ['Share a TikTok or Reel to it', 'In TikTok or Instagram tap Share, then Save Sound. Or copy the link and run the shortcut. Type a name for the sound.'],
  ['Put it on repeat', "Open the sound in your Telegram chat and tap repeat in the player. Close the app, lock the phone, start a game: it keeps playing."],
];

const text = (html) => html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

const structured = [
  ld({
    '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Save Sound',
    description: DESCRIPTION, url: SITE, downloadUrl: DOWNLOAD, sameAs: REPO, softwareVersion: '4.0.0',
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'iOS (Shortcuts app); Android, Windows, macOS and Linux through a Telegram bot',
    isAccessibleForFree: true, license: 'https://opensource.org/licenses/MIT',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  }),
  ld({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: FAQ.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: text(a) } })),
  }),
  ld({
    '@context': 'https://schema.org', '@type': 'HowTo',
    name: 'How to save a TikTok or Instagram Reel sound on an iPhone and play it on repeat',
    totalTime: 'PT5M', tool: ['iPhone with the Shortcuts app', 'Telegram'],
    step: STEPS.map(([name, body], i) => ({ '@type': 'HowToStep', position: i + 1, name, text: body })),
  }),
].join('\n');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE}</title>
<meta name="description" content="${DESCRIPTION}">
<link rel="canonical" href="${SITE}">
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Save Sound">
<meta property="og:title" content="Save any TikTok or Reel sound and loop it in the background">
<meta property="og:description" content="${DESCRIPTION}">
<meta property="og:url" content="${SITE}">
<meta property="og:image" content="${SITE}social-preview.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#14121f">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%236b4eff'/%3E%3Cg fill='none' stroke='white' stroke-width='5' stroke-linecap='round'%3E%3Cpath d='M16 28v8M24 20v24M32 14v36M40 22v20M48 28v8'/%3E%3C/g%3E%3C/svg%3E">
${structured}
<style>
:root { --bg: #fbfaf7; --ink: #1c1a24; --soft: #5d596b; --line: #e6e2ee; --card: #ffffff; --accent: #5b3df5; --accent-ink: #ffffff; --tint: #f1edff; }
@media (prefers-color-scheme: dark) { :root { --bg: #100f17; --ink: #f1eff8; --soft: #a9a4ba; --line: #2a2738; --card: #191724; --accent: #9c88ff; --accent-ink: #14121f; --tint: #1f1b33; } }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--bg); color: var(--ink); font: 17px/1.6 system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
a { color: var(--accent); }
.wrap { max-width: 760px; margin: 0 auto; padding: 0 22px; }
header.top { display: flex; align-items: center; justify-content: space-between; padding: 18px 0; }
.brand { display: flex; align-items: center; gap: 10px; font-weight: 700; color: var(--ink); text-decoration: none; }
.brand svg { width: 30px; height: 30px; }
.top a.gh { font-size: 15px; text-decoration: none; }
.hero { padding: 34px 0 10px; }
h1 { font-size: clamp(30px, 6vw, 44px); line-height: 1.12; letter-spacing: -0.02em; margin: 0 0 18px; }
.lead { font-size: 19px; color: var(--soft); margin: 0 0 26px; }
.lead strong { color: var(--ink); }
.buttons { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 14px; }
.btn { display: inline-block; padding: 13px 20px; border-radius: 12px; font-weight: 650; text-decoration: none; border: 1.5px solid var(--accent); }
.btn.main { background: var(--accent); color: var(--accent-ink); }
.note { font-size: 14.5px; color: var(--soft); margin: 0; }
h2 { font-size: 26px; letter-spacing: -0.01em; margin: 56px 0 16px; }
h3 { font-size: 18.5px; margin: 26px 0 6px; }
p { margin: 0 0 14px; }
.problem { background: var(--tint); border-radius: 16px; padding: 22px 24px; margin-top: 34px; }
.problem p:last-child { margin-bottom: 0; }
ol.steps { list-style: none; padding: 0; margin: 0; counter-reset: s; display: grid; gap: 12px; }
ol.steps li { counter-increment: s; background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 16px 18px 16px 62px; position: relative; }
ol.steps li::before { content: counter(s); position: absolute; left: 18px; top: 17px; width: 30px; height: 30px; border-radius: 50%; background: var(--accent); color: var(--accent-ink); font-weight: 700; display: grid; place-items: center; font-size: 15px; }
ol.steps b { display: block; }
ol.steps span { color: var(--soft); font-size: 16px; }
ul.gets { padding: 0; margin: 0; list-style: none; display: grid; gap: 10px; }
ul.gets li { padding-left: 28px; position: relative; }
ul.gets li::before { content: ""; position: absolute; left: 4px; top: 10px; width: 10px; height: 10px; border-radius: 3px; background: var(--accent); }
code { font: 0.9em ui-monospace, SFMono-Regular, Consolas, monospace; background: var(--tint); padding: 1px 5px; border-radius: 5px; }
.faq h3 { margin-top: 30px; }
.faq p { color: var(--soft); }
footer { margin: 64px 0 40px; padding-top: 22px; border-top: 1px solid var(--line); font-size: 14.5px; color: var(--soft); }
</style>
</head>
<body>
<div class="wrap">
<header class="top">
  <a class="brand" href="${SITE}"><svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#6b4eff"/><g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"><path d="M16 28v8M24 20v24M32 14v36M40 22v20M48 28v8"/></g></svg>Save Sound</a>
  <a class="gh" href="${REPO}">Source on GitHub</a>
</header>

<main>
<section class="hero">
  <h1>Save any TikTok or Instagram Reel sound and loop it in the background</h1>
  <p class="lead"><strong>Save Sound is a free iPhone Shortcut that keeps the audio of any public TikTok or Instagram Reel, voices and edits included, as an <code>.m4a</code> file, and plays it on repeat with TikTok and Instagram closed.</strong> On Android and computers the same thing works by sharing the link to your own Telegram bot.</p>
  <div class="buttons">
    <a class="btn main" href="${DOWNLOAD}">Download the iPhone shortcut</a>
    <a class="btn" href="${GUIDE}">Set it up in 5 minutes</a>
    <a class="btn" href="${ANDROID}">Android and computers</a>
  </div>
  <p class="note">Free and open source. No ads, no sign-up, no Mac needed. Version 4.</p>
</section>

<section class="problem">
  <p><strong>Made for the sounds you cannot find anywhere else.</strong> A remix, a fan edit, a character talking over a song, a slowed or sped-up version: these are not on Spotify or Apple Music, and TikTok's own "use this sound" page often drops the talking.</p>
  <p>Save Sound takes the audio from the video itself, so you get exactly what you heard, and puts it where a music player can repeat it while you game, study or lock the phone.</p>
</section>

<section>
  <h2>How it works</h2>
  <ol class="steps">
${STEPS.map(([name, body]) => `    <li><b>${name}</b><span>${body}</span></li>`).join('\n')}
  </ol>
  <p style="margin-top:16px">The full walk-through, with every tap, is in the <a href="${GUIDE}">setup guide</a>.</p>
</section>

<section>
  <h2>What you get</h2>
  <ul class="gets">
    <li><strong>The whole sound, not just the song.</strong> Dialogue, voice-overs, mash-ups and edits are kept.</li>
    <li><strong>Background play on repeat.</strong> The sound lands in your own Telegram chat as a song, with a repeat button and lock-screen playback.</li>
    <li><strong>A file you own.</strong> The same <code>.m4a</code> is saved in the Files app, in iCloud Drive › Shortcuts › Sounds.</li>
    <li><strong>Any link shape.</strong> <code>vm.tiktok.com</code>, <code>vt.tiktok.com</code>, <code>tiktok.com/t/</code>, <code>instagram.com/reel/</code>, <code>/reels/</code>, <code>/p/</code> and share links.</li>
    <li><strong>Clearer and louder, if you want.</strong> An optional <a href="${ENHANCER}">open-source enhancer</a> evens out the tone and brings the level up. Nothing is cut out of the clip.</li>
    <li><strong>Works beyond the iPhone.</strong> With <a href="${ANDROID}">bot mode</a>, Android, Windows, Mac and Linux users paste a link to the bot and get the sound back.</li>
  </ul>
</section>

<section class="faq">
  <h2>Questions and answers</h2>
${FAQ.map(([q, a]) => `  <h3>${q}</h3>\n  <p>${a}</p>`).join('\n')}
</section>

<section>
  <h2>Limits, honestly</h2>
  <p>Only public videos work. TikTok videos are found through tikwm.com, a free third-party lookup this project does not control, and Instagram is read from its public embed page; either can change. The enhancer improves level and tone but cannot restore detail the platforms already removed.</p>
  <p>Save Sound is for listening to sounds you already have access to, for yourself. The audio belongs to the people who made it: do not re-upload or sell what you save.</p>
</section>
</main>

<footer>
  <p><a href="${REPO}">Source code and full guide on GitHub</a> · <a href="${REPO}/releases">Releases</a> · <a href="${REPO}/issues">Report a problem</a> · MIT license</p>
  <p>Not affiliated with, endorsed by or connected to TikTok, ByteDance, Instagram, Meta, Telegram, Apple, Spotify or Vercel. All names belong to their owners.</p>
</footer>
</div>
</body>
</html>
`;

const out = path.join(import.meta.dirname, '..', 'docs', 'index.html');
fs.writeFileSync(out, html);
console.log(`Wrote docs/index.html: ${html.length} characters, ${FAQ.length} questions, title ${TITLE.length} characters, description ${DESCRIPTION.length} characters.`);
