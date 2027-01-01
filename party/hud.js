'use strict';
// HUD v48: the calm screen of Last Light. One row top left (health with the number in it, menu, map, bag, settings),
// one line at the top for gods, small quiet arrows at the edge. Icons are drawn here by code.
window.CALM = (() => {
  if (typeof LIGHT === 'undefined') return;
  const el = (t, c) => {
    const n = document.createElement(t);
    if (c) n.className = c;
    return n;
  };
  const svg = d =>
    `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='#f4e3bb' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'>${d}</svg>`)}")`;
  const I = {
    menu: svg("<path d='M4 7h16M4 12h16M4 17h16'/>"),
    map: svg("<path d='M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14'/>"),
    bag: svg("<path d='M6 20V10a6 6 0 0 1 12 0v10zM9 5a3 3 0 0 1 6 0M9 20v-6h6v6M9 10h6'/>"),
    gear: svg(
      "<circle cx='12' cy='12' r='3.200'/><path d='M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200'/>",
    ),
  };
  const css = el('style'),
    S = 'body[data-sun=yes] ';
  css.textContent = `
${S}#runPanel{display:flex!important;flex-direction:row;align-items:flex-start;gap:5px;margin:0}
${S}#runPanel #status{position:relative;width:168px;box-sizing:border-box;padding:0;border:0;background:none;box-shadow:none}
${S}#status>:is(#identity,#xp,#combo,#runProgress,#xpTrack){display:none!important}
${S}#runPanel .meter{position:relative;height:22px;margin:0;border:1px solid #0a1016;border-radius:6px;background:#0a1016c9;overflow:hidden;box-shadow:0 0 0 1px #bc9f6866}
${S}#runPanel .meter+.meter{height:9px;margin-top:3px;border-radius:4px}
${S}#status[data-fight=yes] .meter:first-of-type{box-shadow:0 0 0 1.500px #ff7d5c}
${S}#status[data-low=yes] #hp{background:linear-gradient(180deg,#ff8a7a 0%,#ff2f22 30%,#c40010 100%);animation:lowHp .55s ease-in-out infinite alternate}${S}#status[data-low=yes] .meter:first-of-type{box-shadow:0 0 0 2px #ff3b2e,0 0 12px 2px #ff2f2299}@keyframes lowHp{to{filter:brightness(1.45)}}@media(prefers-reduced-motion:reduce){${S}#status[data-low=yes] #hp{animation:none}}
#calmHp{display:none}${S}#calmHp{background:none!important;width:auto;height:auto;box-shadow:none;display:grid;place-items:center;position:absolute;inset:0;font:700 12.5px/1 system-ui;color:#fff;text-shadow:0 1px 2px #000,0 0 4px #000;font-variant-numeric:tabular-nums}
#calmWind{display:none}${S}#calmWind{display:block;position:absolute;right:3px;top:3px;z-index:2;width:16px;height:16px;border-radius:50%;background:conic-gradient(#7ff0cd var(--wind,360deg),#0c1a20 0);box-shadow:0 0 0 1px #06100ecc;opacity:.55}#calmWind[hidden]{display:none!important}#calmWind::after{content:'';position:absolute;inset:3px;border-radius:50%;background:#0c2a26}
#calmWind.ready{opacity:1}#calmWind.on{animation:calmWind .7s ease-in-out infinite alternate;opacity:1}@keyframes calmWind{to{box-shadow:0 0 0 1px #06100ecc,0 0 10px 3px #7ff0cd}}
#calmFx{display:none}${S}#calmFx{display:flex;gap:4px;position:absolute;left:0;top:38px;white-space:nowrap;font:700 11px/1 system-ui;color:#ffd9a8;text-shadow:0 1px 2px #000,0 0 5px #000}#calmFx i{font-style:normal}
${S}:is(#runActions,#runPanel #tools){display:flex!important;flex-wrap:nowrap;gap:5px;max-width:none}
${S}:is(#audio,#screenGame){display:none!important}
${S}#runPanel :is(#leave,#mapButton,#bagButton,#fxButton){flex:none;inset:auto;margin:0;width:36px;height:36px;min-width:36px;min-height:36px;padding:0!important;font-size:0!important;border-radius:9px;border-color:#c4a47455;background:#0d1e29a6 center/21px no-repeat;position:relative}
${S}#runPanel :is(#leave,#mapButton,#bagButton,#fxButton)::after{content:'';position:absolute;inset:-5px -2.500px}
${S}#leave{background-image:${I.menu}!important}${S}#mapButton{background-image:${I.map}!important}${S}#bagButton{background-image:${I.bag}!important}${S}#fxButton{background-image:${I.gear}!important}
${S}#sunBar{top:calc(6px + env(safe-area-inset-top));background:#0b1820b8;border-color:#bc9f6866;border-top-color:#e8b95c99}
body[data-sun=yes]:not([data-sunup=yes]) #pathReady{display:none!important}
${S}#pathReady{top:calc(103px + env(safe-area-inset-top))!important;right:calc(7px + env(safe-area-inset-right))!important;left:auto!important;bottom:auto!important;transform:none;height:38px;min-height:38px;padding:0 12px!important;width:auto!important;min-width:0!important;font-size:13px!important}@media(max-height:372px){${S}#pathReady{top:calc(6px + env(safe-area-inset-top))!important;right:calc(142px + env(safe-area-inset-right))!important}${S}:is(#bossBar,#omen,#warCall){max-width:150px}body[data-sun=yes][data-news=yes] #pathReady{visibility:hidden}}@media(pointer:fine){${S}#fxFps{left:8px;transform:none}}
${S}:is(#bossBar,#omen,#warCall){left:calc(50% + 102px)!important}${S}#bossBar{top:calc(6px + env(safe-area-inset-top));width:max-content;max-width:min(230px,calc(100vw - 500px));min-width:0;padding:4px 11px 5px;border-radius:14px;border-color:#d9b36b44;background:#0b1820a8;font:600 11.5px/1.2 system-ui;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${S}#bossBar :is(b,i){display:none!important}${S}#bossBar span{color:#ffe3a6}
body[data-sun=yes][data-news=yes] #bossBar{visibility:hidden}
${S}#omen{top:calc(6px + env(safe-area-inset-top));width:max-content;max-width:min(260px,calc(100vw - 500px));padding:5px 14px 6px;border:1px solid #ffcf5c;border-radius:16px;background:#1d2a2ff0;box-shadow:0 0 18px #ffb84755}
${S}#omen small{display:none}${S}#omen b{margin:0;font:700 14px/1.2 Georgia,serif}${S}#omen span{display:none;font-size:11.5px;margin-top:2px}${S}#omen.mine span{display:block}${S}#omen.mine b{font-size:18px}
${S}#warCall{top:calc(40px + env(safe-area-inset-top))!important;max-width:min(260px,calc(100vw - 500px));font-size:14px!important;padding:3px 12px!important;background:#0b1820a8!important}${S}#warCall small{font-size:11px!important}
.sunMark{position:absolute;z-index:3;left:0;top:0;pointer-events:none;width:0;height:0;color:#ffd879;will-change:transform;opacity:.5}.sunMark[hidden]{display:none}.sunMark.near{opacity:.88}.sunMark.soon{opacity:.4}
.sunMark svg{position:absolute;left:-11px;top:-11px;width:22px;height:22px;filter:drop-shadow(0 1px 1.500px #000)}.sunMark.near svg{left:-14px;top:-14px;width:28px;height:28px}
.sunMark span{position:absolute;left:-30px;width:60px;top:12px;text-align:center;font:700 11px/1 system-ui;color:#fff3d0;text-shadow:0 1px 2px #000,0 0 5px #000}.sunMark.up span{top:-25px}
${S}#sunCompass{opacity:.8}
${S}#fxFps{top:auto!important;bottom:4px;opacity:.6;font-size:10px!important}
@media(max-width:720px) and (orientation:portrait){${S}#runPanel #status{width:min(168px,40vw)}${S}:is(#bossBar,#omen){top:calc(62px + env(safe-area-inset-top));max-width:52vw;left:calc(8px + env(safe-area-inset-left))!important;transform:none}${S}#omen.in{animation:none}${S}#warCall{top:calc(94px + env(safe-area-inset-top))!important;left:8px!important;transform:none!important;max-width:60vw}${S}#sunBar{top:calc(50px + env(safe-area-inset-top))}${S}#pathReady{top:calc(150px + env(safe-area-inset-top))!important;right:6px!important}}
@media(min-width:1000px) and (min-height:600px){${S}:is(#bossBar,#omen,#warCall){left:50%!important}${S}#pathReady{top:calc(6px + env(safe-area-inset-top))!important;right:calc(160px + env(safe-area-inset-right))!important}${S}#runPanel #status{width:230px}${S}#runPanel .meter{height:26px}${S}#calmHp{font-size:14px}${S}#calmWind{width:20px;height:20px}${S}#calmFx{top:44px;font-size:13px}${S}#runPanel :is(#leave,#mapButton,#bagButton,#fxButton){width:42px;height:42px;background-size:24px}${S}#bossBar{font-size:14px}${S}#omen b{font-size:18px}${S}#omen.mine b{font-size:24px}${S}#omen.mine span{font-size:14px}}
@media(prefers-reduced-motion:reduce){#calmWind.on{animation:none}}`;
  document.head.append(css);
  const hpBox = $('hp').parentElement,
    text = el('div'),
    wind = el('i'),
    fx = el('div');
  text.id = 'calmHp';
  wind.id = 'calmWind';
  fx.id = 'calmFx';
  hpBox.append(text, wind);
  $('status').append(fx);
  wind.title = 'Second Wind: heals you when you drop low';
  $('leave').setAttribute('aria-label', 'Menu');
  $('mapButton').setAttribute('aria-label', 'Map');
  $('bagButton').setAttribute('aria-label', 'Bag');
  let slow = 0,
    was = '';
  function frame(t) {
    requestAnimationFrame(frame);
    if (t - slow < 90 || !playing || !s?.sun || !p) return;
    slow = t;
    try {
      const T = s.time,
        a = Math.max(0, Math.ceil(p.hp)) + ' / ' + C.maxHP(p);
      if (text.textContent !== a) text.textContent = a;
      const left = Math.max(0, (p.recCD || 0) - T);
      wind.style.setProperty(
        '--wind',
        Math.round(360 * (1 - Math.min(1, left / (p.survival === 1 ? 6 : 30)))) + 'deg',
      );
      wind.className = p.wind ? 'on' : left <= 0 ? 'ready' : '';
      wind.hidden = !C.survival[p.survival];
      wind.title =
        p.survival === 1 ? 'Rally: your next kill heals you' : 'Second Wind: heals you when you drop low';
      const low = p.hp > 0 && p.hp < BUILDS.LOW * C.maxHP(p) ? 'yes' : '';
      if ($('status').dataset.low !== low) $('status').dataset.low = low;
      const fight = p.combatUntil > T && p.hp > 0 ? 'yes' : '';
      if ($('status').dataset.fight !== fight) $('status').dataset.fight = fight;
      // Only what changes how you should play right now, two at most.
      const now = [
        ['Frozen', p.frozenUntil],
        ['Rooted', p.root],
        ['Poison', p.poison?.end],
        ['Half healing', p.hunted],
        ['Slowed', Math.max(p.slow || 0, p.chill || 0)],
        ['Veiled', p.veil],
        ['Guard', p.guard],
        ['Ward ' + (p.ward || 0), p.ward > 0 ? p.wardEnd : 0],
      ]
        .filter(q => q[1] > T)
        .slice(0, 2)
        .map(q => q[0])
        .join('|');
      if (now !== was) {
        was = now;
        fx.replaceChildren(
          ...(now
            ? now.split('|').map((x, i) => {
                const n = el('i');
                n.textContent = (i ? '· ' : '') + x;
                return n;
              })
            : []),
        );
      }
      const news = $('omen') && !$('omen').hidden ? 'yes' : '';
      if ((document.body.dataset.news || '') !== news) document.body.dataset.news = news;
    } catch (e) {
      if (typeof oops === 'function') oops(e, 'calm');
    }
  }
  requestAnimationFrame(frame);
  // Fullscreen and sideways at the first touch. A browser only allows it after a touch, never by itself.
  const KEY = 'sunfall.auto.full',
    auto = () => {
      try {
        return localStorage.getItem(KEY) !== 'off';
      } catch {
        return true;
      }
    },
    full = () => !!(document.fullscreenElement || document.webkitFullscreenElement),
    touch = () => matchMedia('(pointer:coarse)').matches;
  async function sideways() {
    try {
      await screen.orientation?.lock?.('landscape');
    } catch {}
  }
  async function wide() {
    if (full()) return sideways();
    const r = document.documentElement,
      f = r.requestFullscreen || r.webkitRequestFullscreen;
    if (!f) return;
    try {
      await f.call(r, { navigationUI: 'hide' });
      await sideways();
    } catch {}
  }
  let tried = false;
  addEventListener(
    'click',
    e => {
      if (tried || !touch() || !auto() || e.target.closest?.('input,select,textarea,a')) return;
      tried = true;
      if (e.target.closest?.('.wide,#screenGame,#screenMenu')) return;
      if (!full()) wide();
    },
    true,
  );
  for (const n of ['fullscreenchange', 'webkitfullscreenchange'])
    document.addEventListener(n, () => {
      if (full() && touch() && auto()) sideways();
    });
  return {
    auto,
    wide,
    full,
    setAuto(v) {
      try {
        localStorage.setItem(KEY, v ? '' : 'off');
      } catch {}
      if (!v)
        try {
          screen.orientation?.unlock?.();
        } catch {}
    },
  };
})();
