// Which cities are on the list. Europe and the US each have a fixed number of lines; when they fill up, new ones appear by themselves.
export const FULL = 12, // people in one city (MOST_PEOPLE in party/net/city.js)
  STALE = 150e3; // a host that says nothing for this long is gone
const ROOMY = 9, // up to this many people a city counts as a place to go
  SPARE = 2, // there are always at least this many of those
  LAST = 999;
export const REGIONS = {
  EU: { name: 'Europe', base: 6 },
  US: { name: 'US', base: 4 },
};
export const codeOf = (region, i) => region + String(i).padStart(3, '0');
export const isPublic = code => /^(EU|US)\d{3}$/.test(code) && !code.endsWith('000');
export const nameOf = code => REGIONS[code.slice(0, 2)].name + ' ' + Number(code.slice(2));

// people(code) -> how many are in it or on their way
export function lines(region, people, active) {
  const out = [];
  let roomy = 0;
  for (let i = 1; i <= LAST && (i <= REGIONS[region].base || roomy < SPARE); i++) {
    const code = codeOf(region, i);
    if (people(code) <= ROOMY) roomy++;
    out.push(code);
  }
  // A busy city further on stays on the list, also when the ones before it have emptied.
  for (const code of active) if (code.startsWith(region) && !out.includes(code)) out.push(code);
  return out.sort();
}

// What the ping will be about, from the distance between two places on earth.
export function about(a, b) {
  if (a?.lat == null || a.lon == null || b?.lat == null || b.lon == null) return null;
  const r = Math.PI / 180,
    h =
      Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
      Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return Math.round(15 + 2 * 6371 * Math.asin(Math.sqrt(h)) * 0.016);
}

// The recommendation behind the Play button, never shown to anybody. Everybody goes where people are. Only when there is more than
// one such city it looks which one fits: ping first, then the average hero level, then how busy it is.
// c = { code, n, lv, ms }, you = { lv }. 10 ms further away counts as much as one level.
const TOO_FAR = 150,
  LEVELS = 15;
export function recommend(cities, you) {
  const near = cities.filter(c => c.n > 0 && c.n < FULL && (c.ms ?? 60) <= TOO_FAR),
    room = near.filter(c => c.n <= ROOMY),
    off = c => (you.lv && c.lv ? Math.min(LEVELS, Math.abs(c.lv - you.lv)) : 0),
    cost = c => (c.ms ?? 60) / 10 + off(c) - c.n * 0.3;
  return (room.length ? room : near).sort((a, b) => cost(a) - cost(b))[0]?.code || null;
}

// Nobody anywhere: then an empty city on a server of our own that is near enough, before a phone has to run one.
export const ready = cities =>
  cities
    .filter(c => c.srv && !c.n && (c.ms ?? 60) <= TOO_FAR)
    .sort((a, b) => Math.round(a.ms / 20) - Math.round(b.ms / 20) || (a.code < b.code ? -1 : 1))[0]?.code ||
  null;

// The Play button: where people are, but not so full that the next one has to wait. Otherwise the first empty city.
export function choose(list, people, not = []) {
  const open = list.filter(c => people(c) < FULL && !not.includes(c)),
    calm = open.filter(c => people(c) > 0 && people(c) <= ROOMY),
    most = l => l.reduce((a, b) => (people(b) > people(a) ? b : a));
  if (calm.length) return most(calm);
  return (
    open.find(c => people(c) === 0) ||
    (open.length ? open.reduce((a, b) => (people(b) < people(a) ? b : a)) : null)
  );
}
