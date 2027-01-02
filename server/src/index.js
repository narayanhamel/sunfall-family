// SUNFALL server on Cloudflare: the list of cities, the meeting point of every city, names with their savegames, and the relay.
// It never runs the game: that is the phone of the host. Everything is split per city and per name, so it grows by itself.
import { REGIONS, nameOf, FULL } from './lines.js';
export { City } from './city.js';
export { Lobby } from './lobby.js';
export { Player } from './player.js';

const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
  },
  json = (o, status = 200) => Response.json(o, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } }),
  tidy = v =>
    String(v || '')
      .replace(/[^a-zA-Z0-9 _-]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 14);
const lobby = env => env.LOBBY.get(env.LOBBY.idFromName('all')),
  player = (env, name) => env.PLAYER.get(env.PLAYER.idFromName(name.toLowerCase()));
const near = cf => (['NA', 'SA', 'OC'].includes(cf?.continent) ? 'US' : 'EU');

// What the ping will be about, from the distance to the host. The page measures the real one.
function guess(cf, q) {
  const a = Number(cf?.latitude),
    b = Number(cf?.longitude);
  if (q.lat == null || q.lon == null || !cf?.latitude || !Number.isFinite(a + b)) return null;
  const r = Math.PI / 180,
    h =
      Math.sin(((q.lat - a) * r) / 2) ** 2 +
      Math.cos(a * r) * Math.cos(q.lat * r) * Math.sin(((q.lon - b) * r) / 2) ** 2;
  return Math.round(15 + 2 * 6371 * Math.asin(Math.sqrt(h)) * 0.016);
}

// Everybody who looks within the same three seconds gets the same list.
let seen = { at: 0, list: null };
async function cities(env) {
  if (!seen.list || Date.now() - seen.at > 3000) {
    const list = await lobby(env).list();
    seen = { at: Date.now(), list };
  }
  return seen.list;
}

// The relay, for phones that cannot reach each other. Without the two secrets there is only the free address book (STUN).
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
let relay = { at: 0, ice: null };
async function ice(env) {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_TOKEN) return STUN;
  if (relay.ice && Date.now() - relay.at < 3600e3) return relay.ice;
  const r = await fetch(
    'https://rtc.live.cloudflare.com/v1/turn/keys/' + env.TURN_KEY_ID + '/credentials/generate-ice-servers',
    {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.TURN_KEY_TOKEN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: 8 * 3600 }),
    },
  );
  if (!r.ok) return relay.ice || STUN;
  // Browsers wait long for port 53, so those addresses go out.
  const l = (await r.json()).iceServers.map(q => ({
    ...q,
    urls: [q.urls].flat().filter(u => !/:53\b/.test(u)),
  }));
  relay = { at: Date.now(), ice: l };
  return l;
}

const goodSave = q =>
  q &&
  typeof q.save === 'string' &&
  /^SUNFALL1\.[A-Za-z0-9+/=]{20,60000}$/.test(q.save) &&
  Number.isFinite(q.at) &&
  Number.isFinite(q.n) && {
    save: q.save,
    at: Math.min(q.at, Date.now() + 60e3),
    n: q.n,
    lv: Number(q.lv) || 0,
  };

async function account(path, request, env) {
  const text = await request.text();
  if (text.length > 70000) return json({ text: 'Too big' }, 413);
  let q;
  try {
    q = JSON.parse(text);
  } catch {
    return json({ text: 'Not readable' }, 400);
  }
  const name = tidy(q?.name);
  if (name.length < 2) return json({ text: 'At least 2 letters or numbers, please.' }, 400);
  const who = player(env, name),
    key = typeof q.key === 'string' && /^[0-9a-f]{64}$/.test(q.key) ? q.key : null;
  let r;
  if (path === '/name') r = { status: 200, taken: await who.exists() };
  else if (path === '/signup' && key) r = await who.signup(name, key, goodSave(q.save) || null);
  else if (path === '/login' && key) r = await who.login(key);
  else if (path === '/load') r = await who.load(q.token, Number(q.at) || 0);
  else if (path === '/save' && goodSave(q.save)) r = await who.save(q.token, goodSave(q.save));
  else if (path === '/logout') r = await who.logout(q.token);
  else if (path === '/delete') r = await who.remove(q.token);
  else return json({ text: 'Not readable' }, 400);
  const { status, ...rest } = r;
  return json(rest, status);
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const url = new URL(request.url),
      path = url.pathname;
    try {
      const meet = /^\/meet\/([A-Z0-9]{5})\/peerjs$/.exec(path);
      if (meet) {
        if (request.headers.get('Upgrade') !== 'websocket') return new Response('SUNFALL', { headers: CORS });
        url.searchParams.set('city', meet[1]);
        return env.CITY.get(env.CITY.idFromName(meet[1])).fetch(new Request(url, request));
      }
      if (path === '/cities')
        return json({
          near: near(request.cf),
          full: FULL,
          cities: (await cities(env)).map(q => ({
            code: q.code,
            name: nameOf(q.code),
            n: q.n,
            about: q.n ? guess(request.cf, q) : null,
          })),
        });
      if (path === '/play') {
        const r = REGIONS[url.searchParams.get('region')] ? url.searchParams.get('region') : near(request.cf);
        return json(
          await lobby(env).play(
            r,
            (url.searchParams.get('not') || '').split(',').slice(0, 30),
            url.searchParams.get('want'),
          ),
        );
      }
      if (path === '/relay') return json({ iceServers: await ice(env) });
      if (request.method === 'POST') return await account(path, request, env);
      if (path === '/') return new Response('SUNFALL server is running.', { headers: CORS });
      return json({ text: 'Not found' }, 404);
    } catch (e) {
      console.error(path, e?.message);
      return json({ text: 'The server has a problem. Try again in a moment.' }, 500);
    }
  },
};
