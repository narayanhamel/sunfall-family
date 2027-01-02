// SUNFALL server on Cloudflare: the list of cities, the meeting point of every city, names with their savegames, and the relay.
// It never runs the game: that is the phone of the host. Everything is split per city and per name, so it grows by itself.
import { REGIONS, nameOf, FULL, about } from './lines.js';
export { City } from './city.js';
export { Lobby } from './lobby.js';
export { Player } from './player.js';
export { Board } from './board.js';
import { goodRank } from './board.js';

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
const board = env => env.BOARD.get(env.BOARD.idFromName('all'));
// Who may read what players told us: these names, and only with their own login.
const DESK = ['narayan'];
const near = cf => (['NA', 'SA', 'OC'].includes(cf?.continent) ? 'US' : 'EU');

const where = cf => ({ lat: Number(cf?.latitude) || null, lon: Number(cf?.longitude) || null });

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

// Nobody needs to tell us something more than 40 times in ten minutes. Kept in memory only, never written down.
let told = { at: 0, by: new Map() };
function calm(request) {
  if (Date.now() - told.at > 600e3) told = { at: Date.now(), by: new Map() };
  const ip = request.headers.get('CF-Connecting-IP') || '?',
    n = (told.by.get(ip) || 0) + 1;
  told.by.set(ip, n);
  return n <= 40;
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
  else if (path === '/save' && goodSave(q.save)) {
    r = await who.save(q.token, goodSave(q.save));
    // On the leaderboards only with a login, because then the name is really his.
    if (r.status === 200 && goodRank(q.rank)) await board(env).put(r.name || name, goodRank(q.rank));
  } else if (path === '/desk')
    r =
      DESK.includes(name.toLowerCase()) && (await who.owns(q.token))
        ? { status: 200, ...(await board(env).desk()) }
        : { status: 403, text: 'Not for you' };
  else if (path === '/logout') r = await who.logout(q.token);
  else if (path === '/delete') {
    r = await who.remove(q.token);
    if (r.status === 200) await board(env).remove(name);
  } else return json({ text: 'Not readable' }, 400);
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
            srv: q.srv,
            about: q.n || q.srv ? about(where(request.cf), q) : null,
          })),
        });
      if (path === '/play') {
        const ask = url.searchParams,
          r = REGIONS[ask.get('region')] ? ask.get('region') : near(request.cf),
          pings = {};
        for (const q of (ask.get('pings') || '').split(',').slice(0, 30)) {
          const [c, ms] = q.split(':');
          if (c && Number(ms) > 0) pings[c] = Number(ms);
        }
        return json(
          await lobby(env).play(r, (ask.get('not') || '').split(',').slice(0, 30), {
            ...where(request.cf),
            lv: Number(ask.get('lv')) || null,
            pings,
          }),
        );
      }
      if (path === '/ranks') return json(await board(env).ranks(tidy(url.searchParams.get('me'))));
      if (path === '/tell' && request.method === 'POST') {
        const text = await request.text();
        if (text.length > 6000 || !calm(request)) return json({ text: 'Too much' }, 429);
        let q;
        try {
          q = JSON.parse(text);
        } catch {
          return json({ text: 'Not readable' }, 400);
        }
        return (await board(env).tell(q || {})) ? json({}) : json({ text: 'Too much for today' }, 429);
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
