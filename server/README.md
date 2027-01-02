# SUNFALL server

Runs on Cloudflare (free plan to begin with). It does not run the game: the phone of the host does. It does four things:

| What | File |
|---|---|
| The list of cities, and new lines when they fill up | `src/lines.js` (the rules), `src/lobby.js` |
| The meeting point of every city (speaks PeerJS) | `src/city.js` |
| Names with a password, and savegames | `src/player.js` |
| The relay for phones that cannot reach each other | `src/index.js`, needs two secrets |

**Growing.** Europe has 6 lines and the US 4. There are always at least 2 cities per region with 9 people or fewer; otherwise new lines appear (Europe 7, 8, ... up to 999) and go away when they are empty. Every city and every name has its own object, so nothing has to be changed for more players. What does stop is the free plan, at 100,000 requests a day: then choose Workers Paid in Cloudflare. No change in the code.

**Passwords.** The page turns the password into a key (PBKDF2, 200,000 rounds). Only a salted print of that key is kept. 8 wrong tries: 10 minutes closed. No e-mail, so no reset.

**Secrets** (Cloudflare, Settings, Variables and Secrets; never in this repository): `TURN_KEY_ID` and `TURN_KEY_TOKEN`. Without them everything works, except for some phones on mobile data.

## Trying it (local copies only, never the live server)

    npx wrangler dev --port 9700
    node test/server-test.mjs               700 pretend people
    python3 ../party/test/online.py         six pretend phones, the whole flow

## Online

Cloudflare builds it from GitHub (repository sunfall-family, folder `server`). The address goes into `party/SERVER`, then release the party version.
If the server does not answer, the page shows ten fixed cities without numbers and uses the public meeting point.
