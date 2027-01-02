import { DurableObject } from 'cloudflare:workers';
import { FULL, STALE, REGIONS, lines, choose, recommend, ready, about, isPublic } from './lines.js';

// One for the whole game: which cities run, and how many people are in them.
export class Lobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(
      'CREATE TABLE IF NOT EXISTS city (code TEXT PRIMARY KEY, n INTEGER, at INTEGER, lat REAL, lon REAL) WITHOUT ROWID',
    );
    try {
      this.sql.exec('ALTER TABLE city ADD COLUMN lv REAL');
    } catch {} // it is there already
    try {
      this.sql.exec('ALTER TABLE city ADD COLUMN srv INTEGER');
    } catch {}
    this.all = new Map(
      this.sql
        .exec('SELECT * FROM city')
        .toArray()
        .map(q => [q.code, q]),
    );
    this.coming = []; // who was just sent somewhere and is not counted there yet
  }
  // lv: the average hero level of the people in it. It stays in here, the list never shows it.
  // srv: a server of our own runs it (server/host). Such a city is open with nobody in it.
  beat(code, n, lat, lon, lv, srv) {
    if (!isPublic(code)) return;
    const q = {
        code,
        n: Math.max(srv ? 0 : 1, Math.min(FULL, n | 0)),
        srv: srv ? 1 : 0,
        at: Date.now(),
        lat,
        lon,
        lv: lv > 0 && lv < 100 ? lv : null,
      },
      was = this.all.get(code);
    // Somebody who was on his way has arrived.
    for (let i = was?.n || 0; i < q.n; i++) {
      const k = this.coming.findIndex(r => r.code === code);
      if (k >= 0) this.coming.splice(k, 1);
    }
    this.all.set(code, q);
    this.sql.exec(
      'INSERT OR REPLACE INTO city (code, n, at, lat, lon, lv, srv) VALUES (?,?,?,?,?,?,?)',
      code,
      q.n,
      q.at,
      lat ?? null,
      lon ?? null,
      q.lv,
      q.srv,
    );
  }
  // The relay runs on the free plan and may never eat what the list and the logins need. So it has a budget per day (UTC).
  // messages: what came in (20 of them count as one request), secs: how long a city had to stay awake for it.
  spend(messages, secs) {
    const day = new Date().toISOString().slice(0, 10),
      kv = this.ctx.storage.kv;
    let b = kv.get('relay');
    if (b?.day !== day) b = { day, messages: 0, secs: 0 };
    b.messages += messages;
    b.secs += secs;
    kv.put('relay', b);
    return (
      b.messages < (Number(this.env.RELAY_MESSAGES) || 1.2e6) &&
      b.secs < (Number(this.env.RELAY_SECONDS) || 72000)
    );
  }
  gone(code) {
    if (this.all.delete(code)) this.sql.exec('DELETE FROM city WHERE code=?', code);
  }
  fresh() {
    const t = Date.now();
    this.coming = this.coming.filter(q => q.until > t);
    for (const q of [...this.all.values()]) if (t - q.at > STALE) this.gone(q.code);
  }
  view() {
    this.fresh();
    const here = c => this.all.get(c)?.n || 0,
      people = c => here(c) + this.coming.filter(q => q.code === c).length;
    return { here, people, active: [...this.all.keys()] };
  }
  list() {
    const { here, people, active } = this.view();
    return Object.keys(REGIONS).flatMap(r =>
      lines(r, people, active).map(code => {
        const q = this.all.get(code);
        return { code, n: here(code), srv: q?.srv ? 1 : 0, lat: q?.lat ?? null, lon: q?.lon ?? null };
      }),
    );
  }
  // you: { lat, lon, lv, pings: { code: ms } }, as far as the page knows.
  play(region, not, you = {}) {
    const { people, active } = this.view(),
      running = active
        .filter(c => !not.includes(c))
        .map(c => {
          const q = this.all.get(c);
          return {
            code: c,
            n: people(c),
            lv: q.lv,
            srv: q.srv,
            ms: you.pings?.[c] ?? about(you, q) ?? (c.startsWith(region) ? 60 : 200),
          };
        }),
      code =
        recommend(running, you) ||
        ready(running) ||
        choose(lines(region, people, active), people, [...not, ...active]);
    if (code) this.coming.push({ code, until: Date.now() + 25e3 });
    const q = code && this.all.get(code);
    return { code, n: q?.n || 0, srv: q?.srv ? 1 : 0 };
  }
}
