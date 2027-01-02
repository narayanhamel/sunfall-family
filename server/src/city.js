import { DurableObject } from 'cloudflare:workers';
import { isPublic } from './lines.js';

const PREFIX = 'sunfall-party-',
  QUIET = 14e3, // the page says HEARTBEAT every 5 seconds
  SEATS = 150;

// The meeting point of one city: it introduces phones to each other, the game itself goes from phone to phone.
// It speaks the language of PeerJS (the library in the page), so the page needs nothing new. The phone that holds the id
// made of the city code is the host; only that phone may say how many people are in.
export class City extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair('{"type":"HEARTBEAT"}', '{"type":"HEARTBEAT"}'),
    );
  }
  alive(ws) {
    const at =
      this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() || ws.deserializeAttachment()?.at || 0;
    return ws.readyState === 1 && Date.now() - at < QUIET;
  }
  find(id) {
    return this.ctx.getWebSockets(id).find(ws => ws.readyState === 1);
  }
  fetch(request) {
    const url = new URL(request.url),
      code = url.searchParams.get('city'),
      id = url.searchParams.get('id') || '',
      token = url.searchParams.get('token') || '',
      door = PREFIX + code.toLowerCase();
    if (!id.startsWith(door) || id.length > 60 || !token || token.length > 60)
      return new Response('Bad id', { status: 400 });
    if (this.ctx.getWebSockets().length >= SEATS) return new Response('Full', { status: 503 });
    const [client, ws] = Object.values(new WebSocketPair());
    const was = this.ctx.getWebSockets(id).filter(q => q.readyState === 1);
    this.ctx.acceptWebSocket(ws, [id]);
    ws.serializeAttachment({
      id,
      token,
      code,
      at: Date.now(),
      door: id === door,
      lat: Number(request.cf?.latitude) || null,
      lon: Number(request.cf?.longitude) || null,
    });
    if (was.some(q => q.deserializeAttachment().token !== token && this.alive(q))) {
      ws.send('{"type":"ID-TAKEN","payload":{"msg":"ID is taken"}}');
      ws.serializeAttachment({ id: '' });
      ws.close(1000, 'taken');
    } else {
      for (const q of was) {
        q.serializeAttachment({ id: '' });
        q.close(1000, 'replaced');
      }
      ws.send('{"type":"OPEN"}');
    }
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, text) {
    const me = ws.deserializeAttachment();
    if (!me?.id || typeof text !== 'string' || text.length > 300000) return;
    let m;
    try {
      m = JSON.parse(text);
    } catch {
      return;
    }
    if (m.type === 'BEAT') {
      if (me.door && isPublic(me.code))
        await this.env.LOBBY.get(this.env.LOBBY.idFromName('all')).beat(
          me.code,
          Number(m.payload?.n ?? m.payload) || (m.payload?.srv ? 0 : 1),
          me.lat,
          me.lon,
          Number(m.payload?.lv),
          !!m.payload?.srv,
        );
      return;
    }
    // Is this page still here? The heartbeat comes every 5 seconds from the page itself, so a page that hangs counts as gone.
    if (m.type === 'WHO' && typeof m.payload === 'string') {
      const q = this.find(m.payload),
        at = q && (this.ctx.getWebSocketAutoResponseTimestamp(q)?.getTime() || q.deserializeAttachment().at);
      ws.send(
        JSON.stringify({
          type: 'WHO',
          src: m.payload,
          dst: me.id,
          payload: { age: q ? Date.now() - at : -1 },
        }),
      );
      return;
    }
    if (m.type === 'RELAY') return this.relay(ws, me, m.payload);
    if (!['OFFER', 'ANSWER', 'CANDIDATE', 'LEAVE', 'EXPIRE'].includes(m.type) || typeof m.dst !== 'string')
      return;
    const to = this.find(m.dst);
    if (to) to.send(JSON.stringify({ type: m.type, src: me.id, dst: m.dst, payload: m.payload }));
    else if (m.type === 'OFFER') ws.send(JSON.stringify({ type: 'EXPIRE', src: m.dst, dst: me.id }));
  }
  // For phones that cannot reach each other: what they say goes through here. One message can hold something for several phones.
  async relay(ws, me, list) {
    if (!Array.isArray(list)) return;
    const t = Date.now(),
      day = Math.floor(t / 86400e3);
    if (this.shut === day) {
      ws.send('{"type":"RELAY-FULL"}');
      return;
    }
    for (const q of list.slice(0, 20)) {
      const to = typeof q?.[0] === 'string' && this.find(q[0]);
      if (to) to.send(JSON.stringify({ type: 'RELAY', src: me.id, dst: q[0], payload: q[1] }));
    }
    this.count = (this.count || 0) + 1;
    this.from ??= t;
    if (this.count >= 400 || t - this.from > 60e3) {
      const n = this.count,
        secs = Math.min(600, (t - this.from) / 1000);
      this.count = 0;
      this.from = t;
      if (!(await this.env.LOBBY.get(this.env.LOBBY.idFromName('all')).spend(n, secs))) this.shut = day;
    }
  }
  async webSocketClose(ws) {
    const me = ws.deserializeAttachment();
    try {
      ws.close();
    } catch {}
    // The next host normally takes the door within seconds. If nobody does, the city is empty.
    if (me?.door && isPublic(me.code)) {
      await this.ctx.storage.put('code', me.code);
      await this.ctx.storage.setAlarm(Date.now() + 8000);
    }
  }
  webSocketError(ws) {
    return this.webSocketClose(ws);
  }
  async alarm() {
    const code = await this.ctx.storage.get('code');
    if (code && !this.find(PREFIX + code.toLowerCase()))
      await this.env.LOBBY.get(this.env.LOBBY.idFromName('all')).gone(code);
  }
}
