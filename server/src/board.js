import { DurableObject } from 'cloudflare:workers';

// The leaderboards, what players tell us, and plain day totals. One for the whole game, apart from the city list, so it can never slow that down.
// name in the savegame of the player -> what is shown. ms: the value is a time in seconds.
export const BOARDS = ['xp', 'time', 'kills', 'streak', 'life', 'god', 'god1', 'light'];
const TOP = 50,
  FRESH = 60e3,
  // The only things that are counted. No names, no addresses, nothing about who it was.
  COUNTED = [
    'open',
    'new',
    'again',
    'learn',
    'learned',
    'skipped',
    'city',
    'life',
    'second',
    'god',
    'minutes',
    'stuck',
    'offline',
    'login',
  ],
  SAY = 400, // most messages a day
  OOPS = 200; // most different errors that are kept
const MOST = {
  xp: 1e8,
  lv: 999,
  time: 1e8,
  kills: 1e7,
  streak: 1e5,
  life: 1e6,
  god: 1e7,
  god1: 1e6,
  light: 1e5,
  c: 2,
};
export const goodRank = q =>
  q && typeof q === 'object'
    ? Object.fromEntries(
        Object.entries(MOST).map(([k, top]) => [
          k,
          Math.round(Math.max(0, Math.min(top, Number(q[k]) || 0))),
        ]),
      )
    : null;

export class Board extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(
      'CREATE TABLE IF NOT EXISTS rank (id TEXT PRIMARY KEY, name TEXT, at INTEGER, lv INTEGER, c INTEGER, ' +
        BOARDS.map(k => k + ' INTEGER').join(', ') +
        ') WITHOUT ROWID',
    );
    this.sql.exec(
      'CREATE TABLE IF NOT EXISTS day (day TEXT, k TEXT, n INTEGER, PRIMARY KEY (day, k)) WITHOUT ROWID',
    );
    this.sql.exec(
      'CREATE TABLE IF NOT EXISTS said (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, day TEXT, mood INTEGER, text TEXT, about TEXT)',
    );
    this.sql.exec(
      'CREATE TABLE IF NOT EXISTS oops (text TEXT PRIMARY KEY, n INTEGER, at INTEGER, v TEXT) WITHOUT ROWID',
    );
    this.all = new Map(
      this.sql
        .exec('SELECT * FROM rank')
        .toArray()
        .map(q => [q.id, q]),
    );
    this.made = null;
  }
  // Everything on a board only grows, so an old phone never takes anything away.
  put(name, r) {
    const id = name.toLowerCase(),
      was = this.all.get(id),
      q = { id, name, at: Date.now(), lv: Math.max(r.lv, was?.lv || 0), c: r.c };
    for (const k of BOARDS) q[k] = Math.max(r[k], was?.[k] || 0);
    if (was && q.c === was.c && BOARDS.every(k => q[k] === was[k])) return;
    this.all.set(id, q);
    // Few players: then the boards are made again at once. Many: once a minute.
    if (this.all.size < 300) this.made = null;
    const keys = ['id', 'name', 'at', 'lv', 'c', ...BOARDS];
    this.sql.exec(
      'INSERT OR REPLACE INTO rank (' + keys + ') VALUES (' + keys.map(() => '?') + ')',
      ...keys.map(k => q[k]),
    );
  }
  remove(name) {
    const id = name.toLowerCase();
    this.sql.exec('DELETE FROM rank WHERE id=?', id);
    this.all.delete(id);
    this.made = null;
  }
  // Made once a minute, for everybody who looks.
  make() {
    if (this.made && Date.now() - this.made.at < FRESH) return this.made;
    const boards = {},
      places = {};
    for (const k of BOARDS) {
      const l = [...this.all.values()].filter(q => q[k] > 0).sort((a, b) => b[k] - a[k] || a.at - b.at);
      boards[k] = l
        .slice(0, TOP)
        .map(q => ({ name: q.name, c: q.c, v: q[k], ...(k === 'xp' ? { lv: q.lv } : {}) }));
      places[k] = new Map(l.map((q, i) => [q.id, i + 1]));
    }
    return (this.made = { at: Date.now(), boards, places, players: this.all.size });
  }
  ranks(name) {
    const m = this.make(),
      id = String(name || '').toLowerCase();
    return {
      boards: m.boards,
      players: m.players,
      me: id ? Object.fromEntries(BOARDS.map(k => [k, m.places[k].get(id) || 0])) : null,
    };
  }
  tell(q) {
    const day = new Date().toISOString().slice(0, 10);
    for (const k of COUNTED) {
      const n = Math.round(Math.max(0, Math.min(600, Number(q.count?.[k]) || 0)));
      if (n)
        this.sql.exec(
          'INSERT INTO day VALUES (?,?,?) ON CONFLICT (day, k) DO UPDATE SET n = n + excluded.n',
          day,
          k,
          n,
        );
    }
    for (const o of Array.isArray(q.oops) ? q.oops.slice(0, 5) : []) {
      const text = String(o?.text || '').slice(0, 300),
        v = String(o?.v || '').slice(0, 20);
      if (!text) continue;
      const known = this.sql.exec('SELECT n FROM oops WHERE text=?', text).toArray()[0];
      if (known) this.sql.exec('UPDATE oops SET n=n+1, at=?, v=? WHERE text=?', Date.now(), v, text);
      else if (this.sql.exec('SELECT COUNT(*) AS n FROM oops').one().n < OOPS)
        this.sql.exec('INSERT INTO oops VALUES (?,1,?,?)', text, Date.now(), v);
    }
    const text = String(q.say?.text || '')
        .trim()
        .slice(0, 1000),
      mood = [1, 2, 3].includes(q.say?.mood) ? q.say.mood : 0;
    if (text || mood) {
      if (this.sql.exec('SELECT COUNT(*) AS n FROM said WHERE day=?', day).one().n >= SAY) return false;
      this.sql.exec(
        'INSERT INTO said (at, day, mood, text, about) VALUES (?,?,?,?,?)',
        Date.now(),
        day,
        mood,
        text,
        String(q.say?.about || '').slice(0, 200),
      );
    }
    return true;
  }
  desk() {
    return {
      players: this.all.size,
      days: this.sql
        .exec(
          'SELECT * FROM day WHERE day >= ? ORDER BY day DESC',
          new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10),
        )
        .toArray(),
      said: this.sql.exec('SELECT at, mood, text, about FROM said ORDER BY id DESC LIMIT 200').toArray(),
      oops: this.sql.exec('SELECT * FROM oops ORDER BY at DESC LIMIT 50').toArray(),
    };
  }
}
