// Other traffic: a sedan, an SUV, a pickup and a transport truck. Each body is one smooth skin stretched over
// cross-sections, the way a car designer lofts a shape. Windows, seams, lamps and grilles are drawn on to it, and
// the wheel arches are cut out of it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { monotoneCubic, clamp01, lerp } from '../drive-story.js';
import { canvasTexture, rng } from './util.js';

// Every curve runs nose (−) to tail (+) in metres. `top` is the silhouette, `belt` the bottom of the side windows,
// `plan` half the width seen from above. `screen` and `back` are where the windscreen and rear window start and end.
const TYPES = {
  sedan: { base: .2, wheel: .335, tyre: .23, arches: [-1.42, 1.4], roof: .6, doors: [-.92, .12, 1.12], pillar: .16,
    top: [[-2.36, .68], [-2.2, .77], [-1.7, .89], [-1.0, .99], [-.25, 1.36], [.15, 1.45], [.65, 1.44], [1.2, 1.29], [1.78, 1.09], [2.2, 1.07], [2.34, 1.0]],
    belt: [[-2.36, .62], [-1.6, .82], [-.9, .92], [1.4, 1.0], [2.34, .93]], plan: [[-2.36, .7], [-2.12, .82], [-1.5, .9], [0, .92], [1.4, .91], [2.05, .85], [2.34, .74]], screen: [-.97, -.1], back: [.92, 1.74], lampY: [.6, .72], tailY: [.82, .95] },
  suv: { base: .26, wheel: .375, tyre: .25, arches: [-1.42, 1.42], roof: .67, doors: [-.95, .1, 1.08], pillar: .13, glassEnd: 2.02,
    top: [[-2.3, .86], [-2.15, .97], [-1.6, 1.07], [-1.05, 1.14], [-.4, 1.55], [0, 1.69], [.7, 1.71], [1.6, 1.66], [1.86, 1.58], [2.16, 1.18], [2.3, 1.08]],
    belt: [[-2.3, .8], [-1.6, .98], [-.9, 1.06], [1.6, 1.13], [2.3, 1.03]], plan: [[-2.3, .76], [-2.08, .88], [-1.5, .95], [0, .96], [1.6, .95], [2.1, .9], [2.3, .82]], screen: [-1.02, -.2], back: [1.8, 2.12], lampY: [.76, .89], tailY: [.88, 1.06] },
  pickup: { base: .34, wheel: .41, tyre: .27, arches: [-1.78, 1.76], roof: .69, doors: [-1.05, -.12, .74], pillar: .13, bed: [.98, 2.72],
    top: [[-2.86, 1.0], [-2.72, 1.11], [-2.1, 1.18], [-1.32, 1.24], [-.72, 1.66], [-.35, 1.82], [.3, 1.83], [.68, 1.77], [.88, 1.24], [2.7, 1.23], [2.84, 1.18]],
    belt: [[-2.86, .95], [-2.1, 1.1], [-1.2, 1.16], [.9, 1.18], [2.84, 1.13]], plan: [[-2.86, .84], [-2.66, .94], [-2.1, .99], [0, 1.0], [2.4, .99], [2.84, .95]], screen: [-1.28, -.5], back: [.7, .86], lampY: [.88, 1.03], tailY: [.86, 1.1] },
  cab: { base: .5, wheel: .5, tyre: .32, arches: [-3.12], roof: 1.03, doors: [-2.3, -1.15], pillar: 0, glassEnd: -1.2, chrome: true,
    top: [[-4.12, 1.6], [-4.0, 1.72], [-3.2, 1.84], [-2.52, 1.96], [-2.0, 2.8], [-1.65, 3.05], [-.8, 3.42], [.12, 3.72]],
    belt: [[-4.12, 1.5], [-2.6, 1.82], [-2.0, 1.95], [.12, 1.98]], plan: [[-4.12, .82], [-3.9, .97], [-2.9, 1.06], [-2.4, 1.14], [-1.9, 1.2], [.12, 1.22]], screen: [-2.5, -1.92], back: null, lampY: [1.12, 1.34], tailY: [0, 0] },
};
const ATLAS = 1024, PLATES = ['CKWT 208', 'BXRA 914', 'CDMH 637', 'BTRK 416', 'CSPL 352', 'CFNE 780', 'BZGV 129'];
const CURVES = Object.fromEntries(Object.entries(TYPES).map(([kind, t]) => {
  const top = monotoneCubic(t.top), belt = monotoneCubic(t.belt), plan = monotoneCubic(t.plan), nose = t.top[0][0], tail = t.top.at(-1)[0], height = Math.max(...t.top.map(p => p[1])), wide = Math.max(...t.plan.map(p => p[1]));
  const u = Math.min((ATLAS - 8) / (tail - nose), (ATLAS - 24) / (height * 2 + wide + .16), (ATLAS - 16) / (wide * 4 + .2)); // pixels per metre
  const upper = z => { const y = top(z), b = Math.min(belt(z), y - .025), w = plan(z), k = clamp01((y - b) / (height - .5 * (belt(0 > tail ? tail : 0) + b) + .001)); return { y, b, w, edge: lerp(w * .93, Math.min(t.roof, w * .93), Math.min(1, k * 1.15)), edgeY: y - .07 * k - .008 }; };
  return [kind, { upper, nose, tail, height, wide, u, side: 4, over: 12 + height * u, ends: 20 + (height + wide) * u }];
}));

// The skin. Ring points run from the sill, over the shoulder, up the glass and across to the middle of the roof.
function loft(kind) {
  const t = TYPES[kind], c = CURVES[kind], rows = 46, positions = [], index = [], quads = [], { base } = t;
  const ring = z => { const { y, b, w, edge, edgeY } = c.upper(z), h = b - base; return [[w * .84, base], [w * .955, base + .05], [w * .985, base + h * .28], [w, base + h * .55], [w * .996, base + h * .8], [w * .972, b - .035], [w * .93, b], [lerp(w * .93, edge, .55) + .012, lerp(b, edgeY, .52)], [edge, edgeY], [edge * .9, y - .012], [edge * .5, y + .012], [0, y + .02]]; };
  const n = 12, zs = Array.from({ length: rows + 1 }, (_, i) => c.nose + (c.tail - c.nose) * i / rows);
  for (const s of [1, -1]) for (const z of zs) for (const [x, y] of ring(z)) positions.push(x * s, y, z);
  const id = (s, i, j) => (s > 0 || j === n - 1 ? 0 : (rows + 1) * n) + i * n + j;
  const quad = (a, b, d, e, zone, flip) => { const f = flip ? [[a, d, b], [b, d, e]] : [[a, b, d], [b, e, d]]; for (const tri of f) { index.push(...tri); quads.push(zone); } };
  for (const s of [1, -1]) for (let i = 0; i < rows; i++) for (let j = 0; j < n - 1; j++) quad(id(s, i, j), id(s, i, j + 1), id(s, i + 1, j), id(s, i + 1, j + 1), j < 8 ? 'side' : 'over', s < 0);
  // Rounded ends: the last ring shrinks to its middle while bulging outwards.
  for (const [end, i, bulge] of [[-1, 0, .13], [1, rows, kind === 'cab' ? .01 : .1]]) {
    const outline = [[0, base], ...ring(zs[i])], m = n + 1, mid = (base + outline.at(-1)[1]) / 2, steps = [1, .97, .88, .68, .36, 0], start = positions.length / 3;
    for (const s of [1, -1]) for (const k of steps) for (const [x, y] of outline) positions.push(x * s * k, mid + (y - mid) * k, zs[i] + end * bulge * Math.sqrt(1 - k * k));
    const cap = (s, r, j) => start + (s > 0 ? 0 : steps.length * m) + r * m + j;
    for (const s of [1, -1]) for (let r = 0; r < steps.length - 1; r++) for (let j = 0; j < m - 1; j++) quad(cap(s, r, j), cap(s, r, j + 1), cap(s, r + 1, j), cap(s, r + 1, j + 1), end < 0 ? 'nose' : 'tail', (end < 0) === (s > 0));
  }
  // Weld for smooth shading, then split so each face can use its own part of the drawing.
  const key = new Map(), remap = []; for (let i = 0; i < positions.length; i += 3) { const k = positions.slice(i, i + 3).map(v => Math.round(v * 2000)).join(); if (!key.has(k)) key.set(k, i / 3); remap.push(key.get(k)); }
  const smooth = new THREE.BufferGeometry(); smooth.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); smooth.setIndex(index.map(i => remap[i])); smooth.computeVertexNormals();
  const N = smooth.attributes.normal.array, pos = [], nor = [], uv = [], px = v => v / ATLAS;
  index.forEach((raw, k) => {
    const i = remap[raw], x = positions[raw * 3], y = positions[raw * 3 + 1], z = positions[raw * 3 + 2], zone = quads[k / 3 | 0]; pos.push(x, y, z); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
    if (zone === 'side') uv.push(px(4 + (z - c.nose) * c.u), 1 - px(c.side + (c.height - y) * c.u));
    else if (zone === 'over') uv.push(px(4 + (z - c.nose) * c.u), 1 - px(c.over + Math.abs(x) * c.u));
    else uv.push(px(4 + (c.wide + (zone === 'tail' ? x + c.wide * 2 + .05 : -x)) * c.u), 1 - px(c.ends + (c.height - y) * c.u));
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

// The drawing wrapped around a body. `layer` picks what is painted: colour, finish (roughness and metalness) or light.
function drawBody(ctx, kind, layer, paint) {
  const t = TYPES[kind], c = CURVES[kind], { u } = c, pick = { colour: 0, finish: 1, light: 2 }[layer];
  // [colour, finish (green = roughness, blue = metalness), light]
  const INK = { paint: [paint, 'rgb(0,92,70)', '#000'], glass: ['#10171c', 'rgb(0,18,60)', '#000'], trim: ['#17191b', 'rgb(0,175,0)', '#000'], seam: ['rgba(0,0,0,.5)', 'rgb(0,170,0)', '#000'], chrome: ['#c9ced1', 'rgb(0,60,235)', '#000'], shade: ['rgba(0,0,0,.2)', null, null],
    head: ['#e9eef0', 'rgb(0,30,60)', '#b9b19c'], housing: ['#30363a', 'rgb(0,30,90)', '#000'], tail: ['#8e100d', 'rgb(0,40,20)', '#8a0f08'], amber: ['#c9701c', 'rgb(0,40,20)', '#2a1200'], plate: ['#e9ebec', 'rgb(0,120,0)', '#000'], plateText: ['#2b4f8f', 'rgb(0,120,0)', '#000'] };
  const ink = name => { const v = INK[name][pick]; ctx.fillStyle = ctx.strokeStyle = v || 'rgba(0,0,0,0)'; };
  const X = z => 4 + (z - c.nose) * u, Y = y => c.side + (c.height - y) * u, O = x => c.over + x * u;
  const path = points => { ctx.beginPath(); points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); };
  const fill = (name, points) => { ink(name); path(points); ctx.closePath(); ctx.fill(); };
  const line = (name, points, w = 2) => { ink(name); ctx.lineWidth = w; ctx.lineJoin = 'round'; path(points); ctx.stroke(); };
  const slab = (name, x, y, w, h, r = 3) => { ink(name); ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  const span = (a, b, f, n = 30) => Array.from({ length: n + 1 }, (_, i) => f(a + (b - a) * i / n));
  ink('paint'); ctx.fillRect(0, 0, ATLAS, ATLAS);

  // Side: sill, glass, pillars, door seams, handles.
  ink('trim'); ctx.fillRect(0, Y(t.base + .1), ATLAS, u * .2);
  let a = null, b = null; const end = t.glassEnd ?? 99;
  for (let z = c.nose; z < Math.min(c.tail, end); z += .01) { const k = c.upper(z); if (z > t.screen[0] && k.edgeY - .05 > k.b + .1) { a ??= z; b = z; } }
  a += .08; b -= t.glassEnd ? 0 : .07;
  const glass = grow => [...span(a - grow, b + grow, z => [X(z), Y(Math.max(c.upper(z).b + .03, c.upper(z).edgeY - .045 + grow * .5))]), ...span(b + grow, a - grow, z => [X(z), Y(c.upper(z).b + .028 - grow * .5)])];
  fill('trim', glass(.022)); fill('glass', glass(0));
  if (kind !== 'cab') for (const z of t.doors.slice(1)) if (z > a + .2 && z < b - .12) { const k = c.upper(z); ink(z === t.doors[1] ? 'trim' : 'trim'); ctx.fillRect(X(z) - u * .04, Y(k.edgeY), u * .08, (k.edgeY - k.b) * u); }
  const sill = t.base + .13;
  for (const z of t.doors) { const k = c.upper(z), arch = t.arches.find(w => Math.abs(z - w) < t.wheel + .12); line('seam', arch !== undefined && z > 0 ? [[X(z + .16), Y(k.b)], [X(z + .1), Y(k.b - .22)], [X(z - .12), Y(sill + .16)], [X(z - .2), Y(sill)]] : [[X(z), Y(k.b)], [X(z), Y(sill)]], 2.2); }
  line('seam', span(t.doors[0], t.doors.at(-1) - (kind === 'sedan' || kind === 'suv' ? .18 : 0), z => [X(z), Y(sill)]), 2);
  for (const z of t.doors.slice(1)) { const k = c.upper(z - .15); slab('seam', X(z - .3), Y(k.b - .1), u * .19, u * .045, 4); slab('chrome', X(z - .29), Y(k.b - .098), u * .17, u * .026, 3); }
  // A soft shadow under the shoulder and along the bottom gives the flank some shape.
  if (pick === 0) { for (const [y, h, o] of [[.62, .1, .1], [.16, .22, .16]]) { const y0 = t.base + (c.upper(0 > c.tail ? c.nose : Math.min(0, c.tail)).b - t.base) * y, g = ctx.createLinearGradient(0, Y(y0 + h), 0, Y(y0)); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${o})`); ctx.fillStyle = g; ctx.fillRect(0, Y(y0 + h), ATLAS, h * u); } }

  // Seen from above: bonnet seams, windscreen, roof, rear window, load bed.
  const edge = (z, inset) => O(Math.max(0, c.upper(z).edge - inset));
  const screen = ([z0, z1]) => { fill('trim', [[X(z0), O(0) - 6], ...span(z0, z1, z => [X(z), edge(z, .015)]), [X(z1), O(0) - 6]]); fill('glass', [[X(z0 + .05), O(0) - 6], ...span(z0 + .05, z1 - .03, z => [X(z), edge(z, .05)]), [X(z1 - .03), O(0) - 6]]); };
  screen(t.screen); if (t.back) screen(t.back);
  line('seam', span(c.nose + .1, t.screen[0] - .04, z => [X(z), O(c.upper(z).w * .8)]), 2); line('seam', [[X(t.screen[0] - .05), O(0)], [X(t.screen[0] - .05), O(c.upper(t.screen[0]).w * .8)]], 5);
  if (kind === 'sedan') { line('seam', [[X(1.8), O(0)], [X(1.8), O(.68)], [X(2.34), O(.66)]], 2); slab('glass', X(.12), O(0) - 8, u * .5, u * .36 + 8, 8); }
  if (kind === 'suv') { slab('glass', X(-.02), O(0) - 8, u * .95, u * .4 + 8, 8); slab('trim', X(-.1), O(t.roof * .84), u * 1.75, u * .035, 4); }
  if (t.bed) { slab('trim', X(t.bed[0]), O(0) - 8, (t.bed[1] - t.bed[0]) * u, u * .84 + 8, 4); for (let z = t.bed[0] + .3; z < t.bed[1]; z += .45) line('seam', [[X(z), O(0)], [X(z), O(.82)]], 2); }

  // Nose and tail.
  const E = y => c.ends + (c.height - y) * u, F = x => 4 + (c.wide + x) * u, B = x => F(x + c.wide * 2 + .05), half = c.upper(c.nose).w, back = c.upper(c.tail).w, [l0, l1] = t.lampY, [r0, r1] = t.tailY;
  const plate = (P, y) => { slab('plate', P(-.155), E(y + .08), u * .31, u * .16, 3); if (pick === 0) { ink('plateText'); ctx.font = `800 ${u * .1}px "Overpass Variable", Arial, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(PLATES[(paint.charCodeAt(1) + paint.charCodeAt(4) + kind.length) % PLATES.length], P(0), E(y - .005), u * .27); } };
  ink('trim'); ctx.fillRect(F(-c.wide), E(t.base + .09), c.wide * 4.1 * u, u * .3);
  if (kind === 'cab') {
    slab('chrome', F(-.56), E(1.56), u * 1.12, u * .84, 10); slab('trim', F(-.49), E(1.5), u * .98, u * .72, 6); for (let x = -.45; x < .47; x += .075) { ink('chrome'); ctx.fillRect(F(x), E(1.5), u * .022, u * .72); }
    slab('chrome', F(-.86), E(.74), u * 1.72, u * .26, 6);
  } else {
    const g0 = kind === 'sedan' ? .5 : .64, g1 = kind === 'pickup' ? 1.0 : kind === 'suv' ? .87 : .62;
    slab('chrome', F(-.47), E(g1 + .012), u * .94, (g1 - g0 + .024) * u, 9); slab('trim', F(-.45), E(g1), u * .9, (g1 - g0) * u, 7);
    for (let y = g0 + .035; y < g1 - .02; y += .05) { ink('housing'); ctx.fillRect(F(-.43), E(y), u * .86, u * .012); }
    slab('chrome', F(-.05), E((g0 + g1) / 2 + .035), u * .1, u * .07, 10);
    slab('trim', F(-.52), E(t.base + .24), u * 1.04, u * .16, 8); for (const s of [-1, 1]) { slab('trim', F(s * (half - .13) - .07), E(t.base + .25), u * .14, u * .12, 6); slab('head', F(s * (half - .13) - .03), E(t.base + .22), u * .06, u * .05, 6); }
    plate(F, t.base + .29);
  }
  for (const s of [-1, 1]) {
    const corner = (P, w, y0, y1, reach, slope) => [[P(s * (w + .1)), E(y1 + slope)], [P(s * (w - reach)), E(y1 - slope * .3)], [P(s * (w - reach + .03)), E(y0 + .01)], [P(s * (w + .1)), E(y0)]];
    fill('housing', corner(F, half, l0, l1, kind === 'cab' ? .24 : .3, .02)); fill('head', corner(F, half - .03, l0 + .025, l1 - .03, kind === 'cab' ? .18 : .2, .015));
    if (kind !== 'cab') { fill('tail', corner(B, back, r0, r1, kind === 'sedan' ? .36 : .2, .01)); slab('head', B(s * (back - .2) - .05), E(r0 + .045), u * .1, u * .03, 2); }
  }
  // Lamps wrap around the corners on to the flanks.
  fill('housing', [[X(c.nose) - 4, Y(l1 + .03)], [X(c.nose + .34), Y(l1 + .035)], [X(c.nose + .2), Y(l0 + .01)], [X(c.nose) - 4, Y(l0)]]); fill('head', [[X(c.nose) - 4, Y(l1 - .015)], [X(c.nose + .2), Y(l1 - .005)], [X(c.nose + .12), Y(l0 + .03)], [X(c.nose) - 4, Y(l0 + .025)]]);
  if (kind !== 'cab') {
    fill('tail', [[X(c.tail) + 4, Y(r1 + .01)], [X(c.tail - .26), Y(r1)], [X(c.tail - .18), Y(r0)], [X(c.tail) + 4, Y(r0)]]);
    slab('trim', B(-back * .85), E(t.base + .24), back * 1.7 * u, u * .15, 6); plate(B, kind === 'sedan' ? .74 : .72); line('seam', [[B(-back * .8), E(t.base + .3)], [B(back * .8), E(t.base + .3)]], 2);
    if (kind === 'pickup') { line('seam', [[B(-.74), E(1.16)], [B(-.74), E(.64)], [B(.74), E(.64)], [B(.74), E(1.16)]], 2.4); slab('trim', B(-.13), E(1.03), u * .26, u * .07, 4); slab('chrome', B(-.9), E(.56), u * 1.8, u * .16, 5); }
  }
  // Cut the wheel arches out, with a dark lip.
  for (const w of t.arches) { ink('trim'); ctx.beginPath(); ctx.arc(X(w), Y(t.wheel), (t.wheel + .1) * u, 0, 7); ctx.fill(); if (pick === 0) { ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(X(w), Y(t.wheel), (t.wheel + .06) * u, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; } }
}

const box = (w, h, d, x, y, z, r = 0) => { const g = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const merge = list => mergeGeometries(list.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; }));

let shared;
function materials() {
  return shared ??= {
    rubber: new THREE.MeshStandardMaterial({ color: '#17181a', roughness: .95 }),
    rim: new THREE.MeshStandardMaterial({ color: '#b4babd', metalness: .85, roughness: .32 }),
    trim: new THREE.MeshStandardMaterial({ color: '#17191b', roughness: .8 }),
    chrome: new THREE.MeshStandardMaterial({ color: '#c3c8cb', metalness: .9, roughness: .22 }),
    tail: new THREE.MeshStandardMaterial({ color: '#7d0f0c', emissive: '#d81a10', emissiveIntensity: .6 }),
    amber: new THREE.MeshStandardMaterial({ color: '#d98a24', emissive: '#e08a1a', emissiveIntensity: .7 }),
  };
}

// Tyres with rounded shoulders, and five-spoke alloys (plain steel discs on the truck).
function wheels(points, radius, width, spokes = 5) {
  const r = radius, w = width / 2, tyre = new THREE.LatheGeometry([[r * .66, -w * .9], [r * .9, -w], [r * .985, -w * .82], [r, -w * .5], [r, w * .5], [r * .985, w * .82], [r * .9, w], [r * .66, w * .9]].map(p => new THREE.Vector2(...p)), 28); tyre.rotateZ(Math.PI / 2);
  const face = [];
  for (const s of [-1, 1]) {
    const lip = new THREE.TorusGeometry(r * .655, r * .035, 6, 28); lip.rotateY(Math.PI / 2); lip.translate(s * w * .94, 0, 0); face.push(lip);
    if (spokes) for (let i = 0; i < spokes; i++) { const g = new THREE.BoxGeometry(.035, r * .62, r * .17); g.translate(0, r * .34, 0); g.rotateX(i / spokes * Math.PI * 2); g.translate(s * w * .82, 0, 0); face.push(g); }
    const hub = new THREE.CylinderGeometry(r * (spokes ? .15 : .56), r * (spokes ? .17 : .62), .05, 20); hub.rotateZ(Math.PI / 2 * -s); hub.translate(s * w * (spokes ? .86 : .7), 0, 0); face.push(hub);
    if (!spokes) for (let i = 0; i < 8; i++) { const g = new THREE.CylinderGeometry(.022, .022, .05, 6); g.rotateZ(Math.PI / 2); g.translate(s * w * .86, r * .36, 0); g.rotateX(i / 8 * Math.PI * 2); face.push(g); }
  }
  const well = new THREE.CylinderGeometry(r * .64, r * .64, width * .62, 20); well.rotateZ(Math.PI / 2);
  const rim = merge(face), put = g => merge(points.map(([x, z]) => g.clone().translate(x, radius, z)));
  return { tyre: put(tyre), rim: put(rim), well: put(well) };
}

function build(parts) {
  const group = new THREE.Group();
  for (const [geometry, material] of parts) { const m = new THREE.Mesh(geometry, material); m.castShadow = true; m.receiveShadow = true; group.add(m); }
  return group;
}

const skins = new Map(), finishes = new Map(), shells = new Map();
const once = (map, key, make) => { if (!map.has(key)) map.set(key, make()); return map.get(key); };
function skin(kind, color) {
  const { finish, light } = once(finishes, kind, () => {
    const make = layer => { const t = canvasTexture(ATLAS, ATLAS, ctx => drawBody(ctx, kind, layer, color)); if (layer === 'finish') t.colorSpace = THREE.NoColorSpace; return t; };
    return { finish: make('finish'), light: make('light') };
  });
  return once(skins, kind + color, () => new THREE.MeshPhysicalMaterial({ map: canvasTexture(ATLAS, ATLAS, ctx => drawBody(ctx, kind, 'colour', color)), roughnessMap: finish, metalnessMap: finish, roughness: 1, metalness: 1, emissive: '#ffffff', emissiveMap: light, emissiveIntensity: 1.1, clearcoat: .8, clearcoatRoughness: .08, alphaTest: .5, envMapIntensity: 1.05 }));
}

function car(kind, color) {
  const t = TYPES[kind], c = CURVES[kind], m = materials(), body = once(shells, kind, () => loft(kind));
  const half = c.wide, at = t.arches.flatMap(z => [[-half + t.tyre / 2 + .015, z], [half - t.tyre / 2 - .015, z]]), { tyre, rim, well } = wheels(at, t.wheel, t.tyre), mirror = t.screen[0] + .34, belt = c.upper(mirror).b, length = c.tail - c.nose;
  return build([
    [body, skin(kind, color)], [tyre, m.rubber], [rim, m.rim],
    // Underbody and wheel wells, so nothing shows through the arches.
    [merge([box(half * 2 - .34, .34, length - .5, 0, t.base + .16, (c.nose + c.tail) / 2), box(half * 2 - .75, .5, length - .3, 0, t.base + .3, (c.nose + c.tail) / 2), well]), m.trim],
    [merge([-1, 1].flatMap(s => [box(.21, .13, .1, s * (half + .06), belt + .1, mirror, .035), box(.1, .03, .06, s * (half - .04), belt + .05, mirror + .01)])), once(skins, `mirror${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: .35, metalness: .25 }))],
  ]);
}

const trailerSkin = part => once(finishes, `trailer-${part}`, () => new THREE.MeshStandardMaterial({ roughness: .5, metalness: .2, map: canvasTexture(part === 'side' ? 2048 : 512, 512, (ctx, w, h) => {
  const r = rng(part === 'side' ? 31 : 32); ctx.fillStyle = '#dedfdb'; ctx.fillRect(0, 0, w, h);
  if (part === 'side') { for (let x = 0; x < w; x += 46) { ctx.fillStyle = 'rgba(60,66,70,.3)'; ctx.fillRect(x, 0, 2, h); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(x + 2, 0, 2, h); for (let y = 12; y < h; y += 20) { ctx.fillStyle = 'rgba(60,66,70,.28)'; ctx.fillRect(x + 6, y, 2, 2); } } }
  else {
    // Swing doors: centre seam, lock rods, handles and hinges.
    ctx.strokeStyle = 'rgba(40,44,48,.75)'; ctx.lineWidth = 5; ctx.strokeRect(10, 10, w - 20, h - 40); ctx.beginPath(); ctx.moveTo(w / 2, 10); ctx.lineTo(w / 2, h - 30); ctx.stroke();
    for (const x of [.13, .4, .6, .87]) { ctx.fillStyle = '#9aa0a3'; ctx.fillRect(w * x - 4, 14, 8, h - 50); ctx.fillStyle = 'rgba(30,34,38,.5)'; ctx.fillRect(w * x + 4, 14, 2, h - 50); for (const y of [.16, .5, .84]) { ctx.fillStyle = '#70777b'; ctx.fillRect(w * x - 9, h * y, 18, 9); } ctx.fillRect(w * x - 4, h * .62, w * .1 * (x < .5 ? 1 : -1), 8); }
    for (const x of [14, w - 24]) for (const y of [.12, .38, .64, .88]) { ctx.fillStyle = '#7b8286'; ctx.fillRect(x, h * y, 12, 16); }
  }
  for (let i = 0; i < w / 40; i++) { ctx.fillStyle = `rgba(74,66,54,${.03 + r() * .06})`; ctx.fillRect(r() * w, h * (.45 + r() * .3), 2 + r() * 5, h); }
  // Red and white reflective tape along the bottom.
  for (let x = 0; x < w; x += 60) { ctx.fillStyle = '#b3231b'; ctx.fillRect(x, h - 24, 34, 13); ctx.fillStyle = '#f2f2ee'; ctx.fillRect(x + 34, h - 24, 26, 13); }
}) }));
const plane = (w, h, x, y, z, ry) => { const g = new THREE.PlaneGeometry(w, h); g.rotateY(ry); g.translate(x, y, z); return g; };

function truck(color, load = '#ffffff') {
  const tinted = part => once(skins, `trailer-${part}${load}`, () => { const m = trailerSkin(part).clone(); m.color.set(load); return m; });
  const m = materials(), steer = wheels([[-1.0, -3.12], [1.0, -3.12]], .5, .32, 0), drive = wheels([1.0, 2.25, 11.7, 12.95].flatMap(z => [[-.98, z], [.98, z]]), .5, .56, 0);
  return build([
    [once(shells, 'cab', () => loft('cab')), skin('cab', color)],
    [merge([steer.tyre, drive.tyre]), m.rubber], [merge([steer.rim, drive.rim]), m.rim],
    [merge([box(2.56, .06, 13.6, 0, 3.94, 7.75), box(2.56, 2.74, .06, 0, 2.6, .97), box(2.6, .1, 13.62, 0, 1.2, 7.75)]), once(finishes, 'trailer-roof', () => new THREE.MeshStandardMaterial({ color: '#d9dad6', roughness: .6, metalness: .2 }))],
    [merge([plane(13.6, 2.75, -1.3, 2.58, 7.75, -Math.PI / 2), plane(13.6, 2.75, 1.3, 2.58, 7.75, Math.PI / 2)]), tinted('side')], [plane(2.6, 2.75, 0, 2.58, 14.55, 0), tinted('rear')],
    [merge([steer.well, drive.well, box(1.0, .26, 13, 0, 1.0, 7.4), box(1.7, .5, 3.6, 0, .85, -1.9), box(2.3, .1, .1, 0, .56, 14.48), ...[-.8, .8].map(x => box(.08, .6, .08, x, .86, 14.46)), ...[-1, 1].flatMap(s => [box(.05, .8, 6.2, s * 1.24, .74, 6.6), box(.6, .9, .02, s * .98, .62, 13.65), box(.12, .62, .22, s * 1.46, 2.42, -2.28, .03), box(.56, .035, .045, s * 1.2, 2.62, -2.2), box(.56, .035, .045, s * 1.2, 2.22, -2.2), box(.5, .12, 1.6, s * 1.02, .62, -1.35)])]), m.trim],
    [merge([...[-1, 1].flatMap(s => { const pipe = new THREE.CylinderGeometry(.075, .075, 2.9, 12); pipe.translate(s * 1.12, 2.5, .34); const tank = new THREE.CylinderGeometry(.31, .31, 1.35, 18); tank.rotateX(Math.PI / 2); tank.translate(s * .95, .78, -1.3); return [pipe, tank]; })]), m.chrome],
    [merge([-1, 1].map(s => box(.3, .13, .05, s * 1.0, 1.02, 14.56))), m.tail], [merge([-.7, -.35, 0, .35, .7].map(x => box(.12, .05, .08, x, 3.36, -.98))), m.amber],
  ]);
}

const COLORS = ['#d9dadb', '#22262a', '#7c1d1f', '#eceae5', '#3b566f', '#6a6f74', '#2f4a3c'];
const RIGS = [['#7c1d1f', '#ffffff'], ['#2c4a6e', '#e9e2cf'], ['#e4e2dc', '#9db3c4']]; // cab and trailer
const KINDS = ['sedan', 'suv', 'pickup', 'sedan', 'truck', 'suv', 'sedan'];

export const PASS_LANE = -3.75, PASS_SPEED = 27;
export function createTraffic(world, { mobile }) {
  let rigs = 0;
  const make = (i, kind = KINDS[i % KINDS.length]) => { const group = kind === 'truck' ? truck(...RIGS[rigs++ % RIGS.length]) : car(kind, COLORS[i % COLORS.length]); world.add(group); return group; };
  const span = 640;
  // Oncoming, on the far side of the wall.
  const oncoming = Array.from({ length: mobile ? 7 : 13 }, (_, i) => {
    const group = make(i); group.rotation.y = Math.PI;
    return { group, x: [-13, -17.85, -22.6][i % 3], offset: i * 47 + (i % 3) * 13, speed: 25 + (i % 3) * 2.2 };
  });
  // Faster traffic overtaking in the left lane. `length` and `centre` say where the vehicle's body really is,
  // so its sound arrives with it.
  const passing = [['suv', 1, 0], ['sedan', 3, 215], ['truck', 4, 420]].map(([kind, i, offset]) => ({ group: make(i, kind), at: offset, speed: PASS_SPEED, x: PASS_LANE, length: kind === 'truck' ? 18.8 : 4.8, centre: kind === 'truck' ? 5.2 : 0, nose: kind === 'truck' ? 4.3 : 2.4, choice: null }));
  let wasMerging = false;
  return {
    passing,
    update({ carZ, time, dt = 0, camera, merging = false, chasing = false }) {
      for (const t of oncoming) { const s = (((t.offset + time * t.speed - carZ) % span) + span) % span; t.group.position.set(t.x, 0, carZ - 540 + s); }
      for (const t of passing) {
        const place = () => { const s = (((t.at + carZ) % span) + span) % span; return carZ + 120 - s; };
        let want = PASS_SPEED;
        if (merging && camera) {
          // While the camera swings through this lane, traffic behind it holds back and traffic beside it clears off.
          const gap = place() - t.nose - camera.position.z; // metres from its nose back to the camera
          if (!wasMerging) t.choice = gap > 16 && gap < 135 ? 'yield' : 'go';
          want = t.choice === 'yield' ? Math.max(0, Math.min(PASS_SPEED, (gap - 14) * 1.1)) : PASS_SPEED + 9;
        }
        t.speed += Math.max(-26 * dt, Math.min(14 * dt, want - t.speed)); t.at += t.speed * dt;
        t.group.position.set(t.x, 0, place());
        // Behind the chase camera it can't be seen, so its shadow shouldn't be either.
        t.group.visible = !(chasing && camera && t.group.position.z - t.nose > camera.position.z);
      }
      wasMerging = merging;
    },
  };
}
