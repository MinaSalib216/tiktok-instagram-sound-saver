# Building and signing the shortcut without a Mac

An iPhone only imports shortcut files that are **signed**. Apple's own signing tool runs on macOS only. The Cherri playground compiles and signs in a browser, so a Windows or Linux PC, or the phone itself, is enough.

The source is [`shortcut/save-sound.cherri`](../shortcut/save-sound.cherri), written in [Cherri](https://cherrilang.org), a small language that compiles to Apple Shortcuts. The signed result is [`shortcut/Save Sound.shortcut`](../shortcut/Save%20Sound.shortcut).

## Steps

1. Open <https://playground.cherrilang.org>.
2. Delete what is in the editor and paste the whole of `save-sound.cherri`.
3. Click the **hammer** icon (Build), top right. The right-hand panel shows the compiled actions. One warning about `inputType` is expected. An error names the line.
4. Click the **share** icon next to it (Export), then **Sign Shortcut**. Signing takes about 15 seconds.
5. Click **Download Shortcut**.

## Check that the file is really signed

A signed shortcut is an Apple Encrypted Archive. It starts with the four letters `AEA1` and contains the text `SigningCertificateChain`. An unsigned one is a readable property list that starts with `<?xml` or `bplist`.

```
node -e "const b=require('fs').readFileSync(process.argv[1]);console.log('signed:',b.slice(0,4).toString()==='AEA1'&&b.includes('SigningCertificateChain'))" "shortcut/Save Sound.shortcut"
```

Do not hand anyone a `.shortcut` file that fails this check. Their iPhone will refuse it.

## Check that nothing private is inside

The bot token, chat ID and enhancer link are **import questions**: iOS asks for them when the shortcut is added, and the file holds only the placeholder answers `paste-token-here`, `paste-chat-id-here` and `no-enhancer`. Before signing a changed version, look at the compiled, unsigned file (the playground fetches it when you click Build) and make sure it contains no token, chat ID, key or personal address.

## Getting it onto an iPhone

Any route that delivers the file works: AirDrop, Files, a download link, or a Telegram message to yourself. Open the file, tap the share icon, tap **Shortcuts**, then **Set Up Shortcut**.

## Things that bit us

- **Share links hide the post code.** Instagram `/share/` links and `instagr.am` short links have to be followed first. The shortcut expands them before looking for the code.
- **The form upload action could not be written in Cherri 2.4.** The Telegram upload is built by hand as a multipart body in base64, then decoded. See step 8 in the source.
- **Shortcuts' base64 adds line breaks every 76 characters** unless told not to. A custom action definition near the top of the source switches that off.
- **TikTok sometimes hands over a 20-byte placeholder instead of the video.** The shortcut checks the file size, looks the video up again and retries, up to three times.
- **The lookup service allows one request a second.** There is a one-second wait between the lookup and the download.
