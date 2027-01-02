import { DurableObject } from 'cloudflare:workers';

const TRIES = 8,
  LOCKED = 10 * 60e3,
  DEVICES = 8,
  hex = b => [...new Uint8Array(b)].map(v => v.toString(16).padStart(2, '0')).join(''),
  random = n => hex(crypto.getRandomValues(new Uint8Array(n))),
  print = async t => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const fail = (status, text) => ({ status, text });

// One per name: the password (only a print of it), the devices that are logged in, and the savegame.
// The page makes the password unreadable before it leaves the phone; here a print with salt is kept of that.
export class Player extends DurableObject {
  get(k) {
    return this.ctx.storage.get(k);
  }
  async exists() {
    return !!(await this.get('who'));
  }
  async token() {
    const t = random(24),
      l = (await this.get('devices')) || [];
    await this.ctx.storage.put('devices', [await print(t), ...l].slice(0, DEVICES));
    return t;
  }
  async known(t) {
    return typeof t === 'string' && ((await this.get('devices')) || []).includes(await print(t));
  }
  async owns(t) {
    return (await this.exists()) && (await this.known(t));
  }
  async signup(name, key, save) {
    return this.ctx.blockConcurrencyWhile(async () => {
      if (await this.exists()) return fail(409, 'This name is taken');
      const salt = random(16);
      await this.ctx.storage.put({
        who: { name, salt, hash: await print(salt + key), since: Date.now() },
        ...(save ? { save } : {}),
      });
      return { status: 200, name, token: await this.token() };
    });
  }
  async login(key) {
    return this.ctx.blockConcurrencyWhile(async () => {
      const who = await this.get('who');
      if (!who) return fail(404, 'Nobody has this name yet');
      const bad = (await this.get('bad')) || { n: 0, at: 0 };
      if (bad.n >= TRIES && Date.now() - bad.at < LOCKED)
        return fail(429, 'Too many tries. Wait ten minutes.');
      if ((await print(who.salt + key)) !== who.hash) {
        await this.ctx.storage.put('bad', {
          n: Date.now() - bad.at < LOCKED ? bad.n + 1 : 1,
          at: Date.now(),
        });
        return fail(403, 'That password is not right');
      }
      if (bad.n) await this.ctx.storage.delete('bad');
      return {
        status: 200,
        name: who.name,
        token: await this.token(),
        save: (await this.get('save')) || null,
      };
    });
  }
  async load(token, at) {
    if (!(await this.known(token))) return fail(401, 'Log in again');
    const save = (await this.get('save')) || null;
    return { status: 200, save: save && save.at > at ? save : null };
  }
  // A savegame with less in it never replaces one with more: n only grows by playing.
  async save(token, save) {
    if (!(await this.known(token))) return fail(401, 'Log in again');
    const was = await this.get('save');
    if (was && was.n > save.n) return { status: 409, text: 'There is a longer one', save: was };
    await this.ctx.storage.put('save', save);
    return { status: 200, at: save.at, name: (await this.get('who'))?.name };
  }
  async logout(token) {
    const p = await print(String(token));
    await this.ctx.storage.put(
      'devices',
      ((await this.get('devices')) || []).filter(q => q !== p),
    );
    return { status: 200 };
  }
  async remove(token) {
    if (!(await this.known(token))) return fail(401, 'Log in again');
    await this.ctx.storage.deleteAll();
    return { status: 200 };
  }
}
