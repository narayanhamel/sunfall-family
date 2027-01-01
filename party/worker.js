// The shared city on its own processor core. Drawing on the main thread no longer waits for it.
'use strict';
const version = self.location.search;
importScripts('world.js' + version, 'fflate.js' + version, 'wire.js' + version, 'city.js' + version);
let tell = null;
onmessage = e => {
  if (e.data.k === 'start') tell = CityEngine(City, (m, give) => postMessage(m, give || []), e.data.settings);
  else tell?.(e.data);
};
postMessage({ k: 'ready' });
