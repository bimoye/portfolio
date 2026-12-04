// Vercel serverless function: GET /api/stats -> { youtube, tiktok, instagram }
// Each platform is optional. Set the env vars in Vercel (Project > Settings > Environment Variables).
//   YOUTUBE_API_KEY                       free key from Google Cloud (YouTube Data API v3)
//   IG_USER_ID, IG_ACCESS_TOKEN           Instagram Graph API (needs a Professional account linked to a Facebook Page)
//   TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET, TIKTOK_REFRESH_TOKEN   TikTok Login Kit app with the user.info.stats scope
// Responses are cached at the edge for an hour, so the keys are never sent to the browser.

async function youtube() {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return null;
  const r = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=%40codenameb0&key=${key}`);
  const j = await r.json();
  return Number(j.items?.[0]?.statistics?.subscriberCount) || null;
}

async function instagram() {
  const { IG_USER_ID: id, IG_ACCESS_TOKEN: token } = process.env;
  if (!id || !token) return null;
  const r = await fetch(`https://graph.facebook.com/v21.0/${id}?fields=followers_count&access_token=${token}`);
  const j = await r.json();
  return j.followers_count ?? null;
}

async function tiktok() {
  const { TIKTOK_CLIENT_KEY: ck, TIKTOK_CLIENT_SECRET: cs, TIKTOK_REFRESH_TOKEN: rt } = process.env;
  if (!ck || !cs || !rt) return null;
  // access tokens last 24h, so trade the refresh token for a fresh one each time (the cache keeps this to once an hour)
  const t = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_key: ck, client_secret: cs, grant_type: 'refresh_token', refresh_token: rt }),
  }).then((r) => r.json());
  if (!t.access_token) return null;
  const u = await fetch('https://open.tiktokapis.com/v2/user/info/?fields=follower_count', {
    headers: { Authorization: `Bearer ${t.access_token}` },
  }).then((r) => r.json());
  return u.data?.user?.follower_count ?? null;
}

export default async function handler(req, res) {
  const safe = (p) => p.catch(() => null);
  const [yt, ig, tt] = await Promise.all([safe(youtube()), safe(instagram()), safe(tiktok())]);
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
  res.status(200).json({ youtube: yt, instagram: ig, tiktok: tt });
}
