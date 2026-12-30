// Things you drive past or under: overpasses, the cone course, a work zone, the name in
// letters at the roadside, and the Toronto skyline at the end.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, at, instanced, canvasTexture } from './util.js';
import { groundY, PAVED, FAR_EDGE, WALL, steel } from './terrain.js';
import { CONES, TYRES, TAPER } from '../drive-story.js';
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

// Footbridges over the highway to the waterfront: a steel truss on round piers, with a long ramp down at each end.
// `arched` gives the second one a bowed top.
export const RAMP = { lake: 21.6, city: FAR_EDGE - 6.5, length: 68, width: 3.4 };
export function createFootbridge(world, z, { arched = false } = {}) {
  const group = new THREE.Group(); group.position.z = -z; world.add(group);
  const add = (list, m) => { const mesh = new THREE.Mesh(flat(list), m); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); };
  const beam = (a, b, r) => { const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from), g = new THREE.BoxGeometry(r, d.length(), r); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...from.add(to).multiplyScalar(.5).toArray()); return g; };
  const stone = concrete(19), paint = new THREE.MeshStandardMaterial({ color: arched ? '#e6e7e3' : '#5f7f76', roughness: .55, metalness: .25 }), rail = steel(), { lake, city, length, width } = RAMP;
  const deck = 6.9, left = city - width / 2, right = lake + width / 2, wide = right - left, half = width / 2 + .05, steelwork = [], slabs = [], bars = [], piers = [];
  slabs.push(box(wide, .24, width, (left + right) / 2, deck - .12, 0));
  // The truss: chords, posts and diagonals on both sides, one panel every three metres or so.
  const bays = 16, top = i => deck + 1.5 + (arched ? 2.1 * Math.sin(Math.PI * i / bays) : .5), X = i => left + wide * i / bays;
  for (const s of [-half, half]) for (let i = 0; i <= bays; i++) {
    steelwork.push(beam([X(i), deck - .3, s], [X(i), top(i), s], .13));
    if (i < bays) steelwork.push(beam([X(i), top(i), s], [X(i + 1), top(i + 1), s], .2), beam([X(i), deck - .3, s], [X(i + 1), deck - .3, s], .26), i % 2 ? beam([X(i), top(i), s], [X(i + 1), deck - .3, s], .1) : beam([X(i), deck - .3, s], [X(i + 1), top(i + 1), s], .1), beam([X(i), deck + .55, s], [X(i + 1), deck + .55, s], .05), beam([X(i), deck + 1.1, s], [X(i + 1), deck + 1.1, s], .07));
  }
  // Piers: one inside a widened stretch of the median wall, one on each side of the road.
  for (const x of [WALL, PAVED + 4, FAR_EDGE - 3.4]) { const g = new THREE.CylinderGeometry(.42, .42, deck + 1.4, 20); g.translate(x, (deck - 2) / 2 - .1, 0); piers.push(g, box(1.1, .5, width + .2, x, deck - .6, 0)); }
  const block = new THREE.Shape([[-.72, 0], [.72, 0], [.62, .5], [.56, 1.35], [-.56, 1.35], [-.62, .5]].map(p => new THREE.Vector2(...p))), base = new THREE.ExtrudeGeometry(block, { depth: 7, bevelEnabled: false }); base.translate(WALL, 0, -3.5); piers.push(base);
  // The ramps run on along the highway, away from the driver, down to the trail and to the street.
  for (const [x, s] of [[lake, 1], [city, -1]]) {
    const steps = 17, Y = i => deck + (groundY(x, -z - length) + .05 - deck) * i / steps, Z = i => -width / 2 - length * i / steps;
    for (let i = 0; i < steps; i++) {
      const slab = new THREE.BoxGeometry(width, .3, Math.hypot(length / steps, Y(1) - deck) + .02); slab.rotateX(Math.atan2(Y(i + 1) - Y(i), length / steps)); slab.translate(x, (Y(i) + Y(i + 1)) / 2 - .15, (Z(i) + Z(i + 1)) / 2); slabs.push(slab);
      for (const e of [-1, 1]) { if (i === 0 && e === -s) continue; const ex = x + e * (width / 2 - .06); for (const h of [.6, 1.1]) bars.push(beam([ex, Y(i) + h, Z(i)], [ex, Y(i + 1) + h, Z(i + 1)], .06)); for (const k of [0, .5]) { const y = Y(i) + (Y(i + 1) - Y(i)) * k, zz = Z(i) + (Z(i + 1) - Z(i)) * k; bars.push(box(.06, 1.1, .06, ex, y + .55, zz)); } }
      if (i % 3 === 0 && Y(i) > 1.2) { const h = Y(i) + 1.6, g = new THREE.CylinderGeometry(.32, .32, h, 16); g.translate(x, Y(i) - .3 - h / 2, Z(i) - .4); piers.push(g, box(width - .5, .35, .7, x, Y(i) - .42, Z(i) - .4)); }
    }
    // The outer corner of the landing.
    for (const h of [.6, 1.1]) bars.push(beam([x + s * (width / 2 - .06), deck + h, width / 2], [x + s * (width / 2 - .06), deck + h, -width / 2], .06));
  }
  add([...slabs, ...piers], stone); add(steelwork, paint); add(bars, rail);
}

// Formula Student cones: a moulded base, a tapered body and one reflective band.
function coneParts() {
  const body = new THREE.LatheGeometry([[.1, .028], [.094, .045], [.074, .11]].map(p => new THREE.Vector2(...p)), 20);
  const band = new THREE.LatheGeometry([[.074, .11], [.047, .2]].map(p => new THREE.Vector2(...p)), 20);
  const tip = new THREE.LatheGeometry([[.047, .2], [.018, .31], [.012, .322], [0, .325]].map(p => new THREE.Vector2(...p)), 20);
  const base = new THREE.CylinderGeometry(.16, .165, .03, 4, 1); base.rotateY(Math.PI / 4); base.translate(0, .015, 0);
  return { coloured: flat([body, tip, base]), band };
}
export function createCones(world) {
  const { coloured, band } = coneParts(), scale = 2.1; // enlarged so they can be read from the chase camera
  for (const [side, color, stripe] of [['blue', '#1550c4', '#f4f4f0'], ['yellow', '#f1c40f', '#15161a']]) {
    const m = CONES.filter(c => c.side === side).map(c => at(c.x, 0, -c.d, scale, scale, scale));
    world.add(instanced(coloured, new THREE.MeshStandardMaterial({ color, roughness: .5 }), m, { cast: true }), instanced(band, new THREE.MeshStandardMaterial({ color: stripe, roughness: .4 }), m));
  }
  // Work-zone cones: a tall orange cone with two reflective collars on a black rubber foot.
  const lathe = points => new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), 28);
  const taper = () => TAPER.map(c => at(c.x, 0, -c.d, 1.25, 1.25, 1.25));
  const orange = flat([lathe([[.185, .05], [.172, .075], [.128, .38]]), lathe([[.105, .54], [.094, .62]]), lathe([[.079, .72], [.042, .97], [.034, 1], [0, 1]])]);
  const collars = flat([lathe([[.129, .38], [.106, .54]]), lathe([[.095, .62], [.08, .72]])]), foot = flat([box(.5, .05, .5, 0, .025, 0)]);
  world.add(instanced(orange, new THREE.MeshStandardMaterial({ color: '#f2500f', roughness: .5 }), taper(), { cast: true }), instanced(collars, new THREE.MeshStandardMaterial({ color: '#f4f3ee', roughness: .3 }), taper(), { cast: true }), instanced(foot, new THREE.MeshStandardMaterial({ color: '#1b1c1e', roughness: .9 }), taper(), { cast: true }));
  // Stacks of three tyres, the usual barrier at a race track.
  const tyre = lathe([[.2, 0], [.33, 0], [.37, .035], [.385, .08], [.385, .15], [.37, .195], [.33, .23], [.2, .23], [.2, 0]]), stack = flat([0, 1, 2].map(i => { const g = tyre.clone(); g.translate(Math.sin(i * 2.4) * .025, i * .232, Math.cos(i * 1.7) * .025); return g; }));
  world.add(instanced(stack, new THREE.MeshStandardMaterial({ color: '#1d1e20', roughness: .92 }), TYRES.map(c => at(c.x, 0, -c.d, 1.35, 1.35, 1.35)), { cast: true }));
}

// A yellow warning diamond with a goose on it. It is the only hint at what three honks do (world/geese.js).
export function createGooseSign(world, x, z) {
  const face = canvasTexture(512, 700, ctx => {
    ctx.clearRect(0, 0, 512, 700); ctx.lineJoin = 'round';
    ctx.save(); ctx.translate(256, 256); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#f5b91a'; ctx.beginPath(); ctx.roundRect(-172, -172, 344, 344, 24); ctx.fill(); ctx.strokeStyle = '#111213'; ctx.lineWidth = 9; ctx.beginPath(); ctx.roundRect(-157, -157, 314, 314, 14); ctx.stroke(); ctx.restore();
    // A standing goose in profile, clear of the border on every side.
    ctx.save(); ctx.translate(256, 254); ctx.scale(.8, .8); ctx.translate(-250, -254);
    ctx.fillStyle = ctx.strokeStyle = '#111213'; ctx.beginPath(); ctx.moveTo(108, 268); ctx.bezierCurveTo(170, 236, 236, 236, 286, 262); ctx.bezierCurveTo(318, 236, 306, 190, 306, 168); ctx.bezierCurveTo(306, 128, 352, 120, 366, 150); ctx.lineTo(402, 166); ctx.lineTo(364, 174); ctx.bezierCurveTo(342, 184, 348, 226, 346, 262); ctx.bezierCurveTo(344, 316, 292, 342, 238, 338); ctx.bezierCurveTo(190, 334, 150, 306, 108, 268); ctx.fill();
    ctx.lineWidth = 17; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(232, 330); ctx.lineTo(228, 384); ctx.lineTo(254, 384); ctx.moveTo(268, 330); ctx.lineTo(268, 384); ctx.lineTo(294, 384); ctx.stroke();
    ctx.fillStyle = '#f5b91a'; ctx.beginPath(); ctx.ellipse(340, 166, 7, 14, .3, 0, 7); ctx.fill(); ctx.restore(); ctx.fillStyle = '#f5b91a';
    ctx.beginPath(); ctx.roundRect(66, 540, 380, 132, 14); ctx.fill(); ctx.strokeStyle = '#111213'; ctx.lineWidth = 8; ctx.beginPath(); ctx.roundRect(77, 551, 358, 110, 8); ctx.stroke();
    ctx.fillStyle = '#111213'; ctx.font = '800 72px "Overpass Variable", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('HONK ×3', 256, 612);
  });
  face.anisotropy = 8;
  const group = new THREE.Group(), y = groundY(x, z), plate = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.55), new THREE.MeshStandardMaterial({ map: face, alphaTest: .5, roughness: .6, envMapIntensity: .7 }));
  plate.position.set(0, 3.7, .07); const post = new THREE.Mesh(box(.09, 5.4, .06, 0, 2.5, 0), steel()); post.castShadow = plate.castShadow = true; group.add(plate, post); group.position.set(x, y, z); group.rotation.y = -.14; world.add(group);
}

// A small excavator parked behind the work-zone sign.
export function createExcavator(world, x, z) {
  const group = new THREE.Group(); group.position.set(x, groundY(x, z), z); group.rotation.y = -.35; world.add(group);
  const yellow = new THREE.MeshStandardMaterial({ color: '#dfa01c', roughness: .5 }), dark = new THREE.MeshStandardMaterial({ color: '#26282a', roughness: .85 }), glass = new THREE.MeshStandardMaterial({ color: '#25323a', roughness: .1, metalness: .5 }), rod = new THREE.MeshStandardMaterial({ color: '#b9bfc3', roughness: .3, metalness: .85 });
  const add = (g, m) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); };
  const track = s => { const shape = new THREE.Shape(); shape.absarc(-1.45, .45, .45, Math.PI / 2, Math.PI * 1.5); shape.absarc(1.45, .45, .45, -Math.PI / 2, Math.PI / 2); const g = new THREE.ExtrudeGeometry(shape, { depth: .5, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }); g.translate(0, 0, s * 1.05 - .25); return g; };
  const beam = (x0, y0, x1, y1, a, b) => { const l = Math.hypot(x1 - x0, y1 - y0), s = new THREE.Shape([[0, -a / 2], [l, -b / 2], [l, b / 2], [l * .45, (a + b) / 2.6], [0, a / 2]].map(p => new THREE.Vector2(...p))); const g = new THREE.ExtrudeGeometry(s, { depth: .32, bevelEnabled: false }); g.translate(0, 0, -.16); g.rotateZ(Math.atan2(y1 - y0, x1 - x0)); g.translate(x0, y0, 0); return g; };
  const lift = [-3.1, 4.1], tip = [-4.7, 1.6], tube = (from, to, z, r) => { const l = Math.hypot(to[0] - from[0], to[1] - from[1]), g = new THREE.CylinderGeometry(r, r, l, 10); g.rotateZ(Math.atan2(to[1] - from[1], to[0] - from[0]) - Math.PI / 2); g.translate((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, z); return g; };
  const between = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  // Tracks with raised pads and rollers; a turntable; the house; boom and arm with their hydraulic rams.
  const pads = []; for (const s of [1, -1]) { for (let x = -1.45; x <= 1.46; x += .21) pads.push(box(.12, .05, .62, x, .93, s * 1.05), box(.12, .05, .62, x, -.02, s * 1.05)); for (const c of [-1, 1]) for (let a = -1.2; a <= 1.21; a += .4) { const p = box(.12, .05, .62, 0, .48, 0); p.rotateZ(-c * (Math.PI / 2 - a) ); p.translate(c * 1.45, .45, s * 1.05); pads.push(p); } }
  add(flat([track(1), track(-1), ...pads, box(1.5, .35, 1.6, 0, .75, 0), (() => { const g = new THREE.CylinderGeometry(.95, 1.05, .34, 28); g.translate(.1, 1.02, 0); return g; })()]), dark);
  const rollers = []; for (const s of [1, -1]) for (const x of [-1.45, -.75, -.25, .25, .75, 1.45]) { const big = Math.abs(x) > 1, g = new THREE.CylinderGeometry(big ? .3 : .13, big ? .3 : .13, .08, 16); g.rotateX(Math.PI / 2); g.translate(x, big ? .45 : .2, s * 1.35); rollers.push(g); }
  const pins = [[-.6, 1.6], lift, tip, between([-.6, 1.6], lift, .45)].map(([x, y]) => { const g = new THREE.CylinderGeometry(.11, .11, .46, 14); g.rotateX(Math.PI / 2); g.translate(x, y, 0); return g; });
  add(flat([...rollers, ...pins, tube([-.75, 1.3], between([-.6, 1.6], lift, .5), .24, .045), tube([-.75, 1.3], between([-.6, 1.6], lift, .5), -.24, .045), tube([-2.0, 3.65], [-3.35, 4.5], 0, .05), tube([-3.65, 3.55], [-4.75, 2.1], 0, .045)]), rod);
  add(flat([tube([-.75, 1.3], between([-.75, 1.3], between([-.6, 1.6], lift, .5), .55), .24, .085), tube([-.75, 1.3], between([-.75, 1.3], between([-.6, 1.6], lift, .5), .55), -.24, .085), tube([-2.0, 3.65], [-2.7, 4.1], 0, .1), tube([-3.65, 3.55], [-4.15, 2.9], 0, .085)]), dark);
  add(flat([box(2.3, .8, 2.3, .6, 1.5, 0), box(1.2, .55, 2.24, 1.2, 2.1, 0), beam(-.6, 1.6, ...lift, .75, .5), beam(...lift, ...tip, .5, .34), beam(-3.35, 4.5, ...lift, .3, .3)]), yellow);
  { const g = new THREE.CylinderGeometry(1.15, 1.15, .82, 20, 1, false, 0, Math.PI); g.translate(1.72, 1.5, 0); add(g, yellow); }
  add(flat(Array.from({ length: 6 }, (_, i) => box(.6, .03, .02, 1.25, 1.9 + i * .07, -1.13))), dark); // engine vents
  // Cab: glass inside a yellow frame.
  add(box(1.1, 1.36, .94, -.4, 2.2, .68), glass);
  const post = (x, z) => box(.08, 1.44, .08, x, 2.2, z);
  add(flat([post(-.95, .2), post(-.95, 1.16), post(.15, .2), post(.15, 1.16), post(-.3, 1.17), box(1.26, .12, 1.12, -.4, 2.95, .68), box(1.2, .1, 1.04, -.4, 1.52, .68), box(1.14, .06, .03, -.4, 2.0, 1.17)]), yellow);
  const bucket = new THREE.Shape([[.12, .1], [-.2, .14], [-.72, -.12], [-.92, -.62], [-.62, -1.02], [-.1, -1.12], [.12, -1.0], [-.3, -.88], [-.6, -.66], [-.62, -.3], [-.1, -.12]].map(p => new THREE.Vector2(...p))); const bg = new THREE.ExtrudeGeometry(bucket, { depth: 1, bevelEnabled: false }); bg.translate(-4.68, 1.6, -.5);
  const cheeks = [-.5, .46].map(z => { const s = new THREE.Shape([[.12, .1], [-.2, .14], [-.72, -.12], [-.92, -.62], [-.62, -1.02], [.12, -1.02]].map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: .04, bevelEnabled: false }); g.translate(-4.68, 1.6, z); return g; });
  // The heap it is digging.
  const heap = new THREE.SphereGeometry(1, 26, 10, 0, Math.PI * 2, 0, Math.PI / 2), hp = heap.attributes.position, hr = rng(77); heap.scale(2.5, 1.35, 2.1); for (let i = 0; i < hp.count; i++) if (hp.getY(i) > .05) hp.setXYZ(i, hp.getX(i) * (.9 + hr() * .2), hp.getY(i) * (.8 + hr() * .3), hp.getZ(i) * (.9 + hr() * .2)); heap.computeVertexNormals(); heap.translate(-6.4, -.25, .3);
  add(heap, new THREE.MeshStandardMaterial({ color: '#7a624a', roughness: 1, flatShading: true }));
  add(flat([bg, ...cheeks, ...[-.4, -.2, 0, .2, .4].map(z => box(.26, .07, .09, -4.5, .56, z))]), dark);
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
  const SINK = 40, UNIT = 147 / 553, group = new THREE.Group(), r = rng(8), parts = { far: [], near: [] }, tint = new THREE.Color(), PANE = 3.2; // UNIT: real metres to model metres, from the CN Tower's height
  // Every building stands at an angle to the shore, so two walls show: one in the sun, one in shade.
  const paintWalls = (g, color, turn) => {
    g = g.index ? g.toNonIndexed() : g; g.rotateY(turn); const n = g.attributes.normal, uv = g.attributes.uv, p = g.attributes.position, c = new Float32Array(n.count * 3); tint.set(color);
    for (let i = 0; i < n.count; i++) { const k = n.getY(i) > .5 ? 1.06 : .86 + .24 * Math.max(-1, Math.min(1, -n.getX(i) * 1.1 + n.getZ(i) * .15)); c.set([tint.r * k, tint.g * k, tint.b * k], i * 3); uv.setXY(i, Math.abs(n.getY(i)) > .5 ? 0 : uv.getX(i) * 7, p.getY(i) / PANE); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
  };
  const tower = (list, x, wide, metres, color, { deep = .8, turn = .62, crown = '' } = {}) => {
    const h = metres * UNIT, w = wide * UNIT, d = w * deep, put = (bw, bh, bd, y) => { const g = new THREE.BoxGeometry(bw, bh, bd); g.translate(0, y + bh / 2, 0); const m = paintWalls(g, color, turn); m.translate(x, 0, list === parts.far ? -46 : 0); list.push(m); };
    if (crown === 'steps') { put(w, h * .8 + SINK, d, -SINK); put(w * .78, h * .12, d * .8, h * .8); put(w * .52, h * .08, d * .6, h * .92); }
    else if (crown === 'spire') { put(w, h * .84 + SINK, d, -SINK); put(w * .6, h * .07, d * .6, h * .84); put(.7, h * .24, .7, h * .9); }
    else { put(w, h + SINK, d, -SINK); if (crown !== 'flat') put(w * .5, h * .035 + 1, d * .5, h); }
  };
  // Coming in from the west, the bank towers stand to the left of the CN Tower and the harbourfront's condominiums
  // to its right, down to the lake. Real heights in metres: First Canadian Place, Scotia Plaza, the St. Regis,
  // Canada Trust Tower, Commerce Court, the black TD towers and their neighbours.
  const CN = -20;
  for (const [x, w, h, color, crown] of [[-66, 50, 298, '#d5d3d0', 'flat'], [-52, 42, 275, '#a98a80', 'steps'], [-80, 32, 277, '#a7b2ba', 'spire'], [-36, 44, 261, '#b5bcc0', 'spire'], [-44, 46, 239, '#b9bbbb', 'flat'], [-91, 46, 223, '#6f747b', 'flat'], [-59, 40, 183, '#747980', 'flat'], [-30, 38, 217, '#a4b0b8', 'steps'], [-103, 34, 196, '#aab4ba', '']]) tower(parts.far, x, w, h, color, { crown });
  for (let x = -235; x < -24; x += 8 + r() * 9) { const c = Math.exp(-(((x + 60) / 80) ** 2)); tower(parts.far, x, 26 + r() * 16, 60 + r() * 60 + c * 60, ['#b7bdc1', '#c4c0ba', '#a6afb6'][r() * 3 | 0]); }
  // 10 York, the Ice towers, Harbour Plaza and Sugar Wharf, then lower blocks out to the end of the quays.
  for (const [x, w, h, color, crown] of [[-4, 30, 224, '#9fb0bb', 'flat'], [6, 27, 234, '#b9c3c8', 'steps'], [13, 27, 205, '#b9c3c8', 'steps'], [23, 30, 236, '#a3aeb6', 'flat'], [31, 28, 224, '#c2c0ba', ''], [48, 30, 231, '#9caab4', 'spire'], [57, 28, 208, '#c5c4bf', 'flat']]) tower(parts.far, x, w, h, color, { crown });
  for (let x = -210; x < 118; x += 8 + r() * 10) { if (x > -76 && x < -8) continue; const low = x < 0 ? 1 : Math.max(0, 1 - x / 122); tower(parts.near, x, 26 + r() * 16, 22 + low * (45 + r() * 75), ['#b4bcc1', '#c6c3bd', '#9facb5', '#bdb6ad', '#b58f7c'][r() * 5 | 0], { deep: .7 + r() * .4, turn: .5 + r() * .25, crown: r() < .4 ? 'flat' : '' }); }
  const cn = new THREE.LatheGeometry([[6.4, -40], [6.4, 0], [4, 12], [2.7, 34], [2.05, 70], [1.9, 87], [2.6, 88], [5.7, 89.6], [6.1, 91.2], [6.0, 93], [5.0, 94.2], [3.3, 95], [2.9, 97.5], [1.8, 98.4], [1.55, 116], [2.2, 116.8], [2.35, 118.4], [1.9, 119.6], [.95, 120.4], [.7, 132], [.38, 133], [.22, 147], [0, 147]].map(p => new THREE.Vector2(...p)), 28); cn.translate(CN, 0, -20);
  // The Rogers Centre, just west of the tower: a round drum with a band of windows under a shallow roof in panels.
  const stadium = [], wall = new THREE.CylinderGeometry(27, 28, 11 + SINK, 48); wall.translate(0, (11 - SINK) / 2, 0); stadium.push([wall, '#bdbab4']);
  for (const y of [3.4, 7.4]) { const g = new THREE.CylinderGeometry(27.5, 27.8, 1.7, 48, 1, true); g.translate(0, y, 0); stadium.push([g, '#8f999f']); }
  for (const [radius, tall, y, color] of [[26.5, 9.5, 11, '#e6e4e0'], [21.5, 10.6, 11.4, '#d6d5d2'], [16, 11.4, 11.8, '#eceae6']]) { const g = new THREE.SphereGeometry(1, 48, 12, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(radius, tall, 27); g.translate(26.5 - radius, y, 0); stadium.push([g, color, .07]); }
  // The shore: a stone quay with trees and low buildings along it, thinning out to a point.
  const shore = [], quay = new THREE.Shape([[-240, 0], [128, 0], [150, -1.6], [150, -SINK], [-240, -SINK]].map(p => new THREE.Vector2(...p))), qg = new THREE.ExtrudeGeometry(quay, { depth: 30, bevelEnabled: false }); shore.push([qg, '#a8a698']);
  for (let x = -238; x < 146; x += 1.5 + r() * 2.2) { const size = (1.6 + r() * 1.6) * (x > 110 ? .75 : 1), g = new THREE.IcosahedronGeometry(size, 1); g.scale(1.15, .95, 1); g.translate(x, size * .55 - (x > 128 ? 1 : 0), 26 + r() * 6); shore.push([g, ['#7d8560', '#8a8a5c', '#a5834f', '#6f7d5e', '#a66f4a'][r() * 5 | 0]]); }
  for (let x = -230; x < 126; x += 9 + r() * 12) { const w = 6 + r() * 9; shore.push([box(w, 3 + r() * 5, 6, x, 2.4, 20), ['#c9c5bb', '#b7a48f', '#aeb6b9'][r() * 3 | 0]]); }
  const windows = canvasTexture(64, 64, (ctx, w, h) => { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = 'rgba(70,88,104,.17)'; ctx.fillRect(9, 24, w - 18, 30); }, { repeat: true });
  const uniforms = { uNear: { value: 1 }, uHaze: { value: new THREE.Color() } };
  const layer = (geometry, map, order) => {
    const material = new THREE.MeshBasicMaterial({ map, vertexColors: true, fog: false });
    // Haze: thicker near the ground, thinner as the car gets closer.
    material.onBeforeCompile = shader => { Object.assign(shader.uniforms, uniforms); shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying float vTall;\nvoid main() {\n vTall = position.y;'); shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform float uNear; uniform vec3 uHaze; varying float vTall;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight = mix( outgoingLight, uHaze, 1. - uNear * mix( .52, .9, clamp( vTall / 60., 0., 1. ) ) );\n#include <opaque_fragment>'); };
    const mesh = new THREE.Mesh(geometry, material); mesh.renderOrder = order; mesh.frustumCulled = false; group.add(mesh);
  };
  const plain = list => flat(list.map(([g, color, ribs = 0]) => { const n = g.index ? g.toNonIndexed() : g, a = n.attributes.normal, c = new Float32Array(a.count * 3); tint.set(color); for (let i = 0; i < a.count; i++) { const k = .84 + .1 * a.getY(i) - .14 * a.getX(i) - (Math.floor(i / 6) % 6 === 0 ? ribs : 0); c.set([tint.r * k, tint.g * k, tint.b * k], i * 3); } n.setAttribute('color', new THREE.BufferAttribute(c, 3)); return n; }));
  layer(flat(parts.far), windows, -7); layer(plain([[cn, '#b3b1b1']]), null, -6); layer(flat(parts.near), windows, -5); const dome = plain(stadium); dome.translate(CN - 24, 0, 30); layer(dome, null, -4); const edge = plain(shore); edge.translate(0, 0, 36); layer(edge, null, -3);
  // `v` is how close downtown is: 0 far across the bay, 1 arrived.
  group.userData.approach = (v, haze) => { group.scale.setScalar(.5 + .95 * v); uniforms.uNear.value = .42 + .58 * v; uniforms.uHaze.value.copy(haze); };
  return group;
}
