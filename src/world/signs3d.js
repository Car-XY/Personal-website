// The signs as objects: a metal-backed panel with the drawn face, on steel posts, a billboard frame or an
// overhead truss.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SIGN_LAYOUT } from '../drive-story.js';
import { SIGNS, renderSign } from '../signs.js';
import { groundY, WALL, PAVED, steel } from './terrain.js';

const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const merge = list => mergeGeometries(list.map(g => (g.index ? g.toNonIndexed() : g)));
const strut = (a, b, r) => {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), d = to.clone().sub(from), g = new THREE.CylinderGeometry(r, r, d.length(), 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...from.add(to).multiplyScalar(.5).toArray()); return g;
};

function panel(id, anisotropy, ppm) {
  const spec = SIGNS[id], tex = new THREE.CanvasTexture(renderSign(id, ppm)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = anisotropy;
  const group = new THREE.Group();
  // The face writes alpha 0.5 without blending: that marks it as retroreflective for the LiDAR view.
  const face = new THREE.MeshBasicMaterial({ map: tex, color: id === 'message' ? '#ffffff' : '#e9e9e9', alphaTest: spec.transparent ? .2 : 0, transparent: true, blending: THREE.NoBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  face.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = .5;'); };
  face.customProgramCacheKey = () => 'sign-face';
  const front = new THREE.Mesh(new THREE.PlaneGeometry(spec.w, spec.h), face); front.position.z = id === 'message' ? .09 : .03; group.add(front);
  const metal = new THREE.MeshStandardMaterial({ color: '#8f9598', metalness: .6, roughness: .5 });
  const back = spec.transparent
    ? new THREE.Mesh(new THREE.PlaneGeometry(spec.w, spec.h), new THREE.MeshStandardMaterial({ map: tex, color: '#8f9598', alphaTest: .5, metalness: .4, roughness: .6, side: THREE.DoubleSide }))
    : new THREE.Mesh(new THREE.BoxGeometry(spec.w, spec.h, id === 'message' ? .8 : .04), metal);
  back.position.z = id === 'message' ? -.33 : 0; back.castShadow = true; group.add(back);
  // Horizontal stiffeners across the back.
  const ribs = new THREE.Mesh(merge((spec.exit ? [-.42, -.12, .18] : [-.32, 0, .32]).map(k => box(spec.w * .9, .1, .1, 0, k * spec.h, -.12))), metal); group.add(ribs);
  return group;
}

export function createSign(world, beat, { anisotropy, ppm }) {
  const id = beat.sign, layout = SIGN_LAYOUT[id], spec = SIGNS[id], sign = panel(id, anisotropy, ppm), metal = steel();
  const holder = new THREE.Group(); holder.position.z = -beat.at; world.add(holder);
  const add = list => { const m = new THREE.Mesh(merge(list), metal); m.castShadow = m.receiveShadow = true; holder.add(m); };
  if (layout.kind === 'gantry') {
    // A box truss from the median to the shoulder.
    const left = WALL, right = PAVED + 1.5, top = layout.y + spec.h / 2 + .7, bottom = top - 1.5, parts = [];
    for (const z of [-.95, -.2]) {
      for (const y of [bottom, top]) parts.push(strut([left, y, z], [right, y, z], .09));
      const n = 14; for (let i = 0; i < n; i++) { const a = left + (right - left) * i / n, b = left + (right - left) * (i + 1) / n; parts.push(strut([a, i % 2 ? top : bottom, z], [b, i % 2 ? bottom : top, z], .045)); }
      for (const x of [left, right]) { const g = new THREE.CylinderGeometry(.16, .2, top + .5, 12); g.translate(x, (top + .5) / 2, z); parts.push(g); }
    }
    for (const x of [left, right]) for (let y = .8; y < bottom; y += 1.4) parts.push(strut([x, y, -.95], [x, y + 1, -.2], .04));
    for (const x of [left, right]) parts.push(box(.9, .5, 1.5, x, .25, -.57));
    // Flood lamps on arms under the board.
    const low = -spec.h / 2, lamps = new THREE.Mesh(merge([-.3, 0, .3].flatMap(k => [strut([k * spec.w, low, 0], [k * spec.w, low - .25, 1.1], .035), box(.5, .14, .3, k * spec.w, low - .25, 1.15)])), metal); sign.add(lamps);
    add(parts);
    sign.position.set(layout.x, layout.y + spec.h / 2, id === 'message' ? .55 : 0);
  } else {
    const board = layout.kind === 'billboard', tilt = board ? -.3 : -.14, cos = Math.cos(tilt), sin = Math.sin(tilt), parts = [], ground = groundY(layout.x, -beat.at) - .3, top = layout.y + spec.h * (id === 'projects' ? .9 : .3); // they stop low behind the board
    const place = (x, z) => [layout.x + x * cos + z * sin, z * cos - x * sin];
    for (const k of board ? [-.36, -.12, .12, .36] : [-.3, .3]) {
      const [x, z] = place(k * spec.w, -.24), h = top - ground;
      // I-beam posts: two flanges and a web.
      const g = merge([box(.26, h, .035, 0, 0, .12), box(.26, h, .035, 0, 0, -.12), box(.035, h, .24, 0, 0, 0)]); g.rotateY(tilt); g.translate(x, ground + h / 2, z); parts.push(g);
      if (board) { const [bx, bz] = place(k * spec.w, -2.4); parts.push(strut([bx, ground, bz], [x, top - .4, z], .07)); }
    }
    if (board) { const g = merge([box(spec.w + .2, .07, .9, 0, 0, .5), box(spec.w + .2, .05, .05, 0, .9, .95), ...[-.5, -.25, 0, .25, .5].map(k => box(.05, .9, .05, k * spec.w, .45, .95))]); g.rotateY(tilt); g.translate(layout.x, layout.y - 1.05, 0); parts.push(g); }
    add(parts);
    sign.position.set(layout.x, layout.y + spec.h / 2, 0); sign.rotation.y = tilt;
  }
  holder.add(sign);
  return { beat, mesh: sign, holder, corners: [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => new THREE.Vector3(x * spec.w / 2, y * spec.h / 2, .1)) };
}
