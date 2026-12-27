// The highway itself: pavement, paint, barriers, lamp standards, and the land on both sides.
// Lateral positions in metres: the car's carriageway is −5.6…9.6, the median wall is at −8.6,
// and the oncoming carriageway runs from there to −27.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROAD_START, ROAD_END, rng, at, instanced, chunked, canvasTexture, sweep } from './util.js';

export const LANE = 3.75, EDGE = LANE * 1.5, PAVED = 9.6, WALL = -8.6, FAR_EDGE = -27, RUMBLE = 6.45;
const RAIL = 10.5;

const lerp = (a, b, t) => a + (b - a) * t;
function profileY(x) {
  // Height of the land beside the road, before the hills: shoulder, ditch, back slope.
  const d = x > 0 ? x - PAVED : FAR_EDGE - x;
  const keys = [[0, -.06], [1.6, -.12], [5.5, -1.35], [8, -1.35], [15, .5], [26, .9]];
  if (d <= 0) return -.06;
  for (let i = 1; i < keys.length; i++) if (d <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], (d - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]));
  return keys.at(-1)[1];
}
export function groundY(x, z) {
  const d = Math.max(0, (x > 0 ? x - PAVED : FAR_EDGE - x) - 20), rise = Math.min(1, d / 90);
  const hills = Math.sin(z * .0061 + x * .009) * 3.4 + Math.sin(z * .0137 - x * .017 + 2) * 2.1 + Math.sin(x * .031 + z * .002) * 1.4;
  return profileY(x) + rise * (hills + 2.4) + Math.max(0, d - 90) * .055;
}

function asphaltTexture(anisotropy) {
  // One tile is the full 38 m of pavement by 32 m of road.
  return canvasTexture(1024, 1024, (ctx, w, h) => {
    const r = rng(11), px = x => (x - FAR_EDGE) / (PAVED - FAR_EDGE) * w;
    ctx.fillStyle = '#6d6e6c'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#77776f'; ctx.fillRect(px(EDGE + .2), 0, w, h); ctx.fillRect(px(WALL), 0, px(-EDGE - .2) - px(WALL), h);
    // Darker wheel paths and the oil line down the middle of each lane.
    for (const lane of [-LANE, 0, LANE, -14.2, -18, -21.8]) for (const [o, width, a] of [[-.85, .75, .16], [.85, .75, .16], [0, .5, .1]]) {
      const g = ctx.createLinearGradient(px(lane + o - width), 0, px(lane + o + width), 0);
      g.addColorStop(0, 'rgba(38,39,41,0)'); g.addColorStop(.5, `rgba(38,39,41,${a * 1.9})`); g.addColorStop(1, 'rgba(38,39,41,0)');
      ctx.fillStyle = g; ctx.fillRect(px(lane + o - width), 0, px(width) - px(-width), h);
    }
    const image = ctx.getImageData(0, 0, w, h), data = image.data;
    for (let i = 0; i < data.length; i += 4) { const n = (r() + r() - 1) * 30 + (r() < .012 ? 34 : 0); data[i] += n; data[i + 1] += n; data[i + 2] += n; }
    ctx.putImageData(image, 0, 0);
    // Sealed cracks: thin black tar lines that wander across the lanes.
    ctx.strokeStyle = 'rgba(34,35,37,.55)'; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      let x = px(lerp(-24, 8, r())), y = r() * h; const along = r() < .45;
      ctx.lineWidth = 1.6 + r() * 1.4; ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 14; s++) { x += along ? (r() - .5) * 9 : 7 + r() * 5; y += along ? 9 + r() * 7 : (r() - .5) * 9; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    // Construction joints between lanes.
    ctx.fillStyle = 'rgba(40,41,42,.5)'; for (const x of [-LANE / 2 + .14, LANE / 2 + .14, -16.1, -19.9]) ctx.fillRect(px(x), 0, 1.5, h);
  }, { repeat: true, anisotropy });
}

function grassTexture() {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const r = rng(7); ctx.fillStyle = '#c4c4c4'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) {
      const v = 120 + r() * 135 | 0, x = r() * w, y = r() * h, l = 3 + r() * 7;
      ctx.strokeStyle = `rgba(${v},${v},${v * .93 | 0},.5)`; ctx.lineWidth = .8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (r() - .5) * 4, y - l); ctx.stroke();
    }
  }, { repeat: true });
}

function land(side) {
  const xs = (side > 0 ? [0, 1.6, 3.4, 5.5, 8, 11, 15, 20, 28, 40, 58, 84, 120, 180, 270, 400].map(d => PAVED + d) : [0, 1.6, 5.5, 8, 11, 15, 22, 34, 52, 80, 120, 190, 280, 400].map(d => FAR_EDGE - d));
  const step = 13, rows = Math.ceil((ROAD_START - ROAD_END) / step), pos = [], col = [], uv = [], index = [], c = new THREE.Color(), r = rng(side > 0 ? 21 : 22);
  const mown = new THREE.Color('#7d8f4c'), rough = new THREE.Color('#a99e58'), pasture = new THREE.Color('#8a9a50'), stubble = new THREE.Color('#c6ac68'), gravel = new THREE.Color('#9a9488');
  for (let i = 0; i <= rows; i++) {
    const z = ROAD_START - i * step;
    xs.forEach((x, j) => {
      pos.push(x, groundY(x, z), z); uv.push(x / 7, z / 7);
      const d = Math.abs(x - (side > 0 ? PAVED : FAR_EDGE));
      if (d < 1) c.copy(gravel);
      else if (d < 9) c.copy(mown).lerp(rough, Math.max(0, Math.sin(z * .05 + d)) * .35);
      else if (d < 34) c.copy(rough).lerp(mown, .35 + .3 * Math.sin(z * .021 + d * .1));
      else c.copy(Math.sin(z * .0117 + side) > .1 ? stubble : pasture).lerp(rough, .25 + .2 * Math.sin(z * .03 + x * .02));
      c.offsetHSL(0, 0, (r() - .5) * .025); col.push(c.r, c.g, c.b);
      if (i < rows && j < xs.length - 1) {
        const a = i * xs.length + j, b = a + 1, e = a + xs.length, f = e + 1;
        if (side > 0) index.push(a, b, e, b, f, e); else index.push(b, a, e, f, b, e);
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}

export const steel = () => new THREE.MeshStandardMaterial({ color: '#a9afb2', metalness: .7, roughness: .46 });

export function createTerrain(world, chunks, { anisotropy }) {
  const add = (geometry, material, { cast = false, receive = true } = {}) => { const m = new THREE.Mesh(geometry, material); m.castShadow = cast; m.receiveShadow = receive; world.add(m); return m; };
  const grass = new THREE.MeshStandardMaterial({ map: grassTexture(), vertexColors: true, roughness: 1, envMapIntensity: .5 });
  add(land(1), grass); add(land(-1), grass);

  const asphalt = new THREE.MeshStandardMaterial({ map: asphaltTexture(anisotropy), roughness: .93, envMapIntensity: .55 });
  add(sweep([[FAR_EDGE, 0], [PAVED, 0]], { step: 8, vScale: 32 }), asphalt);

  // Paint. Drawn just above the pavement and biased toward the camera so it never flickers.
  const paint = color => new THREE.MeshStandardMaterial({ color, roughness: .7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const white = paint('#eceae2'), yellow = paint('#eab01e');
  const line = (x, material) => add(sweep([[x - .08, .012], [x + .08, .012]], { step: 8 }), material);
  line(-EDGE, yellow); line(EDGE, white); line(-10.4, yellow); line(-25.2, white);
  const dash = new THREE.PlaneGeometry(.15, 3); dash.rotateX(-Math.PI / 2);
  const dashes = [];
  for (let z = ROAD_START; z > ROAD_END; z -= 12) for (const x of [-LANE / 2, LANE / 2, -15.4, -20.3]) dashes.push(at(x, .012, z));
  chunked(world, chunks, dash, white, dashes);

  // Rumble strip: grooves milled into the shoulder just outside the white line. The car crosses it when it
  // leaves and returns to the shoulder, and that is exactly where the sound comes from.
  const groove = new THREE.PlaneGeometry(.42, .17); groove.rotateX(-Math.PI / 2);
  const grooves = []; for (let z = ROAD_START; z > ROAD_END; z -= .42) grooves.push(at(RUMBLE, .011, z));
  chunked(world, chunks, groove, paint('#56575a'), grooves, { reach: 120 });

  // Ontario tall-wall median.
  const concrete = new THREE.MeshStandardMaterial({ color: '#b3aea2', roughness: .94, envMapIntensity: .6, map: canvasTexture(256, 256, (ctx, w, h) => {
    const r = rng(3); ctx.fillStyle = '#e6e6e6'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { const v = 190 + r() * 60 | 0; ctx.fillStyle = `rgba(${v},${v},${v},.5)`; ctx.fillRect(r() * w, r() * h, 2, 2); }
    for (let i = 0; i < 26; i++) { const x = r() * w; ctx.fillStyle = `rgba(80,76,70,${.05 + r() * .12})`; ctx.fillRect(x, r() * h, 1 + r() * 26, 3 + r() * 5); }
    ctx.fillStyle = 'rgba(60,58,54,.6)'; ctx.fillRect(0, 0, w, 3);
  }, { repeat: true }) });
  add(sweep([[WALL - .4, 0], [WALL - .2, .33], [WALL - .13, 1.1], [WALL + .13, 1.1], [WALL + .2, .33], [WALL + .4, 0]], { step: 8, vScale: 6 }), concrete, { cast: true });

  // Lamp standards on the median: tapered pole, two curved arms, flat LED heads.
  const metal = steel();
  const pole = new THREE.CylinderGeometry(.085, .15, 11.6, 10); pole.translate(0, 6.9, 0);
  const arm = side => new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 12.4, 0), new THREE.Vector3(side * .4, 13.5, 0), new THREE.Vector3(side * 2.5, 13.6, 0)), 8, .055, 6);
  const head = side => { const g = new THREE.BoxGeometry(.85, .09, .34); g.translate(side * 2.8, 13.58, 0); return g; };
  const lampGeometry = mergeGeometries([pole, arm(1), arm(-1), head(1), head(-1)].map(g => { const n = g.index ? g.toNonIndexed() : g; return n; }));
  const lamps = []; for (let z = ROAD_START - 20; z > ROAD_END; z -= 60) lamps.push(at(WALL, 0, z));
  chunked(world, chunks, lampGeometry, metal, lamps, { cast: true });

  // W-beam guardrail on offset blocks, with a delineator every tenth post.
  const w = [[0, .46], [-.055, .5], [-.055, .56], [0, .6], [0, .64], [-.055, .68], [-.055, .74], [0, .78]];
  const rail = new THREE.MeshStandardMaterial({ color: '#a4abae', metalness: .65, roughness: .5, side: THREE.DoubleSide });
  for (const [x, flip] of [[RAIL, 1], [FAR_EDGE - .9, -1]]) add(sweep(w.map(([a, b]) => [x + a * flip, b]), { step: 8 }), rail, { cast: true });
  const wood = new THREE.MeshStandardMaterial({ color: '#7f7263', roughness: 1 });
  const post = new THREE.BoxGeometry(.15, 1.05, .15); post.translate(.13, .28, 0);
  const posts = [], flags = [];
  let n = 0;
  for (let z = ROAD_START; z > ROAD_END; z -= 3.8) { posts.push(at(RAIL, 0, z)); if (n++ % 10 === 0) flags.push(at(RAIL + .13, .86, z)); }
  chunked(world, chunks, post, wood, posts, { cast: true, reach: 260 });
  chunked(world, chunks, new THREE.BoxGeometry(.09, .12, .02), new THREE.MeshStandardMaterial({ color: '#f0c03a', emissive: '#7a5600', roughness: .5 }), flags, { reach: 260 });
}
