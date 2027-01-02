import { DurableObject } from 'cloudflare:workers';
import { FULL, STALE, REGIONS, lines, choose, isPublic } from './lines.js';

// One for the whole game: which cities run, and how many people are in them.
export class Lobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(
      'CREATE TABLE IF NOT EXISTS city (code TEXT PRIMARY KEY, n INTEGER, at INTEGER, lat REAL, lon REAL) WITHOUT ROWID',
    );
    this.all = new Map(
      this.sql
        .exec('SELECT * FROM city')
        .toArray()
        .map(q => [q.code, q]),
    );
    this.coming = []; // who was just sent somewhere and is not counted there yet
  }
  beat(code, n, lat, lon) {
    if (!isPublic(code)) return;
    const q = { code, n: Math.max(1, Math.min(FULL, n | 0)), at: Date.now(), lat, lon },
      was = this.all.get(code);
    // Somebody who was on his way has arrived.
    for (let i = was?.n || 0; i < q.n; i++) {
      const k = this.coming.findIndex(r => r.code === code);
      if (k >= 0) this.coming.splice(k, 1);
    }
    this.all.set(code, q);
    this.sql.exec(
      'INSERT OR REPLACE INTO city VALUES (?,?,?,?,?)',
      code,
      q.n,
      q.at,
      lat ?? null,
      lon ?? null,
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
        return { code, n: here(code), lat: q?.lat ?? null, lon: q?.lon ?? null };
      }),
    );
  }
  // want: the city with the best ping for this page. It gets it, unless somebody else just took the last places.
  play(region, not, want) {
    const { people, active } = this.view(),
      code =
        want && this.all.has(want) && !not.includes(want) && people(want) < FULL
          ? want
          : choose(lines(region, people, active), people, not);
    if (code) this.coming.push({ code, until: Date.now() + 25e3 });
    return { code, n: code ? this.all.get(code)?.n || 0 : 0 };
  }
}
