// Other traffic: a sedan, an SUV, a pickup and a transport truck, each built from a side profile with real
// wheel arches, a tapered cabin, lamps and mirrors. They run on their own clock.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Side profiles: x runs nose (−) to tail (+) in metres, y is height. `arches` are wheel centres.
const TYPES = {
  sedan: { width: 1.82, wheel: .33, arches: [-1.42, 1.38], base: .24,
    body: [[-2.3, .42], [-2.28, .66], [-2.1, .78], [-1.05, .96], [1.5, 1.0], [2.12, .97], [2.28, .82], [2.3, .42]],
    glass: [[-1.12, .93], [-.35, 1.4], [.15, 1.46], [.8, 1.42], [1.62, .98]], taper: .8 },
  suv: { width: 1.92, wheel: .37, arches: [-1.42, 1.4], base: .3,
    body: [[-2.28, .5], [-2.26, .82], [-2.1, .98], [-1.15, 1.1], [2.16, 1.12], [2.26, .95], [2.28, .5]],
    glass: [[-1.2, 1.08], [-.62, 1.62], [-.1, 1.7], [1.62, 1.68], [2.12, 1.1]], taper: .84 },
  pickup: { width: 1.98, wheel: .4, arches: [-1.72, 1.72], base: .38,
    body: [[-2.8, .55], [-2.8, 1.0], [-2.6, 1.12], [-1.35, 1.17], [.72, 1.17], [2.78, 1.17], [2.82, .55]],
    glass: [[-1.4, 1.15], [-.85, 1.72], [-.4, 1.8], [.45, 1.78], [.72, 1.15]], taper: .86 },
};

function profileShape({ body, arches, wheel, base }) {
  const shape = new THREE.Shape(), r = wheel + .07;
  shape.moveTo(body[0][0], base);
  // Bottom edge from nose to tail with a half-round cut at each wheel.
  for (const cx of arches) {
    const start = Math.PI - Math.asin(Math.max(-1, (base - wheel) / r)), end = Math.asin(Math.max(-1, (base - wheel) / r));
    shape.lineTo(cx + Math.cos(start) * r, base); shape.absarc(cx, wheel, r, start, end, true);
  }
  shape.lineTo(body.at(-1)[0], base);
  for (const [x, y] of [...body].reverse()) shape.lineTo(x, y);
  shape.closePath();
  return shape;
}

const extrudeSide = (shape, width, bevel) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelSize: bevel * .7, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); // profile x → world z, so the nose points to −z
  return g;
};
// Pull the top of the cabin inwards so the side glass leans in.
function taper(geometry, y0, y1, amount) {
  const p = geometry.attributes.position; for (let i = 0; i < p.count; i++) { const t = Math.max(0, Math.min(1, (p.getY(i) - y0) / (y1 - y0))); p.setX(i, p.getX(i) * (1 + (amount - 1) * t)); }
  geometry.computeVertexNormals(); return geometry;
}
const box = (w, h, d, x, y, z, r = 0) => { const g = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const merge = list => mergeGeometries(list.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; }));

let shared;
function materials() {
  return shared ??= {
    glass: new THREE.MeshStandardMaterial({ color: '#1b2329', metalness: .6, roughness: .12, envMapIntensity: 1.1 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#17181a', roughness: .95 }),
    rim: new THREE.MeshStandardMaterial({ color: '#a7adb1', metalness: .8, roughness: .35 }),
    trim: new THREE.MeshStandardMaterial({ color: '#202326', roughness: .7 }),
    head: new THREE.MeshStandardMaterial({ color: '#f4f6f4', emissive: '#fff3da', emissiveIntensity: .9 }),
    tail: new THREE.MeshStandardMaterial({ color: '#7d0f0c', emissive: '#d81a10', emissiveIntensity: .8 }),
    trailer: new THREE.MeshStandardMaterial({ color: '#e4e4df', roughness: .55, metalness: .15 }),
  };
}

function wheels(points, radius, width) {
  const tyre = new THREE.CylinderGeometry(radius, radius, width, 22); tyre.rotateZ(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(radius * .64, radius * .64, width + .015, 10); rim.rotateZ(Math.PI / 2);
  return [merge(points.map(([x, z]) => tyre.clone().translate(x, radius, z))), merge(points.map(([x, z]) => rim.clone().translate(x, radius, z)))];
}

function build(parts) {
  const group = new THREE.Group();
  for (const [geometry, material] of parts) { const m = new THREE.Mesh(geometry, material); m.castShadow = true; m.receiveShadow = true; group.add(m); }
  return group;
}

function car(kind, color) {
  const t = TYPES[kind], m = materials(), w = t.width, paint = new THREE.MeshPhysicalMaterial({ color, metalness: .35, roughness: .42, clearcoat: .8, clearcoatRoughness: .12 });
  const glassShape = new THREE.Shape(t.glass.map(p => new THREE.Vector2(...p))), y0 = t.glass[0][1], y1 = Math.max(...t.glass.map(p => p[1]));
  const cabin = taper(extrudeSide(glassShape, w * .93, .08), y0, y1, t.taper);
  const roofPts = t.glass.slice(1, -1), roofLen = roofPts.at(-1)[0] - roofPts[0][0];
  const roof = box(w * .93 * t.taper - .02, .07, roofLen + .12, 0, y1 + .045, (roofPts[0][0] + roofPts.at(-1)[0]) / 2, .03);
  const pillars = [-1, 1].map(s => { const g = box(.035, y1 - y0 + .04, .1, s * w * .93 * (1 + t.taper) / 4 + s * .035, (y0 + y1) / 2, (t.glass[0][0] + t.glass.at(-1)[0]) / 2 + .12); g.translate(0, 0, 0); return g; });
  const nose = t.body[0][0] - .07, tail = t.body.at(-1)[0] + .07, // the bevel pushes the bodywork out by 7 cm
    lampY = t.body[2][1] - .12, tailY = t.body.at(-2)[1] - .12, half = w / 2;
  const pts = t.arches.flatMap(z => [[-half + .13, z], [half - .13, z]]), [tyre, rim] = wheels(pts, t.wheel, .23);
  const parts = [
    [merge([extrudeSide(profileShape(t), w, .1), roof, ...pillars, ...[-1, 1].map(s => box(.2, .13, .1, s * (half + .05), y0 + .08, t.glass[0][0] + .42, .03))]), paint],
    [cabin, m.glass], [tyre, m.rubber], [rim, m.rim],
    [merge([box(w * .5, .15, .06, 0, lampY - .16, nose - .02), box(w * .86, .16, .07, 0, t.base + .14, nose - .01), box(w * .86, .2, .07, 0, t.base + .16, tail + .02), box(w - .3, .12, 3.6, 0, t.base - .02, 0)]), m.trim],
    [box(.32, .16, .03, 0, tailY - .16, tail + .02), m.trailer],
    [merge([-1, 1].map(s => box(.4, .13, .09, s * (half - .27), lampY, nose + .02, .03))), m.head],
    [merge([-1, 1].map(s => box(.36, .15, .08, s * (half - .24), tailY, tail + .01, .03))), m.tail],
  ];
  if (kind === 'pickup') parts.push([box(w - .34, .04, 1.9, 0, 1.175, 1.78), m.trim]);
  return build(parts);
}

function truck(color) {
  const m = materials(), paint = new THREE.MeshPhysicalMaterial({ color, metalness: .3, roughness: .4, clearcoat: .7 });
  const cab = new THREE.Shape([[-4.0, .55], [-4.02, 1.55], [-3.75, 1.75], [-2.55, 1.95], [-2.15, 2.9], [-1.5, 3.45], [.1, 3.75], [.12, .55]].map(p => new THREE.Vector2(...p)));
  const screen = new THREE.Shape([[-2.62, 1.98], [-2.2, 2.86], [-2.12, 2.86], [-2.5, 1.96]].map(p => new THREE.Vector2(...p)));
  const wheelZ = [-3.1, 1.0, 2.2, 11.6, 12.8], [tyre, rim] = wheels(wheelZ.flatMap(z => [[-1.02, z], [1.02, z]]), .5, .34);
  const ribs = []; for (let z = 1.2; z < 14.4; z += .62) for (const s of [-1, 1]) ribs.push(box(.02, 2.55, .05, s * 1.305, 2.55, z));
  return build([
    [merge([extrudeSide(cab, 2.35, .12)]), paint],
    [merge([extrudeSide(screen, 2.1, .04), ...[-1, 1].map(s => box(.03, .72, .85, s * 1.185, 2.35, -1.55))]), m.glass],
    [merge([box(2.6, 2.75, 13.6, 0, 2.55, 7.7), ...ribs]), m.trailer],
    [merge([box(1.1, .24, 13, 0, .98, 7.4), box(2.2, .3, .16, 0, .62, -4.02), box(2.3, .14, .1, 0, .7, 14.45), ...[-1, 1].map(s => box(.05, .75, 5.6, s * 1.22, .78, 6.6)), ...[-1, 1].map(s => box(.16, .55, .1, s * 1.42, 2.35, -2.2))]), m.trim],
    [merge([box(1.5, .75, .05, 0, 1.18, -4.1), ...[-1, 1].map(s => { const g = new THREE.CylinderGeometry(.07, .07, 2.7, 10); g.translate(s * 1.2, 2.4, .26); return g; })]), m.rim],
    [tyre, m.rubber], [rim, m.rim],
    [merge([-1, 1].map(s => box(.34, .22, .08, s * .92, 1.12, -4.12, .03))), m.head],
    [merge([-1, 1].map(s => box(.3, .13, .05, s * 1.0, .95, 14.53))), m.tail],
  ]);
}

const COLORS = ['#d9dadb', '#22262a', '#7c1d1f', '#eceae5', '#3b566f', '#6a6f74', '#2f4a3c'];
const KINDS = ['sedan', 'suv', 'pickup', 'sedan', 'truck', 'suv', 'sedan'];

export const PASS_LANE = -3.75;
export function createTraffic(world, { mobile }) {
  const make = (i, kind = KINDS[i % KINDS.length]) => { const group = kind === 'truck' ? truck(COLORS[(i * 3 + 4) % COLORS.length]) : car(kind, COLORS[i % COLORS.length]); world.add(group); return group; };
  const span = 640;
  // Oncoming, on the far side of the wall.
  const oncoming = Array.from({ length: mobile ? 7 : 13 }, (_, i) => {
    const group = make(i); group.rotation.y = Math.PI;
    return { group, x: [-13, -17.85, -22.6][i % 3], offset: i * 47 + (i % 3) * 13, speed: 25 + (i % 3) * 2.2 };
  });
  // Faster traffic overtaking in the left lane.
  const passing = [['suv', 1, 0], ['sedan', 3, 215], ['truck', 4, 420]].map(([kind, i, offset]) => ({ group: make(i, kind), x: PASS_LANE, offset, speed: 27, length: kind === 'truck' ? 18 : 5 }));
  return {
    passing,
    update({ carZ, time, blocked = 1 }) {
      for (const t of oncoming) { const s = (((t.offset + time * t.speed - carZ) % span) + span) % span; t.group.position.set(t.x, 0, carZ - 540 + s); }
      for (const t of passing) {
        // World position moves on its own; wrapped into a window around the car.
        const s = (((t.offset + time * t.speed + carZ) % span) + span) % span;
        t.group.position.set(t.x, 0, carZ + 120 - s); t.group.visible = blocked > 0;
      }
    },
  };
}
