# SUNFALL Family

A separate, shareable version of SUNFALL for playing together, every player on their own phone.

- One person opens the page and taps **Start a city**. That phone runs the city.
- The others scan the QR code or open the link. No app, no account.
- Everyone starts at level 5 with the strongest tested setup. Upgrades are chosen automatically.
- Best on the same wifi. The host keeps the page open and the screen on.

`city.js` runs the shared city, `net.js` connects the phones (PeerJS introduces them, the game goes phone to phone), `family.js` is the start screen.
Testing happens on a local copy with a local meeting point, never on this page.
