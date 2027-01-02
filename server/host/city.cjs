// One city on our own server. It loads the same files as a phone does and is a host like any other, only it draws nothing and never leaves.
// Started by index.cjs: node city.cjs <folder with the game files> <city code>
'use strict';
const fs = require('fs'),
  path = require('path'),
  vm = require('vm'),
  rtc = require('node-datachannel/polyfill'),
  WebSocket = require('ws');
const [, , files, code] = process.argv;
const off = () => {};
// Ports are fixed, so that the firewall can have exactly these open.
const from = Number(process.env.PORTS_FROM) || 0,
  to = Number(process.env.PORTS_TO) || 0;
class Line extends rtc.RTCPeerConnection {
  constructor(c = {}) {
    // This machine is reachable itself: a relay on this side only costs time.
    const iceServers = (c.iceServers || []).filter(q => !String(q.urls).includes('turn:'));
    super({ ...c, iceServers, ...(from ? { portRangeBegin: from, portRangeEnd: to } : {}) });
  }
}
Object.assign(globalThis, {
  window: globalThis,
  self: globalThis,
  ...rtc,
  RTCPeerConnection: Line,
  WebSocket,
  addEventListener: off,
  removeEventListener: off,
  matchMedia: () => ({ matches: false }),
  location: { protocol: 'https:', hostname: 'server', search: '' },
  document: { hidden: false, addEventListener: off, removeEventListener: off },
  SUNFALL_HOST: true,
  SUNFALL_SERVER: process.env.SUNFALL_SERVER || 'https://sunfall.narayanhamel.workers.dev',
  PARTY_NAME: 'Server',
});
delete globalThis.RTCPeerConnection;
globalThis.RTCPeerConnection = Line;
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: {
    userAgent:
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
    platform: 'Linux',
    onLine: true,
    hardwareConcurrency: 2,
    maxTouchPoints: 0,
  },
});
if (process.env.SUNFALL_ICE) globalThis.SUNFALL_ICE = JSON.parse(process.env.SUNFALL_ICE);
for (const name of ['peerjs.min.js', 'fflate.js', 'world.js', 'wire.js', 'city.js', 'net.js'])
  vm.runInThisContext(fs.readFileSync(path.join(files, name), 'utf8'), { filename: name });
vm.runInThisContext('globalThis.C = City');
const NET = vm.runInThisContext('NET'),
  log = (...l) => console.log(new Date().toISOString().slice(11, 19), code, ...l);
NET.debug.trace = (...l) => /^(TAKE|hand|move to|door held|phase)/.test(l[0]) && log(...l);
NET.setName('Server');
process.on('uncaughtException', e => log('fault', e.stack || e));
process.on('unhandledRejection', e => log('fault', e?.stack || e));
const people = () => NET.news().people?.length || 0;
NET.host(code, { bots: 14, mode: 'Mixed' }).then(() =>
  log('ready', NET.hosting ? 'host' : 'waiting for the city'),
);
// A word to index.cjs every few seconds. No word for a while: then this city is started again.
setInterval(() => {
  const n = NET.news();
  process.send?.({
    k: 'alive',
    code,
    hosting: NET.hosting,
    people: people(),
    work: +(n.work || 0).toFixed(2),
    faults: NET.stats.faults + (n.faults || 0),
    mb: Math.round(process.memoryUsage().rss / 1e6),
  });
}, 3000);
let leaving = false;
async function leave() {
  if (leaving) return;
  leaving = true;
  setTimeout(() => process.exit(0), 4000);
  // Somebody inside? Then his phone goes on with the city, until the new one is there.
  if (NET.hosting && people()) await NET.handOver().catch(off);
  setTimeout(() => process.exit(0), 700);
}
process.on('message', m => m?.k === 'leave' && leave());
process.on('disconnect', leave);
process.on('SIGTERM', leave);
process.on('SIGINT', leave);
