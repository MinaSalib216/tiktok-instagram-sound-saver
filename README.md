# Save Sound: save TikTok and Instagram Reel sounds and play them on repeat

**Save Sound keeps the audio of any public TikTok or Instagram Reel, voices and edits included, as an `.m4a` file, and puts it in a music player that loops it in the background with TikTok and Instagram closed.** It is a free iPhone Shortcut, plus a Telegram bot that does the same from Android or a computer, plus a small open-source audio enhancer that makes the saved sound clearer and louder without cutting anything out of it.

It is made for the sounds you cannot find anywhere else: remixes, fan edits, a character talking over a song, a slowed or sped-up version. Those are not on Spotify or Apple Music, and TikTok's own "use this sound" page often drops the talking. Save Sound takes the audio from the video itself, so you get exactly what you heard.

[**Download the iPhone shortcut**](https://github.com/MinaSalib216/tiktok-instagram-sound-saver/raw/main/shortcut/Save%20Sound.shortcut) · [Set it up in 5 minutes](#set-it-up-on-an-iphone) · [Android and computers](#android-and-computers-share-a-link-to-your-telegram-bot) · [Questions and answers](#questions-and-answers) · [Steps for AI agents](AGENTS.md) · [Website](https://minasalib216.github.io/tiktok-instagram-sound-saver/)

## What you get

- **Share → Save Sound.** In TikTok or Instagram tap Share, then Save Sound. Or copy the link and run the shortcut. Any link shape works: `vm.tiktok.com`, `vt.tiktok.com`, `tiktok.com/t/...`, `instagram.com/reel/...`, `/reels/`, `/p/`, share links.
- **The whole sound, not just the song.** Dialogue, voice-overs, mash-ups and edits are kept, because the audio comes from the video file and not from the platform's music link.
- **Plays on repeat in the background.** The sound lands in your own Telegram chat as a song. Telegram's player has a repeat button and keeps playing with the screen locked or while you game.
- **A file you own.** The same `.m4a` is saved in the Files app (iCloud Drive › Shortcuts › Sounds).
- **Clearer and louder (optional).** Saved clips often sound quieter and duller than inside the app. The enhancer evens out the tone, widens narrow stereo a little and brings the level up, with open and documented audio steps. Nothing is removed from the clip: no noise removal, no cutting, no vocal isolation.
- **No Mac, no jailbreak, no extra app.** You need only Shortcuts (already on every iPhone) and Telegram. The shortcut is already signed, and everything runs on free accounts.
- **Works beyond the iPhone.** With bot mode on, anyone on Android, Windows, Mac or Linux can paste a link to the bot and get the sound back.

```mermaid
flowchart LR
  A[TikTok or Instagram<br>Share → Save Sound] --> B[Shortcut downloads the video<br>and keeps only its audio]
  B --> C{Enhancer set up?}
  C -- yes --> D[Your own service makes it<br>clearer and louder]
  C -- no --> E[Kept as it is]
  D --> F[Files app: Shortcuts › Sounds]
  E --> F
  D --> G[Your Telegram chat:<br>music player with repeat]
  E --> G
```

## Set it up on an iPhone

You need an iPhone with the Shortcuts app (it comes with iOS) and Telegram. About 5 minutes.

### 1. Make your own Telegram bot (2 minutes)

The bot is just a private mailbox: the shortcut sends your sounds to it, and you listen there.

1. In Telegram, search for **@BotFather** (blue tick) and open it. Tap **Start**.
2. Send `/newbot`. Give it any name, then a username that ends in `bot`, for example `my_sounds_123_bot`.
3. BotFather replies with a **token**, a long code that looks like `1234567890:AAH...`. Tap it to copy. Keep it private: anyone who has it can use your bot.
4. Tap the link to your new bot in that same message, then tap **Start** and send it `hi`.

### 2. Find your chat ID (1 minute)

The chat ID tells the bot which chat is yours.

1. Open Safari and go to `https://api.telegram.org/botYOUR_TOKEN/getUpdates`, with your token in place of `YOUR_TOKEN` (keep the word `bot` in front of it).
2. Look for `"chat":{"id":` and copy the number after it. That is your chat ID.

### 3. Add the shortcut (1 minute)

1. On the iPhone, tap [**Download the iPhone shortcut**](https://github.com/MinaSalib216/tiktok-instagram-sound-saver/raw/main/shortcut/Save%20Sound.shortcut). If Safari asks, tap **Download**, then open the file from the downloads arrow.
2. Tap **Set Up Shortcut** and answer the three questions:
   - **Telegram bot token**: paste the token from step 1.
   - **Your Telegram chat ID**: the number from step 2.
   - **Enhancer link**: leave `no-enhancer` as it is for now. You can add the enhancer later (see [below](#make-it-sound-better-the-enhancer)).
3. Tap **Add Shortcut**.

### 4. Save your first sound

1. In TikTok or Instagram, open a video and tap **Share**. Tap **More** (TikTok) or **Share to…** (Instagram) to open the iPhone's own share menu, and pick **Save Sound**. Or tap **Copy link**, then run Save Sound from the Shortcuts app or the Home Screen.
2. Type a name, or keep the suggested one.
3. The first time, iOS asks **Allow?** a few times (for the download, Files and Telegram). Tap **Always Allow** and it will not ask again.

The sound arrives in your bot chat a few seconds later. There is no "saved" notification: the song showing up in the chat is the confirmation. If a step fails you get a plain message naming the step, and nothing wrong is saved.

### Listen on repeat

Open your bot chat, tap the sound to play it, tap the player bar at the top of the chat, then tap the **repeat** button until it shows repeat-one. Close Telegram, lock the phone, open a game: it keeps playing.

## Make it sound better: the enhancer

The enhancer is a small service you run yourself, for free, on [Vercel](https://vercel.com). The shortcut sends it the audio, it sends back an improved copy, and it stores nothing.

What it does, in order:

1. **Tone.** Removes inaudible rumble below 25 Hz, then gently lifts bass, clarity and "air", only as far as the clip is short of a balanced sound. A clip that is already bright is left alone. Narrow stereo is widened slightly.
2. **Loudness.** Brings the clip up to one target level, measured the way ears hear (the ITU-R BS.1770 weighting used by broadcasters and streaming services). A look-ahead limiter and soft rounding keep the peaks from distorting, and that rounding is steered into the bass, so a heavy bass note gives way for an instant instead of roughening the voice on top of it.

What it never does: noise removal, gating, cutting silences or "hmms", separating voice from music, changing pitch or speed. The content is the same; it just sounds fuller.

What it cannot do: bring back detail that TikTok's or Instagram's own compression already threw away. Their audio is heavily compressed before it ever reaches your phone.

Measured on six real clips (loudness in dB, closer to 0 is louder):

| Clip | Before | After |
| --- | --- | --- |
| TikTok clip, 37 seconds | -11.2 | -8.7 |
| TikTok clip, 13 seconds, very quiet | -19.8 | -8.7 |
| TikTok clip, 5 seconds, almost no bass | -15.8 | -8.7 |
| Instagram Reel, 36 seconds | -16.4 | -9.3 |
| TikTok clip, already loud | -10.2 | -8.9 |
| TikTok clip, already loud | -9.6 | -8.7 |

The enhancer holds every peak at -1.5 dB, which leaves room for the AAC encoder, and no sample is clipped. More detail, including how the distortion was measured and every setting you can change, is in [docs/enhancer.md](docs/enhancer.md).

### Switch the enhancer on

1. Make up a **key**: 20 or more letters and digits, like a password. Write it down.
2. Tap this button and sign in to Vercel (free). Vercel asks to connect a GitHub account, where it keeps your copy of the code; that is free too. When it asks for `BOOST_KEY`, paste your key. Tap **Deploy**.

   [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FMinaSalib216%2Ftiktok-instagram-sound-saver&root-directory=service&project-name=save-sound&repository-name=save-sound&env=BOOST_KEY&envDescription=Make%20up%20a%20key%3A%2020%20or%20more%20letters%20and%20digits.%20The%20shortcut%20sends%20it%20with%20every%20request.)

3. When it finishes, open `https://YOUR-APP.vercel.app/api/setup` (Vercel shows you the address). The page shows your **enhancer link**, which looks like `https://YOUR-APP.vercel.app/api/boost#YOUR-KEY`. Put your own key after the `#`.
4. On the iPhone, delete Save Sound from the Shortcuts app and add it again (step 3 above). This time paste the enhancer link as the third answer.

If the enhancer ever does not answer, the sound is still saved as it is, and Telegram shows "(original sound)" next to its name.

Clips up to about 100 seconds come back at 256 kbps. Longer ones use a lower rate so the reply fits, and clips over 200 seconds are kept as they are.

## Android and computers: share a link to your Telegram bot

Bot mode needs no shortcut. You send your bot a TikTok or Instagram link from any device, and it answers with the enhanced sound as a song.

1. Make a bot with @BotFather (step 1 above) and deploy the service (the button above).
2. In Vercel, open your project, then **Settings › Environment Variables**. Add `TELEGRAM_BOT_TOKEN` with your bot token as the value. Save, then **Deployments › ⋯ › Redeploy**.
3. Open `https://YOUR-APP.vercel.app/api/setup`. It should say **Telegram bot mode: on**.
4. In Telegram, open your bot and send `/start`. It shows your chat ID. To keep the bot to yourself, add `ALLOWED_CHAT_IDS` with that number in the same Vercel settings and redeploy.
5. Share any TikTok or Instagram link to the bot. To name the sound, type the name after the link.

Would you rather not store the bot token on the server at all? Store only its fingerprint (`TELEGRAM_BOT_TOKEN_SHA256`) and connect the bot from your own computer with one command. The steps are in [AGENTS.md](AGENTS.md#3-bot-mode-optional-android-desktop-or-no-shortcut).

Good to know:

- **TikTok links work well from a server. Instagram often refuses servers.** If the bot says Instagram did not hand over the video, save the Reel to your phone and send the bot the video file instead. On an iPhone the shortcut does not have this problem, because it fetches the Reel on the phone.
- Clips up to 4 minutes are enhanced. Longer ones are sent as they are.
- Bot mode is newer than the shortcut and has had less real-world use. Please [open an issue](../../issues) if something breaks.

## Questions and answers

### How do I save a TikTok sound that is not on Spotify or Apple Music?
Share the TikTok to Save Sound. It downloads that video, keeps only the audio track, and saves it as an `.m4a` file in the Files app and in your Telegram chat. Because it uses the video's own audio, it works for remixes, edits and voice-overs that no music service has.

### How do I download the audio of an Instagram Reel on an iPhone?
Share the Reel to Save Sound, or copy its link and run the shortcut. It works for public Reels and video posts. Private accounts do not work.

### Can I listen to a TikTok sound on repeat with TikTok closed?
Yes. That is the point of sending the sound to Telegram: its music player has a repeat-one button and plays in the background, with the screen locked or while other apps are open.

### Does it keep the talking, or only the music?
It keeps everything you hear in the video. Tools that use TikTok's "original sound" link get only the music track, which often drops the dialogue or the edit. Save Sound never uses that link.

### Is this a TikTok to MP3 converter?
It does the same job, but saves M4A (AAC) instead of MP3. M4A sounds better at the same size and plays on every iPhone, Android phone and computer. If you really need an MP3, any converter can turn the `.m4a` into one.

### Can I use a saved TikTok sound as my ringtone?
Yes. The saved `.m4a` is an ordinary audio file in the Files app. On an iPhone, open GarageBand, import the file from Files, and share the project as a ringtone (ringtones can be up to 30 seconds long). On Android, pick the file as a ringtone in the sound settings.

### Is it safe? Are there ads?
There are no ads, no sign-up with this project and nothing to pay. The code is open, so anyone can read exactly what the shortcut and the service do. Your sounds go to your own Telegram chat and your own Files app.

### Does it work on Android?
Yes, through bot mode: share the link to your own Telegram bot and it replies with the sound. The Shortcut itself is iPhone-only, because Shortcuts is an Apple app.

### Do I need a Mac or a computer?
No. Using it needs only the phone. Even building the shortcut from source needs no Mac: see [docs/build-the-shortcut.md](docs/build-the-shortcut.md).

### Is it free?
Yes. The code is MIT-licensed, and Telegram bots and Vercel's Hobby plan cost nothing for personal use like this.

### Why Telegram?
A bot chat is free, private, unlimited storage that syncs to all your devices, and Telegram already has a good background music player with repeat. You do not need to talk to anyone on Telegram to use it.

### Why does the saved sound seem quieter or flatter than inside TikTok?
It is the same audio, but the apps play it loud and your ears compare it with whatever played before. Saved files also sit next to professionally mastered music, which is much louder. The enhancer fixes the level and the tone. It cannot add back detail the platform's compression removed.

### Why does iOS ask "Allow?" the first time?
iOS asks once for each thing a new shortcut touches: the download site, the Files folder and Telegram. Tap **Always Allow** and it stops asking. Save Sound itself shows only one prompt, the name.

### Does it work with private videos, Stories or YouTube Shorts?
No. Public TikTok videos and public Instagram Reels or video posts only.

### What does it send, and to whom?
The TikTok link goes to tikwm.com, a free third-party lookup service that finds the video file. Instagram links go to Instagram's own public embed page. The audio goes to your own enhancer (if you set one up) and to your own Telegram bot. Nothing goes to the author of this project. See [Privacy and security](#privacy-and-security).

## When something goes wrong

| Message | What it means | What to do |
| --- | --- | --- |
| Not a TikTok or Instagram link | Nothing shared and no link on the clipboard | Tap Copy link in the app first, then run the shortcut |
| TikTok lookup failed | The video is private or deleted, or tikwm.com is down | Try another video; try again in a few minutes |
| Instagram step failed | Private account, not a video, or the post cannot be embedded | Only public Reels and video posts work |
| Download step failed | The site handed over an empty or wrong file, even after retries | Try again in a minute |
| Telegram step failed | Wrong token or chat ID, or you never pressed Start in your bot | Open the bot, press Start, then add the shortcut again with the right values. The sound is already in Files |
| "(original sound)" next to the name | The enhancer did not answer, or the clip was too long for it | Check the enhancer link; open `/api/setup` on your service |
| The service address shows a Vercel login page | Deployment Protection covers your address | Vercel › Settings › Deployment Protection › Vercel Authentication › Standard Protection |

TikTok's servers now and then answer with an empty placeholder file instead of the video. Both the shortcut and the service notice this and look the video up again, several times, before giving up.

## Privacy and security

- **Your bot token and chat ID are not in this repository or in the shortcut file.** The shortcut asks for them when you add it, and they stay on your phone.
- **The enhancer is yours.** It runs in your Vercel account, only answers requests that carry your key, keeps nothing, and logs no audio.
- **Bot mode checks every message** against a secret that Telegram sends with it, so only Telegram can reach your bot's address. `ALLOWED_CHAT_IDS` limits who may use the bot.
- **The bot token does not have to live on the server.** The service can store only the token's fingerprint (SHA-256) and receive the token from Telegram with each message.
- **The service only opens TikTok and Instagram addresses.** A link to anything else is refused.
- If a token leaks, send `/revoke` to @BotFather to get a new one.

## For developers

```
shortcut/save-sound.cherri   readable source of the shortcut (Cherri compiles to Apple Shortcuts)
shortcut/Save Sound.shortcut the signed shortcut, ready to add on an iPhone
service/api/boost.js         POST audio (or a link) with your key, get the enhanced .m4a back as JSON
service/api/telegram.js      Telegram webhook: bot mode
service/api/setup.js         status page; connects the bot
service/lib/enhance.js       the enhancer: plain JavaScript, no dependencies
service/lib/pipeline.js      ffmpeg in and out around the enhancer
service/lib/sources.js       finds the video behind a TikTok or Instagram link
tools/                       test and helper scripts (Node 22+, no packages to install)
docs/                        how the enhancer works; building the shortcut without a Mac
AGENTS.md                    setup and maintenance steps written for AI coding agents
```

The enhancer API:

```
POST /api/boost
X-Boost-Key: <your key>
Content-Type: application/octet-stream        body: an .m4a or .mp4 file
   or
Content-Type: application/json                body: {"link": "https://www.tiktok.com/..."}

→ {"status":"SAVESOUND-OK","boosted":"yes","seconds":"13","levelBefore":"-19.8","levelAfter":"-8.7", ... ,"audio":"<base64 .m4a>"}
```

Optional header `X-Tune: {"strength":0.5,"target":-10}` changes the enhancer's settings for one request. Try the enhancer on a WAV file without any service: `node tools/enhance-wav.mjs in.wav out.wav`.

Run the service anywhere that runs Node 22 and can spawn the ffmpeg binary from `ffmpeg-static`. On Vercel: `cd service && npx vercel deploy --prod`, then set `BOOST_KEY` (and optionally `TELEGRAM_BOT_TOKEN`, `ALLOWED_CHAT_IDS`) and redeploy.

## Limits, honestly

- TikTok videos are found through tikwm.com, a free third-party service this project does not control. If it changes or goes away, TikTok saving stops until the lookup is replaced.
- Instagram works by reading the public embed page. Instagram can change that page at any time.
- Only public videos. Nothing here logs in to any account or gets around any paywall or privacy setting.
- The enhancer improves level and tone. It is not a restoration tool.
- On the phone, the check for TikTok's empty placeholder files reads the file size as text. It works when the iPhone's language writes sizes in Latin letters (English, French, German, Spanish and so on). In other languages the shortcut still works, it just cannot retry by itself.
- Version 4 of the shortcut has been confirmed working on a real iPhone. The automatic retry for TikTok's empty files and bot mode were tested piece by piece from a PC, and nothing here has been tried by many people on many phones yet. Reports are welcome.

## Fair use

Save Sound is for listening to sounds you already have access to, for yourself. The audio belongs to the people who made it. Do not re-upload, sell or redistribute what you save, and follow the terms of the services you use. This project is not affiliated with, endorsed by or connected to TikTok, ByteDance, Instagram, Meta, Telegram, Apple, Spotify or Vercel. All names belong to their owners.

## Credits

- [Cherri](https://cherrilang.org) by Brandon Jordan, the language the shortcut is written in, and its playground, which compiles and signs shortcuts without a Mac (signing by RoutineHub's HubSign).
- [FFmpeg](https://ffmpeg.org) via [ffmpeg-static](https://github.com/eugeneware/ffmpeg-static) for decoding and encoding.
- Robert Bristow-Johnson's Audio EQ Cookbook for the filters, and ITU-R BS.1770 for the loudness weighting.

## License

[MIT](LICENSE). Use it, change it, share it.

---

*Also known as: TikTok sound saver, TikTok audio downloader, TikTok sound downloader for iPhone, save TikTok sound to Files, Instagram Reels audio downloader, Reel audio extractor, TikTok to M4A, TikTok to MP3 alternative, loop a TikTok sound, play a TikTok sound in the background, iOS Shortcut for TikTok audio, Siri Shortcut for Instagram audio, Telegram bot for TikTok audio.*
