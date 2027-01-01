let seed = 1;
const S = 32,
  d = 1,
  wood = '#593223',
  gold = '#ffd483',
  ink = '#302433';
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
function rect(x, y, w, h, col) {
  g.fillStyle = col;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
function poly(col, ...a) {
  g.fillStyle = col;
  g.beginPath();
  for (let i = 0; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]);
  g.closePath();
  g.fill();
}
function dot(x, y, r, col) {
  g.beginPath();
  g.fillStyle = col;
  g.arc(x, y, r, 0, 7);
  g.fill();
}
function at(x, y, f) {
  g.save();
  g.translate(Math.round(x), Math.round(y));
  f();
  g.restore();
}

// Living City: original painterly surface atlas. The fixed camera, input and
// gameplay coordinate grid are untouched. Only the texture projection changes.
const ART_SCALE = 2,
  ART_TILE = 160,
  SEA_TILE = 640,
  QUAY_MARGIN = 18;
const materialSizes = [192, 160, 160, 320];
let materialAtlas = null,
  materialReady = false,
  waterLayer = null,
  stoneGrain = null;
function material(kind, x, y, w, h, phaseX = 0, phaseY = 0) {
  if (!materialReady) return false;
  const a = materialAtlas.width / 2,
    b = materialAtlas.height / 2,
    ox = (kind % 2) * a,
    oy = Math.floor(kind / 2) * b,
    T = materialSizes[kind];
  // Alternating mirrored panels preserve continuity at the material boundaries.
  // Draw once across a surface, not separately per collision tile.
  const ix = Math.floor((x + phaseX) / T),
    iy = Math.floor((y + phaseY) / T);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  for (let j = iy; j * T - phaseY < y + h; j++)
    for (let i = ix; i * T - phaseX < x + w; i++) {
      const xx = i * T - phaseX,
        yy = j * T - phaseY,
        flipX = Math.abs(i) % 2 === 1,
        flipY = (kind === 0 || kind === 3) && Math.abs(j) % 2 === 1;
      g.save();
      g.translate(xx + (flipX ? T : 0), yy + (flipY ? T : 0));
      g.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      g.drawImage(materialAtlas, ox + 1, oy + 1, a - 2, b - 2, 0, 0, T + 0.03, T + 0.03);
      g.restore();
    }
  g.restore();
  return true;
}
function artGradient(x, y, x2, y2, stops) {
  const q = g.createLinearGradient?.(x, y, x2, y2);
  if (!q || !q.addColorStop) return stops[Math.floor(stops.length / 2)][1];
  for (const [n, col] of stops) q.addColorStop(n, col);
  return q;
}
function artRadial(x, y, r, stops) {
  const q = g.createRadialGradient?.(x, y, 0, x, y, Math.max(1, r));
  if (!q || !q.addColorStop) return stops[0][1];
  for (const [n, col] of stops) q.addColorStop(n, col);
  return q;
}
function artShape(fill, stroke, width, build) {
  g.beginPath();
  build();
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.lineJoin = 'round';
    g.stroke();
  }
}
function artEllipse(x, y, rx, ry, fill) {
  g.beginPath();
  g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
}
const glows = new Map();
function artGlow(x, y, r, color, strength = 0.65) {
  const hue = /^#[0-9a-f]{6}$/i.test(color) ? color : '#ffdd9b';
  // One picture per colour: a new gradient for every light in every frame is slow on a phone.
  let q = glows.get(hue);
  if (!q) {
    q = document.createElement('canvas');
    q.width = q.height = 128;
    const k = q.getContext('2d'),
      w = k?.createRadialGradient?.(64, 64, 0, 64, 64, 64);
    if (w?.addColorStop) {
      w.addColorStop(0, hue);
      w.addColorStop(0.32, hue + '88');
      w.addColorStop(1, hue + '00');
      k.fillStyle = w;
      k.fillRect(0, 0, 128, 128);
    }
    if (glows.size > 60) glows.clear();
    glows.set(hue, q);
  }
  const al = g.globalAlpha;
  g.globalAlpha = al * strength;
  g.drawImage(q, x - r, y - r, 2 * r, 2 * r);
  g.globalAlpha = al;
}
function artWater() {
  if (waterLayer) return waterLayer;
  const old = g;
  waterLayer = document.createElement('canvas');
  waterLayer.width = waterLayer.height = SEA_TILE * 1.5;
  try {
    g = waterLayer.getContext('2d');
    g.scale(1.5, 1.5);
    rect(0, 0, SEA_TILE, SEA_TILE, '#174958');
    material(3, 0, 0, SEA_TILE, SEA_TILE);
    rect(0, 0, SEA_TILE, SEA_TILE, '#14445b1d');
  } finally {
    g = old;
  }
  return waterLayer;
}
// Only where you see it: the ground of the city is solid, so the strips outside it are enough. They reach a little under the ground.
// Before v62.6 the sea was painted over the whole screen first, a full picture of work for nothing on a large tablet.
function seaAround(left, right, up, bottom) {
  const under = 4,
    W = 1472 - under,
    H = 1344 - under;
  if (left < under) seaFill(left, Math.min(right, under), up, bottom);
  if (right > W) seaFill(Math.max(left, W), right, up, bottom);
  if (up < under) seaFill(left, right, up, Math.min(bottom, under));
  if (bottom > H) seaFill(left, right, Math.max(up, H), bottom);
}
function seaFill(left, right, up, bottom) {
  if (!materialReady) return;
  const tile = artWater(),
    k = tile.width / SEA_TILE;
  for (let y = Math.floor(up / SEA_TILE) * SEA_TILE; y < bottom; y += SEA_TILE)
    for (let x = Math.floor(left / SEA_TILE) * SEA_TILE; x < right; x += SEA_TILE) {
      // The part of this tile inside the strip, on whole points of the tile.
      const x0 = Math.max(0, Math.floor((left - x) * k) - 1),
        y0 = Math.max(0, Math.floor((up - y) * k) - 1),
        w = Math.min(tile.width, Math.ceil((right - x) * k) + 1) - x0,
        h = Math.min(tile.height, Math.ceil((bottom - y) * k) + 1) - y0;
      if (w > 0 && h > 0) g.drawImage(tile, x0, y0, w, h, x + x0 / k, y + y0 / k, w / k, h / k);
    }
}
// The owner's painted city objects: city.webp, 5 x 4 cells. Until it is loaded the drawn ones stand in.
const CITY = [
  'gold',
  'lantern',
  'crate',
  'boat',
  'wall',
  'grate',
  'merchant',
  'stairs',
  'tree0',
  'tree1',
  'tree2',
  'tree3',
  'temple0',
  'temple1',
  'tree4',
  'tree5',
  'tree6',
  'stairsup',
];
// marks.webp, 4 x 2 cells: the six masteries, the seal of Blood Pact and the sign of the hunted.
const MARKS = [
  'archmage',
  'stormcaller',
  'crusader',
  'warlord',
  'royal',
  'pathfinder',
  'bloodseal',
  'hunted',
];
let markAtlas = null;
function markPic(name, x, y, w, rot = 0, al = 1, sx = 1, sy = 1) {
  if (!markAtlas?.complete || !markAtlas.naturalWidth) return false;
  const i = MARKS.indexOf(name),
    z = markAtlas.naturalWidth / 4;
  g.save();
  if (al < 1) g.globalAlpha *= al;
  g.translate(x, y);
  g.scale(sx, sy);
  if (rot) g.rotate(rot);
  g.drawImage(markAtlas, (i % 4) * z, Math.floor(i / 4) * z, z, z, -w / 2, -w / 2, w, w);
  g.restore();
  return true;
}
let cityAtlas = null,
  cityPainted = false;
function cityPic(name, x, y, w, h = w) {
  const i = CITY.indexOf(name);
  if (!cityPainted || i < 0) return false;
  const z = cityAtlas.naturalWidth / 5,
    q = g.imageSmoothingQuality;
  g.imageSmoothingQuality = 'high';
  g.drawImage(cityAtlas, (i % 5) * z + 0.5, Math.floor(i / 5) * z + 0.5, z - 1, z - 1, x, y, w, h);
  g.imageSmoothingQuality = q;
  return true;
}
function initArtMaterials() {
  if (typeof Image === 'undefined') return;
  markAtlas = new Image();
  markAtlas.src = 'marks.webp';
  cityAtlas = new Image();
  cityAtlas.onload = () => {
    const done = () => {
      cityPainted = true;
      artForget();
    };
    cityAtlas.decode ? cityAtlas.decode().then(done, done) : done();
  };
  cityAtlas.src = 'city.webp';
  materialAtlas = new Image();
  materialAtlas.onload = () => {
    materialReady = true;
    bg = null;
    depths = null;
    waterLayer = null;
    stoneGrain = null;
    buildings.clear();
    architecturalDetails.clear();
  };
  materialAtlas.src = 'materials.webp';
}

// City Craft: props share the roof's orthographic oblique projection. A raised
// surface travels up-left, while the base stays anchored in its collision tile.
function bevelPoly(col, stroke, width, ...pts) {
  artShape(col, stroke, width, () => {
    g.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  });
}
function crate(x, y, height = 12) {
  if (cityPainted) return void cityPic('crate', x - 27.2, y - 25.3, 42.3);
  at(x, y, () => {
    const l = -13,
      r = 13,
      n = -11,
      b = 12,
      k = height;
    // Three true faces. Their corners use the same height offset as the building projection.
    bevelPoly(
      artGradient(l - k, b - k, r, b, [
        [0, '#a67144'],
        [1, '#674329'],
      ]),
      '#39271d',
      1.25,
      l - k,
      b - k,
      r - k,
      b - k,
      r,
      b,
      l,
      b,
    );
    bevelPoly(
      artGradient(r - k, n - k, r, b, [
        [0, '#8d5c36'],
        [1, '#4e3124'],
      ]),
      '#39271d',
      1.25,
      r - k,
      n - k,
      r,
      n,
      r,
      b,
      r - k,
      b - k,
    );
    bevelPoly(
      artGradient(l - k, n - k, r - k, b - k, [
        [0, '#d7ad72'],
        [0.56, '#ac7a45'],
        [1, '#8e5a36'],
      ]),
      '#39271d',
      1.25,
      l - k,
      n - k,
      r - k,
      n - k,
      r - k,
      b - k,
      l - k,
      b - k,
    );
    // Grain, recessed plank seams, and iron-reinforced wood braces on each face.
    for (let i = 1; i < 5; i++) {
      const u = l - k + (i * (r - l)) / 5;
      line(u, n - k + 2, u, b - k - 2, '#694726', 0.9);
      line(u + 1, n - k + 3, u + 1, b - k - 3, '#f1cb826e', 0.6);
      line(u, b - k, u + k, b, '#523722', 0.7);
    }
    for (let v = n + 5; v < b; v += 5) line(r - k, v - k, r, v, '#3f291e', 0.8);
    line(l - k + 2, n - k + 2, r - k - 2, b - k - 2, '#6d472b', 4.7);
    line(l - k + 2, n - k + 2, r - k - 2, b - k - 2, '#c38f51', 2.8);
    line(l - k + 2, b - k - 2, r - k - 2, n - k + 2, '#704a2d', 3);
    line(l - k + 2, b - k - 2, r - k - 2, n - k + 2, '#c89b5d', 1.5);
    for (const [u, v] of [
      [l - k, n - k],
      [r - k, n - k],
      [r - k, b - k],
      [l - k, b - k],
    ]) {
      rect(u - 1, v - 1, 4, 4, '#49362c');
      rect(u, v, 2, 2, '#d2b185');
      dot(u + 1, v + 1, 0.65, '#fbdf9d');
    }
    for (const [u, v] of [
      [l - k + 2, b - k + 1],
      [r - k - 2, b - k + 1],
      [l + 2, b - 2],
      [r - 2, b - 2],
    ])
      dot(u, v, 0.9, '#d7c1a0');
    line(l, b - 1, r, b - 1, '#563721', 2);
    line(r - k, n - k + 1, r, n + 1, '#d9aa6b', 1.3);
  });
}
// A small painted detail that never changes, kept as a picture for the street. Three shapes become one copy.
const smalls = new Map();
function small(key, x, y, w, h, paint) {
  let q = smalls.get(key);
  if (!q) {
    q = document.createElement('canvas');
    q.width = w * 5;
    q.height = h * 5;
    const old = g;
    try {
      g = q.getContext('2d');
      g.scale(5, 5);
      g.translate(-x, -y);
      paint();
    } finally {
      g = old;
    }
    smalls.set(key, q);
  }
  g.drawImage(q, x, y, w, h);
}
const cityProps = new Map();
function cityProp(key, x, y, w, h, paint) {
  let layer = cityProps.get(key);
  if (!layer) {
    layer = document.createElement('canvas');
    layer.width = w * ART_SCALE;
    layer.height = h * ART_SCALE;
    const screen = g;
    try {
      g = layer.getContext('2d');
      g.scale(ART_SCALE, ART_SCALE);
      g.translate(-x, -y);
      paint();
    } finally {
      g = screen;
    }
    if (cityProps.size >= 12) cityProps.delete(cityProps.keys().next().value);
    cityProps.set(key, layer);
  }
  g.drawImage(layer, x, y, w, h);
}
function crateStack(o) {
  const n = Math.max(1, Math.min(2, o.count || 1));
  cityProp('crate' + n, -43, -43, 67, 68, () => {
    artEllipse(2, 7, 18, 14, '#07121962');
    for (let i = 0; i < n; i++) crate(-i * 12, -i * 12);
  });
}
// Each footprint has its own architecture palette, roof material and ornament.
// These objects contain only presentation data; never consulted by City.
const architecture = {
  '4,4': {
    name: 'Dawn Exchange',
    roof: 1,
    tint: '#d57a3220',
    wall: '#c3a371',
    shade: '#74604d',
    trim: '#f1cf92',
    dark: '#604332',
    cloth: '#247f87',
    kind: 'trade',
    floor: '#a46c45',
  },
  '14,4': {
    name: 'City Hall',
    roof: 0,
    tint: '#3e948637',
    wall: '#c4b68f',
    shade: '#6b776e',
    trim: '#f4d792',
    dark: '#425751',
    cloth: '#247d79',
    kind: 'hall',
    floor: '#397a76',
  },
  '7,19': {
    name: 'Dawn Bastion',
    roof: 0,
    tint: '#6d606d55',
    wall: '#b9a58b',
    shade: '#655b68',
    trim: '#e2b984',
    dark: '#514759',
    cloth: '#9e4d58',
    kind: 'bastion',
    floor: '#916f67',
  },
  '27,4': {
    name: 'North Tower',
    roof: 2,
    tint: '#435d9427',
    wall: '#b3bbc0',
    shade: '#52647a',
    trim: '#c9dfca',
    dark: '#3c5061',
    cloth: '#426c9a',
    kind: 'tower',
    floor: '#788c90',
  },
  '36,9': {
    name: 'East Exchange',
    roof: 2,
    tint: '#1d947c25',
    wall: '#d7aa83',
    shade: '#74604d',
    trim: '#f4cb92',
    dark: '#6b4432',
    cloth: '#bd7140',
    kind: 'trade',
    floor: '#aa7955',
  },
  '28,19': {
    name: 'Sunsmith',
    roof: 1,
    tint: '#b051281c',
    wall: '#bd8265',
    shade: '#824e40',
    trim: '#f5be82',
    dark: '#6b3f36',
    cloth: '#c8753b',
    kind: 'forge',
    floor: '#9a604b',
  },
  '36,19': {
    name: 'Crown Lodge',
    roof: 2,
    tint: '#4c4a8f3a',
    wall: '#b0a7b3',
    shade: '#645a76',
    trim: '#e9c69c',
    dark: '#514763',
    cloth: '#735aa5',
    kind: 'lodge',
    floor: '#8e637f',
  },
  '3,31': {
    name: 'Salt House',
    roof: 2,
    tint: '#1b7b9633',
    wall: '#c6bda8',
    shade: '#537784',
    trim: '#cbe9d2',
    dark: '#395b6a',
    cloth: '#2c9da1',
    kind: 'salt',
    floor: '#6f9396',
  },
  '13,31': {
    name: 'The Loft',
    roof: 1,
    tint: '#bc8a2645',
    wall: '#bda57b',
    shade: '#6f6448',
    trim: '#ead69e',
    dark: '#675035',
    cloth: '#aa8534',
    kind: 'loft',
    floor: '#ae834e',
  },
  '26,30': {
    name: 'The Kilns',
    roof: 1,
    tint: '#a23d2535',
    wall: '#c88d70',
    shade: '#854f44',
    trim: '#efbf8d',
    dark: '#613e36',
    cloth: '#c66b44',
    kind: 'kiln',
    floor: '#a17159',
  },
  '36,31': {
    name: 'Bell Tower',
    roof: 2,
    tint: '#57466a55',
    wall: '#c5aeb9',
    shade: '#6f5c80',
    trim: '#e4c3a3',
    dark: '#544558',
    cloth: '#9770a0',
    kind: 'bell',
    floor: '#94717d',
  },
};
function styleOf(h) {
  return architecture[h.x + ',' + h.y] || architecture['4,4'];
}
// Two small offshore cargo boats provide scale without changing the map.
// They are painted into the scene, not entities or additional walkable surfaces.
function harborCraft() {
  artEllipse(
    5,
    7,
    20,
    45,
    artRadial(5, 7, 50, [
      [0, '#123c4e7a'],
      [1, '#123c4e00'],
    ]),
  );
  if (cityPic('boat', -39, -39, 78)) return;
  g.save();
  g.rotate(-0.16);
  g.scale(0.84, 0.84);
  artShape('#2c4350', '#203541', 0.8, () => {
    g.moveTo(0, -41);
    g.quadraticCurveTo(22, -22, 13, 22);
    g.lineTo(0, 35);
    g.lineTo(-13, 22);
    g.quadraticCurveTo(-22, -22, 0, -41);
  });
  artShape(
    artGradient(-13, -12, 16, 20, [
      [0, '#be9c76'],
      [1, '#755b48'],
    ]),
    '#5c493e',
    1.1,
    () => {
      g.moveTo(0, -36);
      g.quadraticCurveTo(18, -13, 10, 20);
      g.lineTo(0, 29);
      g.lineTo(-10, 20);
      g.quadraticCurveTo(-18, -13, 0, -36);
    },
  );
  for (let y = -23; y < 24; y += 6) line(-10, y, 10, y, '#675747', 0.7);
  line(-7, -28, 3, 18, '#403a33', 2.4);
  // Folded sail and rope coils (not a player or prop).
  artShape(
    artGradient(-21, -37, 15, 12, [
      [0, '#ead6a4'],
      [0.52, '#d7c8a4'],
      [1, '#789794'],
    ]),
    '#526764',
    0.65,
    () => {
      g.moveTo(-9, -36);
      g.quadraticCurveTo(7, -24, 14, 4);
      g.quadraticCurveTo(1, 2, -13, 8);
      g.quadraticCurveTo(-8, -15, -9, -36);
    },
  );
  g.beginPath();
  g.moveTo(-9, -36);
  g.quadraticCurveTo(4, -17, 2, 4);
  g.strokeStyle = '#fff0c47a';
  g.lineWidth = 0.9;
  g.stroke();
  line(-15, 8, 14, 4, '#69584c', 1.2);
  line(-9, -38, 3, 17, '#5a5142', 1.2);
  for (const y of [20, 25]) {
    ring(0, y, 3, '#e3bc80', 0.9);
    ring(0, y, 1.8, '#685e49', 0.7);
  }
  g.restore();
}
function pavers(x, y, w, h, shade) {
  rect(x, y, w, h, '#987e65');
  if (material(0, x, y, w, h)) rect(x, y, w, h, shade);
  else {
    // Irregular paving with staggered joints, independent of collision tiles.
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    let j = 0;
    for (let yy = y; yy < y + h; yy += 19, j++) {
      for (let xx = x - (j % 2 ? 17 : 0); xx < x + w;) {
        const sw = 23 + Math.floor(rand() * 19),
          face = ['#bba587', '#b29b7d', '#c3aa89', '#a99277', '#b99b77'][(rand() * 5) | 0];
        rect(xx + 1, yy + 1, sw - 2, 18, face);
        line(xx + 2, yy + 2, xx + sw - 2, yy + 2, '#efe0b936', 1);
        line(xx + 2, yy + 17, xx + sw - 3, yy + 17, '#48382e36', 0.8);
        xx += sw;
      }
    }
    g.restore();
    rect(x, y, w, h, shade);
  }
}
// Finely worked, flush masonry, distinct from the loose street flagstones.
// All brushwork is generated only when a static canvas is built.
const masonry = {
  indoor: {
    mortar: '#837360',
    faces: [
      ['#e3cfad', '#c6ae8f', '#ab967c'],
      ['#d8c6a9', '#c0ab90', '#a18e78'],
      ['#e6d7bd', '#cabba0', '#b0a188'],
      ['#d8c5a5', '#c6b295', '#aa987f'],
    ],
  },
  hall: {
    mortar: '#647a75',
    faces: [
      ['#d5e0cb', '#b4c6b5', '#8da69d'],
      ['#d0d5bf', '#b0c1ae', '#8aa39b'],
      ['#dae2d1', '#c4cfc0', '#9faea2'],
      ['#bdcfbf', '#a4b9ae', '#879d96'],
    ],
  },
  hearth: {
    mortar: '#71544b',
    faces: [
      ['#c8a28a', '#ac7e66', '#916251'],
      ['#ad9890', '#9e8072', '#846358'],
      ['#caad91', '#af907a', '#917967'],
      ['#bc9483', '#a67e6c', '#886353'],
    ],
  },
  drain: {
    mortar: '#374949',
    faces: [
      ['#7c9385', '#617c71', '#4a625a'],
      ['#758b85', '#617a74', '#47645e'],
      ['#83948c', '#6a8179', '#506b65'],
      ['#778d84', '#5b7772', '#48645f'],
    ],
  },
  blackwater: {
    mortar: '#33474f',
    faces: [
      ['#62868a', '#4e737b', '#3b5863'],
      ['#64858b', '#52737c', '#3b5961'],
      ['#6d8b8b', '#557b80', '#416468'],
      ['#778f90', '#647d83', '#4b6670'],
    ],
  },
  crypt: {
    mortar: '#434451',
    faces: [
      ['#8d8696', '#746f82', '#5a566b'],
      ['#929094', '#797985', '#626270'],
      ['#968b92', '#7e737e', '#625b6a'],
      ['#979391', '#827e87', '#686575'],
    ],
  },
  underwall: {
    mortar: '#26343c',
    faces: [
      ['#697e80', '#516368', '#394b53'],
      ['#748381', '#566c6d', '#405359'],
      ['#6d7a83', '#53636d', '#3b4e5c'],
      ['#79827e', '#5b6d6c', '#414f51'],
    ],
  },

  warm: {
    mortar: '#8d7a65',
    faces: [
      ['#d8bc91', '#bda17e', '#a58b6d'],
      ['#ceb38c', '#b49b7c', '#99816a'],
      ['#d6bd9d', '#c3aa89', '#a58c73'],
      ['#c8af88', '#b6a080', '#94816a'],
    ],
  },
  cool: {
    mortar: '#6f7776',
    faces: [
      ['#bcc8bc', '#a2afa5', '#83958f'],
      ['#acbabb', '#94a7a5', '#788c8d'],
      ['#c8caba', '#b0b6aa', '#959d94'],
      ['#bac2b9', '#a3ada4', '#808f85'],
    ],
  },
  slate: {
    mortar: '#555968',
    faces: [
      ['#aaa9a7', '#898e96', '#727984'],
      ['#b4aea7', '#96979c', '#7b808a'],
      ['#a0a9ae', '#87939e', '#6b7b89'],
      ['#afa9ad', '#96909d', '#777785'],
    ],
  },
  edge: {
    mortar: '#625c50',
    faces: [
      ['#e1cba5', '#bfa884', '#957c61'],
      ['#d8c29e', '#b9a17f', '#927e69'],
      ['#d3c4a8', '#b9ab90', '#938875'],
      ['#d8cbb1', '#c4b397', '#9b8b73'],
    ],
  },
  face: {
    mortar: '#3e5353',
    faces: [
      ['#a99a7c', '#867c6c', '#5e6260'],
      ['#aaa38d', '#8d8877', '#606b66'],
      ['#9b967f', '#7d8277', '#526664'],
      ['#b2a28a', '#958777', '#64706a'],
    ],
  },
};
// Grain-only swatches sampled strictly inside the original painted stone faces.
// The shapes, joints, colors and courses are newly constructed; never reuse an
// outdoor paving tile on the terrace. Grayscale soft-light retains the palette.
function masonryGrain() {
  if (!materialReady) return null;
  if (stoneGrain) return stoneGrain;
  const im = document.createElement('canvas');
  im.width = 384;
  im.height = 64;
  const ctx = im.getContext('2d'),
    scale = materialAtlas.width / 1254;
  ctx.filter = 'grayscale(1) contrast(1.6)';
  for (const [i, x, y, w, h] of [
    [0, 100, 285, 240, 64],
    [1, 170, 65, 188, 42],
    [2, 74, 148, 220, 35],
    [3, 136, 464, 170, 40],
  ]) {
    ctx.drawImage(materialAtlas, x * scale, y * scale, w * scale, h * scale, i * 96, 0, 96, 64);
  }
  ctx.filter = 'none';
  stoneGrain = im;
  return im;
}
function stoneChip(x, y, w, h, palette, tiny = false) {
  if (w < 2 || h < 2) return;
  const [hi, mid, lo] = palette.faces[Math.floor(rand() * palette.faces.length)];
  const c = Math.min(1.9, w * 0.12, h * 0.15),
    k = () => c * (0.4 + rand() * 0.8),
    rough = () => rand() * 0.65;
  const pts = [
    [x + k(), y + rough()],
    [x + w * 0.48, y + rough()],
    [x + w - k(), y + rough()],
    [x + w - rough(), y + k()],
    [x + w - rough(), y + h - k()],
    [x + w - k(), y + h - rough()],
    [x + w * 0.44, y + h - rough()],
    [x + k(), y + h - rough()],
    [x + rough(), y + h - k()],
    [x + rough(), y + k()],
  ];
  const shape = () => {
    g.beginPath();
    for (let i = 0; i < pts.length; i++) i ? g.lineTo(...pts[i]) : g.moveTo(...pts[i]);
    g.closePath();
  };
  g.save();
  shape();
  g.clip();
  rect(
    x,
    y,
    w,
    h,
    artGradient(x, y, x + w * 0.35, y + h, [
      [0, hi],
      [0.34, mid],
      [0.78, mid],
      [1, lo],
    ]),
  );
  const grain = masonryGrain();
  if (grain) {
    const swatch = Math.floor(rand() * 4);
    g.save();
    g.globalCompositeOperation = 'soft-light';
    g.globalAlpha = 0.88;
    g.drawImage(grain, swatch * 96, 0, 96, 64, x, y, w, h);
    g.restore();
  }
  // A few translucent mineral-colored brush patches and natural pores.
  for (let j = 0; j < (tiny ? 2 : 4); j++) {
    const u = x + rand() * w,
      v = y + rand() * h,
      r = 2 + rand() * Math.min(w, h) * 0.47;
    artEllipse(
      u,
      v,
      r,
      r * (0.28 + rand() * 0.44),
      artRadial(u, v, r, [
        [0, (j % 2 ? hi : lo) + '66'],
        [1, (j % 2 ? hi : lo) + '00'],
      ]),
    );
  }
  for (let j = 0; j < (tiny ? 3 : 8); j++) {
    const u = x + 1 + rand() * Math.max(1, w - 2),
      v = y + 1 + rand() * Math.max(1, h - 2);
    artEllipse(u, v, 0.3 + rand() * 0.65, 0.22 + rand() * 0.45, j % 2 ? '#f8e3b81e' : '#3e474b24');
  }
  line(x + c, y + 0.45, x + w - c, y + 0.65, hi + '90', 0.65);
  line(x + 0.5, y + c, x + 0.5, y + h - c, hi + '74', 0.7);
  line(x + c, y + h - 0.4, x + w - c, y + h - 0.4, lo + 'bb', 0.7);
  g.restore();
}
function stoneCourses(x, y, w, h, palette, courseH, blockW) {
  rect(x, y, w, h, palette.mortar);
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  for (let row = 0, yy = y; yy < y + h; row++, yy += courseH) {
    const shift = row % 2 ? blockW * 0.52 : 0;
    let xx = x - shift;
    while (xx < x + w) {
      const sw = blockW * (0.83 + rand() * 0.34);
      stoneChip(xx + 0.55, yy + 0.55, sw - 1.05, courseH - 1.05, palette, courseH < 10);
      xx += sw;
    }
  }
  g.restore();
}
// Wood grain follows the length of real individual planks, with rubbed edges,
// staggered joins and irregular knots. No decorative gameplay blockers.
const timber = {
  honey: [
    ['#d9b786', '#b38b5d', '#8b603d'],
    ['#d1a878', '#b08456', '#875b3c'],
    ['#e0be8a', '#c39b69', '#966f46'],
    ['#c9a276', '#aa7f51', '#82593c'],
  ],
  walnut: [
    ['#b28b66', '#8e6549', '#6a493c'],
    ['#c29b70', '#9d7351', '#74513d'],
    ['#bc946c', '#966c4c', '#79533d'],
    ['#af8562', '#896347', '#63483b'],
  ],
  cedar: [
    ['#cf9b6c', '#ae7448', '#825038'],
    ['#d5ab7c', '#b98254', '#96603d'],
    ['#c69772', '#a87752', '#80563f'],
    ['#d1a67d', '#b88b61', '#8f6245'],
  ],
};
function woodBoard(x, y, w, h, tones, metal = false) {
  if (w < 2 || h < 2) return;
  const [hi, mid, lo] = tones[Math.floor(rand() * tones.length)];
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  rect(
    x,
    y,
    w,
    h,
    artGradient(x, y, x, y + h, [
      [0, hi],
      [0.22, mid],
      [0.73, mid],
      [1, lo],
    ]),
  );
  // Wavy narrow grain streaks and a knot, like aged varnished wood.
  for (let i = 0; i < 5; i++) {
    const yy = y + ((i + 0.5) * h) / 5 + (rand() - 0.5) * 1.6;
    g.beginPath();
    g.moveTo(x, yy);
    g.bezierCurveTo(
      x + w * 0.28,
      yy + rand() * 2 - 1,
      x + w * 0.68,
      yy + rand() * 3 - 1.5,
      x + w,
      yy + (rand() - 0.5) * 1.8,
    );
    g.lineWidth = 0.35 + rand() * 0.45;
    g.strokeStyle = (i % 2 ? hi : lo) + '62';
    g.stroke();
  }
  if (w > 16 && rand() < 0.52) {
    const u = x + w * (0.23 + rand() * 0.54),
      v = y + h * (0.35 + rand() * 0.3),
      r = 2 + rand() * 2;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(u, v, r + i * 1.8, 0.85 + i * 0.38, -0.1, 0, Math.PI * 2);
      g.strokeStyle = lo + (i ? '64' : 'a8');
      g.lineWidth = 0.6;
      g.stroke();
    }
    artEllipse(u, v, 1.3, 0.55, lo + 'a0');
  }
  const grain = masonryGrain();
  if (grain) {
    g.save();
    g.globalCompositeOperation = 'soft-light';
    g.globalAlpha = 0.27;
    g.drawImage(grain, Math.floor(rand() * 4) * 96, 0, 96, 64, x, y, w, h);
    g.restore();
  }
  rect(x, y, w, 0.65, hi + 'ba');
  rect(x, y + h - 0.75, w, 0.75, lo + 'c8');
  if (metal)
    for (const u of [x + 3, x + w - 3]) {
      dot(u, y + h / 2, 1.4, '#4e453b');
      dot(u - 0.25, y + h / 2 - 0.3, 0.65, '#d7c6a0');
    }
  g.restore();
}
function woodFloor(x, y, w, l, tones, boardH = 8, blockW = 61) {
  rect(x, y, w, l, '#624a3b');
  g.save();
  g.beginPath();
  g.rect(x, y, w, l);
  g.clip();
  for (let row = 0, yy = y; yy < y + l; row++, yy += boardH) {
    let xx = x - ((row % 3) * blockW) / 3;
    while (xx < x + w) {
      const sw = blockW * (0.78 + rand() * 0.4);
      woodBoard(xx + 0.45, yy + 0.4, sw - 0.9, boardH - 0.8, tones);
      xx += sw;
    }
  }
  g.restore();
}
// Small, bounded material-sensitive detail cache, independent of character/VFX
// and props. Only a hatch in each state and the common skywalk are needed.
const architecturalDetails = new Map();
function architectureDetail(key, x, y, w, h, paint) {
  let layer = architecturalDetails.get(key);
  if (!layer) {
    layer = document.createElement('canvas');
    layer.width = Math.ceil(w * ART_SCALE);
    layer.height = Math.ceil(h * ART_SCALE);
    const old = g,
      oldSeed = seed;
    try {
      g = layer.getContext('2d');
      g.scale(ART_SCALE, ART_SCALE);
      g.translate(-x, -y);
      seed = 853;
      paint();
    } finally {
      g = old;
      seed = oldSeed;
    }
    if (architecturalDetails.size >= 4) architecturalDetails.delete(architecturalDetails.keys().next().value);
    architecturalDetails.set(key, layer);
  }
  g.drawImage(layer, x, y, w, h);
}
// Canal bridges are actual masonry spans, not a row of parallel painted bars.
// Top surface is precisely the existing 128 x 64 walkable rectangle.
function stoneBridge(w = 128, l = 64) {
  artEllipse(w / 2, l / 2 + 12, w * 0.61, l * 0.57, '#18374066');
  // The masonry face and arch mouths are below the deck, on the water.
  const d = 9;
  bevelPoly('#506461', '#354b4a', 0.9, 0, l, w, l, w, l + d, 0, l + d);
  for (const x of [18, 64, 110]) {
    g.beginPath();
    g.moveTo(x - 15, l + 9);
    g.lineTo(x - 15, l + 6);
    g.quadraticCurveTo(x, l - 7, x + 15, l + 6);
    g.lineTo(x + 15, l + 9);
    g.closePath();
    g.fillStyle = '#203f43';
    g.fill();
    g.beginPath();
    g.moveTo(x - 15, l + 7);
    g.quadraticCurveTo(x, l - 5, x + 15, l + 7);
    g.strokeStyle = '#9b9d88';
    g.lineWidth = 2;
    g.stroke();
  }
  stoneCourses(0, 0, w, l, masonry.indoor, 12.8, 24);
  // Low edge stones follow the real drop-off, not new rail colliders.
  for (const y of [0, l - 7]) {
    stoneCourses(0, y, w, 7, masonry.edge, 7, 22);
    rect(0, y + 6, w, 1, '#615f51a0');
  }
  for (const x of [0, w - 7]) {
    rect(x, 0, 7, l, '#9b8c71');
    for (let y = 0; y < l; y += 16)
      stoneChip(x + 0.4, y + 0.45, 6.2, Math.min(15.1, l - y - 0.45), masonry.edge, true);
  }
}
function timberSkywalk() {
  const w = 96,
    l = 64;
  // Projected beam thickness just below the walkable plane. The front beam
  // and soft shadow are visual only; all 3 x 2 tiles stay accessible.
  artEllipse(w * 0.54, l * 0.57, w * 0.61, l * 0.62, '#1c2b3460');
  bevelPoly('#5d4538', '#3a2f2c', 1, 0, l, w, l, w + 7, l + 7, 7, l + 7);
  bevelPoly('#6d4e39', '#3c3029', 0.9, w, 0, w + 7, 7, w + 7, l + 7, w, l);
  rect(0, 0, w, l, '#5b402e');
  g.save();
  g.translate(0, l);
  g.rotate(-Math.PI / 2);
  // Across the span, every tread has its own brushed wood and riveted ends.
  for (let u = 0; u < w; u += 8) woodBoard(0, u + 0.45, l, 7.15, timber.honey, true);
  g.restore();
  for (const y of [1, l - 5]) {
    rect(0, y, w, 4, '#76513a');
    rect(0, y + 0.5, w, 1, '#d5ad76');
    for (let x = 6; x < w; x += 16) {
      rect(x, y + 0.3, 3.8, 3.4, '#544b43');
      dot(x + 1.6, y + 1.2, 0.7, '#e0c397');
    }
  }
  // Iron anchor plates inset at both landings.
  for (const x of [1, w - 5]) {
    rect(x, 0, 4, l, '#493f37');
    rect(x + 0.6, 0, 1.2, l, '#b09876');
    for (let y = 4; y < l; y += 11) dot(x + 2, y, 1, '#d6bd8b');
  }
}
function promenade(x, y, w, west) {
  const p = west ? masonry.warm : masonry.cool;
  // A flush border course made of actual stones, then four smaller walkway
  // courses. No rails, luminous dotted lines or decorative collision cues.
  stoneCourses(x, y, w, 7, masonry.edge, 7, 23);
  stoneCourses(x, y + 7, w, 50, p, 12.5, 23);
  stoneCourses(x, y + 57, w, 7, masonry.edge, 7, 23);
  rect(
    x,
    y,
    w,
    64,
    artGradient(x, y, x, y + 64, [
      [0, '#493d2d18'],
      [0.16, '#ffffff00'],
      [0.82, '#ffffff00'],
      [1, '#493d2d20'],
    ]),
  );
}
function promenadeSeal(x, y, west) {
  const rim = west ? '#90775b' : '#758986',
    inlay = west ? '#e1cba0' : '#cbd7c5',
    center = west ? '#ac9475' : '#829c98';
  at(x, y, () => {
    dot(0, 0, 20, rim);
    dot(0, 0, 18.3, inlay);
    dot(0, 0, 16.9, center);
    for (let i = 0; i < 12; i++) {
      g.rotate(Math.PI / 6);
      line(0, 18.3, 0, 20, rim, 0.8);
    }
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4);
      poly(inlay, -2, 3, 0, i % 2 ? 9 : 13, 2, 3);
    }
    dot(0, 0, 3.8, inlay);
    dot(0, 0, 2.1, center);
  });
}
// Full-width, solid-backed ashlar wall. Positive local Y points seawards.
// The top courses are flush with the land and the darker face lies above water.
// All four coasts and the canal use the same material; no gaps reveal water.
function quay(x, y, len, angle) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.beginPath();
  g.rect(0, -10, len, 28);
  g.clip();
  rect(
    0,
    -10,
    len,
    28,
    artGradient(0, 8, 0, 18, [
      [0, '#173e466b'],
      [1, '#173e4600'],
    ]),
  );
  // Solid base with a darker waterline; masonry never contains transparent seams.
  rect(0, -1, len, 13, '#485953');
  stoneCourses(0, 0, len, 10, masonry.face, 10, 25);
  rect(0, 8, len, 3, '#294f5060');
  rect(0, -10, len, 12, '#8e8067');
  stoneCourses(0, -9, len, 10, masonry.edge, 10, 27);
  rect(0, 0.1, len, 1.6, '#5e554a8f');
  // Short foam wisps at the foot of the wall, irregular and low-contrast.
  for (let u = 4; u < len - 4; u += 10 + rand() * 26) {
    const v = 12 + rand() * 3,
      sw = 4 + rand() * 11;
    g.beginPath();
    g.moveTo(u, v);
    g.quadraticCurveTo(u + sw * 0.54, v + 1.6, u + sw, v + 0.3);
    g.strokeStyle = '#b9e8d635';
    g.lineWidth = 0.85;
    g.stroke();
  }
  g.restore();
}
function terraceFloor(h, w, l) {
  const a = styleOf(h);
  // City Hall has dressed limestone, the Bastion a cool slate parade deck.
  // Neither surface samples the street material atlas.
  const pale = a.kind === 'hall',
    p = pale ? masonry.cool : masonry.slate;
  stoneCourses(5, 5, w - 10, l - 10, p, pale ? 16 : 18, pale ? 21 : 24);
  const shade = pale ? '#356b681b' : '#3438471d';
  rect(5, 5, w - 10, l - 10, shade);
  rect(
    5,
    5,
    w - 10,
    l - 10,
    artGradient(5, 5, w - 5, l - 5, [
      [0, '#fff5d51c'],
      [0.45, '#ffffff00'],
      [1, '#26384738'],
    ]),
  );
}
function crown(x, y) {
  const autumn = x > 25 * S && y > 16 * S,
    leaves = autumn
      ? ['#563d35', '#955136', '#bc7545', '#e3ad62']
      : y > 28 * S
        ? ['#214849', '#32746a', '#62aa8a', '#a4d5ac']
        : ['#284935', '#48734b', '#7ba24f', '#bdce79'];
  artEllipse(
    x + 5,
    y + 7,
    24,
    17,
    artRadial(x + 5, y + 7, 31, [
      [0, '#1b2a1c80'],
      [1, '#16232200'],
    ]),
  );
  // A district keeps its own trees: oak and blossom in the north, olive and cedar in the old town, autumn and cedar in the east, palms at the harbour.
  // 0 oak, 1 autumn, 2 coconut palm, 3 blossom, 4 date palm, 5 cedar, 6 olive
  const tx = Math.floor(x / S),
    ty = Math.floor(y / S),
    pick = (tx * 7 + ty * 3) % 5,
    kind =
      ty > 28
        ? pick & 1
          ? 4
          : 2
        : autumn
          ? pick === 1
            ? 5
            : 1
          : ty > 15
            ? pick < 3
              ? 6
              : 5
            : pick < 2
              ? 3
              : pick < 4
                ? 0
                : 5;
  if (cityPic('tree' + kind, x - 36, y - 60, 72)) return;
  // Visible anchored trunk and branching limbs, then one organic painted silhouette.
  bevelPoly(
    '#6d4b35',
    '#3c332c',
    0.85,
    x - 5,
    y + 8,
    x - 3,
    y - 17,
    x + 2,
    y - 14,
    x + 4,
    y + 7,
    x + 9,
    y + 10,
    x + 1,
    y + 8,
    x - 8,
    y + 12,
  );
  for (const [u, v] of [
    [-13, -15],
    [14, -12],
    [4, -23],
  ])
    line(x, y - 7, x + u, y + v, '#78533b', 2.4);
  const cx = x - 5,
    cy = y - 23;
  const shape = (X, Y, r, n = 13) => {
    const pts = Array.from({ length: n }, (_, i) => {
      const a = (i * 2 * Math.PI) / n,
        k = r * (0.83 + 0.24 * rand());
      return [X + Math.cos(a) * k, Y + Math.sin(a) * k * 0.84];
    });
    g.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2);
    for (let i = 0; i < n; i++) {
      const a = pts[i],
        b = pts[(i + 1) % n];
      g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
  };
  artShape(
    artRadial(cx - 9, cy - 13, 53, [
      [0, leaves[2]],
      [0.64, leaves[1]],
      [1, leaves[0]],
    ]),
    leaves[0],
    0.85,
    () => shape(cx, cy, 29, 30),
  );
  // Interlocking irregular leaf masses (not circular bubble silhouettes).
  for (const [u, v, r] of [
    [15, 5, 13],
    [-12, 8, 15],
    [0, 9, 15],
    [13, -8, 14],
    [-14, -8, 15],
    [0, -13, 15],
  ]) {
    const X = cx + u,
      Y = cy + v;
    artShape(
      artRadial(X - 5, Y - 7, r * 1.7, [
        [0, leaves[2]],
        [0.55, leaves[1]],
        [1, leaves[0] + '34'],
      ]),
      null,
      0,
      () => shape(X, Y, r, 12),
    );
  }
  for (let k = 0; k < 34; k++) {
    const a = rand() * Math.PI * 2,
      r = Math.sqrt(rand()) * 23,
      u = cx + Math.cos(a) * r,
      v = cy + Math.sin(a) * r * 0.77;
    const bright = v < cy - 1 ? leaves[2] : leaves[1];
    artShape(
      artRadial(u - 3, v - 3, 11, [
        [0, bright],
        [1, bright + '00'],
      ]),
      null,
      0,
      () => shape(u, v, 6 + rand() * 5, 8),
    );
    if (k % 2 === 0) {
      for (let j = 0; j < 3; j++)
        artEllipse(
          u - 2 + rand() * 5,
          v - 3 + rand() * 6,
          1.3 + rand() * 1.7,
          0.7 + rand(),
          (v < cy ? leaves[3] : leaves[2]) + 'a0',
        );
    }
  }
  // Fine leaves catch sun along the crown, not isolated balls.
  for (let i = 0; i < 36; i++) {
    const a = rand() * Math.PI,
      r = 22 + rand() * 5;
    artEllipse(cx + Math.cos(a) * r, cy - Math.sin(a) * r * 0.72, 1.6 + rand(), 1.1, leaves[3] + 'b0');
  }
}
function crest(type, x, y, scale, col) {
  at(x, y, () => {
    g.scale(scale, scale);
    if (type === 'trade') {
      poly(col, -10, 0, 0, -12, 10, 0, 0, 12);
      poly('#243e40', -5, 0, 0, -6, 5, 0, 0, 6);
      dot(0, 0, 2, col);
    } else if (type === 'salt') {
      ring(0, -8, 3, col, 1.9);
      line(0, -5, 0, 8, col, 2.4);
      line(-6, -1, 6, -1, col, 2);
      ring(0, 0, 9, col, 2, 0.2, Math.PI - 0.2);
    } else if (type === 'forge' || type === 'kiln') {
      poly(col, -6, 8, -8, 0, -2, -10, 0, -4, 4, -12, 8, 1, 6, 8, 0, 11);
      poly('#78473c', -2, 7, -4, 2, 1, -3, 4, 4, 2, 8);
    } else if (type === 'tower' || type === 'bell') {
      poly(col, -6, 7, -4, -1, -3, -9, 3, -9, 4, -1, 6, 7);
      dot(0, 9, 2, col);
      line(-8, 7, 8, 7, col, 1.2);
    } else if (type === 'loft' || type === 'lodge') {
      poly(col, -10, 3, -6, -6, 0, -11, 6, -6, 10, 3, 5, 7, 0, 4, -5, 7);
    } else {
      for (let i = 0; i < 8; i++) {
        g.rotate(Math.PI / 4);
        poly(col, -1.7, 4, 0, 12, 1.7, 4);
      }
      dot(0, 0, 4.7, col);
    }
  });
}
function roofSlate(h, w, l) {
  const a = styleOf(h),
    flat = a.roof === 0;
  rect(0, 0, w, l, a.dark);
  if (flat) {
    terraceFloor(h, w, l);
  } else if (material(a.roof, 3, 3, w - 6, l - 6, h.x * 19, h.y * 17)) {
    rect(3, 3, w - 6, l - 6, a.tint);
    rect(
      3,
      3,
      w - 6,
      l - 6,
      artGradient(0, 0, w, l, [
        [0, '#ffe0a810'],
        [0.56, '#00000000'],
        [1, '#1624302e'],
      ]),
    );
  } else {
    const face = a.roof === 1 ? ['#ba704b', '#b46a49', '#c98356'] : ['#437c84', '#4a8791', '#396c7a'];
    for (let j = 4; j < l - 4; j += 12)
      for (let i = 4 - (j % 24 ? 8 : 0); i < w - 4; i += 15) {
        const u = Math.max(i, 4),
          v = Math.min(i + 15, w - 4);
        artShape(face[(rand() * 3) | 0], a.dark, 0.8, () => {
          g.moveTo(u, j);
          g.lineTo(v, j);
          g.lineTo(v, j + 8);
          g.quadraticCurveTo((u + v) / 2, j + 15, u, j + 8);
        });
      }
  }
  // Narrow masonry cornice: no uniform gold frame or giant rooftop badge.
  for (const x of [0, w - 6]) {
    rect(x, 0, 6, l, a.dark);
    rect(x + 1, 1, 4, l - 2, a.shade);
    rect(x + 1, 1, 1, l - 2, a.trim);
  }
  for (const y of [0, l - 7]) {
    rect(0, y, w, 7, a.dark);
    rect(0, y + 1, w, 4, a.wall);
    rect(0, y + 1, w, 1, a.trim);
    rect(0, y + 5, w, 1, a.shade);
    for (let x = 10; x < w; x += 22) line(x, y + 2, x, y + 5, a.dark + '70', 0.7);
  }
  for (const [x, y] of [
    [3, 3],
    [w - 3, 3],
    [3, l - 4],
    [w - 3, l - 4],
  ]) {
    rect(x - 4, y - 4, 8, 8, a.dark);
    rect(x - 3, y - 3, 6, 5, a.wall);
    rect(x - 3, y - 3, 5, 1, a.trim);
  }
  if (flat) {
    // Keep the roof surface uninterrupted. A flush tessellated emblem gives
    // district identity, without a rectangular red border or apparent hazard.
    const pale = a.kind === 'hall',
      rim = pale ? '#85958b' : '#666979',
      inner = pale ? '#a7b9ac' : '#858797',
      mark = pale ? '#e4dbc1' : '#d6c9aa';
    at(w / 2, l / 2, () => {
      dot(0, 0, 21, rim);
      dot(0, 0, 18.7, inner);
      for (let j = 0; j < 20; j++) {
        g.rotate(Math.PI / 10);
        line(0, 18.6, 0, 20.7, rim, 0.8);
      }
      crest(a.kind, 0, 0, 1.15, mark);
    });
  } else {
    // These are playable roof planes, not pitched ridges. Continuous shingles
    // cross the whole surface without the previously painted vertical seam.
    const x = w * 0.75,
      y = l * 0.55;
    artShape(a.dark + 'c8', a.trim + 'a0', 1.1, () => {
      g.moveTo(x, y - 13);
      g.lineTo(x + 13, y);
      g.lineTo(x, y + 13);
      g.lineTo(x - 13, y);
    });
    crest(a.kind, x, y, 0.68, a.trim);
  }
}
const brassTint = '#ab683a';
// A god's wall is made of light. Drawn over the painted stone, so it stays the same wall.
let sunWall;
// The painted stone, turned to gold once and kept.
function goldWall() {
  if (sunWall) return sunWall;
  const z = cityAtlas.naturalWidth / 5,
    i = CITY.indexOf('wall'),
    c = document.createElement('canvas'),
    q = c.getContext('2d');
  c.width = c.height = Math.round(z);
  const put = () =>
    q.drawImage(
      cityAtlas,
      (i % 5) * z + 0.5,
      Math.floor(i / 5) * z + 0.5,
      z - 1,
      z - 1,
      0,
      0,
      c.width,
      c.height,
    );
  put();
  q.globalCompositeOperation = 'color';
  q.fillStyle = '#ffa31f';
  q.fillRect(0, 0, c.width, c.height);
  q.globalCompositeOperation = 'soft-light';
  q.fillStyle = '#fff0b8';
  q.fillRect(0, 0, c.width, c.height);
  q.globalCompositeOperation = 'destination-in';
  put();
  q.globalCompositeOperation = 'source-over';
  return (sunWall = c);
}
function sunStone(w, t) {
  const left = Math.max(0, w.end - t),
    k = left < 1 ? 0.6 + 0.3 * Math.sin(t * 21) : 1,
    y = Math.sin(t * 2.4 + w.x * 3) * 0.6;
  g.globalAlpha = k;
  artGlow(0, -8, 40, '#ffb63e', 0.8);
  if (cityPainted) g.drawImage(goldWall(), -20, -33 + y, 40, 49);
  else
    for (let i = -1; i < 2; i++) {
      const x = i * 10.5,
        top = -33 + Math.abs(i) * 7 + y;
      poly('#5a2a06', x - 6.5, 14, x - 6.5, top + 6, x, top - 3, x + 6.5, top + 6, x + 6.5, 14);
      poly('#f39a24', x - 5, 12, x - 5, top + 6.5, x, top, x + 5, top + 6.5, x + 5, 12);
      poly('#ffdc78', x - 5, 9, x - 5, top + 6.5, x, top, x, 2);
    }
  spark(0, -6, 6 + Math.sin(t * 4 + w.x) * 2, '#fff');
  for (let i = 0; i < 4; i++) dot(-15 + i * 9, -(t * 26 + i * 12) % 36, 1.3, '#fff6cc');
  g.globalAlpha = 1;
}
function wardStone(w, t) {
  if (w.god) return sunStone(w, t);
  const left = Math.max(0, w.end - t),
    k = left < 1 ? 0.65 + 0.28 * Math.sin(t * 21) : 1;
  g.globalAlpha = k;
  if (cityPainted) {
    light(0, -8, 29, '#8440ff');
    cityPic('wall', -17.5, -27 + Math.sin(t * 2.4 + w.x * 3) * 0.25, 35, 43);
    spark(0, -3, 4.5 + Math.sin(t * 4 + w.x) * 1.6, '#fff');
    for (let i = 0; i < 4; i++) dot(-15 + i * 9, -(t * 22 + i * 12) % 30, 1, '#fff3ff');
    g.globalAlpha = 1;
    return;
  }
  rect(-16, -16, 32, 32, '#311453bc');
  light(0, -8, 29, '#8440ff');
  for (let i = -1; i < 2; i++) {
    const x = i * 10,
      y = -30 + Math.abs(i) * 7 + Math.sin(t * 5 + i) * 1.3;
    poly('#291644', x - 6, 13, x - 6, y + 5, x, y - 2, x + 6, y + 5, x + 6, 13);
    poly('#8444dc', x - 5, 11, x - 5, y + 6, x, y, x + 5, y + 6, x + 5, 11);
    poly('#b894ff', x - 5, 7, x - 5, y + 6, x, y, x, 1);
    poly('#eee6ff', x - 5, y + 6, x, y, x + 5, y + 6, x, y + 9);
  }
  rect(-16, 9, 32, 5, '#422a80');
  rect(-15, 9, 30, 1, '#adcaff');
  spark(0, -5, 7, '#fff');
  for (let i = 0; i < 4; i++) dot(-15 + i * 9, -(t * 22 + i * 12) % 30, 1, '#fff3ff');
}
// SUNFALL — SUNBURST: renderer-only, authored stylized combat effects.
// Instant skills keep their true hit timing; the tail of an impact is cosmetic.
// All stamps are small, reused canvases. No particle objects, random simulation calls,
// per-frame texture generation, WebGL requirement, or physics/network modifications.
const VX_TAU = Math.PI * 2,
  VX_GOLDEN = 2.3999632297;
const vxClamp = v => Math.max(0, Math.min(1, v));
const vxEase = u => 1 - Math.pow(1 - vxClamp(u), 3);
const vxSmooth = u => {
  u = vxClamp(u);
  return u * u * (3 - 2 * u);
};
const vxHash = n => {
  let x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const vxColors = {
  fire: ['#7a2526', '#f04b21', '#ff952b', '#ffe46d', '#fff8d2'],
  ice: ['#204887', '#428fe7', '#70dfff', '#c8fcff', '#ffffff'],
  sun: ['#2854ae', '#42c9ee', '#76f6df', '#e5ffff', '#ffffff'],
  steel: ['#713a35', '#f79845', '#ffd07c', '#fff0ad', '#fffdf0'],
  heal: ['#1b886a', '#46e29d', '#9cffa9', '#dbffbd', '#f2ffe1'],
  arcane: ['#512fa1', '#a26aee', '#dca2ff', '#f4e3ff', '#fffaff'],
};
const vxStamps = new Map();
function vxCanvas(key, build) {
  let stamp = vxStamps.get(key);
  if (stamp) return stamp;
  stamp = document.createElement('canvas');
  stamp.width = stamp.height = 128;
  const x = stamp.getContext('2d');
  x.save();
  x.translate(64, 64);
  build(x);
  x.restore();
  if (vxStamps.size >= 24) vxStamps.delete(vxStamps.keys().next().value);
  vxStamps.set(key, stamp);
  return stamp;
}
function vxGradient(x, r, stops) {
  const q = x.createRadialGradient(0, 0, 0, 0, 0, r);
  for (const [a, b] of stops) q.addColorStop(a, b);
  return q;
}
function vxGlow(x, y, r, col, a = 0.55) {
  if (r < 0.2 || a <= 0) return;
  const key = 'glow:' + col,
    stamp = vxCanvas(key, h => {
      h.fillStyle = vxGradient(h, 63, [
        [0, col],
        [0.25, col + 'ae'],
        [0.6, col + '33'],
        [1, col + '00'],
      ]);
      h.beginPath();
      h.arc(0, 0, 63, 0, VX_TAU);
      h.fill();
    });
  g.save();
  g.globalAlpha *= a;
  g.drawImage(stamp, x - r, y - r, r * 2, r * 2);
  g.restore();
}
// hand-shaped, layered flame tongues. The white hot core and red shadow
// make the effect readable on a warm, textured street, not just neon blur.
function vxFlameStamp() {
  return vxCanvas('flame', h => {
    function tongue(fill, scale, shift) {
      h.save();
      h.translate(0, shift);
      h.scale(scale, scale);
      h.fillStyle = fill;
      h.beginPath();
      h.moveTo(-2, 46);
      h.bezierCurveTo(-40, 44, -49, 17, -28, -8);
      h.bezierCurveTo(-22, 1, -17, 9, -14, 2);
      h.bezierCurveTo(-29, -18, 3, -23, -1, -59);
      h.bezierCurveTo(22, -40, 30, -15, 21, -4);
      h.bezierCurveTo(31, -13, 36, -20, 38, -30);
      h.bezierCurveTo(52, 0, 47, 24, 28, 40);
      h.quadraticCurveTo(14, 48, -2, 46);
      h.fill();
      h.restore();
    }
    tongue('#b82d29', 1, 0);
    tongue('#ff5c21', 0.84, 4);
    tongue('#ffaf2b', 0.64, 10);
    tongue('#ffe471', 0.42, 19);
    tongue('#fff8d6', 0.22, 29);
  });
}
function vxCloudStamp(smoke = false) {
  return vxCanvas(smoke ? 'cinder-smoke' : 'fire-cloud', h => {
    const cols = smoke
      ? ['#312337', '#4d3744', '#73564a', '#ad8070']
      : ['#9b2d26', '#e84a20', '#ff9b24', '#ffe368'];
    // An organic scalloped silhouette: a cloud of stylized painted lobes.
    for (let i = 0; i < 8; i++) {
      const a = (i * VX_TAU) / 8 + 0.3,
        r = 26 + vxHash(i + 8) * 11,
        x = Math.cos(a) * r,
        y = Math.sin(a) * r;
      const q = h.createRadialGradient(x - 7, y - 10, 3, x, y, 27);
      q.addColorStop(0, cols[3]);
      q.addColorStop(0.4, cols[2]);
      q.addColorStop(0.78, cols[1]);
      q.addColorStop(1, cols[0]);
      h.fillStyle = q;
      h.beginPath();
      h.arc(x, y, 21 + vxHash(i) * 7, 0, VX_TAU);
      h.fill();
    }
    const q = h.createRadialGradient(-7, -8, 2, 0, 0, 44);
    q.addColorStop(0, smoke ? '#ad8070' : '#fff7cd');
    q.addColorStop(0.53, cols[3]);
    q.addColorStop(1, cols[1]);
    h.fillStyle = q;
    h.beginPath();
    h.arc(0, 0, 43, 0, VX_TAU);
    h.fill();
  });
}
function vxStamp(im, x, y, r, angle, alpha = 1, stretch = 1) {
  if (r <= 0.1 || alpha <= 0.01) return;
  g.save();
  g.globalAlpha *= alpha;
  g.translate(x, y);
  if (angle) g.rotate(angle);
  g.drawImage(im, -r, -r * stretch, r * 2, r * 2 * stretch);
  g.restore();
}
function vxSpark(x, y, r, col = '#fff8d6', angle = 0) {
  if (r <= 0.15) return;
  g.save();
  g.translate(x, y);
  if (angle) g.rotate(angle);
  poly(
    col,
    0,
    -r * 1.6,
    r * 0.23,
    -r * 0.25,
    r,
    0,
    r * 0.24,
    r * 0.23,
    0,
    r * 1.6,
    -r * 0.24,
    r * 0.24,
    -r,
    0,
    -r * 0.23,
    -r * 0.25,
  );
  g.restore();
}
function vxStrokePath(points, col, width) {
  if (points.length < 2 || width <= 0) return;
  g.beginPath();
  g.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) g.lineTo(points[i][0], points[i][1]);
  g.strokeStyle = col;
  g.lineWidth = width;
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.stroke();
}
function vxBand(radius, start, end, width, col, cy = 0, steps = 24) {
  if (radius <= 0.5 || end - start <= 0.005 || width <= 0) return;
  const n = Math.max(3, Math.min(steps, Math.ceil((end - start) * 6))),
    points = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n,
      a = start + (end - start) * u,
      r = radius;
    points.push(Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  for (let i = n; i >= 0; i--) {
    const u = i / n,
      a = start + (end - start) * u,
      r = Math.max(0.2, radius - width * Math.pow(Math.sin(Math.PI * u), 0.65));
    points.push(Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  poly(col, ...points);
}
function vxShard(x, y, len, w, angle, a = 1) {
  if (len <= 0.2 || a <= 0.01) return;
  g.save();
  g.globalAlpha *= a;
  g.translate(x, y);
  g.rotate(angle);
  poly('#244b89', -len * 0.4, -w * 0.75, len * 0.72, 0, -len * 0.4, w * 0.75, -len * 0.7, 0);
  poly('#68d4ff', -len * 0.35, -w * 0.53, len * 0.69, 0, -len * 0.34, w * 0.52, -len * 0.61, 0);
  poly('#e7ffff', -len * 0.35, -w * 0.53, len * 0.69, 0, -len * 0.16, 0, -len * 0.61, 0);
  poly('#3b9ddf', -len * 0.34, w * 0.52, len * 0.69, 0, -len * 0.16, 0);
  g.restore();
}
function vxImpactFire(f, age, duration, secondary = false) {
  const r = Math.max(7, f.r * S),
    meteor = f.effect === 'Meteor',
    u = vxClamp(age / duration),
    flare = 1 - vxSmooth(age / 0.27),
    expand = vxEase(age / 0.18),
    hot = 1 - vxSmooth((age - 0.05) / 0.38),
    fade = 1 - vxSmooth((age - 0.25) / (duration - 0.25));
  // The impact edge instantly reveals the real damage radius; the cloud then
  // balloons into it. Scorch/smoke after the hit are plainly residual.
  if (secondary) {
    if (age < 0.27) {
      g.save();
      g.globalAlpha *= flare;
      vxGlow(0, -5, r, '#ffd968', 0.85);
      vxSpark(0, -5, r * 0.52, '#fff9d6', age * 2);
      g.restore();
    }
    return;
  }
  const front = r * (0.25 + 0.75 * expand);
  g.save();
  g.globalAlpha *= fade * 0.55;
  artEllipse(0, 3, r * 0.78, r * 0.62, '#371d2390');
  artEllipse(0, 2, r * 0.59, r * 0.48, '#81381e65');
  g.restore();
  if (age < 0.22) {
    g.save();
    g.globalAlpha *= flare;
    dot(0, 0, r, '#ffb32a37');
    ring(0, 0, r, '#ffdd9e', 1.8);
    vxGlow(0, 0, r * 1.15, '#ff7426', 0.72);
    g.restore();
  }
  if (age < 0.38) {
    // The shockwave has a chunky warm border, white edge and cracking segments.
    const a = 1 - vxSmooth(age / 0.38);
    g.save();
    g.globalAlpha *= a;
    ring(0, 0, front, '#b03928', 5 + 5 * a);
    ring(0, 0, front, '#ffc251', 3 + 2 * a);
    ring(0, 0, front, '#fff1c1', 1.15);
    g.restore();
  }
  const cloud = vxCloudStamp(false),
    flame = vxFlameStamp(),
    smoke = vxCloudStamp(true);
  const n = meteor ? 10 : 8,
    spread = r * (0.17 + 0.48 * vxEase(age / 0.3));
  for (let j = 0; j < n; j++) {
    const h = j * VX_GOLDEN + (f.x || 0) * 0.39,
      dr = spread * (0.7 + vxHash(j + 5) * 0.3),
      sx = Math.cos(h) * dr,
      sy = Math.sin(h) * dr - 4;
    const scale = r * (0.22 + vxHash(j + 9) * 0.13) * (0.7 + 0.5 * expand);
    if (age < 0.48) vxStamp(cloud, sx, sy, scale, h + age * 1.6, hot * 0.86);
    if (age < 0.34) vxStamp(flame, sx * 1.28, sy * 1.28, scale * 0.76, h + Math.PI / 2, hot * 0.98, 1.3);
    const smokeA = vxSmooth((age - 0.1) / 0.24) * fade * 0.58;
    if (smokeA > 0.01)
      vxStamp(smoke, sx * 1.2 + age * 4, sy - age * 15, scale * (0.86 + u * 0.36), h - age * 0.7, smokeA);
  }
  if (age < 0.23) {
    vxGlow(0, -6, r * 0.76, '#ffc34a', flare * 0.95);
    vxSpark(0, -5, r * (0.42 + 0.2 * expand), '#fff4af', 0.12);
    g.save();
    g.globalAlpha *= flare;
    vxSpark(0, -5, r * 0.36, '#ffffe9', 0.12);
    g.restore();
  }
  // Ballistic embers: fast, bright, limited to a small fading decorative overshoot.
  for (let j = 0; j < (meteor ? 15 : 11); j++) {
    const a = j * VX_GOLDEN + f.y * 0.51,
      reach = r * (0.18 + (0.48 + vxHash(j + 24) * 0.46) * vxEase(age / 0.55));
    const x = Math.cos(a) * reach,
      y = Math.sin(a) * reach - age * 9,
      tail = (4 + vxHash(j + 27) * 10) * fade;
    g.save();
    g.globalAlpha *= fade;
    line(x - Math.cos(a) * tail, y - Math.sin(a) * tail, x, y, '#b94426', 2.2);
    line(x - Math.cos(a) * tail * 0.7, y - Math.sin(a) * tail * 0.7, x, y, '#ffd270', 1.1);
    vxSpark(x, y, 1.5 + vxHash(j + 30) * 1.8, '#fff5b0', a);
    g.restore();
  }
}
// Tiles around the caster in which Frost Nova freezes; 0 for a fighter without runes.
const novaCore = f => f.inner ?? (f.tier == null ? 0 : f.tier >= 2 ? f.r : Math.min(2, f.r));
function vxFrost(f, age, duration) {
  const r = Math.max(7, f.r * S),
    u = vxClamp(age / duration),
    front = r * (0.24 + 0.76 * vxEase(age / 0.2)),
    fade = 1 - vxSmooth((age - 0.18) / (duration - 0.18)),
    flash = 1 - vxSmooth(age / 0.23);
  g.save();
  g.globalAlpha *= fade * 0.65;
  dot(0, 0, r * 0.94, '#508fd82c');
  ring(0, 0, r, '#96edff', 1.2);
  g.restore();
  vxGlow(0, 0, r, '#53baff', flash * 0.62);
  if (age < 0.31) {
    g.save();
    g.globalAlpha *= 1 - age / 0.31;
    ring(0, 0, front, '#265baf', 6);
    ring(0, 0, front, '#7be0ff', 3.3);
    ring(0, 0, front, '#f1ffff', 1.2);
    g.restore();
  }
  for (let j = 0; j < 12; j++) {
    const a = (j * VX_TAU) / 12 + f.x * 0.17,
      reach = front * (j % 2 ? 0.86 : 0.64),
      x = Math.cos(a) * reach,
      y = Math.sin(a) * reach;
    if (j % 2 === 0 && age < 0.46) {
      // The branching snowflake forms from the spell centre.
      const l = r * 0.84 * vxEase(age / 0.28),
        xx = Math.cos(a) * l,
        yy = Math.sin(a) * l,
        stem = [
          [Math.cos(a) * l * 0.18, Math.sin(a) * l * 0.18],
          [xx, yy],
        ];
      g.save();
      g.globalAlpha *= fade * 0.65;
      vxStrokePath(stem, '#6bc7ed', 2.4);
      vxStrokePath(stem, '#e7ffff', 0.85);
      for (const sign of [-1, 1])
        line(
          xx * 0.7,
          yy * 0.7,
          xx * 0.7 + Math.cos(a + sign * 0.8) * r * 0.16,
          yy * 0.7 + Math.sin(a + sign * 0.8) * r * 0.16,
          '#c9f8ff',
          1.6,
        );
      g.restore();
    }
    const l = r * (0.25 + vxHash(j + 11) * 0.19) * (1 - u * 0.48);
    vxShard(x, y, l, Math.max(2, l * 0.23), a + u * 0.32, fade);
    g.save();
    g.globalAlpha *= fade;
    vxSpark(
      Math.cos(a) * r * (0.5 + 0.47 * vxEase(age / 0.5)),
      Math.sin(a) * r * (0.5 + 0.47 * vxEase(age / 0.5)) - 8 * u,
      2.1,
      '#e5ffff',
      a,
    );
    g.restore();
  }
  // Built Mages: whoever stands inside this ring of shards is frozen on the spot.
  const inner = f.effect === 'Frost Nova' && novaCore(f) * S;
  if (inner) {
    g.save();
    g.globalAlpha *= fade;
    ring(0, 0, inner, '#1c4a8a', 4);
    ring(0, 0, inner, '#dff8ff', 1.8);
    for (let j = 0; j < 14; j++) {
      const a = (j * VX_TAU) / 14,
        k = vxEase(age / 0.16) * (1 - 0.5 * u);
      vxShard(
        Math.cos(a) * inner,
        Math.sin(a) * inner - 8 * k,
        22 * k + 2,
        6,
        -Math.PI / 2 + Math.cos(a) * 0.35,
        1,
      );
    }
    g.restore();
  }
  if (age < 0.2) {
    g.save();
    g.globalAlpha *= flash;
    vxSpark(0, 0, r * 0.35, '#f1ffff', 0.2);
    g.restore();
  }
}
function vxMend(f, age, duration) {
  if (f.color === '#79ffc5' && asc()?.remedy(f, age / duration)) return;
  const r = Math.max(16, f.r * S),
    u = vxClamp(age / duration),
    fade = 1 - vxSmooth((age - 0.3) / (duration - 0.3)),
    rise = vxEase(age / duration) * 40;
  vxGlow(0, -14, Math.min(55, r * 1.2), '#5bf398', fade * 0.62);
  g.save();
  g.globalAlpha *= fade;
  ring(0, 0, r * 0.72, '#51dea3', 2);
  ring(0, 0, r * 0.88, '#c7ffb0', 1.1);
  for (let j = 0; j < 2; j++) {
    const pts = [];
    for (let i = 0; i < 22; i++) {
      const q = i / 21,
        h = q * VX_TAU * 0.82 + age * 8 + j * Math.PI,
        rr = r * 0.53 * (1 - 0.46 * q);
      pts.push([Math.cos(h) * rr, Math.sin(h) * rr * 0.47 - q * 34 - rise * 0.28]);
    }
    vxStrokePath(pts, '#239d78', 5);
    vxStrokePath(pts, '#6ef5a5', 2.6);
    vxStrokePath(pts, '#e8ffc5', 0.9);
  }
  for (let j = 0; j < 9; j++) {
    const h = j * VX_GOLDEN + age * 2.7,
      x = Math.cos(h) * r * 0.66,
      y = Math.sin(h) * r * 0.36 - rise * (0.6 + vxHash(j) * 0.7);
    vxSpark(x, y, 1.9 + vxHash(j + 3) * 1.6, '#edffd0', h);
  }
  g.restore();
}
function vxRunePulse(f, age, duration, kind = 'arcane') {
  const r = Math.max(12, f.r * S),
    pal = vxColors[kind] || vxColors.arcane,
    u = vxClamp(age / duration),
    fade = 1 - vxSmooth((age - 0.12) / (duration - 0.12)),
    front = r * (0.37 + 0.63 * vxEase(age / 0.25));
  vxGlow(0, -7, r * 1.05, pal[1], fade * 0.42);
  g.save();
  g.globalAlpha *= fade;
  for (let j = 0; j < 4; j++) {
    const a = (j * Math.PI) / 2 + u * 0.65;
    ring(0, -5, front, pal[0], 4, a, a + 1.15);
    ring(0, -5, front, pal[2], 2, a, a + 1.15);
    ring(0, -5, front * 0.76, pal[3], 1, a + 0.18, a + 0.97);
    vxSpark(Math.cos(a) * front, Math.sin(a) * front - 5, 3.8 * (1 - u * 0.7), pal[4], a);
  }
  g.restore();
}
function vxCrack(f, age, duration) {
  const r = Math.max(12, f.r * S),
    fade = 1 - vxSmooth((age - 0.1) / (duration - 0.1)),
    front = r * vxEase(age / 0.15),
    pal = f.effect === 'Sunder' ? vxColors.steel : vxColors.arcane;
  vxGlow(0, 0, r * 0.86, pal[1], fade * 0.54);
  g.save();
  g.globalAlpha *= fade;
  for (let j = 0; j < 8; j++) {
    const a = (j * VX_TAU) / 8 + f.x * 0.3,
      l = front * (0.56 + 0.42 * vxHash(j + 12)),
      dx = Math.cos(a),
      dy = Math.sin(a),
      side = 4 + vxHash(j) * 4;
    const pts = [
      [0, 0],
      [dx * l * 0.38 - dy * side, dy * l * 0.38 + dx * side],
      [dx * l * 0.68 + dy * side * 0.75, dy * l * 0.68 - dx * side * 0.75],
      [dx * l, dy * l],
    ];
    vxStrokePath(pts, '#3b2530', 5);
    vxStrokePath(pts, pal[1], 2.7);
    vxStrokePath(pts, pal[3], 1);
    const d = l * (0.78 + age * 0.3);
    vxShard(dx * d, dy * d - 4, 9 * (fade + 0.2), 2.3, a + age * 3, fade);
  }
  ring(0, 0, r, pal[2], 1.3);
  g.restore();
}
function vxSlash(f, age, duration) {
  const r = Math.max(8, f.r * S),
    u = vxClamp(age / duration),
    sweep = vxEase(age / 0.12),
    fade = 1 - vxSmooth((age - 0.095) / (duration - 0.095));
  const a = f.angle || 0,
    extent = f.full ? VX_TAU : 2.84,
    start = a - extent * 0.5;
  const end = start + extent * sweep,
    span = end - start,
    tail = Math.max(start, end - extent * (f.full ? 0.66 : 0.9));
  // Tapered painted crescents, rather than a static ring. White leading edge and
  // warm metal wake retain the actual weapon's reach and angle.
  g.save();
  g.globalAlpha *= fade;
  if (f.full) {
    for (let j = 0; j < 2; j++) {
      const h = start + j * Math.PI + sweep * 1.55;
      vxBand(r, h, h + Math.PI * 0.83, r * 0.24, '#ad3c2c', -6);
      vxBand(r - 1, h + 0.08, h + Math.PI * 0.82, r * 0.18, '#ff9b3b', -6);
      vxBand(r, h + 0.19, h + Math.PI * 0.81, r * 0.095, '#ffe899', -6);
      ring(0, -6, r, '#ffffff', 1.8, h + Math.PI * 0.54, h + Math.PI * 0.81);
    }
  } else if (span > 0.03) {
    vxBand(r, start, end, r * 0.26, '#922f2d', -7);
    vxBand(r - 1, tail, end, r * 0.21, '#ff9e43', -7);
    vxBand(r, tail + 0.025, end, r * 0.115, '#ffe8ae', -7);
    ring(0, -7, r, '#fffdf0', 1.9, Math.max(tail, end - 1.1), end);
  }
  if (!f.full && age < 0.095) ring(0, 0, r, '#ffce94a0', 1, start, start + extent);
  for (let j = 0; j < 6; j++) {
    const h = f.full ? a + (j * VX_TAU) / 6 + age * 2 : start + (extent * (j + 1)) / 7;
    if (!f.full && h > end) continue;
    const rr = r * (0.84 + 0.14 * vxEase(age / 0.3));
    vxSpark(Math.cos(h) * rr, Math.sin(h) * rr - 7, 1.8 + 3 * fade, '#fff9d6', h);
  }
  g.restore();
}
function vxWave(f, age, duration) {
  const r = f.r * S,
    u = vxClamp(age / duration),
    fade = 1 - u,
    front = Math.max(2, r * (f.inward ? 1 - u : vxEase(age / 0.23)));
  g.save();
  g.globalAlpha *= fade * 0.85;
  for (let i = 0; i < 7; i++) {
    const a = (i * VX_TAU) / 7 + u * 0.8;
    vxBand(front, a, a + 0.83, Math.max(3, r * 0.13), f.color, -5);
    ring(0, -5, front, '#fff4bf', 1.4, a + 0.16, a + 0.76);
  }
  g.restore();
}
function vxLightning(l, age, duration, col) {
  const fade = 1 - vxSmooth((age - 0.09) / (duration - 0.09)),
    phase = Math.floor(age * 30),
    n = Math.max(3, Math.min(12, Math.ceil(l / 19))),
    pts = [[0, 0]];
  for (let i = 1; i < n; i++)
    pts.push([(l * i) / n, (vxHash(i * 17 + phase * 113 + l * 2) - 0.5) * Math.min(22, l * 0.27)]);
  pts.push([l, 0]);
  g.save();
  g.globalAlpha *= fade;
  vxStrokePath(pts, '#3e5ee7', 10);
  vxStrokePath(pts, '#65bdff', 4.8);
  vxStrokePath(pts, '#f6ffff', 1.9);
  for (let i = 1; i < n; i += 2) {
    const [x, y] = pts[i],
      sg = i % 4 === 1 ? -1 : 1,
      rr = 10 + vxHash(i + phase) * 18;
    const fork = [
      [x, y],
      [x + rr * 0.46, y + sg * rr * 0.48],
      [x + rr * 0.9, y + sg * rr],
    ];
    vxStrokePath(fork, '#559bf2', 2.4);
    vxStrokePath(fork, '#d9faff', 0.9);
  }
  vxGlow(0, 0, 17, col, 0.42);
  vxGlow(l, 0, 23, '#65b9ff', 0.75);
  vxSpark(l, 0, 8, '#ecffff', age * 4);
  g.restore();
}
function vxHook(l, age, duration) {
  const a = 1 - vxSmooth((age - 0.06) / (duration - 0.06));
  g.save();
  g.globalAlpha *= a;
  line(0, 0, l, 0, '#2b2232', 4.4);
  for (let i = 0; i < Math.min(34, Math.floor(l / 7)); i++) {
    const x = i * 7 + 3,
      y = Math.sin(i * 1.5 + age * 25) * 1.4;
    g.save();
    g.translate(x, y);
    g.rotate(i % 2 ? 0.7 : -0.2);
    artEllipse(0, 0, 4.2, 2.4, '#a36b40');
    ring(0, 0, 2.2, '#ffda8b', 1.4);
    g.restore();
  }
  g.save();
  g.translate(l, 0);
  g.rotate(-0.25);
  ring(0, 0, 8, '#3f2a2a', 5, 0, 4.55);
  ring(0, 0, 8, '#ffd17f', 2.5, 0, 4.55);
  poly('#fff1bd', -7, 0, -1, -4, -1, 3);
  g.restore();
  g.restore();
}
function vxBeam(f, age, duration) {
  const l = Math.max(0.8, f.r * S),
    u = vxClamp(age / duration),
    fade = 1 - vxSmooth((age - 0.07) / (duration - 0.07)),
    hot = 1 - vxSmooth(age / 0.24);
  if (f.effect === 'Vault') {
    g.save();
    g.rotate(f.angle || 0);
    g.globalAlpha *= fade;
    for (let i = 0; i < 6; i++) {
      const x = (l * i) / 5,
        y = (i % 2 ? 1 : -1) * 10;
      artEllipse(x - age * 9, y, 8 + u * 7, 4 + u * 2, '#d7c79866');
      line(x - 13, y, x + 8, y, '#b4f7d8', 1.5 + hot);
    }
    for (let i = 0; i < 3; i++) {
      const y = (i - 1) * 9;
      poly('#eaffd7a8', l * 0.1, y, l * 0.72, y - 2, l * 0.96, y, l * 0.72, y + 2);
    }
    g.restore();
    return;
  }
  g.translate(0, -10);
  g.rotate(f.angle || 0);
  if (f.effect === 'Lightning') return vxLightning(l, age, duration, '#90dcff');
  if (f.effect === 'Hook') return vxHook(l, age, duration);
  if (f.effect === 'Ricochet') {
    g.save();
    g.globalAlpha *= fade;
    line(0, 0, l, 0, '#a5864d', 5 * hot + 1);
    line(0, 0, l, 0, '#f9e3a9', 2.2);
    poly('#fff1bd', l - 12, -4, l + 4, 0, l - 12, 4);
    vxSpark(l, 0, 6, '#ffe7a4');
    g.restore();
    return;
  }
  const fire = f.color === '#ff9966',
    ice = f.color === '#94e6ff',
    sun = ['#64ffd7', '#a3eaff', '#eea5ff'].includes(f.color);
  if (fire) {
    // Fireball is a hitscan rune in this build. Draw a bright, immediate
    // launch/impact and short-lived travelling flame streak; never defer damage.
    const head = l,
      tail = Math.max(0, l - l * (0.35 + 0.65 * hot)),
      w = 5 + hot * 7;
    g.save();
    g.globalAlpha *= fade;
    poly('#d840249a', 0, 0, l * 0.28, -w * 0.65, head, -w, head + 5, 0, head, w, l * 0.28, w * 0.65);
    poly('#ff953b', tail, 0, head - 12, -w * 0.51, head + 4, 0, head - 12, w * 0.51);
    line(tail, 0, head, 0, '#fff2a8', 2.3 * hot + 1);
    vxStamp(vxFlameStamp(), head - 10, 0, 13 + hot * 8, -Math.PI / 2, fade, 1.25);
    vxGlow(head, 0, 24, '#ff8627', 0.8);
    vxSpark(head, 0, 9, '#fff3b1', age);
    for (let i = 0; i < 6; i++) {
      const q = vxHash(i + f.x) * l,
        yy = Math.sin(i * 2.1 - age * 14) * w * 0.8;
      vxSpark(q, yy, 2 + vxHash(i) * 2, '#ffe3a2', 0.7);
    }
    g.restore();
    return;
  }
  const pal = ice ? vxColors.ice : f.color === '#eea5ff' ? vxColors.arcane : vxColors.sun;
  const w = (sun ? 13 : 7) * (hot * 0.76 + 0.24),
    wave = age * 42;
  const pts = [],
    inner = [];
  for (let j = 0; j <= 12; j++) {
    const x = (l * j) / 12,
      y = Math.sin(j * 0.9 - wave) * w * 0.19 * Math.sin((Math.PI * j) / 12);
    pts.push([x, y]);
    inner.push([x, -y * 0.64]);
  }
  g.save();
  g.globalAlpha *= fade;
  // Continuous core and two braided, flowing energy ribbons. Draw at the
  // exact collision-clipped beam extent, with a bright muzzle and terminal flare.
  poly(
    pal[0] + '81',
    0,
    -w * 0.57,
    l * 0.19,
    -w,
    l * 0.76,
    -w * 1.03,
    l,
    0,
    l * 0.76,
    w * 1.03,
    l * 0.19,
    w,
    0,
    w * 0.57,
  );
  vxStrokePath(pts, pal[1], w * 1.15);
  vxStrokePath(inner, pal[2], w * 0.45);
  line(0, 0, l, 0, pal[3], Math.max(1, w * 0.26));
  line(0, 0, l, 0, '#ffffff', Math.max(0.7, w * 0.12));
  for (let j = 0; j < 7; j++) {
    const q = ((j / 7 + u * 0.78) % 1) * l,
      yy = Math.sin(j * 2.4 + age * 19) * w;
    line(Math.max(0, q - 9), yy * 0.48, q, yy, pal[2], 1.3);
    vxSpark(q, yy, 2.4, pal[4], 0.9);
  }
  vxGlow(0, 0, 24, pal[1], 0.75);
  vxGlow(l, 0, 24, pal[1], 0.8);
  vxSpark(0, 0, 9, pal[4], u * 2);
  vxSpark(l, 0, 11, pal[4], u * 2);
  if (ice)
    for (let i = 0; i < 4; i++) vxShard(l * (0.35 + i * 0.19), Math.sin(i + u * 5) * w, 8, 2.5, 0, fade);
  g.restore();
}
function vxNumber(f, age) {
  // In a crowd only the numbers on you and on your target stay loud.
  const busy = vxLoud > 7,
    mine =
      !busy ||
      typeof p === 'undefined' ||
      !p ||
      Math.hypot(f.x - p.x, f.y - p.y) < 0.7 ||
      (vxPrey && Math.hypot(f.x - vxPrey.x, f.y - vxPrey.y) < 0.9);
  if (f.mute || f.text === 'HUNTED') return;
  const text = f.sum ? '−' + f.sum : String(f.text),
    dmg = /^[−-]\d/.test(text),
    n = dmg ? +text.slice(1) : 0,
    dur = dmg ? (f.combo ? 1.05 : 0.8) : Math.max(0.8, f.life),
    u = age / dur;
  if (!(u >= 0 && u < 1)) return;
  const pop = 1 + 0.9 * Math.exp(-age * 17) - 0.35 * Math.exp(-age * 38),
    side = dmg ? [21, -21, 33, -33, 27][f.slot | 0] + (vxHash(f.end * 7 + f.x) - 0.5) * 5 : 0,
    wide = f.combo && mine ? 1.6 : 1,
    size =
      (dmg ? vxClamp(n / 90) * 9 + 12 : text[0] === '+' ? 13 : 12) *
      pop *
      (mine ? 1 : 0.68) *
      (f.plated ? 0.72 : 1) *
      (f.combo && mine ? 1.3 : 1);
  g.save();
  g.globalAlpha *= (1 - vxSmooth((u - 0.6) / 0.4)) * (mine ? 1 : 0.55);
  popping(
    dmg ? text.slice(1) : text,
    side * wide,
    dmg ? (f.combo ? -10 : -20) - (f.row | 0) * 11 - vxEase(u) * 18 : 20 + (f.row | 0) * 13 + vxEase(u) * 5,
    f.plated
      ? '#c3cad6'
      : dmg && f.combo && mine
        ? '#ffc23d'
        : dmg && f.color === '#ffdda3'
          ? '#fff3d2'
          : f.color,
    Math.round(size * 2) / 2,
  );
  g.restore();
}
function vxHit(f, age, duration) {
  const u = vxClamp(age / duration),
    healing = String(f.text).startsWith('+'),
    damage = /^[−-]\d/.test(String(f.text)),
    fade = 1 - vxSmooth((u - 0.52) / 0.48);
  if (damage && age < 0.15) {
    const p = 1 - age / 0.15;
    vxGlow(0, -12, 16, '#ffc275', p * 0.45);
    vxSpark(4, -11, 6 * p, '#fff5c3', 0.35);
    for (let i = 0; i < 3; i++) {
      let a = i * VX_GOLDEN;
      line(
        Math.cos(a) * 8,
        -12 + Math.sin(a) * 8,
        Math.cos(a) * (10 + age * 35),
        -12 + Math.sin(a) * (10 + age * 35),
        '#ffc994',
        1.2 * p,
      );
    }
  }
  g.save();
  g.globalAlpha *= fade;
  const size = healing
    ? 13
    : Math.round((13 + 3.5 * Math.sin(Math.PI * Math.min(1, u * 2))) * (f.plated ? 0.72 : 1));
  if (f.plated && age < 0.2) vxSpark(0, -14, 15 * (1 - age / 0.2), '#fffbe8');
  if (!f.mute)
    label(
      f.sum ? '−' + f.sum : f.text,
      7 + [0, -24, 24, -13, 15][f.slot | 0],
      -32 - u * 29,
      f.plated ? '#c3cad6' : f.color,
      size,
    );
  g.restore();
}
function vxProgress(f, age, dur) {
  const u = age / dur,
    fade = Math.min(1, (1 - u) * 2.5),
    r = 12 + 26 * vxSmooth(u);
  g.save();
  g.globalAlpha *= fade;
  // A solar seal unfolds, then golden rays rise away from the character.
  artGlow(0, -4, 30 + u * 12, f.color, 0.25 * fade);
  ring(0, 0, r, f.color, 1.4);
  ring(0, 0, r * 0.78, '#fff0c1', 0.9);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + u * 0.44,
      x = Math.cos(a),
      y = Math.sin(a);
    line(x * r, y * r, x * (r + 5), y * (r + 5), f.color, 1.6);
    spark(x * (10 + 20 * u), y * 11 - 8 - u * 42, 1.8 + 1.6 * Math.sin(Math.PI * u), '#fff4c9');
  }
  if (f.text) label(f.text, 0, -55 - u * 19, f.color, 11);
  g.restore();
}
function vxType(f) {
  if (f.type === 'progress') return 'progress';
  if (f.type === 'beam' || f.type === 'arc' || f.type === 'wave' || f.type === 'hit') return f.type;
  if (
    f.effect === 'Meteor' ||
    f.effect === 'Embers' ||
    f.effect === 'Power Shot' ||
    ((f.color === '#ff9966' || f.color === '#ff965c') && f.r >= 1)
  )
    return 'fire';
  if (f.color === '#ffdf84') return 'flare';
  if (f.effect === 'Frost' || f.effect === 'Frost Nova' || (f.effect === 'Blink' && f.color === '#8be2ff'))
    return 'frost';
  if (['Sunder', 'Disintegrate', 'Rupture'].includes(f.effect)) return 'crack';
  if (f.effect === 'Shield Bash') return 'bash';
  if (f.effect === 'Cleanse' || f.color === '#79ffc5' || f.color === '#7fffc1') return 'heal';
  return 'pulse';
}
function vxDuration(f, type = vxType(f)) {
  // Cosmetic fade only. Hit/damage/field/ward status in s is never extended.
  const duration =
    {
      fire: f.effect === 'Meteor' ? 1.0 : f.effect === 'Embers' ? 0.65 : 0.82,
      flare: 0.35,
      frost: 0.68,
      arc: 0.41,
      wave: 0.46,
      beam: 0.4,
      pulse: 0.48,
      heal: 0.68,
      crack: 0.62,
      bash: 0.4,
      hit: fxOn() ? 0.8 : 0,
    }[type] || f.life;
  return Math.max(f.life, duration, (f.effect && asc()?.duration(f)) || 0);
}
function vxRender(f, t) {
  if (f.effect && asc()?.render(f, t)) return;
  const age = Math.max(0, t - (f.end - f.life)),
    type = vxType(f),
    dur = vxDuration(f, type);
  if (!Number.isFinite(age) || age >= dur) return;
  if (type === 'progress') return vxProgress(f, age, dur);
  if (type === 'beam') return vxBeam(f, age, dur);
  if (type === 'hit') return vxHit(f, age, dur);
  if (type === 'arc' || type === 'bash') return vxSlash(f, age, dur);
  if (type === 'wave') return vxWave(f, age, dur);
  if (type === 'fire' || type === 'flare') return vxImpactFire(f, age, dur, type === 'flare');
  if (type === 'frost') return vxFrost(f, age, dur);
  if (type === 'heal') return vxMend(f, age, dur);
  if (type === 'crack') return vxCrack(f, age, dur);
  const kind =
    f.effect === 'Aegis'
      ? 'ice'
      : f.effect === 'Veil'
        ? 'heal'
        : f.effect === 'War Cry'
          ? 'steel'
          : /^#(7[0-9a-f]|6[0-9a-f])ff/i.test(f.color)
            ? 'heal'
            : f.color === '#ffc061' || f.color === '#ffe099'
              ? 'steel'
              : f.color === '#53cfff'
                ? 'sun'
                : 'arcane';
  vxRunePulse(f, age, dur, kind);
}
const vxEvents = new Map();
let vxLoud = 0,
  vxPrey = null;
let vxLastTime = -Infinity,
  vxLife = '',
  vxLastMode = '';
// Many hits on one body: spread the numbers, and add quick ones together.
const vxCombo = new Set(['FLARE', 'CRIPPLE', 'TAILWIND']);
function vxTally(e, t) {
  const n = +(/^[−-](\d+)/.exec(String(e.text)) || [])[1];
  let live = 0,
    lead = null;
  if (e.plated || !n) {
    for (const o of vxEvents.values())
      if (
        o.type === 'hit' &&
        o.row !== undefined &&
        Math.hypot(o.x - e.x, o.y - e.y) < 0.7 &&
        t - (o.end - o.life) < 0.7
      )
        live++;
    e.row = live % 4;
    return;
  }
  for (const o of vxEvents.values())
    if (o.type === 'hit' && o.sum && Math.hypot(o.x - e.x, o.y - e.y) < 0.7 && t - (o.end - o.life) < 0.7) {
      live++;
      if (t - (o.end - o.life) < 0.24) lead = o;
    }
  if (lead && live > 1) {
    lead.sum += n;
    e.mute = true;
    return;
  }
  e.sum = n;
  e.slot = live % 5;
  // The number of a combo hit lands big and stays a little longer.
  for (const o of vxEvents.values())
    if (
      o.type === 'hit' &&
      vxCombo.has(o.text) &&
      Math.hypot(o.x - e.x, o.y - e.y) < 0.7 &&
      Math.abs(o.end - o.life - (e.end - e.life)) < 0.05
    )
      e.combo = 1;
}
function vxCollect(s, p, visible) {
  const t = s.time,
    life = [p.id, p.born, p.life, p.z].join(':'),
    mode = String(s.duel) + '/' + String(s.party?.mode);
  if (t < vxLastTime - 0.04 || t - vxLastTime > 1.5 || life !== vxLife || mode !== vxLastMode)
    vxEvents.clear();
  vxLastTime = t;
  vxLife = life;
  vxLastMode = mode;
  // Existing s.fx can be recreated by LAN interpolation. A stable event key
  // avoids restarting a visual every snapshot. Expire and cap the local tail.
  for (const [key, f] of vxEvents)
    if (t >= f.end - f.life + vxDuration(f) || (f.z !== p.z && !aloft(f, p))) vxEvents.delete(key);
  for (const f of s.fx) {
    if (
      (f.z !== p.z && !aloft(f, p)) ||
      !Number.isFinite(f.end) ||
      !Number.isFinite(f.life) ||
      f.life <= 0 ||
      !visible((f.x - f.z) * S, (f.y - f.z) * S, Math.max(95, f.r * S + 50))
    )
      continue;
    const key = [
      f.type,
      f.effect,
      f.text,
      f.color,
      f.x.toFixed(5),
      f.y.toFixed(5),
      f.z,
      f.end.toFixed(5),
      f.r,
      f.angle,
      f.full,
      f.inward,
    ].join('|');
    if (!vxEvents.has(key)) {
      if (vxEvents.size >= 144) vxEvents.delete(vxEvents.keys().next().value);
      const e = { ...f };
      if (f.type === 'hit') vxTally(e, t);
      vxEvents.set(key, e);
    }
  }
  vxLoud = 0;
  for (const f of vxEvents.values()) if (f.type === 'hit' && !f.mute) vxLoud++;
  vxPrey = (p.focus != null && s.players?.find(a => a.id === p.focus)) || null;
  return vxEvents.values();
}
function vxField(o, t) {
  if (asc()?.field(o, t)) return;
  const r = o.r * S,
    color = o.type === 'Snare' ? '#65ffac' : o.type === 'Sunder' ? '#ffd55a' : '#ff9e49';
  const waiting = t < o.start,
    meteor = o.type === 'Meteor',
    trap = o.type === 'Snare';
  if (waiting) {
    if (o.type === 'Embers' && o.start - t > 0.36) return; // still waiting for the meteor above it
    const duration = meteor ? 0.9 : o.type === 'Embers' ? 0.35 : trap ? 0.45 : 0.55,
      q = vxClamp((o.start - t) / duration),
      u = 1 - q;
    // Actual warning boundary, never outside the radius.
    dot(0, 0, r, meteor ? '#f56c2535' : color + '35');
    ring(0, 0, r, '#3c2734', 4);
    ring(0, 0, r, color, 2);
    ring(0, 0, r - 3, '#fff0bd', 1.6, -Math.PI / 2, -Math.PI / 2 + VX_TAU * u);
    // Eight arrows in one go: one shape instead of eight.
    g.fillStyle = color;
    g.beginPath();
    for (let j = 0; j < 8; j++) {
      const a = (j * VX_TAU) / 8 + u * 0.25,
        k = Math.cos(a),
        n = Math.sin(a),
        e = r - 10;
      g.moveTo(e * k + 3 * n, e * n - 3 * k);
      g.lineTo((r - 3) * k, (r - 3) * n);
      g.lineTo(e * k - 3 * n, e * n + 3 * k);
      g.closePath();
    }
    g.fill();
    if (meteor) {
      // Descending stylized rock, orange/white flared wake, ellipse shadow.
      const height = 125 * Math.pow(q, 1.3),
        x = -height * 0.43,
        y = -height - 11,
        rock = 11 + 4 * u;
      artEllipse(0, 2, Math.max(3, rock * (0.55 + u)), Math.max(2, rock * 0.42), '#40232d88');
      vxGlow(x, y, rock * 2.8, '#ff6823', 0.75);
      for (let j = 0; j < 4; j++)
        vxStamp(
          vxFlameStamp(),
          x - height * 0.08 - j * 6,
          y - j * 13 - 6,
          rock * (1.15 - j * 0.14),
          -0.41 + j * 0.04,
          0.82,
          1.55,
        );
      g.save();
      g.translate(x, y);
      g.rotate(-0.5 + u * 0.7);
      poly(
        '#4d2633',
        -rock,
        -rock * 0.54,
        -rock * 0.15,
        -rock,
        rock * 0.82,
        -rock * 0.7,
        rock,
        rock * 0.35,
        rock * 0.2,
        rock,
        -rock * 0.8,
        rock * 0.67,
      );
      poly(
        '#97543d',
        -rock * 0.8,
        -rock * 0.46,
        -rock * 0.15,
        -rock * 0.8,
        rock * 0.61,
        -rock * 0.53,
        rock * 0.75,
        rock * 0.28,
        rock * 0.19,
        rock * 0.72,
        -rock * 0.6,
        rock * 0.48,
      );
      poly(
        '#f28742',
        -rock * 0.15,
        -rock * 0.8,
        rock * 0.61,
        -rock * 0.53,
        rock * 0.12,
        -rock * 0.13,
        -rock * 0.37,
        -rock * 0.08,
      );
      line(-rock * 0.2, -rock * 0.7, rock * 0.12, -rock * 0.13, '#fff0a0', 2);
      line(rock * 0.12, -rock * 0.13, rock * 0.72, rock * 0.26, '#ffbe63', 1.6);
      g.restore();
      for (let i = 0; i < 7; i++) {
        const a = height * 0.4 + i * 7,
          dx = x - a * 0.38,
          dy = y - a;
        if (height > 5) vxSpark(dx, dy, 1.7 + vxHash(i) * 1.7, '#ffd67b', 0.3);
      }
    } else if (trap) {
      vxRunePulse({ r: o.r, color, effect: 'Veil' }, u * 0.3, 0.52, 'heal');
    } else if (o.type === 'Sunder') vxCrack({ r: o.r, color, effect: 'Sunder', x: o.x }, u * 0.11, 0.62);
    else
      for (let j = 0; j < 5; j++) {
        const a = j * VX_GOLDEN;
        vxGlow(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, 12, '#ff7b32', 0.4);
      }
    label(o.type, 0, -r - 6, color, 10);
    return;
  }
  // Embers is a genuinely damaging field, so its boundary stays visible until
  // the authoritative field disappears. Snare stays quiet and readable.
  dot(0, 0, r, color + '26');
  ring(0, 0, r, color + 'd0', 1.5);
  if (trap) {
    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate((i * VX_TAU) / 6 + t * 0.35);
      poly('#264936', r - 10, -4, r - 2, 0, r - 10, 4);
      poly('#87f1b1', r - 9, -2, r - 2, 0, r - 9, 2);
      g.restore();
    }
    ring(0, 0, r * 0.56, '#9bffc9', 1.1);
  } else if (o.type === 'Embers') {
    for (let i = 0; i < 8; i++) {
      const a = i * VX_GOLDEN,
        rr = r * (0.32 + 0.34 * vxHash(i + 4)),
        x = Math.cos(a) * rr,
        y = Math.sin(a) * rr;
      vxStamp(vxFlameStamp(), x, y - 6, 8 + Math.sin(t * 7 + i) * 2.4, Math.sin(t * 4 + i) * 0.15, 0.84, 1.2);
      if (i % 2 === 0) vxSpark(x + Math.sin(t * 3 + i) * 4, y - ((t * 15 + i * 8) % 25), 1.8, '#ffecac');
    }
  }
}
function vxShot(a, t) {
  g.translate(0, -12);
  g.rotate(a.angle);
  const wobble = Math.sin(t * 26 + a.id) * 1.6;
  const frost = a.frost || a.spell === 'Frostbolt',
    venom = a.spell === 'Venom',
    spear = a.spell === 'Spear Throw',
    power = a.spell === 'Power Shot';
  if (
    power ||
    spear ||
    venom ||
    a.pierced ||
    a.spell === 'Ricochet' ||
    a.spell === 'Vault' ||
    a.spell === 'Thousand Dawns' ||
    a.color === C.classes[2].color
  ) {
    const col = power ? '#ffdf89' : spear ? '#ffcd83' : venom ? '#bcff61' : '#fff3cc',
      length = power ? 42 : spear ? 32 : a.pierced ? 31 : 24,
      w = power ? 6 : spear ? 5 : 3.4;
    poly(col + '38', -length * 1.6, 0, -8, -w * 1.6, 8, 0, -8, w * 1.6);
    line(-length, 0, 0, 0, '#292632', w + 1.6);
    line(-length, 0, 0, 0, spear ? '#cd9458' : col, w * 0.56);
    if (!spear && !venom)
      for (const d of [-1, 1]) {
        poly('#7a4a1c', -length - 3, d * 5.4, -length + 11, d * 0.6, -length + 1, d * 0.6);
        poly('#fffbea', -length - 1, d * 4.4, -length + 9, d * 0.9, -length + 2, d * 0.9);
      }
    poly('#3e4845', -length, -3.7, -length + 7, 0, -length, 3.7, -length + 12, 0);
    poly(col, -length, -2.5, -length + 7, 0, -length, 2.5, -length + 11, 0);
    poly('#4a3638', -4, -w, 11, 0, -4, w, 0, 0);
    poly('#fff9dc', -3, -w * 0.65, 10, 0, -3, w * 0.65, 0, 0);
    if (a.keen) {
      line(-length * 1.9, 0, -6, 0, '#fffbd0', 1.8);
      vxSpark(4, 0, 6, '#f4ffd8');
    }
    vxGlow(4, 0, 11, spear || venom ? col : '#f0bd5a', 0.44);
    vxSpark(5, 0, 2.8, col);
    if (power) {
      line(-58, 0, -8, 0, '#fff0ab', 2.4);
      vxGlow(3, 0, 18, '#ffb74e', 0.65);
      vxSpark(8, 0, 6, '#fff8df');
    }
    if (venom) {
      for (let j = 0; j < 3; j++) dot(-15 - j * 7, Math.sin(t * 15 + j) * 3, 1.8, '#d9ff92');
    }
    return;
  }
  if (frost) {
    poly('#4abaff65', -29, 0, -10, -6, 9, 0, -10, 6);
    vxGlow(0, 0, 14, '#5bcaff', 0.62);
    vxShard(0, 0, 16, 5.4, 0);
    vxSpark(4, 0, 4, '#eaffff');
    return;
  }
  const hue = a.color === '#ffcf68' ? '#ffbc4c' : '#53cfff';
  // Shimmering comet: tapering tail, rotating highlights and a sharply defined core.
  poly('#245bb66d', -34, wobble * 0.5, -12, -6, 4, -5, 9, 0, 4, 5, -12, 6);
  poly(hue + 'c1', -27, -wobble, -10, -3, 6, 0, -10, 3);
  vxGlow(0, 0, 14, hue, 0.7);
  dot(0, 0, 5, '#2674c6');
  dot(1, -0.8, 4.3, hue);
  dot(2, -1, 2.6, '#e9ffff');
  vxSpark(2, 0, 4.7, '#ffffff', t * 2);
  for (let j = 0; j < 3; j++) vxSpark(-12 - j * 6, Math.sin(t * 23 + j * 2) * 4, 1.35, hue, j);
}
// Draw only for an existing ward or movement buff. No added gameplay state.
function vxWard(t, r, kind) {
  const pal = kind === 'guard' ? vxColors.steel : vxColors.ice;
  g.save();
  g.globalAlpha *= 0.64;
  artEllipse(0, -9, r, r * 0.79, pal[1] + '25');
  for (let i = 0; i < 3; i++) {
    const a = (i * VX_TAU) / 3 + t * 0.9;
    ring(0, -9, r, pal[0], 4, a, a + 1.45);
    ring(0, -9, r, pal[2], 2, a, a + 1.45);
    ring(0, -9, r - 2, pal[4], 0.7, a + 0.25, a + 1.24);
    vxSpark(Math.cos(a) * r, -9 + Math.sin(a) * r, 2.2, pal[3], a);
  }
  g.restore();
}
function vxDash(a, t, col) {
  g.save();
  g.rotate(a.rush ?? a.angle);
  for (let i = 0; i < 3; i++) {
    const y = (i - 1) * 11,
      l = 20 + Math.sin(t * 22 + i) * 6;
    poly(col + '49', -l - 10, y, -5, y - 3, 4, y, -5, y + 3);
    line(-l, y, -7, y, col + 'b0', 1.7);
  }
  for (let i = 0; i < 4; i++) {
    const x = -9 - ((t * 42 + i * 13) % 26),
      y = (i % 2 ? 1 : -1) * (8 + vxHash(i + 1) * 6);
    vxStamp(vxCloudStamp(true), x, y, 3.5 + vxHash(i) * 3, i, 0.28);
  }
  g.restore();
}
// Same aim coordinates/endpoint/radii used by the existing controls.
function vxAimLane(x, y, ex, ey, col, t, width = 1.5, filled = false) {
  const l = Math.hypot(ex - x, ey - y);
  if (l < 1) return;
  const dx = (ex - x) / l,
    dy = (ey - y) / l;
  if (filled) line(x, y, ex, ey, col + '28', S * 1.1);
  line(x, y, ex, ey, '#271d2d75', width + 2.6);
  line(x, y, ex, ey, col + 'bb', width);
  g.save();
  g.globalAlpha *= 0.8;
  g.setLineDash([6, 9]);
  g.lineDashOffset = -t * 35;
  line(x, y, ex, ey, '#fff8dd', Math.max(0.8, width * 0.68));
  g.restore();
  for (let i = 1; i <= Math.min(6, Math.floor(l / 34)); i++) {
    const q = (i / (Math.min(6, Math.floor(l / 34)) + 1)) * l,
      x0 = x + q * dx,
      y0 = y + q * dy;
    poly(
      col + 'b7',
      x0 - dx * 5 - dy * 3,
      y0 - dy * 5 + dx * 3,
      x0 + dx * 3,
      y0 + dy * 3,
      x0 - dx * 5 + dy * 3,
      y0 - dy * 5 - dx * 3,
    );
  }
}
function vxAimTarget(x, y, r, col, t) {
  const radius = Math.max(5, r);
  dot(x, y, radius, col + '24');
  ring(x, y, radius, '#231c2d99', 3.6);
  ring(x, y, radius, col, 1.65);
  for (let j = 0; j < 4; j++) {
    const a = (j * Math.PI) / 2 + t * 0.9;
    ring(x, y, radius - 2.5, '#fff8df', 1.45, a, a + 0.54);
    const dx = Math.cos(a),
      dy = Math.sin(a);
    line(
      x + dx * (radius + 2),
      y + dy * (radius + 2),
      x + dx * (radius - 5),
      y + dy * (radius - 5),
      col,
      1.65,
    );
  }
  line(x - 4, y, x + 4, y, '#fff8df', 1);
  line(x, y - 4, x, y + 4, '#fff8df', 1);
  dot(x, y, 1.5, col);
}

// All stair treads stay inside the real 1.5,1.5 floor-switch footprint.
function ladder(x, y, up) {
  at(x + 14, y + 13, () => {
    const down = !up;
    artEllipse(2, 5, 21, 19, '#10172270');
    const arrows = () => {
      if (up) poly('#fff1bd', -5, -21, 0, -26, 5, -21);
      if (down) poly('#a3ffe2', -5, 21, 0, 26, 5, 21);
    };
    if (cityPic(up ? 'stairsup' : 'stairs', -20, -20, 40)) return arrows();
    rect(-18, -16, 36, 32, '#332727');
    rect(-17, -15, 34, 30, '#9b7952');
    rect(
      -14,
      -12,
      28,
      24,
      artGradient(0, -12, 0, 12, [
        [0, '#101e24'],
        [1, '#30211b'],
      ]),
    );
    // Recessed stairs, with tread nosings/thickness and side stringers.
    for (let i = 0; i < 5; i++) {
      const yy = -11 + i * 4.5,
        ww = up ? 18 + i * 0.9 : 23 - i * 0.9;
      rect(
        -ww / 2,
        yy,
        ww,
        3.8,
        artGradient(0, yy, 0, yy + 4, [
          [0, '#cc9e66'],
          [1, '#6b472f'],
        ]),
      );
      rect(-ww / 2, yy, ww, 1, '#efca86');
    }
    bevelPoly('#755030', '#332820', 1, -15, -13, -10, -11, -10, 12, -15, 15);
    bevelPoly('#9c7044', '#332820', 1, 10, -11, 15, -13, 15, 15, 10, 12);
    rect(-17, 13, 34, 2, '#e1ba7a');
    rect(-17, -15, 34, 2, '#e6bf84');
    if (up) poly('#fff1bd', -5, -21, 0, -26, 5, -21);
    if (down) poly('#a3ffe2', -5, 21, 0, 26, 5, 21);
  });
}
// A banner is drawn in the same sheared facade coordinate system as the stone.
function banner(x, y, color) {
  at(x, y, () => {
    rect(-9, -2, 18, 2, '#37261f');
    rect(-10, -3, 20, 2, '#ddba79');
    dot(-10, -2, 1.5, '#f7d79d');
    dot(10, -2, 1.5, '#f7d79d');
    bevelPoly('#21303aa0', null, 0, -8, 0, 8, 0, 10, 18, 1, 16, -7, 22);
    bevelPoly(
      artGradient(-7, 0, 8, 11, [
        [0, '#314055'],
        [0.22, color],
        [0.57, color],
        [1, '#1c344b'],
      ]),
      '#29313a',
      0.6,
      -7,
      0,
      7,
      0,
      7,
      20,
      0,
      16,
      -7,
      20,
    );
    line(-6, 1, -6, 18, '#d6a86b', 0.8);
    line(6, 1, 6, 18, '#d6a86b', 0.8);
    poly('#d4a357', 0, 2, 1.5, 7, 5, 10, 1.5, 12, 0, 15, -1.5, 12, -5, 10, -1.5, 7);
    dot(0, 9, 1.5, '#fff0c1');
  });
}
function portalPath(x0, x1, door) {
  const top = door ? -29 : -26,
    bottom = door ? 0 : -6,
    arch = door ? 6 : 5;
  g.moveTo(x0, bottom);
  g.lineTo(x0, top + arch);
  g.quadraticCurveTo(x0, top, x0 + arch, top);
  g.lineTo(x1 - arch, top);
  g.quadraticCurveTo(x1, top, x1, top + arch);
  g.lineTo(x1, bottom);
  g.closePath();
}
function portalFrame(x0, x1, door, a) {
  const top = door ? -29 : -26,
    bottom = door ? 0 : -6;
  // Recessed reveals along the outside of the aperture. The center stays genuinely
  // transparent. Keystone, jambs and sills indicate thickness rather than a panel.
  const frame = (col, width, dx, dy) => {
    g.beginPath();
    g.moveTo(x0 - 1 + dx, bottom);
    g.lineTo(x0 - 1 + dx, top + 6 + dy);
    g.quadraticCurveTo(x0 - 1 + dx, top - 1 + dy, x0 + 6 + dx, top - 1 + dy);
    g.lineTo(x1 - 6 + dx, top - 1 + dy);
    g.quadraticCurveTo(x1 + 1 + dx, top - 1 + dy, x1 + 1 + dx, top + 6 + dy);
    g.lineTo(x1 + 1 + dx, bottom);
    g.strokeStyle = col;
    g.lineWidth = width;
    g.stroke();
  };
  frame(a.dark, 5.5, 0, 0);
  frame(a.shade, 3.8, 0, 0);
  frame(a.trim, 1.8, 0, -0.6);
  line(x0 - 2, top + 8, x0 - 2, bottom, a.trim, 1);
  for (const x of [x0 - 3, x1 + 1])
    for (let y = top + 10; y < bottom - 1; y += 5) line(x, y, x + 2, y, a.dark + '96', 0.6);
  bevelPoly(
    a.trim,
    a.shade,
    0.65,
    (x0 + x1) / 2 - 3,
    top - 3,
    (x0 + x1) / 2 + 3,
    top - 3,
    (x0 + x1) / 2 + 2,
    top + 1,
    (x0 + x1) / 2 - 2,
    top + 1,
  );
  if (!door) {
    rect(x0 - 3, bottom, x1 - x0 + 6, 3, a.dark);
    rect(x0 - 3, bottom, x1 - x0 + 6, 1, a.trim);
    // Shallow hollow border, low sill still permits existing line of sight.
    rect(x0 - 2, bottom + 1, x1 - x0 + 4, 1, a.wall);
  } else {
    rect(x0 - 1, -1, x1 - x0 + 2, 1, a.trim); // flush threshold
  }
}
function plaster(w, h, a, side = false) {
  rect(0, -h, w, h, side ? a.shade : a.wall);
  // Hand-laid masonry courses. No texture applied as a horizontal wall decal.
  for (let y = -h; y < 0; y += 9)
    for (let x = -(Math.floor((y + h) / 9) % 2) * 11; x < w; x += 23) {
      const u = Math.max(0, x),
        v = Math.min(w, x + 23),
        hh = Math.min(9, -y);
      if (v <= u) continue;
      rect(u + 1, y + 1, v - u - 1, hh - 1, side ? '#24384424' : rand() < 0.55 ? '#fff5cf16' : '#59422b1a');
      line(u, y + hh - 0.8, v, y + hh - 0.8, a.dark + '70', 0.75);
      line(u + 1, y + 1, v - 1, y + 1, a.trim + '66', 0.55);
    }
  rect(
    0,
    -h,
    w,
    h,
    artGradient(0, -h, w, 0, [
      [0, '#ffe8b315'],
      [0.7, '#00000000'],
      [1, '#24344426'],
    ]),
  );
}
function wall(house, w, h, z) {
  const a = styleOf(house),
    d = 32;
  // Right face is a solid, shaded vertical wall rendered in the same fixed
  // oblique projection. Recessed masonry and structural buttresses distinguish it.
  g.save();
  g.beginPath();
  g.moveTo(w, h);
  g.lineTo(w, 0);
  g.lineTo(w - d, -d);
  g.lineTo(w - d, h - d);
  g.closePath();
  g.clip();
  g.translate(w, 0);
  g.transform(1, 1, 0, 1, 0, 0);
  rect(-32, 0, 32, h, a.shade);
  // Masonry courses and staggered mortar joints, instead of diagonal stripes.
  for (let y = 0; y < h; y += 13) {
    for (const [u, v] of [
      [-32, -17 - ((y / 13) % 2) * 6],
      [-17 - ((y / 13) % 2) * 6, 0],
    ]) {
      rect(u + 1, y + 1, v - u - 1, 12, rand() < 0.52 ? '#132c3b20' : '#f1d2a218');
      line(u + 1, y + 1, v - 1, y + 1, a.trim + '43', 0.65);
      line(u, y, v, y, a.dark + '90', 0.7);
      line(u, y, u, y + 13, a.dark + '75', 0.7);
    }
  }
  rect(
    -10,
    0,
    10,
    h,
    artGradient(-10, 0, 0, 0, [
      [0, '#00000000'],
      [1, '#23334238'],
    ]),
  );
  rect(-32, 0, 4, h, a.dark);
  rect(-31, 0, 1, h, a.trim + '99');
  rect(-3, 0, 3, h, a.dark);
  g.restore();
  g.save();
  g.translate(0, h);
  g.transform(1, 0, 1, 1, 0, 0);
  const openings =
    z === 0
      ? [
          [32, 64, false],
          [w / 2 - 16, w / 2 + 16, true],
          [w - 64, w - 32, false],
        ]
      : [];
  g.save();
  g.beginPath();
  g.rect(0, -32, w, 32);
  for (const [x0, x1, d] of openings) portalPath(x0, x1, d);
  g.clip('evenodd');
  plaster(w, 32, a);
  // Architectural profiles share the real opening geometry; ornament is always on
  // solid parts of the facade. Upper rooms remain solid like original simulation.
  const posts = [1, w - 8, w / 2 - 28, w / 2 + 21];
  for (const x of posts) {
    rect(x, -32, 7, 32, a.dark);
    rect(x + 1, -30, 5, 27, a.shade);
    rect(x + 1, -30, 1, 27, a.trim + 'bd');
    rect(x, -4, 7, 4, a.dark);
  }
  if (a.kind === 'trade' || a.kind === 'loft' || a.kind === 'lodge') {
    rect(0, -32, w, 5, a.dark);
    rect(0, -32, w, 2, a.wall);
    for (let x = 0; x < w; x += 12) {
      rect(x, -30, 6, 3, a.cloth);
      rect(x, -30, 6, 1, a.trim + '9e');
    }
  } else if (a.kind === 'hall' || a.kind === 'bastion' || a.kind === 'tower' || a.kind === 'bell') {
    rect(0, -32, w, 5, a.dark);
    rect(0, -31, w, 3, a.trim);
    for (let x = 0; x < w; x += 14) rect(x + 2, -30, 5, 3, a.shade);
  } else {
    rect(0, -32, w, 4, a.dark);
    rect(0, -32, w, 1, a.trim);
  }
  rect(0, -28, w, 3, '#2735403b');
  rect(0, -3, w, 3, a.dark);
  rect(0, -3, w, 1, a.wall);
  g.restore();
  for (const [x0, x1, d] of openings) portalFrame(x0, x1, d, a);
  if (z > 0) {
    // Decorative closed upper windows (explicitly not street-level shot-throughs).
    for (const x of [48, w / 2, w - 48]) {
      rect(x - 12, -25, 24, 20, a.dark);
      rect(x - 9, -22, 18, 14, '#234754');
      rect(x - 8, -21, 16, 5, '#578589');
      rect(x - 1, -22, 2, 14, a.trim);
      rect(x - 10, -9, 20, 2, a.shade);
      rect(x - 10, -9, 20, 1, a.trim);
    }
  }
  // Small wall lanterns and distinct cloth; never draped across aperture.
  for (const x of [w / 2 - 21, w / 2 + 21]) {
    rect(x - 2, -21, 4, 12, a.dark);
    dot(x, -16, 4.1, a.dark);
    dot(x, -16, 2.7, '#ffdea0');
    dot(x, -17, 1.2, '#fff5c3');
  }
  if (a.kind === 'trade' || a.kind === 'lodge' || a.kind === 'loft') {
    for (const x of [16, w - 16]) banner(x, -28, a.cloth);
  } else {
    for (const x of [16, w - 16])
      at(x, -16, () => {
        dot(0, 0, 8, a.dark);
        ring(0, 0, 7, a.trim, 1);
        crest(a.kind, 0, 0, 0.49, a.trim);
      });
  }
  g.restore();
}
// Actual ground-level openings: south/north doors + two projectile windows,
// west projectile window; the east wall stays solid. Preserve the movement sill.
function cutawayEdges(w, l, h, level) {
  const a = styleOf(h),
    rim = a.shade,
    top = a.trim,
    shade = a.dark;
  function cutCap(x, y, len, vertical = false) {
    if (len <= 0) return;
    g.save();
    g.translate(x, y);
    if (vertical) g.rotate(Math.PI / 2);
    // Compact cutaway wall cap located strictly on the original boundary.
    rect(0, 0, len, 5, shade);
    rect(0, 0, len, 3.9, rim);
    for (let u = 0; u < len; u += 15) {
      const z = Math.min(14.4, len - u);
      rect(u + 0.35, 0.5, z, 3.15, a.wall);
      rect(u + 0.4, 0.5, z, 0.7, top + 'c8');
      line(u + z, 0.5, u + z, 3.6, shade + '98', 0.6);
    }
    rect(0, 4, len, 1, shade);
    g.restore();
  }
  for (const y of [0, l - 5]) {
    if (level > 0) {
      cutCap(1, y, w - 2);
      continue;
    }
    for (const [u, v] of [
      [0, 32],
      [64, w / 2 - 16],
      [w / 2 + 16, w - 64],
      [w - 32, w],
    ])
      cutCap(u, y, v - u);
    // Windows keep their low stone sill and open interior reveal for shots;
    // the existing door opening remains clear for movement.
    for (const x of [32, w - 64]) {
      rect(x, y + 2, 32, 2, a.dark + 'aa');
      rect(x, y + 2, 32, 0.9, a.trim + 'a0');
      rect(x, y, 3, 5, a.wall);
      rect(x + 29, y, 3, 5, a.wall);
    }
    rect(w / 2 - 16, y + (y ? 3 : 0), 32, 1, '#d8c296');
    for (const x of [w / 2 - 17, w / 2 + 16]) rect(x, y, 2, 5, a.wall);
  }
  if (level === 0) {
    cutCap(5, 0, 80, true);
    cutCap(5, 112, l - 112, true);
    rect(1, 80, 2, 32, a.dark + '9f');
    rect(0, 80, 5, 2, a.wall);
    rect(0, 110, 5, 2, a.wall);
    cutCap(w, 0, l, true);
    if (h.y >= 30) {
      rect(w - 7, 79, 6, 34, '#3a3433');
      for (let y = 81; y < 113; y += 6) {
        rect(w - 7, y, 6, 2, '#8d9085');
        rect(w - 7, y, 6, 1, '#c4c0ac');
      }
    }
  } else {
    cutCap(5, 0, l, true);
    cutCap(w, 0, l, true);
  }
}
function shop(m) {
  // A single real collision footprint: x +/- 32, y 0..25.6. Raised top shifts NW.
  const variant = m?.name?.includes('Tower') ? '#64528b' : m?.name?.includes('Gate') ? '#95583b' : '#226d63';
  artEllipse(3, 14, 39, 22, '#06151b66');
  if (cityPic('merchant', -38, -41.6, 76)) return;
  // The merchant stands BEHIND the counter, in a small gold-trimmed travel cloak.
  at(-4, -10, () => {
    artEllipse(1, 7, 13, 8, '#0e1c245e');
    bevelPoly('#243c42', '#17232b', 1, -13, 7, -10, -9, 0, -15, 10, -9, 13, 7);
    bevelPoly(
      artGradient(-10, -16, 9, 6, [
        [0, '#7cbbae'],
        [0.4, variant],
        [1, '#183b43'],
      ]),
      '#152a32',
      1.2,
      -11,
      1,
      -10,
      -12,
      0,
      -22,
      10,
      -12,
      11,
      1,
      0,
      5,
    );
    dot(0, -9, 8, '#c89e64');
    dot(0, -9, 6.6, '#10252c');
    dot(-2.6, -9, 1.2, '#ffecb6');
    dot(2.6, -9, 1.2, '#ffecb6');
    poly('#d8ad73', -5, 2, 0, 6, 5, 2, 0, 10);
  });
  const l = -31,
    r = 31,
    n = 1,
    b = 24,
    k = 8;
  bevelPoly(
    artGradient(l, b - k, r, b, [
      [0, '#ae804b'],
      [1, '#795035'],
    ]),
    '#362b29',
    1.3,
    l - k,
    b - k,
    r - k,
    b - k,
    r,
    b,
    l,
    b,
  );
  bevelPoly('#5d4031', '#362b29', 1.3, r - k, n - k, r, n, r, b, r - k, b - k);
  bevelPoly(
    artGradient(l - k, n - k, r - k, b - k, [
      [0, '#d8b27b'],
      [0.6, '#b17f4b'],
      [1, '#896042'],
    ]),
    '#453128',
    1.1,
    l - k,
    n - k,
    r - k,
    n - k,
    r - k,
    b - k,
    l - k,
    b - k,
  );
  // Green velvet inset case on the counter's top, brass framing and rune tablets.
  rect(l - k + 3, n - k + 3, 56, 17, '#5b402c');
  rect(l - k + 4, n - k + 4, 54, 15, variant);
  rect(l - k + 4, n - k + 4, 54, 1, '#dfba78');
  for (let i = 0; i < 4; i++)
    at(l - k + 11 + i * 13, n - k + 11, () => {
      const color = C.runes[(i + (m?.z || 0)) % C.runes.length].color;
      bevelPoly('#eaca91', '#5e472d', 0.775, 0, -5, 5, 0, 0, 5, -5, 0);
      poly(color, 0, -3.3, 3.3, 0, 0, 3.3, -3.3, 0);
      dot(-1, -1, 0.8, '#fff8dd');
    });
  for (const x of [l + 2, r - 5]) {
    line(x - 8, b - k, x, b, '#4d352b', 5.5);
    line(x - 8, b - k, x, b, '#c99858', 2.4);
    dot(x - 2, b - 2, 1, '#f4d995');
  }
  line(l, b - 1, r, b - 1, '#d4a56b', 1.4);
  // Low brass drawer pulls on the projected front face.
  for (const x of [-11, 12]) {
    line(x - 3, b - 3, x + 3, b - 3, '#4c3428', 2.5);
    line(x - 2, b - 4, x + 2, b - 4, '#efc581', 1.2);
  }
  // Small side lamp, kept within the counter footprint.
  dot(r - k - 4, n - k + 3, 4.4, '#5c412c');
  dot(r - k - 4, n - k + 3, 2.4, '#ffdf95');
}
const $ = id => document.getElementById(id),
  C = City,
  c = $('scene');
let g = c.getContext('2d', { alpha: false }),
  bg,
  zoom = 1,
  ox = 0,
  oy = 0;
function line(x, y, u, v, col, w = 1) {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(u, v);
  g.stroke();
}
function ring(x, y, r, col, w = 1, start = 0, end = 6.29) {
  g.beginPath();
  g.arc(x, y, r, start, end);
  g.strokeStyle = col;
  g.lineWidth = w;
  g.stroke();
}
// Text is replayed above the effects layer when it is active.
// What quality.js allows on this device. Null: everything.
const lever = () => (typeof QUALITY !== 'undefined' ? QUALITY.q : null);
const fxOn = () => typeof SFX !== 'undefined' && SFX.on;
// Outlined text is the slowest thing a canvas can draw, and names and numbers repeat every frame.
// So each text is painted once, at the exact size of the screen, and then reused as a picture.
const toned = new Map(),
  texts = new Map();
let textsAt = 0;
function textArt(s, col, size, k) {
  const key = s + '|' + col + '|' + size + '|' + k;
  let q = texts.get(key);
  if (q) {
    q.at = ++textsAt;
    return q;
  }
  const cv = document.createElement('canvas'),
    x = cv.getContext('2d'),
    font = 'bold ' + size + 'px system-ui';
  x.font = font;
  const w = Math.ceil((x.measureText(s).width + 6) * k) + 2,
    h = Math.ceil((size * 1.5 + 6) * k) + 2;
  cv.width = w;
  cv.height = h;
  x.scale(k, k);
  x.font = font;
  x.lineJoin = 'round';
  x.textAlign = 'center';
  x.lineWidth = 2.7;
  x.strokeStyle = '#10121b';
  const mid = w / 2 / k,
    base = size * 1.1 + 3;
  x.strokeText(s, mid, base);
  x.fillStyle = col;
  x.fillText(s, mid, base);
  q = { cv, ox: mid * k, oy: base * k, at: ++textsAt };
  texts.set(key, q);
  if (texts.size > 420) {
    const old = [...texts].sort((a, b) => a[1].at - b[1].at);
    for (let i = 0; i < 160; i++) texts.delete(old[i][0]);
  }
  return q;
}
// A number that grows and shrinks: painted in a few sizes and then scaled, instead of a new picture for every step.
function popping(s, x, y, col, size) {
  if (fxOn() && SFX.later(() => popping(s, x, y, col, size))) return;
  const m = g.getTransform?.();
  if (!m || m.b || m.c || Math.abs(m.a - m.d) > 0.006 || !(m.a > 0.5 && m.a < 6))
    return label(s, x, y, col, size);
  const X = m.e + x * m.a,
    Y = m.f + y * m.a;
  if (X < -260 || Y < -40 || X > g.canvas.width + 260 || Y > g.canvas.height + 60) return;
  const n = lever()?.plain
      ? size <= 19
        ? 19
        : 28
      : size <= 9
        ? 9
        : size <= 13
          ? 13
          : size <= 19
            ? 19
            : size <= 28
              ? 28
              : 42,
    z = size / n,
    q = textArt(String(s), col, n, Math.round(m.a * 100) / 100);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(q.cv, X - q.ox * z, Y - q.oy * z, q.cv.width * z, q.cv.height * z);
  g.setTransform(m);
}
function label(s, x, y, col = '#fff', size = 10) {
  if (fxOn() && SFX.later(() => label(s, x, y, col, size))) return;
  const m = g.getTransform?.();
  if (m && m.b === 0 && m.c === 0 && Math.abs(m.a - m.d) < 0.006 && m.a > 0.5 && m.a < 6) {
    const k = Math.round(m.a * 100) / 100;
    if (Math.abs(k - m.a) < 0.006) {
      const X = m.e + x * m.a,
        Y = m.f + y * m.a;
      if (X < -260 || Y < -40 || X > g.canvas.width + 260 || Y > g.canvas.height + 60) return;
      const q = textArt(String(s), col, size, k);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(q.cv, Math.round(m.e + x * m.a - q.ox), Math.round(m.f + y * m.a - q.oy));
      g.setTransform(m);
      return;
    }
  }
  g.lineJoin = 'round';
  g.font = 'bold ' + size + 'px system-ui';
  g.textAlign = 'center';
  g.lineWidth = 2.7;
  g.strokeStyle = '#10121b';
  g.strokeText(s, x, y);
  g.fillStyle = col;
  g.fillText(s, x, y);
}
let depths,
  sewerLamps = [];
function underPalette(y) {
  return y < 21 ? masonry.drain : y < 30 ? masonry.blackwater : masonry.crypt;
}
function sewerWet(x, y, horizontal) {
  // Mere dampness on the existing walkable stones, never a new water route.
  g.save();
  g.translate(x, y);
  if (!horizontal) g.rotate(Math.PI / 2);
  artEllipse(
    0,
    0,
    17,
    5,
    artRadial(0, 0, 17, [
      [0, '#1a454c72'],
      [0.7, '#214c5260'],
      [1, '#214c5200'],
    ]),
  );
  for (let i = 0; i < 3; i++) {
    let u = -9 + i * 6,
      v = (rand() - 0.5) * 5;
    line(u, v, u + 4 + rand() * 5, v + 0.5, '#b1d1bc52', 0.65);
  }
  g.restore();
}
function sewerWall(x, y, w, level) {
  // This full facade occupies the non-walkable tile row just NORTH of the
  // passage. Its masonry, arch recess and coping do not occlude the floor.
  at(x, y, () => {
    rect(0, 4, w, 28, '#273b42');
    stoneCourses(0, 4, w, 27, masonry.underwall, 9, 16);
    rect(0, 4, w, 4, '#81918b');
    rect(0, 8, w, 1, '#b2b1a0');
    rect(
      0,
      27,
      w,
      5,
      artGradient(0, 27, 0, 32, [
        [0, '#506c69'],
        [1, '#25363d'],
      ]),
    );
    if (w >= 64) {
      // Inset closed drainage recesses. The dark iron grate makes them clearly
      // decorative solid walls rather than additional passages.
      for (let u = 22; u < w - 19; u += 64) {
        const c = u,
          top = 11,
          base = 28;
        const arch = () => {
          g.moveTo(c - 10, base);
          g.lineTo(c - 10, top + 7);
          g.quadraticCurveTo(c, top - 5, c + 10, top + 7);
          g.lineTo(c + 10, base);
          g.closePath();
        };
        artShape('#152d34', '#91a097', 1.8, arch);
        g.save();
        g.beginPath();
        arch();
        g.clip();
        for (let i = -6; i <= 6; i += 4) {
          rect(c + i, 13, 1.7, 16, '#597b77');
          rect(c + i, 13, 0.7, 16, '#a5aaa0');
        }
        rect(c - 10, 23, 20, 2, '#445c60');
        g.restore();
      }
    }
    // Old copper pipe riveted above the wall, confined to its own silhouette.
    if (level === 1 && w >= 64) {
      line(3, 10, w - 3, 10, '#3b5759', 4);
      line(3, 9, w - 3, 9, '#72978d', 1.3);
      for (let u = 12; u < w; u += 32) {
        rect(u, 7, 3, 7, '#566864');
        rect(u, 7, 1, 7, '#9caa9c');
      }
    }
  });
}
function sewerLantern(x, y, kind) {
  const blue = kind < 2,
    col = blue ? '#8fe9d5' : '#ffd18c',
    mid = blue ? '#43aca8' : '#cf8549';
  at(x, y, () => {
    // The lamp's stone mounting, base and glass panes are drawn into the map.
    artEllipse(0, 9, 8, 4, '#101f2a9c');
    rect(-3, -8, 6, 18, '#283e42');
    bevelPoly('#304644', '#1c3238', 1, -7, -7, 7, -7, 5, -11, -5, -11);
    bevelPoly(
      artGradient(-5, -6, 5, 6, [
        [0, col],
        [0.5, mid],
        [1, '#23474d'],
      ]),
      '#263d40',
      1.2,
      -5,
      -6,
      5,
      -6,
      5,
      5,
      -5,
      5,
    );
    line(-1, -6, -1, 5, '#b2c5a4', 0.8);
    line(3, -6, 3, 5, '#36534e', 0.9);
    rect(-6, 5, 12, 2, '#8e977e');
    rect(-4, 7, 8, 1, '#b7b398');
    dot(0, -1, 1.6, '#fff1c4');
  });
}
function* sewerBits(cv) {
  const fine = lever()?.bg || ART_SCALE;
  cv.width = C.W * S * fine;
  cv.height = C.H * S * fine;
  g = cv.getContext('2d');
  g.scale(fine, fine);
  seed = 291;
  const lamps = [];
  // Paint continuous horizontal runs of actual tunnel tiles, not each game
  // grid cell. C.tunnel is the only source of floor and boundary topology.
  for (let y = 0; y < C.H; y++) {
    for (let x = 0; x < C.W;) {
      if (!C.tunnel(x, y)) {
        x++;
        continue;
      }
      const start = x;
      while (x < C.W && C.tunnel(x, y)) x++;
      const w = (x - start) * S,
        p = underPalette(y);
      stoneCourses(start * S, y * S, w, S, p, 16, 24);
      yield;
      for (let i = start; i < x; i++) {
        if ((i - start) % 6 === 5) yield;
        const u = i * S,
          v = y * S,
          n = !C.tunnel(i, y - 1),
          b = !C.tunnel(i, y + 1),
          left = !C.tunnel(i - 1, y),
          right = !C.tunnel(i + 1, y);
        // Edge lighting and wet stone reveal the exact silhouette of the path.
        if (n)
          rect(
            u,
            v,
            S,
            8,
            artGradient(u, v, u, v + 8, [
              [0, '#182c3588'],
              [1, '#182c3500'],
            ]),
          );
        if (b)
          rect(
            u,
            v + S - 6,
            S,
            6,
            artGradient(u, v + S - 6, u, v + S, [
              [0, '#182c3500'],
              [1, '#182c3560'],
            ]),
          );
        if (left)
          rect(
            u,
            v,
            7,
            S,
            artGradient(u, v, u + 7, v, [
              [0, '#172a3470'],
              [1, '#172a3400'],
            ]),
          );
        if (right)
          rect(
            u + S - 7,
            v,
            7,
            S,
            artGradient(u + S - 7, v, u + S, v, [
              [0, '#172a3400'],
              [1, '#172a3470'],
            ]),
          );
        if ((i * 5 + y * 3) % 9 === 2) sewerWet(u + 16, v + 15, !left && !right);
      }
    }
  }
  // The non-walkable boundaries get actual cutaway stonework: high north
  // faces, low southern sill, side reveals, and dark void beyond.
  for (let y = 0; y < C.H; y++)
    for (let x = 0; x < C.W;) {
      if (C.tunnel(x, y)) {
        x++;
        continue;
      }
      if (C.tunnel(x, y + 1)) {
        yield;
        const begin = x;
        while (x < C.W && !C.tunnel(x, y) && C.tunnel(x, y + 1)) x++;
        sewerWall(begin * S, y * S, (x - begin) * S, y < 21 ? 0 : y < 30 ? 1 : 2);
        for (let q = begin + 1; q < x; q += 4)
          lamps.push({ x: (q + 0.5) * S, y: (y + 1) * S - 10, kind: y < 21 ? 0 : y < 30 ? 1 : 2 });
        if (x - begin === 1)
          lamps.push({ x: (begin + 0.5) * S, y: (y + 1) * S - 10, kind: y < 21 ? 0 : y < 30 ? 1 : 2 });
        continue;
      }
      const u = x * S,
        v = y * S;
      if (C.tunnel(x, y - 1)) {
        stoneCourses(u, v, S, 5, masonry.underwall, 5, 16);
        rect(u, v, S, 1, '#93a69b');
      }
      for (const d of [-1, 1])
        if (C.tunnel(x + d, y)) {
          const xx = d === -1 ? u : u + 26;
          stoneCourses(xx, v, 6, S, masonry.underwall, 10, 7);
          rect(d === -1 ? u : u + 31, v, 1, S, '#91a39a');
        }
      x++;
      if (x % 8 === 0) yield;
    }
  // A few old circular drain/inlay covers at the established intersection
  // landmarks, painted only within walkable space. No new interaction.
  for (const [x, y] of [
    [11, 16],
    [19, 22],
    [30, 22],
    [19, 36],
    [39, 34],
  ])
    if (C.tunnel(x, y))
      at((x + 0.5) * S, (y + 0.5) * S, () => {
        dot(0, 0, 12, '#293a42');
        ring(0, 0, 10, '#8a9b91', 1.2);
        for (let j = -2; j <= 2; j++) line(-8, j * 3, 8, j * 3, '#77938d', 0.9);
        for (let j = 0; j < 6; j++) {
          g.rotate(Math.PI / 3);
          dot(0, 10, 0.9, '#bdbea0');
        }
      });
  // Baked source-shaped pools over the existing wall and floor. Only the
  // small visible flames below are animated; no per-frame grid scan.
  for (const a of lamps) {
    yield;
    artGlow(a.x, a.y + 11, 41, a.kind < 2 ? '#76d8be' : '#e6a759', 0.27);
    sewerLantern(a.x, a.y, a.kind);
  }
  sewerLamps = lamps;
}
function vaults() {
  depths = paintAll('sewer');
}
function below(s, p, visible) {
  if (!depths) vaults();
  g.drawImage(depths, S, S, C.W * S, C.H * S);
  for (const a of sewerLamps)
    if (visible(a.x + S, a.y + S, 60)) {
      const x = a.x + S,
        y = a.y + S,
        r = 11 + Math.sin(s.time * 3 + a.x * 0.04) * 2;
      artGlow(x, y, r, a.kind < 2 ? '#86e8d0' : '#ffc070', 0.25);
    }
  // Breachable gates are still exactly the three existing simulation gates.
  for (const o of s.gates || [])
    if (visible((o.x + 1) * S, (o.y + 1) * S, 64))
      at((o.x + 1) * S, (o.y + 1) * S, () => {
        if (!o.hp) {
          for (let j = 0; j < 5; j++) {
            g.save();
            g.translate(-12 + j * 5, 7 + (j % 2) * 4);
            g.rotate(((j % 3) - 1) * 0.52);
            rect(-3, -1, 8, 3, '#9c7956');
            rect(-3, -1, 8, 0.7, '#d1b280');
            g.restore();
          }
          return;
        }
        architectureDetail('breach-gate', -26, -28, 52, 52, () => {
          artEllipse(3, 8, 22, 10, '#142d37a0');
          bevelPoly('#604b3b', '#26363a', 1, -15, -24, 14, -24, 17, -20, 17, 13, 13, 17, -15, 17);
          for (let j = 0; j < 4; j++) woodBoard(-13, -21 + j * 9, 26, 8, timber.walnut, true);
          for (const y of [-18, 9]) {
            rect(-15, y, 30, 4, '#4d5754');
            rect(-15, y, 30, 1, '#9fa28c');
            for (const x of [-11, 11]) dot(x, y + 2, 1.1, '#d8c3a0');
          }
          line(-12, 10, 12, -18, '#483f33', 5);
          line(-12, 9, 12, -19, '#aa8459', 2.4);
        });
        label(o.hp === 2 ? '◆ ◆' : '◆', 0, -32, '#ffc980');
      });
}
function sewerHatch(underground) {
  // Round iron casting seated inside a carved stone rim and actual dark
  // openings. The below-ground version shows the ladder well instead.
  artEllipse(1, 3, 18, 16, '#17272d68');
  if (!underground && cityPic('grate', -19.7, -19.7, 39.4)) return;
  dot(0, 0, 16.5, '#554c43');
  dot(
    0,
    -0.7,
    15,
    artRadial(-5, -6, 24, [
      [0, '#d1bb90'],
      [0.65, '#978b73'],
      [1, '#675d52'],
    ]),
  );
  ring(0, -0.7, 13.3, '#e7d0a570', 0.8);
  dot(0, 0, 12.5, '#233c42');
  dot(
    0,
    0,
    11.3,
    artRadial(-3, -5, 18, [
      [0, '#101e27'],
      [1, '#2d4d51'],
    ]),
  );
  if (!underground) {
    g.save();
    g.beginPath();
    g.arc(0, 0, 11, 0, Math.PI * 2);
    g.clip();
    // Actual grate bars with visible recessed spaces, rivets and a lifting lug.
    for (let y = -9; y <= 9; y += 4.5) {
      rect(-12, y, 24, 2.4, '#566a69');
      rect(-12, y, 24, 0.75, '#adb8a0');
    }
    for (const x of [-5, 5]) {
      rect(x - 1, -12, 2, 24, '#526760');
      rect(x - 1, -12, 0.7, 24, '#a6b69f');
    }
    g.restore();
    ring(0, -1, 3.5, '#b3a68a', 1.25);
  } else {
    // See the recessed ladder rungs in the shaft. Its footprint is unchanged.
    for (const x of [-6, 6]) {
      rect(x - 1, -9, 2, 18, '#ad8e61');
      rect(x - 1, -9, 0.6, 18, '#eac898');
    }
    for (let y = -7; y < 9; y += 4.5) {
      rect(-6, y, 12, 2.2, '#91714d');
      rect(-6, y, 12, 0.8, '#e5bf83');
    }
  }
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4;
    dot(Math.cos(a) * 14, Math.sin(a) * 14, 1, '#504d43');
    dot(Math.cos(a) * 14 - 0.2, Math.sin(a) * 14 - 0.2, 0.55, '#d5c293');
  }
}
function drawHatches(s, p, inside) {
  if (s.duel || p.z > 0) return;
  for (const o of C.hatches) {
    const h = C.home(o),
      near = C.D(p, o) < 2.35;
    if (inside !== (!p.z && !!h)) continue;
    if (!p.z && h && C.top(p, h) !== 0) continue;
    at((o.x - p.z) * S, (o.y - p.z) * S, () => {
      architectureDetail(p.z ? 'ladder-well' : 'iron-grate', -22, -22, 44, 44, () => sewerHatch(p.z < 0));
      // Keep the physical cover visible; reveal only the interaction cue nearby.
      if (near) {
        ring(0, 0, 17.1, '#a3ffdf99', 1.25);
        label((p.z ? '↑ ' : '↓ ') + o.name, 0, -20, '#a6fff0', 11);
      }
    });
  }
}

function* streetBits(cv) {
  const fine = lever()?.bg || ART_SCALE;
  cv.width = (C.W * S + 2 * QUAY_MARGIN) * fine;
  cv.height = (C.H * S + 2 * QUAY_MARGIN) * fine;
  g = cv.getContext('2d');
  g.scale(fine, fine);
  g.translate(QUAY_MARGIN, QUAY_MARGIN);
  seed = 113;
  const W = C.W * S,
    H = C.H * S;
  // Broad painted surfaces: west is warm sandstone, east more lilac stone,
  // southern quays cooler with diffused color. No artificial tile outlines.
  pavers(0, 0, 21 * S, H, '#514b4c55');
  yield;
  pavers(25 * S, 0, 21 * S, H, '#3c566b78');
  rect(
    0,
    0,
    21 * S,
    H,
    artGradient(0, 0, 0, H, [
      [0, '#c89a6321'],
      [0.4, '#00000000'],
      [0.72, '#46766d2b'],
      [1, '#315a702e'],
    ]),
  );
  rect(
    25 * S,
    0,
    21 * S,
    H,
    artGradient(25 * S, 0, 25 * S, H, [
      [0, '#718f9912'],
      [0.5, '#00000000'],
      [1, '#a26e5d35'],
    ]),
  );
  for (const [x, w] of [
    [0, 21 * S],
    [25 * S, 21 * S],
  ]) {
    yield;
    promenade(x, 14 * S, w, x === 0);
  }
  yield;
  // Continuous canal, and seawalls/bridges matching the original walkable spans.
  rect(21 * S, 0, 4 * S, H, '#1b7785');
  material(3, 21 * S, 0, 4 * S, H, 21 * S, 0);
  yield;
  quay(21 * S, H, H, -Math.PI / 2);
  yield;
  quay(25 * S, 0, H, Math.PI / 2);
  for (const y of [4, 14, 24, 35]) {
    yield;
    at(21 * S, y * S, () => stoneBridge());
  }
  // The outside walls are baked into the same cached ground layer. Their
  // decorative contact shadow extends beyond the island, not into collision.
  // Leave the canal open at both mouths.
  yield;
  quay(0, 0, H, Math.PI / 2);
  yield;
  quay(W, H, H, -Math.PI / 2);
  quay(21 * S, 0, 21 * S, Math.PI);
  quay(W, 0, 21 * S, Math.PI);
  yield;
  quay(0, H, 21 * S, 0);
  yield;
  quay(25 * S, H, 21 * S, 0);
  for (const [x, y] of [
    [0, 0],
    [W, 0],
    [0, H],
    [W, H],
  ]) {
    const u = x ? x - 9 : x - 10,
      v = y ? y - 9 : y - 10;
    rect(u, v, 19, 19, '#7c7568');
    stoneChip(u + 0.5, v + 0.5, 18, 18, masonry.edge);
  }

  for (const h of C.homes) {
    yield;
    const x = h.x * S,
      y = h.y * S,
      w = h.w * S,
      l = h.h * S;
    // Cached soft ambient contact and cast shadow, instead of many hard rectangles.
    artEllipse(
      x + w * 0.5 + 7,
      y + l * 0.92 + 5,
      w * 0.61,
      l * 0.25,
      artRadial(x + w * 0.52, y + l * 0.92 + 5, w * 0.64, [
        [0, '#25323a70'],
        [0.73, '#25323a3b'],
        [1, '#25323a00'],
      ]),
    );
    rect(x + 3, y + 3, w + 4, l + 8, '#202c3230');
    // Underpaint the real room footprint so the alpha-cutouts reveal interior
    // floorboards instead of outdoor paving. No geometry change.
    at(x, y, () => {
      roomFloor(h, w, l, 0);
      rect(0, 0, w, l, '#172a3258');
    });
  }
  // Paired flagstones immediately outside the exact north/south door gaps.
  for (const h of C.homes)
    for (const y of [h.y * S - 5, (h.y + h.h) * S]) {
      const x = C.mid(h) * S - 16;
      rect(x, y, 32, 5, '#78674f');
      rect(x + 1, y + 1, 30, 3, '#bba482');
      line(x + 16, y + 1, x + 16, y + 4, '#7f6d54', 0.7);
    }
  for (let x of [20, 25])
    for (let y of [2, 8, 12, 18, 22, 28])
      at(x * S + 16, y * S, () => {
        if (cityPainted) {
          artEllipse(3, 3, 12, 6, '#0a101a70');
          cityPic('lantern', -24.5, -40.4, 49);
          light(0, -26, 34, '#ffc056');
          return;
        }
        dot(0, 0, 7, wood);
        rect(-2, -25, 4, 26, ink);
        rect(-6, -30, 12, 12, ink);
        rect(-4, -28, 8, 8, gold);
        light(0, -24, 32, '#ffc056');
        dot(0, -24, 3, '#fffec7');
      });
  for (let a of C.trees) {
    yield;
    crown(a.x * S, a.y * S);
  }
  for (let a of C.temples) {
    yield;
    at(a.x * S, a.y * S, () => {
      artEllipse(
        3,
        7,
        68,
        64,
        artRadial(3, 7, 69, [
          [0, '#071219af'],
          [1, '#07121900'],
        ]),
      );
      if (cityPic(a.x < 20 ? 'temple0' : 'temple1', -65, -65, 130)) {
        for (const i of [-34, 34]) for (const j of [-35, 35]) artGlow(i, j, 26, '#ff9b43', 0.5);
        return;
      }
      dot(0, 0, 62, '#181e24');
      dot(
        0,
        0,
        59,
        artRadial(-21, -24, 107, [
          [0, '#c3ab80'],
          [0.48, '#776951'],
          [1, '#302f2d'],
        ]),
      );
      for (const [r, col, w] of [
        [58, '#dec89a', 1.5],
        [54, '#453a2b', 3],
        [50, '#c6a165', 1.7],
        [44, '#e3cda370', 0.8],
        [35, '#b99b62', 1.6],
      ])
        ring(0, 0, r, col, w);
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        g.save();
        g.rotate(a);
        line(-4, 49, 0, 42, '#e7ca7b', 1.1);
        line(0, 42, 4, 49, '#e7ca7b', 1.1);
        line(0, 44, 0, 53, '#c29b55', 1);
        poly('#dcca9a', -3, 33, 0, 38, 3, 33, 0, 26);
        g.restore();
      }
      dot(0, 0, 28, '#171c27');
      dot(
        0,
        0,
        24,
        artRadial(-8, -9, 36, [
          [0, '#5faca7'],
          [0.55, '#1f6266'],
          [1, '#132b38'],
        ]),
      );
      ring(0, 0, 25, '#d1bb84', 2);
      ring(0, 0, 20, '#9befe0', 0.9);
      for (let j = 0; j < 8; j++) {
        g.save();
        g.rotate((j * Math.PI) / 4);
        poly('#d5c18b', -2, 8, 0, 17, 2, 8, 0, 4);
        g.restore();
      }
      spark(0, 0, 8, '#f8eaca');
      for (const i of [-44, 44])
        for (const j of [-44, 44]) {
          artEllipse(i + 3, j + 7, 11, 8, '#080e16a0');
          dot(i, j, 10, '#322c25');
          ring(i, j, 8, '#ac8751', 2);
          artGlow(i, j - 8, 32, '#ff9b43', 0.65);
          poly('#ff9f3f', i - 4, j - 1, i - 5, j - 9, i, j - 21, i + 5, j - 11, i + 4, j - 1);
          poly('#fff1bb', i - 2, j - 3, i - 2, j - 10, i + 1, j - 15, i + 3, j - 6);
        }
    });
  }
  yield;
  promenadeSeal(15 * S, 15 * S, true);
  promenadeSeal(31 * S, 15 * S, false);
  yield;
}
function ground() {
  bg = paintAll('street');
}
function wovenRug(x, y, w, h, a) {
  // Visible thickness, woven threads, a tasteful geometric border, fringes
  // and emblem. The rug remains a completely flush floor decoration.
  const cloth = a.cloth,
    trim = a.trim;
  g.save();
  g.translate(x, y);
  rect(-1, 1, w + 2, h + 2, '#26343a57');
  rect(0, 0, w, h, a.dark);
  rect(
    1,
    1,
    w - 2,
    h - 2,
    artGradient(0, 0, w, h, [
      [0, cloth],
      [0.5, cloth],
      [1, a.dark],
    ]),
  );
  for (let yy = 2; yy < h - 1; yy += 1.8)
    line(1, yy, w - 1, yy, yy % 3 < 1 ? '#fff5cd12' : '#2f273124', 0.55);
  rect(4, 4, w - 8, h - 8, a.dark + '71');
  rect(5, 5, w - 10, h - 10, cloth);
  g.strokeStyle = trim + 'ac';
  g.lineWidth = 0.9;
  g.strokeRect(4.5, 4.5, w - 9, h - 9);
  g.strokeStyle = trim + '94';
  g.lineWidth = 0.85;
  g.strokeRect(9, 9, w - 18, h - 18);
  for (const yy of [7, h - 7])
    for (let u = 12; u < w - 11; u += 8) poly(trim + 'c8', u - 2.8, yy, u, yy - 2, u + 2.8, yy, u, yy + 2);
  for (const xx of [7, w - 7])
    for (let v = 13; v < h - 12; v += 8) poly(trim + 'b8', xx, v - 2.6, xx + 2, v, xx, v + 2.6, xx - 2, v);
  for (let u = 2; u < w - 1; u += 2.5)
    for (const yy of [0, h]) line(u, yy + (yy ? 0 : -2.3), u + 0.3, yy + (yy ? 2.3 : 0), trim + 'bd', 0.65);
  at(w / 2, h / 2, () => {
    g.scale(0.86, 0.86);
    poly(a.dark + '6c', 0, -19, 20, 0, 0, 19, -20, 0);
    ring(0, 0, 15, trim + '87', 0.9);
    crest(a.kind, 0, 0, 1.02, trim);
  });
  if (w > 40) for (const xx of [13, w - 13]) for (const yy of [13, h - 13]) dot(xx, yy, 1.2, trim + 'c9');
  g.restore();
}
function roomFloor(h, w, l, level) {
  const a = styleOf(h),
    hall = a.kind === 'hall',
    bastion = a.kind === 'bastion' || a.kind === 'tower' || a.kind === 'bell',
    hearth = a.kind === 'kiln' || a.kind === 'forge';
  rect(0, 0, w, l, a.dark);
  g.save();
  g.beginPath();
  g.rect(3, 3, w - 6, l - 6);
  g.clip();
  // Different interior materials are laid intentionally. No exterior
  // sandstone atlas for floors; indoor stone is clean ashlar or mosaic.
  if (hall) {
    stoneCourses(3, 3, w - 6, l - 6, masonry.hall, 17, 18);
    for (let yy = 12; yy < l - 9; yy += 34)
      for (let xx = 12; xx < w - 9; xx += 36)
        at(xx, yy, () => poly('#73988f99', 0, -2.8, 2.8, 0, 0, 2.8, -2.8, 0));
  } else if (bastion) {
    stoneCourses(3, 3, w - 6, l - 6, masonry.indoor, 20, 28);
    rect(3, 3, w - 6, l - 6, a.kind === 'bastion' ? '#52435620' : '#51677a20');
  } else if (hearth) {
    stoneCourses(3, 3, w - 6, l - 6, masonry.hearth, 11, 20);
    rect(
      3,
      3,
      w - 6,
      l - 6,
      artRadial(w * 0.5, l * 0.5, w * 0.65, [
        [0, '#201e2812'],
        [0.7, '#36272b28'],
        [1, '#342b303e'],
      ]),
    );
  } else {
    const darker = a.kind === 'lodge' || a.kind === 'salt';
    woodFloor(
      3,
      3,
      w - 6,
      l - 6,
      darker ? timber.walnut : a.kind === 'loft' ? timber.honey : timber.cedar,
      8.5,
      52,
    );
    // Flush carved skirt at the room boundary, not a new walk-blocking wall.
    for (const yy of [4, l - 9]) {
      rect(5, yy, w - 10, 5, '#6f503c');
      rect(5, yy, w - 10, 1, '#d0ad7b');
    }
    for (const xx of [4, w - 9]) {
      rect(xx, 5, 5, l - 10, '#78563f');
      rect(xx, 5, 1, l - 10, '#d1b483');
    }
  }
  // Floor edge shadows are baked and shallow, communicating real thickness.
  for (const [x, y, ww, hh, grad] of [
    [
      3,
      3,
      w - 6,
      13,
      artGradient(0, 3, 0, 16, [
        [0, '#251d2888'],
        [1, '#251d2800'],
      ]),
    ],
    [
      3,
      l - 15,
      w - 6,
      12,
      artGradient(0, l - 15, 0, l - 3, [
        [0, '#251d2800'],
        [1, '#251d2866'],
      ]),
    ],
    [
      3,
      3,
      12,
      l - 6,
      artGradient(3, 0, 15, 0, [
        [0, '#251d285a'],
        [1, '#251d2800'],
      ]),
    ],
    [
      w - 15,
      3,
      12,
      l - 6,
      artGradient(w - 15, 0, w - 3, 0, [
        [0, '#251d2800'],
        [1, '#251d285a'],
      ]),
    ],
  ])
    rect(x, y, ww, hh, grad);
  const rw = Math.min(w * 0.51, 94),
    rl = Math.min(l * 0.54, 79);
  if (!hearth) wovenRug((w - rw) / 2, (l - rl) / 2, rw, rl, a);
  else {
    // Practical smithy inlaid floor hearth seal, no floating rug near the forge.
    at(w / 2, l / 2, () => {
      dot(0, 0, 22, '#815f52');
      ring(0, 0, 20, '#d0a780', 1.5);
      crest(a.kind, 0, 0, 1.25, '#e1ba8d');
    });
  }
  g.restore();
}
function house(h, level) {
  seed = h.x * 97 + h.y;
  let w = h.w * S,
    l = h.h * S,
    a = styleOf(h);
  at(h.x * S, h.y * S, () => {
    for (let z = 0; z < level; z++) at(-z * S, -z * S, () => wall(h, w, l, z));
    at(-level * S, -level * S, () => {
      const roof = level === h.n;
      if (roof) {
        roofSlate(h, w, l);
        // Keep established southern navigation landmarks.
        if (h.y >= 30) label(a.name.toUpperCase(), w / 2, l - 14, '#f8e6c6', 8.4);
      } else {
        roomFloor(h, w, l, level);
        cutawayEdges(w, l, h, level);
        for (const x of [17, w - 17])
          for (const y of [18, l - 18]) {
            artGlow(x, y, 16, '#ffda91', 0.17);
            dot(x + 1, y + 2, 5.7, a.dark);
            dot(x, y, 4.7, a.shade);
            ring(x, y, 3.5, a.trim, 0.9);
            dot(x, y - 1, 2.4, '#ffe9b8');
          }
      }
      // Stair footprint, player transitions and floor selection are identical.
      for (const q of C.treads(h, level)) ladder((q.x - h.x) * S - 14, (q.y - h.y) * S - 13, q.up > 0);
    });
  });
}
// Fixed foot anchor. Cloth, boots and the weapon move independently of the hit circle.
function spark(x, y, r, color) {
  poly(
    color,
    x - r,
    y,
    x - r * 0.22,
    y - r * 0.22,
    x,
    y - r * 1.35,
    x + r * 0.22,
    y - r * 0.22,
    x + r,
    y,
    x + r * 0.22,
    y + r * 0.22,
    x,
    y + r * 1.35,
    x - r * 0.22,
    y + r * 0.22,
  );
}
function light(x, y, r, color) {
  const v = g.createRadialGradient?.(x, y, 0, x, y, r);
  if (!v) return;
  v.addColorStop(0, color + '99');
  v.addColorStop(0.4, color + '44');
  v.addColorStop(1, color + '00');
  dot(x, y, r, v);
}
const gait = new Map();
// Separate silhouette, hood and staff layers support future equipment visuals.
// Existing foot anchor and animation clocks are used; rendering never changes a fighter.
// Modular held equipment, drawn at the same hand anchor as the original
// weapons. The same miniature paintings appear in the equipment inventory.
function gearArt(q, attack = 0, inlay = null) {
  const r = q.rarity,
    edge = '#14202b',
    tint = q.tint,
    trim = r >= 3 ? '#e9bd73' : r >= 2 ? '#aabbbf' : '#b99b69',
    lit = '#fff4c8',
    focus = !!q.special;
  const metal = (x, y, x2, y2) =>
    artGradient(x, y, x2, y2, [
      [0, '#f5f4dd'],
      [0.32, tint],
      [0.72, '#627683'],
      [1, '#24394a'],
    ]);
  if (q.slot === 'shield') {
    const w = r >= 3 ? 9 : 7.7,
      h = r >= 3 ? 11 : 9;
    artShape(
      artGradient(-w, -h, w, h, [
        [0, lit],
        [0.45, trim],
        [1, '#84552e'],
      ]),
      edge,
      1.3,
      () => {
        g.moveTo(-w, -h + 2);
        g.quadraticCurveTo(0, -h - 3, w, -h + 2);
        g.lineTo(w - 1, 2);
        g.quadraticCurveTo(w - 2, 7, 0, h);
        g.quadraticCurveTo(-w + 2, 7, -w + 1, 2);
      },
    );
    artShape(
      artGradient(-w, -h, w, h, [
        [0, tint],
        [0.33, '#315b69'],
        [1, '#1a2e3f'],
      ]),
      edge,
      0.8,
      () => {
        g.moveTo(-w + 2, -h + 3);
        g.quadraticCurveTo(0, -h - 1, w - 2, -h + 3);
        g.lineTo(w - 3, 2);
        g.quadraticCurveTo(w - 3, 5, 0, h - 2);
        g.quadraticCurveTo(-w + 3, 5, -w + 3, 2);
      },
    );
    line(-w + 2, -h + 3, 0, -h + 1, lit, 0.8);
    spark(0, -1, r >= 4 ? 5 : 3.7, lit);
    if (r >= 2) {
      for (const d of [-1, 1]) {
        dot(d * (w - 2), -h + 4, 1.1, tint);
        line(d * 5, 2, d * 2, 5, trim, 0.8);
      }
    }
    if (r >= 4) {
      ring(0, -1, 6, tint, 0.8);
      dot(0, -1, 1.6, '#fffdf1');
    }
  } else if (q.c === 0) {
    line(0, 14, 0, -20, edge, 4);
    line(0, 13, 0, -20, trim, 2.4);
    line(-0.7, 12, -0.7, -18, '#f3d9a8', 0.8);
    line(-2, 8, 2, 8, trim, 1.7);
    line(-2, 4, 2, 4, trim, 1.7);
    const y = -25,
      sz = 4.7 + r * 0.48;
    if (focus) {
      artShape(trim, edge, 1.1, () => {
        g.moveTo(0, y + 11);
        g.quadraticCurveTo(-sz - 7, y + 6, -sz - 5, y - 6);
        g.lineTo(-sz - 1, y - 11);
        g.lineTo(-sz - 2, y - 2);
        g.quadraticCurveTo(-sz, y + 6, 0, y + 6);
        g.quadraticCurveTo(sz, y + 6, sz + 2, y - 2);
        g.lineTo(sz + 1, y - 11);
        g.lineTo(sz + 5, y - 6);
        g.quadraticCurveTo(sz + 7, y + 6, 0, y + 11);
      });
    } else {
      poly(edge, -8, y - 5, -6, y + 5, 0, y + 11, 6, y + 5, 8, y - 5, 4, y - 2, 0, y + 6, -4, y - 2);
      poly(trim, -7, y - 3, -5, y + 4, 0, y + 9, 5, y + 4, 7, y - 3, 4, y, 0, y + 7, -4, y);
    }
    artGlow(0, y, 14 + r * 2, tint, 0.24 + r * 0.045 + attack * 0.18);
    artShape(metal(-sz, y - 8, sz, y + 8), edge, 0.9, () => {
      g.moveTo(0, y - sz - 3);
      g.lineTo(sz, y - 1);
      g.lineTo(0, y + sz + 2);
      g.lineTo(-sz, y - 1);
    });
    poly(tint, 0, y - sz - 2, sz - 1, y, 0, y + sz, 1, y);
    line(0, y - sz - 2, -sz + 1, y - 1, '#fffdf6', 1.1);
    if (r >= 2)
      for (const d of [-1, 1]) {
        let x = d * (sz + 3);
        poly(edge, x, y - 5, x + 2, y - 1, x, y + 3, x - 2, y - 1);
        poly(tint, x, y - 4, x + 1, y - 1, x, y + 2, x - 1, y - 1);
      }
    if (r >= 4) {
      ring(0, y, sz + 6, trim, 0.8);
      spark(0, y, 3, '#fff6d8');
    }
    if (inlay) line(0, -11, 0, 9, inlay, 1.3);
  } else if (q.c === 1) {
    const w = 2.8 + r * 0.52,
      l = 18 + r * 1.6;
    line(0, 8, 0, -6, edge, 4);
    line(0, 7, 0, -4, '#89643a', 2.4);
    dot(0, 8, 2.5, edge);
    dot(0, 8, 1.6, trim);
    if (focus) {
      artShape(metal(-w, -l, w, -3), edge, 1.1, () => {
        g.moveTo(-w, -3);
        g.quadraticCurveTo(-w - 2, -l * 0.5, 0, -l);
        g.lineTo(w + 3, -l - 3);
        g.quadraticCurveTo(w, -l * 0.5, w, -3);
      });
      line(0, -l + 2, -1, -5, '#fff4cf', 1.1);
    } else {
      poly(edge, -w - 1, -3, -w - 1, -l + 5, 0, -l - 2, w + 1, -l + 5, w + 1, -3);
      poly(metal(-w, -l, w, -3), -w, -4, -w, -l + 5, 0, -l, w, -l + 5, w, -4);
      poly('#fff8e4', -w, -4, -w, -l + 5, 0, -l, 0, -4);
    }
    if (r >= 2) line(0, -l + 5, 0, -6, inlay || tint, 1.2);
    artShape(trim, edge, 1, () => {
      g.moveTo(-7, -5);
      g.lineTo(-3, -6);
      g.lineTo(0, -4);
      g.lineTo(3, -6);
      g.lineTo(7, -5);
      g.lineTo(6, -1);
      g.lineTo(-6, -1);
    });
    line(-6, -4, 6, -4, lit, 0.9);
    dot(0, -3, 2.1, edge);
    dot(0, -3, 1.4, inlay || tint);
    if (r >= 3) {
      for (const d of [-1, 1]) poly(trim, d * 7, -5, d * 10, -8, d * 8, -2);
    }
    if (r >= 4) spark(0, -l * 0.64, 2.6, lit);
  } else {
    const span = 13 + r,
      curve = focus ? 7 : 5;
    for (const d of [-1, 1]) {
      line(-4, d * span, -7 + attack * 10, 0, '#f9f8dd', 0.8);
      for (const [color, w] of [
        [edge, 4.7],
        [trim, 2.8],
        [tint, 1.25],
      ]) {
        g.beginPath();
        g.moveTo(-4, d * span);
        g.quadraticCurveTo(curve + 4, d * span * 0.57, 6, 0);
        g.strokeStyle = color;
        g.lineWidth = w;
        g.stroke();
      }
      if (r >= 2) poly(tint, -6, d * (span + 2), -1, d * (span - 4), -4, d * (span - 4));
      if (r >= 3) {
        dot(5, d * span * 0.55, 2, edge);
        dot(5, d * span * 0.55, 1.2, inlay || tint);
      }
      if (r >= 4) line(0, d * (span - 4), 3, d * (span - 7), lit, 1.2);
    }
    line(-8, 0, 10, 0, lit, 1.45);
    poly(inlay || tint, 8, -3, 14, 0, 8, 3);
    dot(6, 0, 2.1, edge);
    dot(6, 0, 1.2, tint);
  }
}
// Corona: all coordinates relative to the simulation's existing foot anchor.
// A missing atlas leaves the previous renderer usable during streaming.
const wardrobe = {};
let paintRevision = 0;
// Everything drawn once and kept. Forgetting it makes the next frame paint it again.
function artForget() {
  bg = null;
  depths = null;
  waterLayer = null;
  stoneGrain = null;
  for (const m of [buildings, architecturalDetails, cityProps, vxStamps, smalls, texts, glows]) m.clear();
  footShade = null;
  if (typeof ORBITS !== 'undefined') ORBITS.forget?.();
  paintRevision++;
}
function artWitness() {
  const spot = [
    (QUAY_MARGIN + 10.5 * S) / (C.W * S + 2 * QUAY_MARGIN),
    (QUAY_MARGIN + 16.5 * S) / (C.H * S + 2 * QUAY_MARGIN),
  ];
  return [...(bg ? [[bg, ...spot]] : []), ...[...buildings.values()].slice(0, 2).map(c => [c])];
}
function loadWardrobe() {
  if (typeof Image === 'undefined') return;
  for (const name of ['regalia', 'relics', 'arms']) {
    const img = new Image();
    img.onload = () => {
      wardrobe[name] = img;
      paintRevision++;
      if (typeof refreshPortraits === 'function') refreshPortraits();
    };
    img.src = name + '.webp';
  }
}
// SUNFALL Armoury I. Optional equipment metadata lives on the actor.
// Entries are set ids per slot, never damage, rarity or ownership data.
const sfArmoury = (() => {
  const entries = [
    {
      id: 'original-staff',
      name: 'Daybreak',
      set: 'original',
      slot: 'staff',
      file: 'PNG/original-staff.png',
      rect: [81, 9, 95, 238],
      grip: [0.51, 0.773],
      height: 37,
    },
    {
      id: 'original-sword',
      name: 'Gatekeeper',
      set: 'original',
      slot: 'sword',
      file: 'PNG/original-sword.png',
      rect: [323, 9, 123, 238],
      grip: [0.497, 0.799],
      height: 30,
    },
    {
      id: 'original-shield',
      name: 'First Watch',
      set: 'original',
      slot: 'shield',
      file: 'PNG/original-shield.png',
      rect: [546, 9, 188, 238],
      grip: [0.5, 0.5],
      height: 17,
    },
    {
      id: 'original-bow',
      name: 'Briar',
      set: 'original',
      slot: 'bow',
      file: 'PNG/original-bow.png',
      rect: [840, 9, 113, 238],
      grip: [0.7805, 0.5],
      height: 26,
    },
    {
      id: 'original-quiver',
      name: 'Wayfarer',
      set: 'original',
      slot: 'quiver',
      file: 'PNG/original-quiver.png',
      rect: [1084, 9, 137, 238],
      grip: [0.5, 0.5],
      height: 23,
    },
    {
      id: 'harbour-staff',
      name: 'Pearl Tide',
      set: 'harbour',
      slot: 'staff',
      file: 'PNG/harbour-staff.png',
      rect: [71, 265, 114, 238],
      grip: [0.5484, 0.773],
      height: 37,
    },
    {
      id: 'harbour-sword',
      name: 'Breakwater',
      set: 'harbour',
      slot: 'sword',
      file: 'PNG/harbour-sword.png',
      rect: [334, 265, 100, 238],
      grip: [0.4249, 0.799],
      height: 30,
    },
    {
      id: 'harbour-shield',
      name: 'True North',
      set: 'harbour',
      slot: 'shield',
      file: 'PNG/harbour-shield.png',
      rect: [524, 265, 233, 238],
      grip: [0.5, 0.5],
      height: 17,
    },
    {
      id: 'harbour-bow',
      name: 'Sea Curl',
      set: 'harbour',
      slot: 'bow',
      file: 'PNG/harbour-bow.png',
      rect: [840, 265, 113, 238],
      grip: [0.7787, 0.5],
      height: 26,
    },
    {
      id: 'harbour-quiver',
      name: 'Whitecap',
      set: 'harbour',
      slot: 'quiver',
      file: 'PNG/harbour-quiver.png',
      rect: [1082, 265, 140, 238],
      grip: [0.5, 0.5],
      height: 23,
    },
    {
      id: 'oathbreaker-staff',
      name: 'Hollow Vow',
      set: 'oathbreaker',
      slot: 'staff',
      file: 'PNG/oathbreaker-staff.png',
      rect: [67, 521, 123, 238],
      grip: [0.5183, 0.773],
      height: 37,
    },
    {
      id: 'oathbreaker-sword',
      name: 'Severance',
      set: 'oathbreaker',
      slot: 'sword',
      file: 'PNG/oathbreaker-sword.png',
      rect: [313, 521, 143, 238],
      grip: [0.4915, 0.799],
      height: 30,
    },
    {
      id: 'oathbreaker-shield',
      name: 'Black Seal',
      set: 'oathbreaker',
      slot: 'shield',
      file: 'PNG/oathbreaker-shield.png',
      rect: [544, 521, 193, 238],
      grip: [0.5, 0.5],
      height: 17,
    },
    {
      id: 'oathbreaker-bow',
      name: 'Thorn',
      set: 'oathbreaker',
      slot: 'bow',
      file: 'PNG/oathbreaker-bow.png',
      rect: [831, 521, 131, 238],
      grip: [0.7206, 0.5],
      height: 26,
    },
    {
      id: 'oathbreaker-quiver',
      name: 'Blood Quill',
      set: 'oathbreaker',
      slot: 'quiver',
      file: 'PNG/oathbreaker-quiver.png',
      rect: [1084, 521, 137, 238],
      grip: [0.5, 0.5],
      height: 23,
    },
    {
      id: 'starvault-staff',
      name: 'Vesper',
      set: 'starvault',
      slot: 'staff',
      file: 'PNG/starvault-staff.png',
      rect: [63, 777, 130, 238],
      grip: [0.5355, 0.773],
      height: 37,
    },
    {
      id: 'starvault-sword',
      name: 'Starfall',
      set: 'starvault',
      slot: 'sword',
      file: 'PNG/starvault-sword.png',
      rect: [311, 777, 147, 238],
      grip: [0.5066, 0.799],
      height: 30,
    },
    {
      id: 'starvault-shield',
      name: 'Moonveil',
      set: 'starvault',
      slot: 'shield',
      file: 'PNG/starvault-shield.png',
      rect: [550, 777, 181, 238],
      grip: [0.5, 0.5],
      height: 17,
    },
    {
      id: 'starvault-bow',
      name: 'Nightwing',
      set: 'starvault',
      slot: 'bow',
      file: 'PNG/starvault-bow.png',
      rect: [834, 777, 124, 238],
      grip: [0.7044, 0.5],
      height: 26,
    },
    {
      id: 'starvault-quiver',
      name: 'Aster',
      set: 'starvault',
      slot: 'quiver',
      file: 'PNG/starvault-quiver.png',
      rect: [1083, 777, 138, 238],
      grip: [0.5, 0.5],
      height: 23,
    },
  ];
  const ids = new Map(entries.map(q => [q.id, q]));
  function item(a, slot) {
    // Last Light: whoever chose nothing carries the starter kit.
    const key = a?.cosmetics?.[slot] ?? (a?.lit ? 'original' : undefined);
    if (typeof key !== 'string') return null;
    return ids.get(key + '-' + slot) || null;
  }
  function paint(ctx, q, height) {
    const [x, y, w, h] = q.rect,
      [gx, gy] = q.grip,
      width = (height * w) / h;
    ctx.drawImage(wardrobe.armoury, x, y, w, h, -gx * width, -gy * height, width, height);
  }
  function hand(ctx, a, slot, height) {
    const q = item(a, slot);
    if (!q || !wardrobe.armoury) return false;
    paint(ctx, q, slot === 'bow' ? height * 0.94 : height);
    return true;
  }
  function holder(a, look) {
    if (
      a.c !== 2 ||
      !wardrobe.armoury ||
      !wardrobe.holders ||
      (look && look.id !== 'original') ||
      (!look && a.outfit && a.outfit !== 'original')
    )
      return null;
    return item(a, 'quiver');
  }
  function carry(ctx, q, back, tier, step) {
    const z = [1, 1.04, 1.07, 1.09, 1.15][tier];
    ctx.save();
    ctx.scale(z, z);
    ctx.translate(back ? 3.5 : -10.3, back ? -18 : -20);
    ctx.rotate((back ? 0.77 : -0.48) + step * 0.025);
    paint(ctx, q, back ? 26 : 23);
    ctx.restore();
  }
  return { item, hand, holder, carry };
})();

const relicCells = [
  [
    [158, 8, 258, 350],
    [438, 0, 647, 350],
    [789, 0, 974, 351],
  ],
  [
    [136, 366, 276, 706],
    [436, 358, 649, 715],
    [803, 357, 977, 716],
  ],
  [
    [135, 716, 265, 1056],
    [462, 716, 634, 1057],
    [818, 716, 980, 1053],
  ],
  [
    [70, 1073, 323, 1415],
    [402, 1058, 668, 1417],
    [725, 1053, 1055, 1430],
  ],
];
function weaponLayer(q, attack = 0, inlay = null, t = 0, icon = false, actor = null) {
  if (q.slot === 'relic') return relicLayer(q, icon ? 1 : 12);
  const shield = q.slot === 'shield',
    row = shield ? 3 : q.c,
    legend = q.rarity === 4;
  const mid = !shield && q.rarity > 0 && !legend;
  const sheet = mid ? wardrobe.arms : wardrobe.relics;
  if (!sheet) return gearArt(q, attack, inlay);
  const idx = mid
    ? (q.rarity - 1) * 2 + (q.special ? 1 : 0)
    : shield
      ? legend
        ? 2
        : q.rarity
          ? 1
          : 0
      : legend
        ? q.special
          ? 2
          : 1
        : 0;
  const [x, y, r, b] = (mid ? armCells : relicCells)[row][idx];
  const h = icon
    ? 1
    : shield
      ? legend
        ? 22
        : 17 + q.rarity
      : row === 0
        ? legend
          ? 43
          : 37 + q.rarity
        : row === 1
          ? legend
            ? 37
            : 30 + q.rarity
          : legend
            ? 32
            : 26 + q.rarity;
  const w = ((r - x) / (b - y)) * h;
  const grip = shield ? 0.5 : row === 2 ? 0.5 : row === 0 ? 0.735 : 0.79;
  const gx = icon ? 0.5 : row === 2 ? 0.71 : 0.5,
    gy = icon ? 0.5 : grip;
  const col = inlay || q.tint;
  if (legend && !icon) {
    const k = 0.48 + 0.13 * Math.cos(t * 3);
    artGlow(0, shield || row === 2 ? 0 : -h * 0.53, shield ? 16 : 21, col, k + attack * 0.24);
  }
  g.save();
  // Two shields wear another colour. Filter them once; a filter in every frame is very slow on a phone.
  const tone =
    shield &&
    (q.rarity === 1
      ? 'saturate(.6) brightness(1.25)'
      : q.rarity === 3
        ? 'hue-rotate(-19deg) saturate(1.25)'
        : '');
  if (!icon && actor && sfArmoury.hand(g, actor, ['staff', 'sword', 'bow', 'shield'][row], h)) {
  } else if (tone) {
    const key = idx + '/' + q.rarity;
    let cv = toned.get(key);
    if (!cv) {
      cv = document.createElement('canvas');
      cv.width = r - x;
      cv.height = b - y;
      const k = cv.getContext('2d');
      k.filter = tone;
      k.drawImage(sheet, x, y, r - x, b - y, 0, 0, r - x, b - y);
      toned.set(key, cv);
    }
    g.drawImage(cv, -gx * w, -gy * h, w, h);
  } else g.drawImage(sheet, x, y, r - x, b - y, -gx * w, -gy * h, w, h);
  g.restore();
  if (icon) return;
  if (inlay && !shield) {
    line(0, -h * (row === 2 ? 0.26 : 0.48), 0, -3, inlay, 1.05);
    spark(0, -4, 1.55, '#fff8df');
  }
  if (legend) {
    const glint = 1 + Math.sin(t * 4.3) * 0.65 + attack;
    if (row === 2) {
      for (const d of [-1, 1]) spark(-w * 0.5, d * h * 0.42, glint, col);
    } else spark(0, shield ? -1 : row === 1 ? -h * 0.52 : -h * 0.51, glint + 1, '#fffde8');
  }
}
// Relics are painted in runeart.js. Drawn centred, at the given size.
// Second Wind and Rally, until they are painted: a dark tile, a breath of wind and a raised blade.
function plainCharm(q, size) {
  g.save();
  g.scale(size / 64, size / 64);
  g.lineCap = g.lineJoin = 'round';
  const wind = q.id === 'charm-wind',
    v = g.createRadialGradient(0, -4, 2, 0, 0, 34);
  v.addColorStop(0, wind ? '#1f6a5c' : '#8a2f1c');
  v.addColorStop(1, wind ? '#07211f' : '#2a0a08');
  g.fillStyle = v;
  g.strokeStyle = '#120a06';
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(-29, -29, 58, 58, 13);
  g.fill();
  g.stroke();
  const line = (c, w, f) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.beginPath();
      f();
      g.stroke();
    },
    air = () => {
      g.moveTo(-20, -5);
      g.lineTo(4, -5);
      g.arc(4, -12, 7, Math.PI / 2, -Math.PI * 0.9, true);
      g.moveTo(-14, 4);
      g.lineTo(13, 4);
      g.arc(13, 11.5, 7.5, -Math.PI / 2, Math.PI * 0.85);
      g.moveTo(-20, 13);
      g.lineTo(-3, 13);
    },
    blade = () => {
      g.moveTo(-13, 16);
      g.lineTo(14, -17);
      g.moveTo(-15, 3);
      g.lineTo(-1, 15);
      g.moveTo(-18, 20);
      g.lineTo(-13, 16);
    };
  const f = wind ? air : blade;
  line('#0b0705', 11, f);
  line(q.tint, 6.5, f);
  line('#fffbe6', 2.2, f);
  g.restore();
}
function relicLayer(q, size) {
  const im = typeof RUNEART !== 'undefined' && RUNEART.item(q.id);
  if (im) g.drawImage(im, -size / 2, -size / 2, size, size);
  else if (q.id === 'charm-wind' || q.id === 'charm-rally') plainCharm(q, size);
  else artEllipse(0, 0, size * 0.3, size * 0.3, q.tint || '#ffcf62');
}
// A brief glint rides the enchanted hem. Keep the floor clear of permanent auras.
// Fighters on screen this frame. In a crowd the small sparkles of others are left out.
let crowd = 0;
function crownLights(a, t, tier, back, dyed) {
  if (fxOn() && SFX.plain) return;
  if (tier < 2 || (crowd > 8 && a.id !== me && !a.ascended)) return;
  const tone = dyed || ['#7ceaff', '#ffc052', '#68ffbf'][a.c],
    rad = tier === 3;
  const phase = t * 2.35 + a.id;
  for (const d of [-1, 1]) {
    const u = phase + d * 1.6;
    // Knight and Paladin: the new paintings (30 Dec) have their own wings, nothing floats beside them.
    if (rad && a.c === 0 && !a.lit && !a.plain) {
      const x = d * (18.7 + Math.sin(u) * 1.3),
        y = -23 + Math.cos(u) * 2.1;
      artGlow(x, y, 7, tone, 0.62);
      if (a.c === 1) {
        const l = 4 + Math.sin(phase * 2 + d) * 1.3;
        poly('#ffb344', x - 1.6, y, x + d, y - l, x + 1.6, y, x, y + 2);
        poly('#fff5b0', x - 0.75, y, x, y - 2.6, x + 0.75, y, x, y + 1);
      } else {
        poly('#173449', x - 2.3, y, x, y - 4, x + 2.3, y, x, y + 4);
        poly(tone, x - 1.7, y, x, y - 3.3, x + 1.7, y, x, y + 3.3);
        poly('#efffff', x - 1.7, y, x, y - 3.3, x, y + 0.5);
      }
    }
    const v = Math.max(0, Math.cos(u));
    if (v > 0.18) spark(d * (rad ? 13 : 10), -9 + Math.sin(u) * 4, v * (rad ? 2 : 1.4), '#ffffdf');
  }
  if (rad && !back && a.c !== 1) artGlow(0, -23, 6, tone, 0.24);
}
// Earned outfits and promotion marks live in outfits.js, which loads after this file.
const dress = () => (typeof OUTFITS !== 'undefined' ? OUTFITS : null);
function paintedFighter(a, t, step, pace, attack, back, inlay) {
  const tier = regaliaTier(a),
    cls = a.c,
    row = cls * 2 + Number(back);
  const foot = [251, 503, 757, 1013, 1271, 1522][row];
  const sx = tier * 256,
    scale = [0.174, 0.169, 0.171][cls];
  let sy = row * 256;
  const left = -128 * scale;
  let body = wardrobe.regalia;
  const bodyH = foot - sy;
  const dy = -Math.abs(step) * 1.25 + Math.sin(t * 3 + a.id) * 0.34,
    lean = attack * (cls === 1 ? 2 : 1.05);
  const hand = cls === 1 ? 10.3 : cls === 2 ? 13.5 : 11.2,
    handY = cls === 1 ? -8.3 : cls === 2 ? -12.4 : -10.3;
  const weapon = C.gearItem(a, 'weapon'),
    shield = cls === 1 && C.gearItem(a, 'shield');
  const wear = dress(),
    look = wear ? wear.look(a, cls, tier, back) : null,
    dyed = look ? wear.tone(look.id)?.[0] : null;
  const carry = sfArmoury.holder(a, look),
    carryTier = look?.god ? 4 : tier;
  if (carry && !look) {
    body = wardrobe.holders;
    sy = Number(back) * 256;
  }
  const radial = tier === 3,
    shade = dyed || ['#74ddff', '#ffc45c', '#61ffb2'][cls];
  if (radial) artGlow(0, -18, 27, shade, 0.32 + 0.06 * Math.sin(t * 3));
  const fitted = !!(wardrobe.armoury && sfArmoury.item(a, ['staff', 'sword', 'bow'][cls]));
  function swordArm() {
    g.save();
    if (cls === 2 && !back && !fitted) {
      line(9, -10, hand + attack * 3, handY - attack * 2, '#101a23', 4);
      line(9, -10, hand + attack * 3, handY - attack * 2, '#825835', 2.5);
    }
    if (fitted && cls !== 0) {
      const z = look?.god ? 1.13 : 1 + tier * 0.022;
      const hx = cls === 2 ? (back ? 9.4 : 8.6) : 9.35,
        hy = cls === 2 ? -9.2 : -10.15;
      g.translate(hx * z + attack * 0.52, hy * z - attack * 0.32);
    } else g.translate(hand + attack * (cls === 2 ? 3 : 1.5), handY - attack * 2);
    g.rotate(
      cls === 2
        ? fitted
          ? 0.48 + 0.055 * step - 0.16 * attack
          : 0.32 + 0.075 * step - 0.28 * attack
        : cls === 0
          ? 0.32 + attack * 0.69 + step * 0.055
          : 0.32 + attack * 1.42 + step * 0.1,
    );
    // A small knuckle guard sits on top of the grip. The sleeve meets it at the pivot.
    if (cls === 2 && !back) {
      const len = weapon.rarity === 4 ? 15 : 12;
      line(-7 + attack * 6, 0, 6, 0, '#543520', 1.55);
      line(-7 + attack * 6, 0, 6, 0, '#ffeabd', 0.72);
      poly(weapon.rarity ? weapon.tint : '#ffe299', 5, -1.35, 8.5, 0, 5, 1.35);
      if (attack > 0.04) for (let d of [-1, 1]) line(-6, d * len, -7 + attack * 6, 0, '#fff3c9', 0.6);
    }
    weaponLayer(weapon, attack, inlay, t, false, a);
    if (fitted && cls !== 0) g.scale(1.11, 1.14);
    const fist = () => {
      artEllipse(0, 0, 2.4, 2.05, '#141829');
      artEllipse(0, -0.35, 1.81, 1.36, cls === 1 ? '#99a5c4' : '#70503b');
      line(-1, -1.15, 1, -1.15, '#ebc47e', 0.66);
    };
    if (g.canvas === c) small('fist' + (cls === 1), -3, -3, 6, 6, fist);
    else fist();
    g.restore();
  }
  function shieldArm() {
    if (!shield) return;
    g.save();
    g.translate(-10.2, -10.3);
    g.rotate(-0.16 - 0.07 * step + attack * 0.12);
    weaponLayer(shield, attack, null, t, false, a);
    g.restore();
  }
  g.save();
  g.translate(lean, dy);
  g.rotate(0.026 * step + attack * 0.042);
  if (a.promotion && (!a.lit || a.id === p?.id) && wear && !look?.god)
    wear.mark(a, t, cls, back, false, pace);
  if (back) {
    shieldArm();
    swordArm();
  }
  // Only the two boot regions move independently. Keep the head, torso and
  // contour of the cape intact; the same frame and direction drive both arms.
  if (carry && !back) sfArmoury.carry(g, carry, false, carryTier, step);
  if (look)
    wear.body(
      carry ? { ...look, im: wardrobe.holders, x: carryTier * 256, y: Number(back) * 256 } : look,
      scale,
      pace,
      step,
      look.god ? 0.07 + 0.1 * Math.sin(t * 2.6 + a.id) : 0,
    );
  else if (pace > 0.04) {
    const cut = sy + bodyH - 17,
      inner = 49;
    for (let d of [-1, 1]) {
      const boot = sx + 128 + (d < 0 ? -inner : 0);
      g.drawImage(
        body,
        boot,
        cut,
        inner,
        17,
        (d < 0 ? -inner : 0) * scale,
        -17 * scale + d * step * 1.44,
        inner * scale,
        17 * scale,
      );
      const outer = sx + (d < 0 ? 0 : 128 + inner);
      g.drawImage(
        body,
        outer,
        cut,
        128 - inner,
        17,
        left + (outer - sx) * scale,
        -17 * scale,
        (128 - inner) * scale,
        17 * scale,
      );
    }
    g.drawImage(body, sx, sy, 256, bodyH - 16, left, -bodyH * scale, 256 * scale, (bodyH - 16) * scale);
  } else g.drawImage(body, sx, sy, 256, bodyH + 1, left, -bodyH * scale, 256 * scale, (bodyH + 1) * scale);
  if (carry && back) sfArmoury.carry(g, carry, true, carryTier, step);
  crownLights(a, t, tier, back, dyed);
  if (a.promotion && (!a.lit || a.id === p?.id) && wear && !look?.god) wear.mark(a, t, cls, back, true, pace);
  if (!back) {
    shieldArm();
    swordArm();
  }
  g.restore();
}
const armCells = [
  [
    [166, 4, 260, 280],
    [433, 2, 564, 285],
    [674, 2, 828, 285],
    [960, 3, 1106, 286],
    [1208, 2, 1396, 285],
    [1499, 1, 1644, 285],
  ],
  [
    [153, 287, 273, 573],
    [430, 287, 542, 575],
    [692, 287, 826, 576],
    [953, 287, 1102, 576],
    [1217, 287, 1386, 580],
    [1499, 287, 1648, 580],
  ],
  [
    [153, 592, 277, 866],
    [421, 587, 566, 868],
    [700, 587, 830, 867],
    [963, 586, 1116, 868],
    [1231, 590, 1380, 864],
    [1508, 587, 1656, 868],
  ],
];
// The portrait uses the live equipment renderer, independent from the run.
function outfitPortrait(canvas, a, back = false) {
  if (!wardrobe.regalia) return;
  const old = g;
  try {
    g = canvas.getContext('2d');
    const size = canvas.width;
    g.clearRect(0, 0, size, size);
    g.save();
    g.imageSmoothingQuality = 'high';
    const scale = size / 57;
    g.translate(size * 0.46, size * 0.852);
    g.scale(scale, scale);
    artEllipse(
      1,
      1,
      17,
      3.8,
      artRadial(0, 1, 17, [
        [0, '#000b'],
        [0.7, '#0006'],
        [1, '#0000'],
      ]),
    );
    paintedFighter(a, 1.35, 0, 0, 0, back, ['#65f0b5', '#bba2ff', '#ffaf54'][a.infusion]);
    g.restore();
  } finally {
    g = old;
  }
}

function gearIcon(q, size = 56) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size * 2;
  canvas.style.width = canvas.style.height = size + 'px';
  canvas.setAttribute('aria-hidden', 'true');
  const old = g;
  try {
    g = canvas.getContext('2d');
    if (q.slot === 'relic') {
      g.imageSmoothingQuality = 'high';
      g.translate(size, size);
      relicLayer(q, size * 2);
      return canvas;
    }
    const shield = q.slot === 'shield',
      mage = q.c === 0 && !shield,
      knight = q.c === 1 && !shield;
    if (wardrobe.relics && wardrobe.arms) {
      g.translate(size, size);
      g.rotate(shield ? 0 : mage || knight ? 0.47 : -0.35);
      g.scale(size * 1.72, size * 1.72);
      weaponLayer(q, 0, null, 0, true);
      return canvas;
    }
    g.translate(size, size);
    const scale = size / (shield ? 15 : mage ? 29 : knight ? 23 : 24);
    g.scale(scale, scale);
    if (!shield) {
      g.rotate(mage || knight ? 0.53 : -0.52);
      if (mage) g.translate(0, 11);
      else if (knight) g.translate(0, 9);
    }
    gearArt(q);
  } finally {
    g = old;
  }
  return canvas;
}
// Temporary visual regalia: independent of equipped gear, future skins and Ascension.
// These overlays share the existing body/hand anchors; no geometry or hitbox change.
const regaliaNames = ['Adventurer', 'Veteran', 'Elite', 'Radiant'];
// Last Light: the outfit grows with your light. Others see it up to Elite from 10 light on, just as they read '10+' and no more.
// Radiant, from 20 light, is only on your own screen.
const sunTier = (n, own) => (n >= 20 && own ? 3 : n >= 10 ? 2 : n >= 5 ? 1 : 0);
const regaliaTier = a =>
  a.lit && !a.training
    ? sunTier(a.light || 0, a.id === me)
    : a.level >= 8
      ? 3
      : a.level >= 6
        ? 2
        : a.level >= 4
          ? 1
          : 0;
const regaliaPalette = [
  ['#86d8ff', '#b3d9ec', '#325d8c', '#d2efff'],
  ['#ffc66d', '#f2d189', '#9f5830', '#fff0ad'],
  ['#83edb6', '#c4e7a5', '#2a8168', '#deffd1'],
];
function regaliaBody(a, back, wind) {
  const tier = regaliaTier(a);
  if (!tier) return;
  const [gem, metal, deep, light] = regaliaPalette[a.c],
    edge = '#14202b';
  const gold = tier >= 2 ? '#e7c282' : metal;
  // Large textile color blocks survive at normal gameplay scale. At the top
  // tier only, the lining becomes luminous while the core class color stays.
  const hem = tier === 3 ? gem : gold;
  if (a.c !== 1) {
    const skirt = a.c === 0 ? [-12, 10] : [-13, 8];
    poly(edge, skirt[0] - wind * 0.3, -10, -6, -12, 6, -12, skirt[1], -2, 0, 1, skirt[0] - wind * 0.3, 1);
    poly(
      artGradient(-9, -12, 9, 1, [
        [0, deep],
        [0.35, tier === 3 ? gem : deep],
        [0.82, deep],
        [1, edge],
      ]),
      skirt[0] - wind * 0.3,
      -9,
      -5,
      -11,
      5,
      -11,
      skirt[1] - 1,
      -2,
      0,
      0,
      skirt[0] + 1 - wind * 0.3,
      0,
    );
    line(skirt[0] + 1 - wind * 0.3, -1, 0, 0, hem, 1.35);
    line(0, 0, skirt[1] - 1, -2, hem, 1.2);
    if (tier >= 2) {
      for (const x of [-5, 0, 5]) spark(x, -4, 1.15, tier === 3 ? light : gold);
    }
  } else if (tier >= 2) {
    for (const d of [-1, 1]) {
      poly(edge, d * 4 - 3, -8, d * 4 + 3, -8, d * 4 + 3, 1, d * 4 - 3, 1);
      poly(gold, d * 4 - 2, -7, d * 4 + 2, -7, d * 4 + 2, 0, d * 4 - 2, 0);
      line(d * 4 - 1, -6, d * 4 - 1, -1, light, 1);
    }
  }

  // Embroidered hem and central mantle panel. Follow the original cape sway.
  if (back) {
    artShape(
      artGradient(-9, -16, 9, 0, [
        [0, deep],
        [0.55, tier === 3 ? gem : deep],
        [1, deep],
      ]),
      edge,
      0.65,
      () => {
        g.moveTo(-6, -18);
        g.lineTo(6, -18);
        g.lineTo(8, -5);
        g.lineTo(0, -1);
        g.lineTo(-8 - wind * 0.32, -5);
      },
    );
    line(-5, -16, -7 - wind * 0.2, -6, hem, 1.1);
    line(6, -16, 7, -6, hem, 1.1);
    line(-7 - wind * 0.2, -6, 0, -2, hem, 1);
    line(0, -2, 7, -6, hem, 1);
    spark(0, -10, tier === 1 ? 2.4 : 3.8, light);
    if (tier >= 2) {
      line(-4, -6, 0, -3, gold, 1);
      line(0, -3, 4, -6, gold, 1);
    }
  } else {
    // Knight breastplate, mage embroidered stole, paladin leather-and-gilt harness.
    if (a.c === 1) {
      poly(edge, -7, -19, 7, -19, 6, -11, 0, -7, -6, -11);
      poly(
        artGradient(-7, -19, 7, -8, [
          [0, light],
          [0.34, gold],
          [0.65, deep],
          [1, '#413349'],
        ]),
        -6,
        -18,
        6,
        -18,
        5,
        -12,
        0,
        -8,
        -5,
        -12,
      );
      line(-5, -17, 0, -14, light, 1);
      line(0, -14, 5, -17, gold, 0.8);
    } else {
      for (const d of [-1, 1]) {
        poly(edge, d * 4, -20, d * 7, -19, d * 5, -8, d * 2, -5, d * 3, -13);
        poly(gold, d * 4, -19, d * 6, -18, d * 4, -9, d * 3, -7, d * 4, -13);
        line(d * 5, -18, d * 4, -12, light, 0.7);
      }
    }
    if (a.c !== 1) {
      poly(edge, -7, -10, 7, -10, 7, -7, -7, -7);
      line(-7, -10, 7, -10, gold, 0.8);
      poly(gold, -2, -10, 2, -10, 3, -8, 0, -6, -3, -8);
      dot(0, -8, 1, gem);
    }
    spark(0, -14, tier === 1 ? 2 : 3, gem);
  }
  // Shoulder armor is deliberately compact, leaving weapon shapes recognizable.
  for (const d of [-1, 1]) {
    const y = -20,
      x = d * 10;
    artShape(
      artGradient(x - 5, y - 5, x + 5, y + 5, [
        [0, light],
        [0.32, gold],
        [0.68, deep],
        [1, '#293143'],
      ]),
      edge,
      1,
      () => {
        g.moveTo(d * 6, y - 2);
        g.quadraticCurveTo(d * 10, y - 7, d * (tier >= 2 ? 15 : 13), y - 6);
        g.lineTo(d * 13, y + 1);
        g.lineTo(d * 9, y + 3);
        g.lineTo(d * 6, y + 1);
      },
    );
    line(d * 8, y - 3, d * 12, y - 4, light, 1);
    if (tier >= 2) {
      poly(edge, d * 10, y - 4, d * 16, y - 10, d * 14, y - 1, d * 10, y + 2);
      poly(gold, d * 11, y - 4, d * 15, y - 8, d * 13, y - 1);
      dot(d * 10, y - 1, 1.35, gem);
    }
    if (tier === 3) {
      poly(edge, d * 11, y - 3, d * 19, y - 11, d * 16, y + 1, d * 12, y + 5);
      poly(gem, d * 12, y - 3, d * 17, y - 8, d * 15, y);
      line(d * 13, y - 2, d * 17, y - 8, light, 0.9);
    }
  }
}
function regaliaHead(a, back, t) {
  const tier = regaliaTier(a);
  if (!tier) return;
  const [gem, metal, deep, light] = regaliaPalette[a.c],
    edge = '#162130',
    trim = tier >= 2 ? '#e9bd73' : metal;
  const top = a.c === 1 ? -31 : -35;
  if (a.c === 1) {
    if (!back) {
      line(-7, -26, 0, -29, trim, 1.4);
      line(0, -29, 7, -26, trim, 1.4);
      dot(0, -28, 1.6, gem);
    } else {
      line(-6, -27, 6, -27, trim, 1.3);
      spark(0, -23, 2, gem);
    }
  } else if (!back) {
    line(-8, -27, -3, top + 2, trim, 1.3);
    line(-3, top + 2, 1, top, light, 1.05);
    line(1, top, 8, -28, trim, 1.3);
  } else {
    line(-7, top + 5, 0, top, trim, 1.1);
    line(0, top, 7, top + 5, trim, 1);
  }
  if (tier >= 2) {
    for (const d of [-1, 1]) {
      const x = d * 9,
        y = top + 5;
      poly(edge, x, y + 4, x + d * 5, y - 5, x + d * 4, y + 2, x, y + 6);
      poly(trim, x, y + 3, x + d * 4, y - 3, x + d * 3, y + 1);
      if (tier === 3) {
        poly(gem, x + d * 2, y - 2, x + d * 5, y - 8, x + d * 6, y - 3, x + d * 3, y + 2);
        line(x + d * 5, y - 7, x + d * 3, y - 2, light, 0.8);
      }
    }
  }
  if (tier === 3) {
    // Grounded coronet/diadem, not the future Ascension halo.
    if (a.c === 0) {
      for (const d of [-1, 1]) {
        poly(edge, d * 5, top + 2, d * 8, top - 5, d * 10, top, d * 7, top + 4);
        poly(gem, d * 6, top + 1, d * 8, top - 4, d * 9, top, d * 7, top + 3);
        line(d * 8, top - 4, d * 7, top, light, 0.8);
      }
    }
    if (a.c === 2) {
      for (const d of [-1, 1]) {
        poly(edge, d * 7, top + 3, d * 13, top - 3, d * 12, top + 3, d * 8, top + 6);
        poly(gem, d * 8, top + 3, d * 12, top - 2, d * 11, top + 3, d * 8, top + 5);
        line(d * 9, top + 3, d * 12, top - 2, light, 0.8);
      }
    }
    const y = top + 1;
    poly(edge, -6, y + 2, -7, y - 3, -3, y - 1, 0, y - 6, 3, y - 1, 7, y - 3, 6, y + 2);
    poly(trim, -5, y + 1, -6, y - 2, -3, y, 0, y - 5, 3, y, 6, y - 2, 5, y + 1);
    dot(0, y - 1, 1.7, gem);
    spark(0, y - 1, 1.2, light);
  }
}
function regaliaStreak(a, t) {
  if (a.kills < 3 || a.lit) return;
  // Discrete gold pips on the trailing edge, not another ability telegraph.
  const n = a.kills >= 10 ? 3 : a.kills >= 6 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 7,
      y = 10 + Math.abs(x) * 0.12;
    poly('#493222', x - 3, y, x, y - 3, x + 3, y, x, y + 3);
    poly('#ffce80', x - 2, y, x, y - 2, x + 2, y, x, y + 2);
  }
}
function gildedMage(a, t, step, wind, attack, back, high, inlay) {
  const edge = '#101b28',
    trim = '#bc9d66',
    glint = '#f2d9a1',
    cyan = high ? '#ffab63' : '#7ae8f0';
  const sway = step * 1.4,
    lean = attack * 1.1;
  // Boots, tapered body and cloth, kept under the feet anchor.
  for (const d of [-1, 1])
    artShape(
      artGradient(d * 4 - 3, -8, d * 4 + 3, 4, [
        [0, '#45606b'],
        [0.44, '#263843'],
        [1, '#111923'],
      ]),
      edge,
      1.1,
      () => {
        const x = d * 3.5,
          y = step * d * 2;
        g.moveTo(x - 3, -8 + y);
        g.lineTo(x + 2.7, -8 + y);
        g.lineTo(x + 3.1, 2 + y);
        g.quadraticCurveTo(x, -0.1 + y, x - 3.8, 2 + y);
        g.lineTo(x - 4, -2 + y);
      },
    );
  g.translate(lean, -Math.abs(step) * 1.2 + Math.sin(t * 3 + a.id) * 0.35);
  // Cape trails with gait instead of shifting the hitbox.
  artShape(
    artGradient(-14, -29, 14, 1, [
      [0, '#556a87'],
      [0.33, '#253f66'],
      [0.72, '#1a2e47'],
      [1, '#111e33'],
    ]),
    edge,
    1.7,
    () => {
      g.moveTo(-8, -25);
      g.quadraticCurveTo(-14, -20, -12 - wind, -11);
      g.quadraticCurveTo(-16 - wind, -3, -14 - wind, 1);
      g.quadraticCurveTo(-6 + sway, -3, -1, 1);
      g.quadraticCurveTo(8, -5, 11, -1);
      g.quadraticCurveTo(8, -14, 7, -24);
    },
  );
  line(-12 - wind, -1, -5, -4, trim, 0.9);
  line(-5, -4, 0, 0, trim, 0.9);
  artShape(
    artGradient(-10, -23, 10, -3, [
      [0, '#587ca8'],
      [0.35, '#344e76'],
      [0.72, '#233753'],
      [1, '#152537'],
    ]),
    edge,
    1.3,
    () => {
      g.moveTo(-7, -23);
      g.quadraticCurveTo(0, -26, 8, -22);
      g.lineTo(7, -12);
      g.lineTo(10, -2);
      g.quadraticCurveTo(0, 1, -9, -3);
      g.lineTo(-7, -13);
    },
  );
  // Layered quilted robes, embossed clasp, and shoulder pieces.
  line(-6, -19, -1, -5, '#87949788', 1);
  line(2, -19, 7, -4, '#101d2f', 1.1);
  poly('#28313f', -8, -10, 8, -10, 8, -7, -8, -7);
  line(-8, -10, 8, -10, trim, 0.85);
  artShape(glint, edge, 0.55, () => {
    g.moveTo(0, -12);
    g.lineTo(3, -9);
    g.lineTo(0, -6);
    g.lineTo(-3, -9);
  });
  for (const d of [-1, 1]) {
    artShape(
      artGradient(d * 9 - 5, -23, d * 9 + 5, -15, [
        [0, '#9f9e89'],
        [0.26, '#716255'],
        [0.65, '#324863'],
        [1, '#1d2b3c'],
      ]),
      edge,
      1.1,
      () => {
        g.moveTo(d * 5, -24);
        g.quadraticCurveTo(d * 12, -24, d * 12, -19);
        g.lineTo(d * 10, -15);
        g.lineTo(d * 5, -17);
      },
    );
    line(d * 6, -23, d * 11, -20, trim, 1);
  }
  regaliaBody(a, back, wind);
  // Hood retains front/back direction; use rounded curves for a painterly silhouette.
  artShape(
    artGradient(-12, -38, 11, -18, [
      [0, '#7f9abd'],
      [0.27, '#435f87'],
      [0.58, '#263b5d'],
      [1, '#16263d'],
    ]),
    edge,
    1.65,
    () => {
      g.moveTo(-12, -24);
      g.quadraticCurveTo(-12, -32, -5, -37);
      g.quadraticCurveTo(0, -41, 6, -36);
      g.quadraticCurveTo(12, -32, 12, -24);
      g.lineTo(8, -17);
      g.quadraticCurveTo(1, -14, -7, -18);
    },
  );
  if (back) {
    line(-8, -25, -4, -35, '#9cb6c370', 1);
    line(-4, -35, 1, -38, trim, 1);
    spark(0, -25, 2.4, trim);
  } else {
    artShape(
      artRadial(1, -26, 12, [
        [0, '#253040'],
        [0.63, '#131d2b'],
        [1, '#0a111d'],
      ]),
      trim,
      0.85,
      () => {
        g.moveTo(-7, -22);
        g.quadraticCurveTo(-6, -31, 1, -34);
        g.quadraticCurveTo(8, -32, 9, -25);
        g.lineTo(5, -19);
        g.lineTo(-2, -18);
      },
    );
    line(-6, -30, 1, -35, glint, 0.85);
    line(1, -35, 7, -31, '#af9873', 0.9);
    for (const x of [-2, 4]) {
      artGlow(x, -26, 5, cyan, 0.38);
      line(x - 1, -26, x + 1, -26, cyan, 1.3);
    }
    poly('#334664', -5, -22, 5, -21, 8, -18, 0, -16, -6, -19);
  }
  spark(1, -15, 2.1, glint);
  regaliaHead(a, back, t);
  // Held staff and arm rotate quickly on basic attack, not when movement changes.
  g.translate(12, -13);
  g.rotate(0.15 + attack * 0.78 + step * 0.055);
  const equipped = C.gearItem(a, 'weapon');
  if (equipped?.rarity) {
    gearArt(equipped, attack, inlay);
    artEllipse(0, 0.3, 3.8, 2.8, '#ae805e');
    artEllipse(0, -0.7, 2.8, 1.8, '#dcc29b');
    return;
  }
  artShape(
    artGradient(-2, -14, 2, 12, [
      [0, '#b6aea4'],
      [0.4, '#916743'],
      [0.8, '#70513b'],
      [1, '#312a2b'],
    ]),
    edge,
    1,
    () => {
      g.moveTo(-2, -15);
      g.lineTo(2, -15);
      g.lineTo(1.4, 14);
      g.lineTo(-1.6, 14);
    },
  );
  line(0, -13, 0, 10, inlay || trim, 1.3);
  line(-3, 4, 3, 4, trim, 1.5);
  line(-3, 9, 3, 9, trim, 1.6);
  artShape(trim, edge, 0.95, () => {
    g.moveTo(-6, -17);
    g.lineTo(-8, -25);
    g.lineTo(-4, -22);
    g.lineTo(0, -16);
    g.lineTo(4, -22);
    g.lineTo(8, -25);
    g.lineTo(6, -17);
    g.lineTo(0, -11);
  });
  artGlow(0, -25, high ? 22 : 14, inlay || cyan, 0.54 + attack * 0.35);
  artShape(
    artGradient(-4, -31, 4, -18, [
      [0, '#f2feff'],
      [0.35, inlay || cyan],
      [0.7, high ? '#c86b3d' : '#3e94ba'],
      [1, '#244151'],
    ]),
    edge,
    0.8,
    () => {
      g.moveTo(0, -33);
      g.lineTo(5, -25);
      g.lineTo(0, -17);
      g.lineTo(-5, -25);
    },
  );
  line(0, -32, -2, -25, '#ffffff', 1.1);
  dot(-1, -27, 1.4, '#f7ffff');
  artEllipse(0, 0.3, 3.8, 2.8, '#ae805e');
  artEllipse(0, -0.7, 2.8, 1.8, '#dcc29b');
}
// v56: swirls and orbit around a hero, in Last Light. What he wears comes from light.js.
function lightborne(a, t) {
  const o =
      a.lit && typeof LIGHT !== 'undefined' && typeof ORBITS !== 'undefined'
        ? LIGHT.worn(a, t, crowd > 8)
        : null,
    Q = o && lever();
  if (!o) {
    fighter(a, t);
    return;
  }
  if (Q) {
    o.lite = (a.id === me ? Q.mine : Q.orbit) | 0;
    if (Q.trails === 0 && a.id !== me) o.trails = false;
    // The weakest phones: in a crowd only you and a god keep the swirls, everybody keeps his orbit.
    if (Q.plain && crowd > 6 && a.id !== me && !a.ascended) {
      o.strength = 0;
      if (o.piece === 'none') {
        fighter(a, t);
        return;
      }
    }
  }
  ORBITS.draw(g, t + a.id * 0.7, o, () => fighter(a, t));
}
function fighter(a, t) {
  const cls = a.c,
    mage = !cls,
    tank = cls === 1,
    high = C.advanced(a),
    edge = '#111426',
    brass = '#dc9142',
    shine = '#fff1b6';
  const [deep, cloth, lit] = [
    ['#192862', '#2d57c1', '#71cfff'],
    ['#621633', '#bc3340', '#ff8651'],
    ['#104539', '#138764', '#66efac'],
  ][cls];
  // Equipped forge effects are visible as solid weapon inlays, not extra particles.
  const inlay = ['#65f0b5', '#bba2ff', '#ffaf54'][a.infusion];
  // By number, not by object: in an online game every fighter is a new object in every picture.
  const who = a.id ?? a,
    was = gait.get(who),
    last = was && was.life === a.life && Math.hypot(was.x - a.x, was.y - a.y) < 3 ? was : undefined,
    speed =
      last && t > last.t ? Math.min(1, Math.hypot(last.x - a.x, last.y - a.y) / ((t - last.t) * 3.2)) : 0;
  const pace = last && t === last.t ? last.pace : speed;
  if (was) {
    was.x = a.x;
    was.y = a.y;
    was.t = t;
    was.pace = pace;
    was.life = a.life;
  } else {
    if (gait.size > 200) gait.clear();
    gait.set(who, { x: a.x, y: a.y, t, pace, life: a.life });
  }
  const step = Math.sin(t * 15 + a.id) * pace,
    wind = pace * (2 + Math.cos(t * 14) * 2);
  // Continuous, eased weapon motion from real cast timestamps. On instant
  // hits we start the follow-through immediately; no artificial cast delay.
  const swing = (cd, delay, span) => {
    if (!Number.isFinite(cd) || cd <= 0) return 0;
    const age = t - (cd - delay);
    if (age < -0.03 || age > span) return 0;
    return age < 0.035
      ? 0.28 + 0.72 * vxSmooth((age + 0.03) / 0.065)
      : 1 - vxSmooth((age - 0.035) / (span - 0.035));
  };
  let attack = Math.max(
    swing(a.cd[0], C.classes[cls].skills[0][1], 0.27),
    swing(a.cd[1], C.classes[cls].skills[1][1], 0.4),
  );
  for (let i = 0; i < (a.bookCD?.length || 0); i++)
    if (C.books[cls]?.[i]) attack = Math.max(attack, swing(a.bookCD[i], C.books[cls][i][2], 0.33));
  for (const i of [0, 4, 6, 7, 10])
    if (C.runes[i])
      attack = Math.max(attack, swing(a.runeCD?.[i], C.innate(cls, i) ? 3 : C.runes[i].delay, 0.26));
  const back = Math.sin(a.angle) < -0.72;
  g.save();
  g.scale(Math.cos(a.angle) < 0 ? -1 : 1, 1);
  if (wardrobe.regalia) {
    paintedFighter(a, t, step, pace, attack, back, inlay);
    g.restore();
    return;
  }
  if (mage) {
    gildedMage(a, t, step, wind, attack, back, high, inlay);
    g.restore();
    return;
  }
  for (const d of [-1, 1]) {
    const y = -5 + step * d * 2;
    rect(d * 4 - 3, y, 7, 8, edge);
    rect(d * 4 - 2, y + 2, 5, 3, '#754634');
    rect(d * 4 - 1, y + 4, 4, 1, brass);
  }
  g.translate(0, -Math.abs(step) * 1.5 + Math.sin(t * 3 + a.id) * 0.45);
  // Split cloak, with a bright selvedge on the outside fold.
  poly(edge, -7, -22, 5, -18, 10, -3, 1, 0, -5, -3, -16 - wind, -1, -12, -12);
  poly(deep, -7, -21, 4, -18, 8, -4, -1, -2, -5, -5, -14 - wind, -3, -10, -12);
  poly(cloth, -8, -17, -4, -13, -10 - wind, -5, -14 - wind, -3);
  line(-13 - wind, -4, -7, -6, brass, 1.4);
  poly(edge, -8, -19, 7, -19, 10, -3, -8, -3);
  poly(tank ? '#8894b0' : cloth, -7, -18, 6, -18, 8, -5, -7, -5);
  poly(tank ? '#46506e' : deep, -6, -17, 1, -11, 6, -15, 6, -6, -6, -6);
  line(-6, -18, 5, -8, brass, 2);
  rect(-7, -10, 14, 3, edge);
  rect(0, -10, 4, 3, gold);
  for (const d of [-1, 1])
    at(d * 8, -16, () => {
      dot(0, 0, tank ? 6 : 4, edge);
      dot(0, -0.4, tank ? 5 : 3.3, tank ? '#707f9c' : deep);
      line(-3, -2, 2, -3, tank ? '#e1f3ff' : lit, 2);
      line(-3, 2, 3, 1, gold, 1.4);
    });
  regaliaBody(a, back, wind);
  if (tank) {
    const shield = C.gearItem(a, 'shield');
    if (shield?.rarity) {
      at(-8, -11, () => gearArt(shield));
    } else {
      poly(edge, -11, -20, -2, -20, 0, -9, -8, -3, -16, -8, -17, -18);
      poly(brass, -11, -19, -3, -18, -2, -10, -8, -5, -15, -9, -15, -17);
      poly(deep, -10, -18, -4, -17, -4, -10, -8, -7, -14, -10, -14, -16);
      poly(cloth, -9, -18, -9, -7, -14, -10, -14, -16);
      spark(-9, -13, 4, shine);
    }
    poly(edge, -10, -18, -10, -27, -6, -32, 4, -33, 10, -27, 10, -18, 3, -14, -5, -15);
    poly('#8093ac', -8, -19, -8, -27, -4, -31, 4, -31, 8, -27, 8, -19, 3, -16, -5, -17);
    poly('#e2eef5', -7, -26, -4, -30, 3, -30, -1, -25);
    poly('#46536e', -8, -23, 8, -25, 8, -18, 3, -16, -5, -17);
    if (!back) {
      rect(-5, -24, 14, 4, edge);
      rect(-3, -23, 10, 1, '#ffb457');
      rect(2, -26, 2, 9, gold);
      line(-6, -25, 8, -26, shine, 1.4);
    }
    poly(edge, 3, -30, 4, -36, -4, -38, -12, -36, -14, -30, -7, -32, -3, -29);
    poly(cloth, 2, -31, 2, -35, -5, -37, -11, -35, -12, -32, -7, -34, -3, -31);
    line(-8, -35, 0, -35, lit, 1.4);
  } else {
    if (!mage) {
      for (let j = 0; j < 3; j++) {
        line(-6, -14, -16 + j * 3, -28, '#b67b45', 1.5);
        line(-16 + j * 3, -28, -14 + j * 3, -25, '#feebbb', 2);
      }
    }
    poly(edge, -10, -17, -11, -26, -6, -33, 1, -36, 8, -31, 11, -22, 8, -16, -2, -14);
    poly(cloth, -9, -18, -9, -26, -5, -32, 1, -34, 7, -30, 9, -22, 7, -17, -3, -16);
    poly(deep, -8, -18, -9, -26, -2, -31, 6, -30, 9, -21, 6, -18);
    line(-7, -28, 0, -33, lit, 2);
    if (!back) {
      poly(edge, -6, -19, -4, -26, 3, -30, 8, -26, 9, -20, 5, -17, 0, -17);
      line(-6, -21, -4, -26, gold, 1.4);
      line(-4, -26, 3, -30, shine, 1.4);
      line(3, -30, 9, -25, gold, 1.3);
      for (const x of [0, 6]) {
        rect(x - 1, -24, 3, 2, lit);
        rect(x, -24, 1, 2, '#fff');
      }
      poly(deep, -4, -20, 3, -19, 9, -21, 6, -16, 0, -15);
    } else spark(0, -24, 4, gold);
    line(-6, -17, 1, -14, brass, 2);
    spark(1, -14, 2.4, shine);
  }
  regaliaHead(a, back, t);
  g.translate(11, -12);
  g.rotate(tank ? 0.13 + attack * 1.26 : mage ? 0.13 + attack * 0.42 : 0.05 + step * 0.1 - attack * 0.24);
  const equipped = C.gearItem(a, 'weapon');
  if (equipped?.rarity) {
    gearArt(equipped, attack, inlay);
  } else if (mage) {
    const hue = high ? '#ff8b38' : '#4ce6ff';
    rect(-2, -11, 4, 22, edge);
    rect(-1, -10, 2, 20, brass);
    rect(-2, 6, 4, 2, gold);
    poly(gold, -6, -16, -4, -10, 0, -7, 4, -10, 6, -16, 2, -11, 0, -10, -2, -11);
    light(0, -15, high ? 17 : 12, hue);
    poly(hue, 0, -23, 4, -16, 0, -10, -4, -16);
    spark(0, -16, 3, '#fff');
    if (high)
      for (let i = 0; i < 3; i++) {
        let f = t * 3 + i * 2.094;
        dot(7 * Math.cos(f), -15 + 7 * Math.sin(f), 1.4, shine);
      }
    if (inlay) {
      line(0, -9, 0, 5, inlay, 2);
      poly(edge, -5, -16, 0, -23, 5, -16, 0, -10);
      poly(inlay, -3, -16, 0, -21, 3, -16, 0, -12);
      dot(0, -16, 1.3, '#fff5da');
    }
  } else if (tank) {
    const w = high ? 4.8 : 2.8,
      l = high ? 24 : 17;
    rect(-1, -2, 3, 10, wood);
    dot(0, 7, 2, gold);
    poly(edge, -w - 1, -3, -w - 1, -l + 5, 0, -l - 2, w + 1, -l + 5, w + 1, -3);
    poly(high ? '#54bfea' : '#a4b9d1', -w, -3, -w, -l + 5, 0, -l, w, -l + 5, w, -3);
    poly('#f0ffff', -w, -3, -w, -l + 5, 0, -l, 0, -3);
    if (high) {
      line(0, -6, 0, -18, '#398ade', 1.4);
      spark(0, -12, 2, shine);
    }
    rect(-6, -4, 13, 3, brass);
    rect(-5, -4, 11, 1, shine);
    dot(0, -3, 2, gold);
    if (inlay) {
      line(0, -l + 5, 0, -6, edge, 2.5);
      line(0, -l + 5, 0, -6, inlay, 1.4);
      dot(0, -3, 2.2, inlay);
    }
  } else {
    const span = high ? 18 : 13;
    for (const d of [-1, 1]) {
      line(-3, d * span, -7 + attack * 10, 0, '#eaffdc', 0.9);
      for (const [color, w] of [
        [edge, 4],
        [high ? gold : '#dd9255', 2],
      ]) {
        line(-3, d * span, 4, d * span * 0.58, color, w);
        line(4, d * span * 0.58, 6, 0, color, w);
      }
      if (high) poly('#81ffbd', -6, d * (span + 2), 1, d * (span - 4), -4, d * (span - 2));
    }
    line(-8, 0, 10, 0, shine, 1.6);
    poly(lit, 8, -3, 14, 0, 8, 3);
    if (inlay)
      for (const d of [-1, 1]) {
        line(-3, d * span, 4, d * span * 0.58, inlay, 2);
        line(4, d * span * 0.58, 6, 0, inlay, 1.5);
        dot(-3, d * span, 1.5, '#fff5da');
      }
  }
  dot(0, 0, 3.2, edge);
  dot(0, -0.5, 2.3, '#bf7944');
  g.restore();
}

// A tiny sun beside the name shows which classes this player took to the summit.
function nameSun(rays, plate) {
  if (fxOn() && SFX.later(() => nameSun(rays, plate))) return;
  g.font = 'bold 9px system-ui';
  ASCEND.emblem(g, -g.measureText(plate).width / 2 - 9, -51, 6.5, rays);
}
// The look of an Ascended lives in ascend.js, which loads after this file.
const asc = () => (typeof ASCEND !== 'undefined' ? ASCEND : null);
let footShade = null;
function ownRing(from, to) {
  g.lineCap = 'butt';
  for (const [col, w] of [
    ['#0b2a2a', 3.4],
    ['#a8ffe5', 1.8],
  ]) {
    g.beginPath();
    g.ellipse(0, 1.5, 16.5, 9.5, 0, from, to);
    g.strokeStyle = col;
    g.lineWidth = w;
    g.stroke();
  }
}
function actor(a, t) {
  const jolt = fxOn() ? SFX.actor(a, t, p) : 0;
  if (jolt) g.translate(jolt, 0);
  let color = C.classes[a.c].color,
    self = a.id === me;
  if (!self && !farAbove) {
    let mark = a.marks[me];
    if (C.allied(p, a)) ring(0, 0, 17, '#91ff93', 2);
    if (p.focus === a.id) {
      if (p.c === 0 && a.freezeImmune > t)
        label('Ice immune ' + Math.ceil(a.freezeImmune - t) + 's', 0, -93, '#bdfaff', 9);
      asc()?.engaged(a, p, t);
    }
    if (!asc() && mark?.end > t) {
      for (let i = 0; i < mark.n; i++) at(i * 9 - 4, -70, () => poly(gold, 0, -4, 4, 0, 0, 4, -4, 0));
      rect(-10, -64, (20 * (mark.end - t)) / 3.2, 1, gold);
    }
  }
  if (a.blessEnd > t) ring(0, 0, 17, a.blessing === 0 ? '#ffd55a' : '#83f3ff', 2, t * 2, t * 2 + 4.9);
  if (!fxOn() && a.wardEnd > t && a.ward > 0) vxWard(t, 22, 'ward');
  if (a.slow > t) ring(0, 0, 13, '#a1ceff', 2);
  if (!footShade) {
    footShade = document.createElement('canvas');
    footShade.width = 120;
    footShade.height = 72;
    const k = footShade.getContext('2d'),
      w = k?.createRadialGradient?.(60, 36, 0, 60, 36, 60);
    if (w?.addColorStop) {
      for (const [n, q] of [
        [0, '#050b12b8'],
        [0.64, '#050b1268'],
        [1, '#050b1200'],
      ])
        w.addColorStop(n, q);
      k.beginPath();
      k.ellipse(60, 36, 60, 36, 0, 0, 7);
      k.fillStyle = w;
      k.fill();
    }
  }
  g.drawImage(footShade, -12, -7, 30, 18);
  if (a.buff > t || a.sprint > t || a.runUntil > t || a.haste > t) {
    if (!fxOn())
      vxDash({ ...a, rush: a.c === 1 && a.buff > t ? a.rush : a.angle }, t, a.c === 2 ? '#ffedb8' : color);
    if (a.buff > t) ring(0, 0, 15, color + 'bb', 1.2);
  }
  // Your own ring: one ellipse on the street around your feet. The same line, only its front half,
  // is drawn again above fire and smoke, so you never lose yourself. Both always share one shape.
  if (self) {
    ownRing(0, Math.PI * 2);
    if (fxOn()) SFX.later(() => ownRing(0.12, Math.PI - 0.12));
  }
  regaliaStreak(a, t);
  if (a.chill > t && !asc()) ring(0, -11, 19, '#9beaff', 2);
  if (fxOn()) {
    // Spell light throws a shadow; a dash leaves afterimages of the painted fighter.
    const sh = SFX.shadow((a.x - a.z) * S, (a.y - a.z) * S);
    if (sh) {
      g.save();
      g.rotate(sh[0]);
      g.globalAlpha *= sh[1];
      artEllipse(19, 0, 21, 6.5, '#0a0612');
      g.restore();
    }
    const tr = SFX.ghost(a);
    if (tr)
      for (const [i, al] of [
        [3, 0.1],
        [6, 0.18],
        [9, 0.28],
      ]) {
        const q = tr[i];
        if (!q || tr.length < 10) continue;
        g.save();
        g.translate(q[0] - (a.x - a.z) * S, q[1] + 13 - (a.y - a.z) * S);
        g.globalAlpha *= al;
        fighter(a, t);
        g.restore();
      }
  }
  const god = a.ascended && asc();
  if (god && s.wraths?.length) asc().windup(a, s, t, false);
  if (asc() && a.plates?.until > t) asc().plates(a, s, t, false);
  if (asc() && a.pact?.until > t) asc().pact(a, t, false);
  if (asc() && a.bound?.until > t) asc().cuffs(a, t, false);
  g.save();
  if (a.veil > t) g.globalAlpha = 0.48;
  if (god) {
    god.under(a, t);
    const k = god.scale(a);
    g.save();
    g.scale(k, k);
    lightborne(a, t);
    g.restore();
    god.over(a, t);
  } else lightborne(a, t);
  if (asc()) asc().ailing(a, t);
  g.restore();
  if (asc() && a.ascended && s.wraths?.length) asc().windup(a, s, t, true);
  if (asc()) {
    if (self) {
      asc().wallTick(a, t);
      asc().ready(a, t);
    } else if (!farAbove) asc().threat(a, t);
  }
  if (asc() && a.plates?.until > t) asc().plates(a, s, t, true);
  if (asc() && a.hunted > t) asc().hunted(a, t);
  if (asc() && a.pact?.until > t) asc().pact(a, t, true);
  if (asc() && a.bound?.until > t) asc().cuffs(a, t, true);
  const hid =
    (self || (p.focus === a.id && !C.allied(p, a) && Math.hypot(a.x - p.x, a.y - p.y) < 9)) &&
    fxOn() &&
    SFX.covered?.(a);
  if (hid > 0)
    SFX.later(() => {
      g.save();
      g.globalAlpha = (self ? 0.9 : 0.62) * hid * (a.veil > t ? 0.5 : 1);
      if (god) {
        const k = god.scale(a);
        g.scale(k, k);
      }
      fighter(a, t);
      g.restore();
    });
  if (a.fizzle > t) {
    const k = (a.fizzle - t) / 0.4,
      r = 7 + 6 * k;
    g.save();
    g.globalAlpha = Math.min(1, k * 3);
    ring(0, -15, r, '#37172b', 5);
    ring(0, -15, r, '#ff8368', 3);
    line(-r * 0.7, -15 + r * 0.7, r * 0.7, -15 - r * 0.7, '#fff0c8', 3);
    g.restore();
  }
  if (a.frozenUntil > t || a.iceBurst > t || (!asc() && a.chill > t)) {
    const ice = a.frozenUntil > t,
      burst = !ice && a.iceBurst > t,
      phase = burst ? 1 - (a.iceBurst - t) / 0.24 : 0;
    g.save();
    g.globalAlpha = 1 - phase;
    for (const i of ice || burst ? [-2, -1, 0, 1, 2] : [-2, 2]) {
      const x = i * (6 + phase * 6),
        y = 3 - phase * (12 + 4 * (i % 2)),
        h = ice ? 13 + Math.abs(i) * 3 : 6,
        w = ice ? 5 : 3;
      poly('#409be2', x - w, y - 2, x + i, y - h, x + w, y - 2, x, y + 1);
      poly('#ccffff', x - w, y - 2, x + i, y - h, x, y);
    }
    g.restore();
  }
  // Someone just out of the ice: the crossed snowflake says how long another freeze is useless.
  if (
    p?.c === 0 &&
    !self &&
    a.freezeImmune > t &&
    !(a.frozenUntil > t) &&
    (a.team == null || a.team !== p.team)
  ) {
    g.save();
    g.translate(25, -42);
    dot(0, 0, 7, '#08131dcc');
    for (let k = 0; k < 3; k++) {
      const v = (k * Math.PI) / 3;
      line(Math.cos(v) * 4.5, Math.sin(v) * 4.5, -Math.cos(v) * 4.5, -Math.sin(v) * 4.5, '#9fc4d6', 1.4);
    }
    line(-5, 5, 5, -5, '#ff8368', 2);
    ring(
      0,
      0,
      7,
      '#ff8368',
      2,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * Math.min(1, (a.freezeImmune - t) / 3.2),
    );
    g.restore();
  }
  if (a.root > t) {
    ring(0, 0, 15, '#632e12', 5);
    ring(0, 0, 15, '#ffd174', 2);
    for (const x of [-12, 12]) poly('#fff1bc', x - 3, 3, x, -7, x + 3, 3);
  }
  if (a.wind)
    for (let i = 0; i < 3; i++) spark(Math.sin(i * 2 + t * 3) * 15, -(i * 12 + t * 21) % 36, 3, '#77ffbb');
  if (!fxOn() && a.guard > t) vxWard(t, 21, 'guard');
  if (farAbove) return;
  g.save();
  g.translate(0, -6 - (god ? god.lift(a) : a.promotion && !a.lit ? 4 : 0));
  const plate =
      (isRival(a)
        ? '⚔ '
        : typeof BUILDS !== 'undefined' && !self && a.posse != null && BUILDS.comrade(a)
          ? '☀ '
          : '') +
      a.name +
      (s.sun
        ? a.light >= 1
          ? '  ☀' + (self ? Math.floor(a.light) : LIGHT.count(a))
          : ''
        : a.kills >= 3 && a.godsLeft == null
          ? '  ★' + a.kills
          : ''),
    title = god ? a.ascended.name || 'Ascended' : a.title;
  if (title && god)
    label(god ? String(title).toUpperCase() : String(title), 0, -59, god ? '#ffcf62' : '#e3cf9f', 7.5);
  if (a.rays && asc()) nameSun(a.rays, plate);
  label(
    plate,
    0,
    -48,
    god && !self && a.team == null
      ? '#ffe6a6'
      : a.team != null
        ? a.team
          ? '#ff8080'
          : '#80baff'
        : self
          ? '#a2ffe1'
          : isRival(a)
            ? '#ffcd73'
            : 'white',
    9,
  );
  const bar = () => {
    rect(-16, -45, 32, 5, '#070d14');
    rect(-15, -44, 30, 3, '#493843');
    rect(-15, -44, 30 * Math.max(0, a.hp / C.maxHP(a)), 3, self ? '#8fd7aa' : '#df7770');
    rect(-15, -44, 30 * Math.max(0, a.hp / C.maxHP(a)), 1, self ? '#d6f5d9' : '#ffd2a6');
    if (!self) asc()?.combo(a, t);
  };
  if (!(fxOn() && SFX.later(bar))) bar();
  g.restore();
}
// Cache the static walls, roof or cutaway separately per building and visible level.
// v60: the streets and the sewer are painted in small pieces, long before you need them. Every piece finds the brush and the dice as the
// last one left them, so the picture is the same as in one go. Who needs it at once gets the rest at once.
const paintJobs = {};
function paintBits(name, ms) {
  const key = [materialReady, cityPainted, typeof lever === 'function' ? lever()?.bg || 0 : 0].join();
  let o = paintJobs[name];
  if (!o || o.key !== key) {
    const cv = document.createElement('canvas');
    cv.fine = typeof lever === 'function' ? lever()?.bg || 2 : 2;
    o = paintJobs[name] = {
      key,
      cv,
      brush: null,
      dice: 0,
      run: (name === 'street' ? streetBits : sewerBits)(cv),
    };
  }
  const old = g,
    dice = seed,
    end = ms === Infinity ? ms : performance.now() + ms;
  let done = false;
  if (o.brush) {
    g = o.brush;
    seed = o.dice;
  }
  try {
    do done = o.run.next().done;
    while (!done && (end === Infinity || performance.now() < end));
  } catch (e) {
    delete paintJobs[name];
    throw e;
  } finally {
    o.brush = g;
    o.dice = seed;
    g = old;
    seed = dice;
  }
  if (done) delete paintJobs[name];
  return done ? o.cv : null;
}
const paintAll = name => paintBits(name, Infinity);
const buildings = new Map();
function cachedHouse(h, level) {
  const layer = houseLayer(h, level);
  g.drawImage(
    layer,
    (h.x - level) * S - 8,
    (h.y - level) * S - 8,
    (h.w + level) * S + 16,
    (h.h + level) * S + 16,
  );
}
function houseLayer(h, level) {
  const key = h.x + ',' + h.y + ',' + level;
  let layer = buildings.get(key);
  const x = (h.x - level) * S - 8,
    y = (h.y - level) * S - 8;
  if (!layer) {
    layer = document.createElement('canvas');
    const fine = lever()?.bg || ART_SCALE;
    layer.width = ((h.w + level) * S + 16) * fine;
    layer.height = ((h.h + level) * S + 16) * fine;
    const screen = g;
    try {
      g = layer.getContext('2d');
      g.scale(fine, fine);
      g.translate(-x, -y);
      house(h, level);
    } finally {
      g = screen;
    }
    if (buildings.size >= 32) buildings.delete(buildings.keys().next().value);
    buildings.set(key, layer);
  }
  return layer;
}

// When big spells overlap, the edge of an enemy warning is drawn once more above the glow.
function warnEdge(s, o, p, t) {
  if (t >= o.start || o.id === p.id || Math.hypot(o.x - p.x, o.y - p.y) > o.r + 3) return;
  const by = s.players.find(a => a.id === o.id);
  if (by && C.allied(p, by)) return;
  const r = o.r * S,
    u = vxClamp((o.start - t) / 0.9);
  SFX.later(() => {
    ring(0, 0, r, '#2a0c14', 3.6);
    ring(0, 0, r, '#ffb46a', 1.9);
    ring(0, 0, Math.max(1, r * (1 - u)), '#fff0c0', 1.3);
  });
}
// Classic effects: is a big blast painted over this fighter right now?
const smothered = (p, t) => {
  for (const f of vxEvents.values())
    if (
      f.type === 'ring' &&
      (f.tier >= 2 || f.effect === 'Meteor') &&
      f.r < 5 &&
      t - (f.end - f.life) < 0.55 &&
      Math.hypot(f.x - p.x, f.y - p.y) < f.r + 0.4
    )
      return true;
  return false;
};
const failedEffects = new WeakSet();
// Reach and blast of a rune as it is right now. C.runeShape is the source; without it only the known steps.
function runeGuide(p, id, q, s) {
  if (!p.runes || !C.runeBook) return null;
  const rid = Object.keys(C.runeBook).find(
    k => C.runeBook[k].action === id && (C.runeBook[k].c == null || C.runeBook[k].c === p.c),
  );
  if (!rid) return null;
  if (C.runeShape) {
    try {
      const o = C.runeShape(p, rid, q, s);
      if (o) return o;
    } catch {}
  }
  const n = C.runeTier(p);
  return (
    {
      meteor: { reach: 7, r: n ? 2.6 : 2, count: n > 2 ? 3 : 1, spacing: 2.2 },
      sunder: { reach: 7, r: n ? 2.4 : 1.75, count: n > 2 ? 3 : 1, spacing: 1.9, along: 1 },
      snare: { reach: 6, r: n > 1 ? 1.3 : 0.85, count: n > 2 ? 3 : 1, spacing: 1.6 },
      frostnova: { r: n ? 4 : 3, self: 1 },
      hook: { reach: n ? 9 : 7, ...(n > 2 ? { ring: 5 } : {}) },
    }[rid] || null
  );
}
// Take the cursor through the current camera every frame, including while kiting.
function castGuide(s, p, id, cursor) {
  const q = point(cursor),
    book = (id >= 12 && id <= 16) || id === 20;
  const raised = book || id === 4 || id === 6 || id === 17 || id === 2;
  if (raised && !cursor.drag) q.y += 12 / S;
  const angle = Math.atan2(q.y - p.y, q.x - p.x),
    dist = C.D(p, q);
  const x = (p.x - p.z) * S,
    y = (p.y - p.z) * S;
  const px = b => (b.x - p.z) * S,
    py = b => (b.y - p.z) * S;
  const tint = p.c === 0 ? '#84eaff' : p.c === 2 ? '#8cffcd' : '#ffc676';
  function lane(b, col, offset = 0, width = 2) {
    vxAimLane(x, y - offset, px(b), py(b) - offset, col, s.time, width);
  }
  if (id === 4) {
    const beam = p.c === 0,
      offsets = beam ? C.rays(p.special) : C.volleySpread(p.special);
    const range = beam ? 8 : p.special === 0 ? 19 * 0.62 : p.special === 1 ? 13 * 0.84 : 13 * 0.88;
    for (const delta of offsets) {
      const b = C.endpoint(s, p, angle + delta, range);
      if (beam) line(x, y - 12, px(b), py(b) - 12, tint + '36', S * 1.1);
      lane(b, delta ? tint : '#fff7cf', 12, delta ? 1.5 : 2.5);
      dot(px(b), py(b) - 12, 3, tint);
    }
    vxAimTarget(px(q), py(q) - 12, 7, '#d7faff', s.time);
    return;
  }
  const rt = C.runeTier?.(p) || 0,
    shape = runeGuide(p, id, q, s);
  if (id === 23) {
    // chains: who gets caught, and how far he may walk
    const reach = C.craft?.chains.reach || 6.5,
      n = C.craft?.chains.count[rt] || 1,
      near = s.players
        .filter(
          o =>
            o.id !== p.id &&
            o.hp > 0 &&
            o.z === p.z &&
            !C.allied(p, o) &&
            !(o.veil > s.time) &&
            C.D(p, o) <= reach,
        )
        .sort((a, b) => C.D(q, a) - C.D(q, b))
        .slice(0, n);
    asc()?.leash(x, y, (C.craft?.chains.r[rt] || 4) * S, s.time);
    if (near.length && C.D(q, near[0]) < 3)
      for (const b of near) {
        lane(b, '#b9aeff', 10, 2);
        vxAimTarget(px(b), py(b), 16, '#b9aeff', s.time);
      }
    else {
      const b = C.endpoint(s, p, angle, Math.min(reach, dist));
      lane(b, '#ff8f86', 10, 1.6);
      vxAimTarget(px(b), py(b), 10, '#ff8f86', s.time);
    }
    return;
  }
  if (id === 24) {
    // decoy: where the copies run
    for (const d of rt >= 3 ? [0, -0.6, 0.6] : [0]) {
      const b = C.endpoint(s, p, angle + d, C.craft?.decoy.reach || 9);
      lane(b, '#7ff5e8', 0, d ? 1.8 : 2.8);
      const m = C.D(p, b) > 4.2 ? C.endpoint(s, p, angle + d, 3.4) : b;
      asc()?.arrow(px(m), py(m), angle + d, '#7ff5e8');
    }
    return;
  }
  if (id === 25) {
    vxAimTarget(x, y, 20, '#ff6a70', s.time);
    return;
  }
  if ((id === 16 && p.c !== 2) || (id === 20 && p.c === 2)) {
    const b = C.jumpTarget(s, p, q),
      col = p.root > s.time || p.frozenUntil > s.time || C.safe(p) || C.D(p, b) < 0.01 ? '#ff7668' : tint;
    lane(b, col);
    dot(px(b), py(b), 14, col + '42');
    ring(px(b), py(b), 14, col, 2);
    ring(px(b), py(b), 5, '#fff8dd', 2);
    return;
  }
  if (shape && (shape.r || shape.ring)) {
    const col = id === 13 && p.c === 0 ? '#81eaff' : '#ffc178',
      at = shape.spots?.length ? shape.spots : null,
      reach = shape.reach || 7;
    // rings around yourself: what the spell will touch
    if (shape.inner || (shape.ring && shape.r))
      asc()?.leash(x, y, (shape.inner || shape.ring) * S, s.time, '#d6f6ff');
    if (shape.self || (at && at.length === 1 && C.D(at[0], p) < 0.05)) {
      vxAimTarget(x, y, (shape.r || shape.ring) * S, col, s.time);
      return;
    }
    if (shape.ring) asc()?.leash(x, y, shape.ring * S, s.time);
    if (shape.r) {
      const e = C.endpoint(s, p, angle, Math.min(reach, dist)),
        n = shape.count || 1,
        gap = shape.spacing || 0,
        spots =
          at ||
          Array.from({ length: n }, (_, i) => {
            const d = (i - (n - 1) / 2) * gap,
              along = shape.along;
            return {
              x: e.x + (along ? Math.cos(angle) : -Math.sin(angle)) * d,
              y: e.y + (along ? Math.sin(angle) : Math.cos(angle)) * d,
            };
          });
      lane(e, col);
      for (const b of spots) vxAimTarget(px(b), py(b), shape.r * S, col, s.time);
      return;
    }
  }
  const area =
    id === 0
      ? C.fireball(p, s).radius
      : id === 8
        ? 1.65
        : id === 10
          ? 1.35
          : id === 11
            ? 2
            : id === 14 && p.c !== 2
              ? p.c === 0
                ? 2
                : 1.75
              : id === 16
                ? 0.85
                : 0;
  if (area) {
    const b =
      id === 10 || id === 11 || id === 16 ? q : C.endpoint(s, p, angle, Math.min(id === 0 ? 8 : 7, dist));
    const col = id === 8 ? '#81eaff' : '#ffc178';
    lane(b, col);
    vxAimTarget(px(b), py(b), area * S, col, s.time);
    return;
  }
  if (id === 7 || id === 2 || id === 1) {
    vxAimTarget(px(q), py(q), 14, tint, s.time);
    return;
  }
  const b = C.endpoint(
    s,
    p,
    angle,
    id === 17
      ? p.c === 1
        ? 1.85 + (C.advanced(p) ? 0.6 : 0) + p.perks[1] * 0.32
        : p.c === 2
          ? (C.advanced(p) ? 17 : 13) * 0.88
          : 10 * 0.88
      : id === 6
        ? 4
        : id === 12 && p.c === 1
          ? 2
          : id === 13 && p.c === 2
            ? 18 * 0.48
            : id === 22
              ? 14 * 0.66
              : book && p.c === 2
                ? 14 * 0.66
                : shape?.reach || 7,
  );
  lane(b, tint, 12);
  vxAimTarget(px(b), py(b) - 12, 5, tint, s.time);
}

function draw(s, p) {
  try {
    paintFrame(s, p);
    if (fxOn()) SFX.finish();
  } catch (error) {
    if (!fxOn()) throw error;
    SFX.fail(error);
    paintFrame(s, p);
  }
}
// v61: who stands on a roof (or on a skywalk) above you is in your line of sight, as long as that roof is drawn. You see him and what he does,
// but not his name, health or light: for that you have to go up.
let roofView = [],
  roofSpan = false,
  farAbove = false;
function lookUp(p) {
  roofView = p.z < 0 ? [] : C.homes.filter(h => h.n > p.z && C.top(p, h) === h.n);
  roofSpan = p.z === 0 && !C.span(p);
}
function aloft(o, p) {
  if (p.z < 0 || !(o.z > p.z)) return false;
  for (const h of roofView) if (o.z === h.n && C.inH(o, h)) return true;
  return roofSpan && o.z === 1 && C.span(o);
}
function paintFrame(s, p) {
  lookUp(p);
  const w = innerWidth,
    h = innerHeight;
  // Keep input coordinates in CSS pixels. Limit backing-store cost on dense displays.
  const light = fxOn() && SFX.plain,
    pixels = Math.min(
      fxOn() && SFX.light ? 700000 : fxOn() && SFX.lean ? 1000000 : 1500000,
      lever()?.px || 1e9,
    ),
    // Large screens: below high quality the picture may be a little less sharp than the screen, otherwise a lower level changes nothing there.
    least = { medium: 0.85, low: 0.7 }[typeof QUALITY !== 'undefined' ? QUALITY.level : ''] || 1,
    density = Math.max(least, Math.min(devicePixelRatio || 1, 2, Math.sqrt(pixels / (w * h))));
  const width = Math.round(w * density),
    height = Math.round(h * density);
  if (c.width !== width || c.height !== height) {
    c.width = width;
    c.height = height;
  }
  const sx = width / w,
    sy = height / h;
  // Portrait phones get a closer camera; fighters were too small there.
  zoom = Math.round(S * sx * Math.max(h > w ? 0.9 : 0.78, Math.min(w / 530, h / 330, 2.7))) / (S * sx);
  ox = w * 0.5 - (p.x - p.z) * S * zoom;
  oy = h * 0.54 - (p.y - p.z) * S * zoom;
  if (s.skill) {
    const q = DUELUI.look();
    ox -= q[0] * S * zoom;
    oy -= q[1] * S * zoom;
  }
  const left = -ox / zoom,
    right = (w - ox) / zoom,
    up = -oy / zoom,
    bottom = (h - oy) / zoom;
  const visible = (x, y, r) => x + r >= left && x - r <= right && y + r >= up && y - r <= bottom;
  if (!bg) ground();
  g.setTransform(1, 0, 0, 1, 0, 0);
  // Ground and sea together cover the whole screen, so a colour under them is only needed until they are painted.
  const covered = p.z >= 0 && materialReady;
  if (!covered) {
    g.fillStyle = p.z < 0 ? '#09101e' : '#135967';
    g.fillRect(0, 0, width, height);
  }
  g.setTransform(zoom * sx, 0, 0, zoom * sy, ox * sx, oy * sy);
  g.imageSmoothingEnabled = true;
  const fx3 = fxOn() && SFX.begin(s, p, zoom, ox, oy, w, h);
  if (p.z < 0) below(s, p, visible);
  else {
    seaAround(left, right, up, bottom);
    if (!materialReady && (left < 0 || right > 1472 || up < 0 || bottom > 1344))
      for (let i = 0; i < 1250; i++) {
        let x = ((i * 163) % 3200) - 800,
          y = ((i * 239) % 2100) - 600;
        if ((x < 0 || y < 0 || x > 1472 || y > 1344) && visible(x, y, 24))
          rect(x + Math.sin(s.time + i) * 4, y, 8 + (i % 11), 2, '#90d5cb40');
      }
    const ww = C.W * S,
      hh = C.H * S;
    // Static offshore scenery sits well beyond the playable edge.
    for (const [x, y, turn] of [
      [-139, 405, 0.16],
      [ww + 146, 614, -0.18],
      [-183, 1050, -0.55],
      [ww + 192, 102, -0.37],
    ])
      if (visible(x, y, 66)) {
        at(x, y, () => {
          g.rotate(turn);
          cityProp('harborCraft', -36, -51, 72, 102, harborCraft);
        });
      }
    g.drawImage(bg, -QUAY_MARGIN, -QUAY_MARGIN, ww + 2 * QUAY_MARGIN, hh + 2 * QUAY_MARGIN);
    if (!light)
      for (const a of C.temples)
        if (visible(a.x * S, a.y * S, 94)) {
          at(a.x * S, a.y * S, () => {
            for (let j = 0; j < 12; j++) {
              const angle = j * 2.4 + s.time * 0.33,
                dist = 39 + 13 * Math.cos(j + s.time);
              spark(
                Math.cos(angle) * dist,
                Math.sin(angle) * dist,
                1.3 + Math.sin(j * 3 + s.time * 2),
                '#fffac9',
              );
            }
          });
        }
  }
  if (s.party && p.z === 0)
    for (const [i, b] of s.party.bases.entries()) {
      const x = b.x * S,
        y = b.y * S,
        col = i ? '#ff5555' : '#5599ff';
      ring(x, y, S, col, 3);
      ring(x, y, S * 1.35, col + '88', 2);
      at(x, y, () => {
        rect(-12, -7, 24, 14, '#555967');
        rect(-9, -5, 18, 10, col);
        label(i ? 'RED BASE' : 'BLUE BASE', 0, 24, col, 12);
      });
    }
  if (s.party?.mode === 'siege' && p.z === 0) {
    const { gate: g, keep: k } = s.party;
    ring(k.x * S, k.y * S, 1.5 * S, '#e9c878', 3);
    at(k.x * S, k.y * S, () => label('KEEP', 0, -20, '#e9c878', 12));
    at(g.x * S, g.y * S, () => {
      if (g.hp > 0) {
        rect(-14, -32, 28, 32, '#73503b');
        rect(-14, -38, (28 * g.hp) / 100, 4, '#e9c878');
      }
      label(g.hp > 0 ? 'GATE ' + g.hp + '%' : 'BREACHED', 0, -45, '#fff', 12);
    });
  }
  if (s.party?.mode === 'ctf')
    for (const [i, f] of s.party.flags.entries())
      if (f.z === p.z) {
        const x = (f.x - f.z) * S,
          y = (f.y - f.z) * S;
        at(x, y, () => {
          rect(-2, -32, 3, 32, '#fff');
          rect(1, -32, 20, 13, i ? '#ff5555' : '#5599ff');
          label(f.carrier != null ? 'FLAG CARRIER' : i ? 'RED FLAG' : 'BLUE FLAG', 0, -38, '#fff', 10);
        });
      }
  crowd = 0;
  for (const a of s.players)
    if (a.hp > 0 && (a.z === p.z || aloft(a, p)) && visible((a.x - a.z) * S, (a.y - a.z) * S, 40)) crowd++;
  let t = s.time,
    list = [],
    add = (o, f, effect = false, high = false) => {
      if (
        (o.z === p.z || (high && aloft(o, p))) &&
        visible(
          (o.x - o.z) * S,
          (o.y - o.z) * S,
          o.beam || o.type === 'beam'
            ? Math.max(300, (o.r || 0) * S + 35)
            : Math.max(85, (o.r || 0) * S + 40, o.type === 'Meteor' ? 180 : 0),
        )
      )
        list.push({ o, f, effect });
    };
  if (p.z >= 0) {
    if (!light && left < 795 && right > 665)
      for (let i = 0; i < 90; i++) {
        let y = (i * 43) % 1344;
        if (!C.bridge(y / 32))
          rect(688 + ((t * 11 + i * 23) % 93), y, 5 + Math.cos(i + t) * 4, 1, '#afffea38');
      }
    for (let a of C.temples)
      if (visible(a.x * S, a.y * S, 100)) {
        artGlow(a.x * S, a.y * S, 93, '#db9247', 0.18);
        ring(a.x * S, a.y * S, 59 + Math.sin(t * 3) * 0.65, '#e4c57e', 1.5);
        label(a.x < 20 ? 'DAWN' : 'DUSK', a.x * S, a.y * S - 84, '#edc890', 10);
      }
    if (!s.duel && !p.z) {
      for (const a of C.temples) if (p.combatUntil > t) ring(a.x * S, a.y * S, 61, '#ff8366', 3);
    }
    for (const m of C.markets) {
      const h = C.home(m);
      if (!s.duel && h && !p.z) {
        const text = '◆ ' + (m.z ? '↑ ' + m.z + 'F' : 'TRADE');
        label(text, C.mid(h) * S, (h.y + h.h) * S + 13, '#8effd0', 10);
        label(text, C.mid(h) * S, (h.y - h.n) * S - 7, '#8effd0', 10);
      }
      add(m, () => {
        cityProp('shop' + m.name, -48, -52, 91, 92, () => shop(m));
        if (!s.duel) {
          label('◆ ' + m.name, 0, cityPainted ? -37 : -29, '#92ffcf', 10);
        }
      });
    }
  }
  for (const bag of s.loot || [])
    add(bag, () => {
      const my = C.claim(bag, p, t),
        ready = my && (my.gold || my.n);
      if (!ready) g.globalAlpha = 0.45;
      artEllipse(2, 3, 11, 6, '#10182080');
      const painted = cityPic('gold', -13, -19, 26);
      if (!painted) {
        bevelPoly(
          artGradient(-6, -9, 4, 5, [
            [0, bag.gold ? '#e1ad62' : '#6eadae'],
            [1, bag.gold ? '#8f572b' : '#325b74'],
          ]),
          '#402c23',
          1.2,
          -5,
          -11,
          -8,
          -4,
          -7,
          3,
          0,
          7,
          7,
          3,
          8,
          -4,
          5,
          -11,
        );
        line(-5, -10, 5, -10, '#d8bc84', 2);
        line(-4, -12, 1, -14, '#e2bd82', 1.4);
        line(1, -14, 5, -11, '#e2bd82', 1.4);
      }
      label(
        !ready ? Math.ceil(bag.publicAt - t) + 's' : my.gold ? my.gold + 'g' : C.runes[bag.slot].name,
        0,
        -20,
        my?.gold ? '#ffed96' : '#bcfaff',
        10,
      );
      if (!painted) {
        rect(-4, -13, 8, 3, '#ffda82');
        dot(1, -5, 3, '#ffe79d');
      }
      ring(0, -5, 11 + Math.sin(t * 5), bag.end - t < 4 ? '#ff8b67' : bag.gold ? '#ffce61' : '#89e3ff', 1.5);
      if (bag.gear && asc()) asc().lootGear(bag.gear, t);
    });
  if (s.sun) LIGHT.paint(list, visible, t);
  if (s.war)
    for (const q of s.war.shrines)
      if (q.z === p.z && visible((q.x - q.z) * S, (q.y - q.z) * S, 120))
        list.push({
          o: { x: q.x, y: q.y - C.war.r * 0.8, z: q.z },
          effect: true,
          f() {
            g.translate(0, C.war.r * 0.8 * S);
            WAR.shrine(q, t);
          },
        });
  for (let a of s.boxes) add(a, () => crateStack(a));
  for (const o of s.fields || [])
    add(
      o,
      () => {
        if (fx3) SFX.field(o, t);
        vxField(o, t);
        if (fx3 && o.z === p.z) warnEdge(s, o, p, t);
      },
      true,
      true,
    );
  for (let a of s.walls)
    add(
      a,
      () => {
        if (fx3) SFX.wall(a, t);
        wardStone(a, t);
      },
      false,
      true,
    );
  for (const a of s.players)
    if (a.hp > 0) {
      if (a.echo)
        add(a.echo, () => {
          const q = a.echo,
            b = C.endpoint(s, q, q.angle);
          g.setLineDash([6, 5]);
          vxAimLane(0, -10, (b.x - q.x) * S, (b.y - q.y) * S - 10, '#f8ceff', t, 2);
          ring(0, -10, 5 + Math.max(0, q.end - t) * 13, '#ed92ff', 2);
        });
      add(
        a,
        () => {
          if (a.beam)
            for (const d of C.rays(a.beam.style)) {
              const b = C.endpoint(s, a, a.beam.angle + d);
              vxAimLane(0, -10, (b.x - a.x) * S, (b.y - a.y) * S - 10, '#ff8269', t, 2.8, true);
            }
          if (a.pursuit > t) ring(0, 0, 20, '#ffc462', 2, -1.57, -1.57 + (6.28 * (a.pursuit - t)) / 3);
          farAbove = a.z !== p.z;
          try {
            actor(a, t);
          } finally {
            farAbove = false;
          }
        },
        false,
        true,
      );
    }
  if (asc()) {
    for (const q of s.decoys || []) add(q, () => asc().decoy(q, s, p, t));
    // chains hang between two fighters: sorted with the one nearer to the camera
    for (const b of s.players)
      if (b.bound?.until > t && b.hp > 0) {
        const o = s.players.find(o => o.id === b.bound.id);
        if (o && o.hp > 0 && o.z === b.z)
          add(
            { x: b.x, y: Math.max(b.y, o.y) + 0.01, z: b.z, beam: true, r: 9 },
            () => asc().tether(o, b, p, t, Math.max(b.y, o.y) + 0.01),
            true,
            true,
          );
      }
  }
  for (const a of s.shots)
    add(
      a,
      () => {
        if (fx3) {
          SFX.shot(a, t);
          if (!a.pierced && !a.spell && a.color !== C.classes[2].color) return;
        }
        vxShot(a, t);
        if (!fx3 && a.tier)
          for (let i = 1; i <= a.tier; i++)
            vxSpark(
              -Math.cos(a.angle) * i * 7,
              -12 - Math.sin(a.angle) * i * 7,
              3 + a.tier - i * 0.6,
              a.tier > 2 ? '#ffe08a' : a.color || '#ffffff',
              t * 5,
            );
      },
      true,
      true,
    );
  // Local, bounded visual tails survive only long enough to fade. The simulation
  // and remote snapshot are read-only; no delayed damage or extra projectile.
  for (const f of vxCollect(s, p, visible))
    if (!failedEffects.has(f))
      add(
        f,
        () => {
          // Up there you see the spells and the blows, not the numbers.
          if (f.z !== p.z) {
            if (fx3) {
              SFX.event(f, s, p);
              if (f.effect === 'Hook') vxRender(f, t);
            } else if (f.type !== 'hit' && !f.text) vxRender(f, t);
            return;
          }
          if (!fx3) {
            vxRender(f, t);
            asc()?.grow(f, t);
            asc()?.badge(f, s, p, t);
            return;
          }
          SFX.event(f, s, p);
          if (f.type === 'hit') vxNumber(f, t - (f.end - f.life));
          else if (f.type === 'progress' && f.text && t < f.end) {
            SFX.anchor(f);
            label(f.text, 0, -62 - (1 - (f.end - t) / f.life) * 16, f.color, 13);
          } else if (f.effect === 'Hook') vxRender(f, t);
          asc()?.badge(f, s, p, t);
        },
        true,
        true,
      );
  list.sort((a, b) => a.o.y - b.o.y);
  const paint = ({ o, f, effect }) => {
    g.save();
    if (fx3) SFX.anchor(o);
    try {
      g.translate((o.x - o.z) * S, (o.y - o.z) * S);
      f();
    } catch (error) {
      oops(error, 'paint');
      if (!effect) {
        if (fx3) throw error;
        return;
      }
      failedEffects.add(o);
      if (p.stats) p.stats.effectFault = { type: o.type, name: error.name, time: Math.round(t) };
      console.warn('Skipped Sunfall effect', o.type, error);
    } finally {
      g.restore();
    }
  };
  drawHatches(s, p, false);
  if (fx3) SFX.ground(g);
  if (s.skill) DUELUI.ground(t);
  if (p.z >= 0)
    for (let h of C.homes) {
      let level = C.top(p, h);
      if (
        (h.x + h.w) * S + 8 < left ||
        (h.y + h.h) * S + 8 < up ||
        (h.x - level) * S - 8 > right ||
        (h.y - level) * S - 8 > bottom
      )
        continue;
      list = list.filter(a => {
        let o = a.o;
        if (C.inH(o, h) ? o.z < level : o.x < h.x + h.w && o.y < h.y + h.h) {
          paint(a);
          return false;
        }
        return true;
      });
      cachedHouse(h, level);
      if (!p.z && !s.duel && h.y >= 30) {
        const x = (h.x - level) * S - 10,
          y = (h.y + 3) * S;
        dot(x, y, 10, '#09242a');
        ring(x, y, 10, '#68f3cf', 1.5);
        label('↔', x, y + 5, '#a4fff8', 15);
      }
    }
  if (!p.z && !s.duel) {
    const h = C.hall;
    for (const y of [h.y - 0.5, h.y + h.h + 0.5])
      label('◆ CITY HALL', C.mid(h) * S, y * S, p.combatUntil > t ? '#ff8b67' : '#92ffe4', 10);
  }
  if (p.z >= 0 && p.z <= 1)
    for (let [x, y] of C.walks) {
      if (p.z === 0 && C.span(p)) continue;
      at((x - 1) * S, (y - 1) * S, () =>
        architectureDetail('timber-skywalk', -12, -9, 120, 88, timberSkywalk),
      );
    }
  if (!s.duel) {
    const h = C.home(p),
      m = h && C.markets.find(o => C.home(o) === h);
    if (m && p.z !== m.z) {
      const ladder = C.stairs(h, p.z < m.z ? p.z : p.z - 1);
      label(
        'Trade ' + (p.z < m.z ? '↑' : '↓') + ' ' + (m.z ? m.z + 'F' : 'G'),
        (ladder.x - p.z) * S,
        (ladder.y - p.z) * S - 20,
        '#8effd0',
        10,
      );
    }
  }
  drawHatches(s, p, true);
  list.forEach(paint);
  // Classic effects paint a falling sun over the street: keep your own hero on top of it.
  if (
    !fx3 &&
    p.hp > 0 &&
    ((s.fields || []).some(
      o => o.type === 'Sunfall' && o.z === p.z && Math.hypot(o.x - p.x, o.y - p.y) < o.r + 1,
    ) ||
      smothered(p, t))
  )
    at((p.x - p.z) * S, (p.y - p.z) * S, () => {
      const k = p.ascended && asc() ? asc().scale(p) : 1;
      g.globalAlpha = p.veil > t ? 0.45 : 0.88;
      ring(0, 0, 12, '#a8ffe5', 1.4);
      g.scale(k, k);
      fighter(p, t);
    });
  if (asc()) {
    asc().sky(s, p);
    asc().hush(s, p);
  }
  if (typeof trackAim === 'function') trackAim();
  if (typeof trigger !== 'undefined' && trigger?.spear) {
    const b = spearTarget(trigger),
      angle = b ? Math.atan2(b.y - p.y, b.x - p.x) : trigger.angle;
    if (angle != null) {
      const hit = C.endpoint(s, p, angle, 7);
      vxAimLane(
        (p.x - p.z) * S,
        (p.y - p.z) * S - 10,
        (hit.x - p.z) * S,
        (hit.y - p.z) * S - 10,
        b ? '#ffc075' : '#ff6262',
        s.time,
        2.1,
      );
    }
  } else if (typeof trigger !== 'undefined' && trigger?.angle != null) {
    const hit = C.endpoint(s, p, trigger.angle, 8);
    vxAimLane(
      (p.x - p.z) * S,
      (p.y - p.z) * S - 10,
      (hit.x - p.z) * S,
      (hit.y - p.z) * S - 10,
      '#f8e9be',
      s.time,
      1.8,
    );
  }
  const held = typeof heldCast !== 'undefined' && heldCast && mouse ? heldCast : null;
  if (held && held.id !== 3) return castGuide(s, p, held.id, mouse);
  const target = held
    ? { ...mouse, i: 4 }
    : aim || (typeof armed !== 'undefined' && armed === 3 && mouse ? { ...mouse, i: 4 } : null);
  if (target?.cancel) return;
  if (target?.pin != null && target.i !== 4 && !target.auto) return castGuide(s, p, target.pin, target);
  if (target && p.c === 0 && target.pin === 0) {
    const q = point(target),
      dir = Math.atan2(q.y - p.y, q.x - p.x);
    const end = C.endpoint(s, p, dir, Math.min(8, C.D(p, q)));
    const x = (end.x - p.z) * S,
      y = (end.y - p.z) * S,
      r = C.fireball(p, s).radius * S;
    vxAimLane((p.x - p.z) * S, (p.y - p.z) * S, x, y, '#ffc075', s.time, 1.5);
    vxAimTarget(x, y, r, '#ffbc70', s.time);
    return;
  }
  if (target?.drag && p.c === 2 && (target.i === 1 || target.pin === 4)) {
    const theta = Math.atan2(target.dy, target.dx),
      x = (p.x - p.z) * S,
      y = (p.y - p.z) * S;
    const spread = C.volleySpread(p.special);
    for (const offset of spread) {
      const b = C.endpoint(s, p, theta + offset, 8);
      vxAimLane(
        x,
        y - 10,
        (b.x - p.z) * S,
        (b.y - p.z) * S - 10,
        offset ? '#a0fcec' : '#fffbd9',
        s.time,
        offset ? 1 : 1.9,
      );
    }
    ring(x + target.dx * S, y + target.dy * S - 10, 6, '#efffff', 2);
    return;
  }
  if (target && !target.auto && (target.drag || target.i === 4 || target.i === 'box')) {
    let q = point(target),
      x = (q.x - p.z) * S,
      y = (q.y - p.z) * S;
    if (target.i === 4 || target.i === 'box') {
      let a = C.tile(q.x, q.y, p.z),
        box = target.i === 'box' ? s.boxes.find(o => o.id === target.id) : null,
        stack = s.boxes.find(o => o.z === a.z && C.D(o, a) < 0.1 && o.count === 1 && o !== box);
      let ok = box
        ? C.check(s, p, a, box) || (stack && C.D(a, p) < 4.7)
        : C.check(s, p, a) && p.cd[4] <= s.time && (s.duel || p.runes || p.stock[3]) && !p.beam;
      g.strokeStyle = ok ? '#58ffbe' : '#ff5e65';
      g.lineWidth = 2;
      g.strokeRect((a.x - p.z) * 32 - 15, (a.y - p.z) * 32 - 15, 30, 30);
      rect((a.x - p.z) * 32 - 15, (a.y - p.z) * 32 - 15, 30, 30, ok ? '#36ffbf50' : '#ff463d66');
    } else {
      let b = C.endpoint(s, p, Math.atan2(q.y - p.y, q.x - p.x));
      line((p.x - p.z) * 32, (p.y - p.z) * 32, (b.x - p.z) * 32, (b.y - p.z) * 32, '#fff9', 2);
      ring(x, y, 7, 'white');
    }
  }
}

initArtMaterials();
loadWardrobe();
if (typeof SFX !== 'undefined') SFX.init();

if (typeof Image !== 'undefined')
  for (const [id, file] of [
    ['armoury', 'armoury.webp'],
    ['holders', 'armoury-paladin.webp'],
  ]) {
    const pic = new Image();
    pic.onload = () => {
      wardrobe[id] = pic;
      if (typeof paintRevision !== 'undefined') paintRevision++;
      if (typeof refreshPortraits === 'function')
        try {
          refreshPortraits();
        } catch {}
      if (typeof OUTFITS !== 'undefined') for (const f of OUTFITS.waiting) f();
    };
    pic.src = file;
  }
