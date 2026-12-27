// Things you drive past or under: overpasses, a rock cut, the cone course, a work zone, the name in
// letters at the roadside, and the Toronto skyline at the end.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, at, instanced, canvasTexture } from './util.js';
import { groundY, PAVED, FAR_EDGE, WALL, EDGE, steel } from './terrain.js';
import { CONES, DRUMS } from '../drive-story.js';
import glyphs from './name-letters.json' with { type: 'json' };

const flat = list => mergeGeometries(list.map(g => (g.index ? g.toNonIndexed() : g)));
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };

function concrete(seed) {
  return new THREE.MeshStandardMaterial({ color: '#bcb6a9', roughness: .95, envMapIntensity: .6, map: canvasTexture(256, 256, (ctx, w, h) => {
    const r = rng(seed); ctx.fillStyle = '#ececec'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { const v = 200 + r() * 55 | 0; ctx.fillStyle = `rgba(${v},${v},${v},.5)`; ctx.fillRect(r() * w, r() * h, 2, 2); }
    for (let i = 0; i < 18; i++) { ctx.fillStyle = `rgba(70,64,56,${.04 + r() * .1})`; ctx.fillRect(r() * w, 0, 1 + r() * 7, h * (.2 + r() * .7)); }
  }, { repeat: true }) });
}

export function createOverpass(world, z) {
  const group = new THREE.Group(); group.position.z = -z; world.add(group);
  const add = (g, m) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); };
  const stone = concrete(19), left = FAR_EDGE - 9, right = PAVED + 10, width = right - left, mid = (left + right) / 2, deck = 7.6;
  const girders = [-3.6, -1.2, 1.2, 3.6].map(o => box(width, 1.05, .5, mid, deck - .95, o));
  // The parapet has recessed panels, as on most Ontario bridges.
  const panels = []; for (let x = left + 1; x < right - 1; x += 2.4) for (const s of [-1, 1]) panels.push(box(2, .5, .06, x + 1, deck + .55, s * 5.12));
  add(flat([box(width, .5, 10, mid, deck - .2, 0), ...girders, box(width, 1.05, .3, mid, deck + .5, 4.95), box(width, 1.05, .3, mid, deck + .5, -4.95), ...panels]), stone);
  const columns = [-3.2, 0, 3.2].flatMap(o => [WALL].map(x => { const g = new THREE.CylinderGeometry(.42, .42, deck - 1.2, 16); g.translate(x, (deck - 1.2) / 2, o); return g; }));
  add(flat([...columns, box(1.3, .8, 9.4, WALL, deck - 1.75, 0)]), stone);
  // Sloped abutments.
  for (const [x, s] of [[PAVED + 3.4, 1], [FAR_EDGE - 3.2, -1]]) {
    const shape = new THREE.Shape([[0, -1.6], [s * 9, -1.6], [s * 9, deck - 1.4], [s * 5.6, deck - 1.4]].map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 13, bevelEnabled: false }); g.translate(x, 0, -6.5); add(g, stone);
  }
  const rail = steel(), bars = []; for (let x = left; x < right; x += 1.6) bars.push(box(.06, .55, .06, x, deck + 1.3, 5), box(.06, .55, .06, x, deck + 1.3, -5));
  add(flat([...bars, box(width, .08, .08, mid, deck + 1.55, 5), box(width, .08, .08, mid, deck + 1.55, -5)]), rail);
}

// Layered limestone, blasted flat, like the cuts on the 401 east of Toronto.
export function createRockCut(world, z0, z1) {
  const r = rng(77), pos = [], col = [], c = new THREE.Color(), rows = [0, .7, 1.5, 2.1, 3.2, 3.9, 5.1, 5.9], columns = Math.round((z1 - z0) / 2.2);
  const point = [], tone = [];
  for (let i = 0; i <= columns; i++) {
    const t = i / columns, taper = Math.min(1, Math.sin(Math.PI * t) * 2.6); point.push([]); tone.push([]);
    rows.forEach((y, j) => {
      const ledge = j * .28 + (j % 2) * .22;
      point[i].push(new THREE.Vector3(PAVED + 7.5 + ledge + (r() - .5) * .75 + (1 - taper) * 5, y * taper * (.92 + r() * .16) - 1.2, -(z0 + (z1 - z0) * t) + (r() - .5) * .9));
      tone[i].push((j % 3 === 0 ? .8 : 1) * (.86 + r() * .2));
    });
    point[i].push(new THREE.Vector3(PAVED + 24, 1.2 + 3.4 * taper, -(z0 + (z1 - z0) * t))); tone[i].push(.7);
  }
  const vertex = (i, j, k) => { const p = point[i][j]; pos.push(p.x, p.y, p.z); if (j === rows.length || (k && j === rows.length - 1)) c.set('#8f8f55'); else c.set('#b3aa98').multiplyScalar(tone[i][j]); col.push(c.r, c.g, c.b); };
  for (let i = 0; i < columns; i++) for (let j = 0; j < rows.length; j++) { const top = j === rows.length - 1; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) vertex(i + a, j + b, top); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, side: THREE.DoubleSide, envMapIntensity: .6 })); mesh.castShadow = mesh.receiveShadow = true; world.add(mesh);
}

// Formula Student cones: a moulded base, a tapered body and one reflective band.
function coneParts() {
  const body = new THREE.LatheGeometry([[.115, .03], [.105, .05], [.082, .11]].map(p => new THREE.Vector2(...p)), 20);
  const band = new THREE.LatheGeometry([[.082, .11], [.058, .2]].map(p => new THREE.Vector2(...p)), 20);
  const tip = new THREE.LatheGeometry([[.058, .2], [.03, .305], [.018, .325], [0, .325]].map(p => new THREE.Vector2(...p)), 20);
  const base = new THREE.CylinderGeometry(.16, .165, .03, 4, 1); base.rotateY(Math.PI / 4); base.translate(0, .015, 0);
  return { coloured: flat([body, tip, base]), band };
}
export function createCones(world) {
  const { coloured, band } = coneParts(), scale = 2.1; // enlarged so they can be read from the chase camera
  for (const [side, color, stripe] of [['blue', '#1550c4', '#f4f4f0'], ['yellow', '#f1c40f', '#15161a']]) {
    const m = CONES.filter(c => c.side === side).map(c => at(c.x, 0, -c.d, scale, scale, scale));
    world.add(instanced(coloured, new THREE.MeshStandardMaterial({ color, roughness: .5 }), m, { cast: true }), instanced(band, new THREE.MeshStandardMaterial({ color: stripe, roughness: .4 }), m));
  }
  // Construction drums: things that look a bit like cones to a LiDAR but are not.
  const drum = flat([new THREE.LatheGeometry([[.3, 0], [.29, .1], [.27, .12], [.265, .42], [.25, .44], [.245, .74], [.22, .92], [.19, .98], [0, .98]].map(p => new THREE.Vector2(...p)), 22), (() => { const g = new THREE.CylinderGeometry(.37, .38, .08, 22); g.translate(0, .04, 0); return g; })()]);
  const stripes = flat([[.16, .36], [.52, .7]].map(([a, b]) => { const g = new THREE.CylinderGeometry(.272 - a * .03, .284 - a * .03, b - a, 22, 1, true); g.translate(0, (a + b) / 2, 0); return g; }));
  const m = DRUMS.map(c => at(c.x, 0, -c.d));
  world.add(instanced(drum, new THREE.MeshStandardMaterial({ color: '#e8601a', roughness: .55 }), m, { cast: true }), instanced(stripes, new THREE.MeshStandardMaterial({ color: '#f3f1ea', roughness: .35 }), m));
}

// A small excavator parked behind the work-zone sign.
export function createExcavator(world, x, z) {
  const group = new THREE.Group(); group.position.set(x, groundY(x, z), z); group.rotation.y = -.7; world.add(group);
  const yellow = new THREE.MeshStandardMaterial({ color: '#dfa01c', roughness: .5 }), dark = new THREE.MeshStandardMaterial({ color: '#26282a', roughness: .85 }), glass = new THREE.MeshStandardMaterial({ color: '#25323a', roughness: .1, metalness: .5 });
  const add = (g, m) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); };
  const track = s => { const shape = new THREE.Shape(); shape.absarc(-1.45, .45, .45, Math.PI / 2, Math.PI * 1.5); shape.absarc(1.45, .45, .45, -Math.PI / 2, Math.PI / 2); const g = new THREE.ExtrudeGeometry(shape, { depth: .5, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }); g.translate(0, 0, s * 1.05 - .25); return g; };
  const beam = (x0, y0, x1, y1, a, b) => { const l = Math.hypot(x1 - x0, y1 - y0), s = new THREE.Shape([[0, -a / 2], [l, -b / 2], [l, b / 2], [l * .45, (a + b) / 2.6], [0, a / 2]].map(p => new THREE.Vector2(...p))); const g = new THREE.ExtrudeGeometry(s, { depth: .32, bevelEnabled: false }); g.translate(0, 0, -.16); g.rotateZ(Math.atan2(y1 - y0, x1 - x0)); g.translate(x0, y0, 0); return g; };
  add(flat([track(1), track(-1), box(1.5, .35, 1.6, 0, .75, 0)]), dark);
  add(flat([box(2.5, .85, 2.3, .55, 1.5, 0), box(1.1, .5, 2.2, 1.35, 2.05, 0), beam(-.6, 1.6, -3.1, 4.1, .75, .5), beam(-3.1, 4.1, -4.7, 1.6, .5, .34)]), yellow);
  add(box(1.15, 1.5, 1.0, -.35, 2.1, .7), glass); add(box(1.25, .1, 1.1, -.35, 2.9, .7), yellow);
  const bucket = new THREE.Shape([[0, 0], [-.75, -.15], [-.95, -.85], [-.3, -1.1], [.25, -.75]].map(p => new THREE.Vector2(...p))); const bg = new THREE.ExtrudeGeometry(bucket, { depth: .95, bevelEnabled: false }); bg.translate(-4.65, 1.75, -.47); add(bg, dark);
}

// The name as free-standing letters by the road, a nod to the TORONTO sign in Nathan Phillips Square.
export function createNameLetters() {
  const group = new THREE.Group(); let x = 0; const gap = .06, geometries = [];
  for (const char of 'CARY LI') {
    if (char === ' ') { x += .34; continue; }
    const glyph = glyphs[char], path = new THREE.ShapePath();
    for (const [type, ...n] of glyph.path) { if (type === 'M') path.moveTo(...n); else if (type === 'L') path.lineTo(...n); else if (type === 'Q') path.quadraticCurveTo(...n); else if (type === 'C') path.bezierCurveTo(...n); }
    const g = new THREE.ExtrudeGeometry(path.toShapes(false), { depth: .16, bevelEnabled: true, bevelThickness: .012, bevelSize: .01, bevelSegments: 2, curveSegments: 14 });
    g.translate(x, 0, 0); geometries.push(g); x += glyph.advance + gap;
  }
  const geometry = flat(geometries); geometry.translate(-x / 2, 0, -.16);
  const letters = new THREE.Mesh(geometry, [new THREE.MeshStandardMaterial({ color: '#f7f5ee', roughness: .55, emissive: '#f7f5ee', emissiveIntensity: .12 }), new THREE.MeshStandardMaterial({ color: '#b9b8b2', roughness: .6 })]);
  // mergeGeometries drops groups, so split faces from sides by normal instead.
  const normal = geometry.attributes.normal, front = [], sides = [];
  for (let i = 0; i < normal.count; i += 3) (normal.getZ(i) > .9 ? front : sides).push(i, i + 1, i + 2);
  geometry.setIndex([...front, ...sides]); geometry.addGroup(0, front.length, 0); geometry.addGroup(front.length, sides.length, 1);
  letters.castShadow = letters.receiveShadow = true; group.add(letters);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(x + .3, .5, .5), concrete(5)); plinth.position.set(0, -.25, -.1); plinth.castShadow = plinth.receiveShadow = true; group.add(plinth);
  group.userData.width = x;
  return group;
}

// Toronto from the highway: flat hazy blocks and the CN Tower, kept at a fixed distance from the camera.
export function createSkyline() {
  const group = new THREE.Group(), r = rng(8), front = [], back = [];
  const building = (list, x, w, h, crown) => { list.push(box(w, h, 8, x, h / 2, 0)); if (crown === 1) list.push(box(w * .6, h * .1, 6, x, h * 1.05, 0)); if (crown === 2) list.push(box(.8, h * .22, .8, x, h * 1.1, 0)); };
  for (let x = -210; x < 230; x += 9 + r() * 8) { const c = Math.exp(-(((x - 20) / 105) ** 2)); building(back, x, 9 + r() * 9, 9 + c * (34 + r() * 34), r() * 5 | 0); }
  for (let x = -230; x < 250; x += 8 + r() * 13) { const c = Math.exp(-(((x - 35) / 90) ** 2)); building(front, x, 7 + r() * 10, 6 + c * (18 + r() * 38), r() * 5 | 0); }
  const tower = new THREE.LatheGeometry([[7, 0], [4.2, 14], [2.7, 40], [2.0, 84], [2.1, 86], [6.2, 88.5], [6.6, 91], [6.1, 94], [3.4, 96], [2.2, 98], [1.7, 112], [2.5, 113], [2.5, 115.5], [1.1, 117], [.7, 134], [.25, 147], [0, 147]].map(p => new THREE.Vector2(...p)), 18); tower.translate(-42, 0, 0);
  const windows = canvasTexture(128, 256, (ctx, w, h) => { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 8) for (let x = 3; x < w; x += 7) { ctx.fillStyle = `rgba(90,110,130,${.12 + r() * .3})`; ctx.fillRect(x, y, 4, 5); } });
  const layer = (geometry, color, z, map) => { const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, map: map ?? null, transparent: true, fog: false, depthWrite: true })); mesh.position.z = z; mesh.renderOrder = -5; mesh.frustumCulled = false; group.add(mesh); return mesh.material; };
  const materials = [layer(flat(back), '#c3bdbb', -40, windows), layer(tower, '#a7a4a8', -20), layer(flat(front), '#aeaaab', 0, windows)];
  group.scale.setScalar(1.35);
  group.userData.setOpacity = v => { group.visible = v > .005; materials.forEach(m => { m.opacity = v; }); };
  return group;
}
