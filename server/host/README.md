# A server as host

Runs cities with the game's own network code (`party/net/net.js`), so for a phone it is a host like any other, with a direct WebRTC line.

- `city.cjs`: one city, one process. `index.cjs`: starts them, restarts what breaks or hangs, and follows the version of the page.
- `install.sh`: sets up a fresh Ubuntu server (Arm or Intel) and updates it.
- The server shows itself with power 1000 and `SUNFALL_HOST`. A player who runs the city gives it back after 4 seconds of a good line.
- Server gone: the first player goes on (about 3 s). No server at all: everything works as before, a player is host.
- Cloudflare: an empty city on a server is on the list with `srv: 1`, n 0. It reports every 110 s, to stay inside the free plan.
- Tests: `party/test/host.py` (game), `tools/measure/phones.cjs` (load). About 16 to 19% of a 2.3 GHz Xeon core for a full city.
