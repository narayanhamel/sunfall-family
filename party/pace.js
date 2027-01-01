'use strict';
// PACE v1: one pacemaker for the whole page. Loaded before everything else.
// The game shows 60 pictures a second. On a screen of 120 every loop used to ask for every tick of the screen and did nothing at half of them.
// The browser still has to make a picture for an empty tick, and on a big tablet the next real one then came too late (25 ms instead of 17).
// Now nobody gets a turn until a picture is nearly due, so the browser has the whole time for it.
// Screens of 60 and 90 are left alone.
window.PACER = (() => {
  const ask = window.requestAnimationFrame.bind(window),
    DUE = 10.5, // ms after the last picture: past the empty tick at 8, well before the next one at 17
    FAST = 9.7; // a tick shorter than this only exists on a screen of 120 or more
  let waiting = new Map(),
    number = 0,
    asked = false,
    lastTurn = 0,
    fastTicks = 0,
    fast = false,
    free = false;
  try {
    free = localStorage.getItem('sunfall.pace') === 'max';
  } catch {}

  function turn(t) {
    asked = false;
    const step = t - lastTurn;
    lastTurn = t;
    // Six fast ticks close together: this screen can do 120, also when it is slower now and then.
    if (!fast && step > 3) fastTicks = step < FAST ? fastTicks + 1 : Math.max(0, fastTicks - 0.25);
    if (fastTicks >= 6) fast = true;
    const now = waiting;
    waiting = new Map();
    for (const f of now.values())
      try {
        f(t);
      } catch (e) {
        // One broken loop may not stop the others. Report it the normal way.
        setTimeout(() => {
          throw e;
        });
      }
  }
  function plan() {
    if (asked) return;
    asked = true;
    const wait = fast && !free && !document.hidden ? lastTurn + DUE - performance.now() : 0;
    if (wait > 1) setTimeout(() => ask(turn), wait);
    else ask(turn);
  }
  window.requestAnimationFrame = f => {
    waiting.set(++number, f);
    plan();
    return number;
  };
  window.cancelAnimationFrame = id => void waiting.delete(id);
  return {
    get on() {
      return fast && !free;
    },
    setFree(v) {
      free = !!v;
    },
  };
})();
