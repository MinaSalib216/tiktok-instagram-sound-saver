# How the Save Sound enhancer works

The enhancer makes a saved TikTok or Instagram clip sound fuller, clearer and louder without changing what is in it. All of it is in one file, [`service/lib/enhance.js`](../service/lib/enhance.js): plain JavaScript, no dependencies, every step a textbook audio-engineering tool. FFmpeg only decodes the clip before and encodes it after.

## What it does not do

No noise removal. No gate. No cutting of silences, breaths or "hmms". No separating voice from music. No pitch or speed change. No AI. The only thing filtered out is rumble below 25 Hz, which is below what phone speakers and most earphones can play.

It also cannot restore what was never there. TikTok and Instagram compress audio hard before it reaches your phone, and no processing brings that detail back.

## The steps

### 1. Measure

- **Loudness** the way ears hear it: the K-weighting curve from the ITU-R BS.1770 standard (deep bass counts for less, the 2 to 5 kHz region for more), over 100 ms blocks, ignoring silence and anything more than 10 dB below the clip's average.
- **Tone**: how much energy sits in the bass (60 to 150 Hz), the middle (150 Hz to 2.5 kHz), the presence region (2.5 to 8 kHz) and the "air" (8 to 16 kHz), from an FFT of up to 500 windows spread over the clip.
- **Stereo width**: the side signal compared with the mid signal.

### 2. Tone

Shelving filters from Robert Bristow-Johnson's Audio EQ Cookbook:

- high-pass at 25 Hz (rumble),
- low shelf at 100 Hz (bass), up to +2.5 dB,
- high shelf at 3.2 kHz (clarity), up to +3 dB,
- high shelf at 10 kHz (air), up to +3 dB,
- mid/side widening, up to +2.5 dB on the side signal. Mono clips are left mono.

Each lift covers only part of the gap between the clip and a balanced sound, and is capped. A clip that is already bright or wide gets little or nothing.

### 3. Loudness

One gain for the whole clip, towards a target of -8.5 on the loudness scale above. That is loud, on purpose: these clips are played on phone speakers and next to games. The gain is never more than 18 dB, and the loudest peak is never pushed more than 12 dB past the ceiling.

Turning a clip up means its peaks no longer fit, and how they are made to fit decides how it sounds:

1. A **look-ahead limiter** turns the sound down just before any peak that would stick out by more than 5 dB, and lets go again over 150 ms. The peak keeps its shape.
2. What still sticks out has to be rounded off. Plain rounding (soft clipping) puts the roughness on everything at once, voices included. Instead, the amount to take away is worked out, low-passed at 150 Hz with no time shift, and **taken from the bass**, three rounds in a row. The bass note under a voice gives way for an instant and the voice keeps its shape. The bass may only shrink, never grow or flip over, so a clip without bass is not given any.
3. The little that is left, peaks of the voices and music themselves, is rounded off with a tanh curve that starts 4 dB under the ceiling.

No peak ends above -1.5 dBFS, which leaves room for the AAC encoder.

## Measurements

Six real clips, measured with [`tools/measure.mjs`](../tools/measure.mjs). Distortion is what the loudness step adds, in dB relative to the signal (lower is cleaner; -20 dB is 1%). "Plain rounding" is the same enhancer with the bass steering switched off (`{"rounds":0}`).

| Clip | Loudness before → after | Voices and music: steered | Voices and music: plain | Bass: steered | Bass: plain |
| --- | --- | --- | --- | --- | --- |
| TikTok, 37 s | -11.2 → -8.7 | **-18.1** | -15.3 | -15.5 | -20.8 |
| TikTok, 13 s, very quiet | -19.8 → -8.7 | **-22.5** | -20.6 | -22.4 | -29.5 |
| TikTok, 5 s, almost no bass | -15.8 → -8.7 | **-18.2** | -17.5 | -14.3 | -18.1 |
| Instagram Reel, 36 s | -16.4 → -9.3 | **-17.7** | -15.4 | -12.1 | -17.7 |
| TikTok, 13 s, already loud | -10.2 → -8.9 | **-17.3** | -13.9 | -15.7 | -20.6 |
| TikTok, 10 s, already loud | -9.6 → -8.7 | **-22.1** | -19.1 | -16.7 | -21.2 |

Read it honestly: steering makes voices and music 0.7 to 3.4 dB cleaner and the bass 4 to 7 dB less clean, at the same loudness. That is the trade it is designed to make, because roughness on a voice is far easier to hear than a bass note that dips for a few milliseconds. If you prefer the other trade, send `{"rounds":0}`.

These numbers come from measurement, not from a listening panel. Trust your ears over the table.

## Settings

Every setting has a range and a default. Send different values for one request with the `X-Tune` header (a JSON object), or pass them to `tools/enhance-wav.mjs`.

| Setting | Range | Default | What it is |
| --- | --- | --- | --- |
| `strength` | 0 to 2 | 1 | Tone: 0 leaves the tone alone, 2 doubles every lift |
| `rumble` | 0 to 80 | 25 | Everything below this many Hz is removed (0 = off) |
| `bassBase` / `bassMax` | 0 to 3 / 0 to 6 | 0.8 / 2.5 | Bass lift every clip gets, and the most any clip gets (dB) |
| `presenceBase` / `presenceMax` | 0 to 4 / 0 to 8 | 1 / 3 | The same for clarity |
| `airBase` / `airMax` | 0 to 4 / 0 to 8 | 1 / 3 | The same for air |
| `widthMax` | 0 to 6 | 2.5 | Most stereo widening (dB on the side signal) |
| `target` | -30 to -3 | -8.5 | Loudness to aim for |
| `ceiling` | -6 to -0.3 | -1.5 | No peak goes above this (dBFS) |
| `maxOver` | 0 to 16 | 12 | How far the loudest peak may be pushed past the ceiling (dB) |
| `maxGain` | 0 to 24 | 18 | Most the clip is ever turned up (dB) |
| `release` | 10 to 500 | 150 | How fast the limiter lets go (ms) |
| `clipRoom` | 0 to 9 | 5 | How far peaks may stick out for the rounding step (dB) |
| `knee` | 0.5 to 9 | 4 | Rounding starts this far under the ceiling (dB) |
| `rounds` | 0 to 12 | 3 | How many times the rounding is steered into the bass (0 = plain rounding) |
| `bassPull` | 0.2 to 4 | 1 | How strongly each round leans on the bass |
| `splitAt` | 60 to 400 | 150 | What counts as bass for that (Hz) |

Some useful combinations:

- Quieter and gentler: `{"target":-11}`
- Loudness only, tone untouched: `{"strength":0}`
- Tone only, no louder: `{"maxGain":0}`

## Try it without a service

```
node tools/enhance-wav.mjs in.wav out.wav
node tools/enhance-wav.mjs in.wav out.wav '{"target":-11,"strength":0.5}'
node tools/measure.mjs in.wav
```

Both tools need a 16-bit stereo WAV. On Windows, `tools/to-wav.ps1` turns an `.m4a` or `.mp4` into one with the decoders built into Windows, and `tools/to-m4a.ps1` goes back.
