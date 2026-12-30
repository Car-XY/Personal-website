// What lines the Gardiner: condo and office towers on the north side, and on the lake side the shoreline, the
// Humber Bay Arch Bridge, the Exhibition Place wind turbine, sailboats and the Toronto Islands.
// Heading east, they come up in their real order. The distances between them are shortened.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROAD_START, ROAD_END, rng, at, chunked, canvasTexture, sweep } from './util.js';
import { groundY, WATER, SHORE, FAR_EDGE, RIVER, inRiver } from './terrain.js';

const flat = list => mergeGeometries(list.map(g => (g.index ? g.toNonIndexed() : g)));
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };

// ---- Towers ----
const FLOOR = 3.1, BAY = 3.4, TILE = 8; // metres; one texture tile is 8 bays by 8 floors
function facade(kind) {
  const size = 512, cell = size / TILE, lit = document.createElement('canvas'); lit.width = lit.height = size;
  const glow = lit.getContext('2d'); glow.fillStyle = '#000'; glow.fillRect(0, 0, size, size);
  const r = rng({ glass: 101, balcony: 102, slab: 103 }[kind]);
  const map = canvasTexture(size, size, ctx => {
    ctx.fillStyle = { glass: '#8fa3ae', balcony: '#d9d6cd', slab: '#cfc3b0' }[kind]; ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
      const px = x * cell, py = y * cell, v = r(), on = r() < .2, warm = `rgba(255,${190 + r() * 40 | 0},${110 + r() * 60 | 0},${.45 + r() * .55})`;
      let pane;
      if (kind === 'glass') { const c = 104 + v * 26 | 0; ctx.fillStyle = `rgb(${c * .72 | 0},${c * .98 | 0},${c * 1.12 | 0})`; pane = [px + 2, py + 11, cell - 4, cell - 14]; ctx.fillRect(...pane); ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(px + 2, py + 11, cell * .4, cell - 14); ctx.fillStyle = 'rgba(30,40,48,.7)'; ctx.fillRect(px + cell / 2 - 1, py + 11, 2, cell - 14); }
      else if (kind === 'balcony') {
        const deep = x % 4 < 2; ctx.fillStyle = `rgb(${82 + v * 24 | 0},${100 + v * 24 | 0},${110 + v * 25 | 0})`; pane = [px + 3, py + 12, cell - 6, cell - 16]; ctx.fillRect(...pane);
        if (deep) { ctx.fillStyle = 'rgba(20,24,28,.45)'; ctx.fillRect(px, py + 10, cell, 20); ctx.fillStyle = 'rgba(196,214,220,.75)'; ctx.fillRect(px, py + cell - 26, cell, 20); ctx.fillStyle = '#efece4'; ctx.fillRect(px, py + cell - 7, cell, 8); }
      } else { ctx.fillStyle = `rgb(${62 + v * 26 | 0},${72 + v * 26 | 0},${80 + v * 28 | 0})`; pane = [px + 12, py + 18, cell - 24, cell - 32]; ctx.fillRect(...pane); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(px + 10, py + cell - 14, cell - 20, 3); }
      if (on) { glow.fillStyle = warm; glow.fillRect(...pane); }
    }
  }, { repeat: true });
  const emissiveMap = new THREE.CanvasTexture(lit); emissiveMap.colorSpace = THREE.SRGBColorSpace; emissiveMap.wrapS = emissiveMap.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: '#ffffff', emissiveIntensity: 0, vertexColors: true, roughness: kind === 'glass' ? .28 : .75, metalness: kind === 'glass' ? .35 : 0, envMapIntensity: .8 });
}
// A box whose windows stay the same size however big the building is.
function block(w, h, d, x, y, z, color) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), n = g.attributes.normal, uv = g.attributes.uv, col = new Float32Array(n.count * 3), shift = Math.abs(Math.round(x * 7 + z * 3)) % TILE / TILE;
  for (let i = 0; i < n.count; i++) {
    const roof = Math.abs(n.getY(i)) > .5, side = Math.abs(n.getX(i)) > .5 ? d : w;
    if (roof) uv.setXY(i, .004, .004); else uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(side / BAY)) / TILE + shift, uv.getY(i) * Math.max(1, Math.round(h / FLOOR)) / TILE);
    const k = roof ? .72 : 1; col.set([color.r * k, color.g * k, color.b * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.translate(x, y + h / 2, z); return g;
}

export function createTowers(world, chunks, { mobile }) {
  const kinds = ['glass', 'balcony', 'slab'], materials = Object.fromEntries(kinds.map(k => [k, facade(k)])), r = rng(204), size = 160, cells = new Map(), tint = new THREE.Color();
  const TINTS = { glass: ['#ffffff', '#dfeef2', '#cfe0ea', '#e9efe8'], balcony: ['#ffffff', '#f3ece0', '#e4e6e6'], slab: ['#ffffff', '#e8c9ab', '#d9a98c', '#e9e2d4'] };
  const put = (kind, z, g) => { const key = `${kind}|${Math.floor(z / size)}`; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(g); };
  // Parkland and a few towers near the Humber, a continuous wall of condos by Spadina.
  for (let row = 0; row < 3; row++) for (let z = 120 - row * 13; z > ROAD_END - 260;) {
    const d = -z, build = Math.min(1, Math.max(0, (d + 60) / 1350)), w = 17 + r() * 13, deep = 17 + r() * 14, gap = (1 - build) * (24 + r() * 80) + 6 + r() * 15;
    z -= deep + gap; if (r() < (mobile && row === 2 ? .5 : .06)) continue;
    const x = FAR_EDGE - 52 - row * 54 - r() * 24 - w / 2, tall = (24 + build * 58) * (.5 + r() * .95) * (1 + row * .22), y = groundY(x, Math.max(z, ROAD_END)) - 2;
    const kind = r() < .28 + build * .4 ? 'glass' : r() < .55 ? 'balcony' : 'slab', list = TINTS[kind]; tint.set(list[Math.floor(r() * list.length)]);
    const c = tint.clone().offsetHSL(0, 0, (r() - .5) * .06), floors = v => Math.round(v / FLOOR) * FLOOR;
    // Podium, shaft, a stepped top on the taller ones, and the plant room.
    put(kind === 'glass' ? 'slab' : kind, z, block(w + 9, floors(9 + r() * 9), deep + 8, x + 1, y, z, c));
    const h = floors(tall); put(kind, z, block(w, h, deep, x, y, z, c));
    let top = y + h; if (tall > 62) { const more = floors(tall * (.12 + r() * .18)); put(kind, z, block(w * .72, more, deep * .74, x, top, z, c)); top += more; }
    put('slab', z, block(w * .4, 4.2, deep * .42, x, top, z, new THREE.Color('#a9aeb0')));
  }
  for (const [key, list] of cells) { const [kind, cell] = key.split('|'), mesh = new THREE.Mesh(flat(list), materials[kind]); world.add(mesh); chunks.push({ mesh, near: (+cell + 1) * size, far: +cell * size, reach: 760 }); }
  return { setEvening(v) { for (const m of Object.values(materials)) m.emissiveIntensity = .26 * v * v; } };
}

// ---- The lake ----
function ripples() {
  const size = 256, height = new Float32Array(size * size), waves = [], r = rng(88);
  for (let i = 0; i < 34; i++) { const a = -.5 + (r() - .5) * 2.2, f = 2 + Math.floor(r() * r() * 26); waves.push([Math.round(Math.cos(a) * f), Math.round(Math.sin(a) * f), r() * 6.28, 1 / (f + 2)]); }
  // Every wave repeats a whole number of times across the tile, so one table of 256 heights covers it.
  for (const [kx, ky, phase, a] of waves) {
    const table = Float32Array.from({ length: size }, (_, i) => a * Math.sin(i / size * Math.PI * 2 + phase));
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) height[y * size + x] += table[(x * kx + y * ky) & (size - 1)];
  }
  const texture = canvasTexture(size, size, ctx => {
    const image = ctx.createImageData(size, size), n = new THREE.Vector3();
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const h = (dx, dy) => height[((y + dy + size) % size) * size + (x + dx + size) % size]; n.set(h(-1, 0) - h(1, 0), h(0, -1) - h(0, 1), .32).normalize();
      image.data.set([n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128, 255], (y * size + x) * 4);
    }
    ctx.putImageData(image, 0, 0);
  }, { repeat: true });
  texture.colorSpace = THREE.NoColorSpace; return texture;
}

export function createLake(world, chunks, { mobile }) {
  const normalMap = ripples(), z0 = ROAD_START + 60, z1 = ROAD_END - 700;
  const water = new THREE.MeshStandardMaterial({ color: '#2c5a70', roughness: .2, metalness: .1, normalMap, normalScale: new THREE.Vector2(.26, .26), envMapIntensity: 1 });
  // Alpha .9 marks water for the LiDAR view: a flat lake sends almost nothing back.
  water.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = .9;'); };
  water.customProgramCacheKey = () => 'lake'; water.transparent = true; water.blending = THREE.NoBlending;
  const g = sweep([[15, WATER], [90, WATER], [240, WATER], [1300, WATER]], { z0, z1, step: 20, vScale: 26 }), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 15, p.getZ(i) / 15);
  const lake = new THREE.Mesh(g, water); lake.renderOrder = -1; world.add(lake);

  // Armour stone along the edge, as at Sunnyside.
  const r = rng(61), stone = new THREE.DodecahedronGeometry(1, 0), spots = [], shades = [];
  for (let z = ROAD_START; z > ROAD_END; z -= mobile ? 1.7 : 1.05) { if (inRiver(z) > .02) continue; const x = SHORE - 2.4 + r() * 3.4, s = .55 + r() * .75; spots.push(at(x, groundY(x, z) + .1, z + r(), s * 1.25, s * .75, s, r() * 6.28)); shades.push(new THREE.Color('#a19c92').offsetHSL(0, 0, (r() - .5) * .16)); }
  // The same stone lines both banks of the river.
  for (const e of [-1, 1]) for (let x = 15; x < 34; x += .8) for (const o of [-6, -4.6, -3]) { const s = .5 + r() * .6, xx = x + r(), z = -RIVER.at + e * (RIVER.half + o + r() * 1.4); spots.push(at(xx, groundY(xx, z) + .1, z, s * 1.2, s * .75, s, r() * 6.28)); shades.push(new THREE.Color('#a19c92').offsetHSL(0, 0, (r() - .5) * .16)); }
  chunked(world, chunks, stone, new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true, envMapIntensity: .6 }), spots, { colors: shades, reach: 260 });

  // Sailboats: hull, mainsail and jib.
  const sail = pts => new THREE.ShapeGeometry(new THREE.Shape(pts.map(q => new THREE.Vector2(...q))));
  const hull = new THREE.CylinderGeometry(1.25, .7, 1, 14, 1); hull.scale(3.1, 1, 1); hull.translate(0, .35, 0);
  const cloth = flat([sail([[-.1, 1.5], [-3.1, 1.7], [-.1, 10.4]]), sail([[.2, 1.3], [3.3, 1.1], [.2, 8.6]])]), mast = flat([box(.12, 10.6, .12, 0, 5.6, 0), box(3.3, .1, .1, -1.6, 1.55, 0)]);
  const boats = [], fleet = rng(33); for (let i = 0; i < 26; i++) { const s = .9 + fleet() * .7; boats.push(at(75 + fleet() * 330, WATER, 40 - i * 92 - fleet() * 60, s, s, s, fleet() * 2.4 - 1.2)); }
  chunked(world, chunks, hull, new THREE.MeshStandardMaterial({ color: '#f1f1ec', roughness: .4 }), boats, { size: 400, reach: 700 });
  chunked(world, chunks, cloth, new THREE.MeshStandardMaterial({ color: '#fbfaf4', roughness: .8, side: THREE.DoubleSide, emissive: '#fff7e8', emissiveIntensity: .16 }), boats, { size: 400, reach: 700 });
  chunked(world, chunks, mast, new THREE.MeshStandardMaterial({ color: '#8d9296', roughness: .5 }), boats, { size: 400, reach: 400 });
  return { update(time) { normalMap.offset.set(time * .011, time * .017); } };
}

// ---- Landmarks on the water side ----
export const TURBINE_AT = 1262, ISLANDS = [1180, 2500], POINT = [-330, 30]; // metres along the road; the point is the shore at Humber Bay, behind the start
export function createLandmarks(world) {
  const add = (list, material, group = world) => { const m = new THREE.Mesh(flat(list), material); m.castShadow = m.receiveShadow = false; group.add(m); return m; };
  const white = new THREE.MeshStandardMaterial({ color: '#f2f3f0', roughness: .45, envMapIntensity: .9 }), dark = new THREE.MeshStandardMaterial({ color: '#4b5358', roughness: .7 });
  const tube = (a, b, radius, n = 6) => { const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from), g = new THREE.CylinderGeometry(radius, radius, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...from.add(to).multiplyScalar(.5).toArray()); return g; };

  // Humber Bay Arch Bridge: twin white ribs leaning together over a thin deck, tied by crossed hangers. It carries
  // the lakeside trail across the mouth of the river, so both ends stand on the bank.
  const bridge = new THREE.Group(), span = RIVER.half * 2 + 6, rise = 18, foot = -1.2, rib = (t, s) => [(t - .5) * span, foot + Math.sin(Math.PI * t) * rise, s * (4.4 - Math.sin(Math.PI * t) * 2.3)], ribs = [], half = span / 2;
  for (const s of [1, -1]) for (let i = 0; i < 28; i++) ribs.push(tube(rib(i / 28, s), rib((i + 1) / 28, s), .42, 10));
  for (let t = .24; t < .77; t += .0867) ribs.push(tube(rib(t, 1), rib(t, -1), .18));
  for (const s of [1, -1]) for (let i = 3; i < 26; i++) for (const lean of [-1, 1]) { const x = (i / 28 - .5) * span + lean * 4; if (Math.abs(x) < half - 1) ribs.push(tube(rib(i / 28, s), [x, .1, s * 2.3], .05, 4)); }
  const rails = [], long = span + 16; // edge beams, posts and two rails, on past the banks
  for (const s of [1, -1]) { ribs.push(box(long, .42, .22, 0, -.2, s * 2.3)); for (const y of [.62, 1.12]) rails.push(box(long, .06, .06, 0, y, s * 2.25)); for (let x = -long / 2; x <= long / 2 + .1; x += 2) rails.push(box(.07, 1.1, .07, x, .56, s * 2.25)); }
  add(ribs, white, bridge); add(rails, dark, bridge);
  add([box(span, .22, 4.5, 0, -.16, 0), ...[-1, 1].flatMap(e => [box(7, 5.2, 7.2, e * (half + 1.2), -3, 0), ...[-1, 1].map(s => box(4.6, 5.4, 2.6, e * (half - .6), -3.3, s * 4.5))])], new THREE.MeshStandardMaterial({ color: '#b5b0a5', roughness: .95 }), bridge);
  bridge.position.set(RIVER.x, RIVER.deck - .02, -RIVER.at); bridge.rotation.y = Math.PI / 2; world.add(bridge);

  // The Exhibition Place wind turbine, at a bit over half its real height so it stays in frame.
  const turbine = new THREE.Group(), pole = new THREE.CylinderGeometry(.85, 1.6, 40, 18); pole.translate(0, 20, 0);
  add([pole, box(1.9, 2, 5.4, 0, 40.6, .6)], white, turbine);
  const rotor = new THREE.Group(), blades = [new THREE.SphereGeometry(1.15, 14, 10)];
  for (let i = 0; i < 3; i++) { const s = new THREE.Shape([[-.35, .6], [-.95, 3.6], [-.2, 15.6], [.16, 15.6], [.62, 3.4], [.4, .6]].map(q => new THREE.Vector2(...q))), g = new THREE.ExtrudeGeometry(s, { depth: .16, bevelEnabled: true, bevelSize: .07, bevelThickness: .1, bevelSegments: 1 }); g.rotateZ(i * Math.PI * 2 / 3); blades.push(g); }
  add(blades, white, rotor); rotor.position.set(0, 40.6, 3.7); turbine.add(rotor);
  { const g = new THREE.CylinderGeometry(3.1, 3.3, .9, 28); g.translate(0, .25, 0); add([g], new THREE.MeshStandardMaterial({ color: '#b5b0a5', roughness: .95 }), turbine); } // its concrete footing
  turbine.position.set(30.2, groundY(30.2, -TURBINE_AT) + .3, -TURBINE_AT); turbine.rotation.y = -.35; world.add(turbine);

  // The Toronto Islands, low across the harbour.
  const land = new THREE.MeshStandardMaterial({ color: '#7f8450', roughness: 1 }), [a, b] = ISLANDS;
  add([sweep([[372, WATER - .5], [392, WATER + 1.6], [470, WATER + 1.8], [500, WATER - .5]], { z0: -a, z1: -b, step: 20 }), sweep([[104, WATER - .5], [118, WATER + 1.4], [250, WATER + 2.4], [270, WATER - .5]], { z0: -POINT[0], z1: -POINT[1], step: 15 })], land);
  return { update(time) { rotor.rotation.z = -time * 1.25; } };
}
