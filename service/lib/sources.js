// Finds the video behind a TikTok or Instagram link. Plain web requests only.
// Used by the Telegram bot mode and by "link mode" of /api/boost. The iPhone shortcut does
// this step on the phone instead, which is what makes Instagram reliable there.

const LINK = /(?:https?:\/\/)?(?:[A-Za-z0-9-]+\.)*(?:tiktok\.com|instagram\.com|instagr\.am)(?:[/?#][^\s"<>]*)?/i;
const POST_CODE = /(?:instagram\.com|instagr\.am)\/(?:[^/?#]+\/)?(?:reels?|p|tv)\/([A-Za-z0-9_-]+)/i;
const MAX_VIDEO = 45_000_000;

// An error whose message is safe and useful to show to the person who sent the link.
export class StepError extends Error {
  constructor(step, message) { super(message); this.step = step; }
}

// The first TikTok/Instagram link in a piece of text, plus whatever else was typed around it.
export function findLink(text) {
  const m = LINK.exec(text || '');
  if (!m) return null;
  const link = /^https?:\/\//i.test(m[0]) ? m[0] : `https://${m[0]}`;
  const rest = `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`.trim();
  return { link, platform: /tiktok\.com/i.test(link) ? 'TikTok' : 'Instagram', rest };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function download(url, step, maxBytes = MAX_VIDEO) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new StepError(step, `the download answered with error ${res.status}`);
  if (Number(res.headers.get('content-length') || 0) > maxBytes) throw new StepError(step, 'the video is too large');
  const data = Buffer.from(await res.arrayBuffer());
  if (data.length > maxBytes) throw new StepError(step, 'the video is too large');
  if (data.length < 1000) throw Object.assign(new StepError(step, 'the download came back empty'), { tryAgain: true });
  return data;
}

export async function fromTikTok(link) {
  // tikwm.com is a free lookup service for TikTok links. It takes any TikTok link shape.
  // Now and then the address it hands back points at a TikTok server that answers with an empty
  // placeholder a few bytes long. A fresh lookup gets a working address (sometimes only the third one), so try up to five times.
  let problem;
  for (let attempt = 1; attempt <= 5; attempt++) {
    if (attempt > 1) await sleep(1500);
    const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(link)}`);
    const found = await res.json().catch(() => null);
    const id = String(found?.data?.id ?? '');
    if (!/^\d+$/.test(id)) {
      const why = found?.msg || `error ${res.status}`;
      problem = new StepError('TikTok lookup', `tikwm.com did not find this video (${why}). It may be private or deleted, or the lookup service may be down.`);
      if (/limit/i.test(why)) continue; // asked too quickly: the lookup service allows one request per second
      throw problem;
    }
    await sleep(1100); // one request per second
    try {
      const video = await download(`https://www.tikwm.com/video/media/play/${id}.mp4`, 'TikTok download');
      return { video, title: String(found.data.title || ''), author: String(found.data.author?.nickname || '') };
    } catch (e) {
      if (!e.tryAgain) throw e;
      problem = e;
    }
  }
  throw problem;
}

export async function fromInstagram(link) {
  let url = link;
  if (!POST_CODE.test(url) || /\/share\//i.test(url)) {
    // Share links and short links hide the post code, so follow them first.
    const res = await fetch(url, { redirect: 'follow' }).catch(() => null);
    if (res?.url) url = res.url;
  }
  const code = POST_CODE.exec(url)?.[1];
  if (!code) throw new StepError('Instagram link', 'I could not find the post in this Instagram link.');
  const page = await (await fetch(`https://www.instagram.com/p/${code}/embed/captioned/`)).text();
  const m = /video_url\\*"\s*:\s*\\*"([^"]+)"/.exec(page);
  if (!m) {
    throw new StepError('Instagram', 'Instagram did not hand over the video. That happens with private accounts and posts that are not videos, and Instagram often refuses servers altogether. On an iPhone the Save Sound shortcut fetches Reels on the phone, which works; anywhere else, save the Reel as a video and send me the video file.');
  }
  const videoUrl = m[1].replace(/\\+u0026/g, '&').replace(/\\+/g, '');
  let host = '';
  try { host = new URL(videoUrl).hostname; } catch { /* handled below */ }
  if (!/(^|\.)(cdninstagram\.com|fbcdn\.net)$/i.test(host)) throw new StepError('Instagram', 'Instagram returned a video address I do not recognise, so I did not open it.');
  return { video: await download(videoUrl, 'Instagram download'), title: '', author: '' };
}

export function fromLink(found) {
  return found.platform === 'TikTok' ? fromTikTok(found.link) : fromInstagram(found.link);
}
