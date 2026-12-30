// Early-October trees: crowns are built from many small leaf cards lit as one rounded mass, with bark
// trunks. Distant forest uses a picture of the same tree, taken with the same renderer at start-up.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROAD_START, ROAD_END, rng, at, chunked, canvasTexture, evenlyLit } from './util.js';
import { groundY, PAVED, FAR_EDGE, WATER } from './terrain.js';
import { ISLANDS, POINT } from './city.js';

function leafTexture(kind) {
  return canvasTexture(256, 256, (ctx, w, h) => {
    const r = rng(kind === 'needle' ? 5 : 9);
    ctx.clearRect(0, 0, w, h);
    if (kind === 'needle') {
      // A drooping spruce bough: a stem with short needles on both sides.
      const bough = (x0, y0, x1, y1, width) => {
        for (let i = 0; i < 150; i++) {
          const t = r(), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, side = r() < .5 ? -1 : 1, len = width * (1 - t * .72) * (.5 + r() * .5);
          const a = Math.atan2(y1 - y0, x1 - x0) + side * (.75 + r() * .3), v = 120 + r() * 120 | 0;
          ctx.strokeStyle = `rgb(${v},${v},${v})`; ctx.lineWidth = 2 + r() * 2.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
        }
      };
      bough(128, 6, 128, 250, 74); bough(120, 60, 40, 170, 40); bough(136, 60, 216, 170, 40); bough(124, 110, 70, 226, 34); bough(132, 110, 186, 226, 34);
      return;
    }
    // A clump of small pointed leaves, darker at the back.
    for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 95; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()) * 108, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, s = 9 + r() * 10, v = 118 + layer * 38 + r() * 56 | 0;
      ctx.save(); ctx.translate(x, y); ctx.rotate(r() * 6.283); ctx.fillStyle = `rgb(${Math.min(255, v)},${Math.min(255, v)},${Math.min(255, v)})`;
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * .75, -s * .1, s * .28, s * .3); ctx.lineTo(0, s * .85); ctx.lineTo(-s * .28, s * .3); ctx.quadraticCurveTo(-s * .75, -s * .1, 0, -s); ctx.fill(); ctx.restore();
    }
  });
}

// Quads with hand-set normals (pointing out from the middle of the crown) and baked shade in the vertex colour.
function cards(list) {
  const pos = [], nor = [], uv = [], col = [], idx = [], v = new THREE.Vector3();
  list.forEach(({ m, normal, shade }, i) => {
    [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].forEach(([x, y], k) => {
      v.set(x, y, 0).applyMatrix4(m); pos.push(v.x, v.y, v.z); nor.push(normal.x, normal.y, normal.z);
      uv.push(k === 1 || k === 2 ? 1 : 0, k > 1 ? 1 : 0); col.push(shade, shade, shade);
    });
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}

function broadleaf(seed, { height, width, crownBase, count, lobes }) {
  const r = rng(seed), list = [], up = new THREE.Vector3(0, 1, 0), centre = (crownBase + height) / 2, half = (height - crownBase) / 2;
  const blobs = Array.from({ length: lobes }, (_, i) => {
    const a = i / lobes * 6.283 + r(), k = i === 0 ? 0 : .32 + r() * .14;
    return { x: Math.cos(a) * width * k, z: Math.sin(a) * width * k, y: centre + (i === 0 ? half * .3 : (r() - .6) * half * .7), s: i === 0 ? .8 : .56 + r() * .14 };
  });
  for (let i = 0; i < count; i++) {
    const b = blobs[i % lobes], a = r() * 6.283, y = r() * 2 - 1, q = Math.sqrt(1 - y * y), depth = (i % 4 ? .52 + r() * .26 : .1 + r() * .4) * (1 - .3 * Math.max(0, y)); // a quarter fill the middle; the top is kept close, so no leaf floats above it
    const n = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q);
    const p = new THREE.Vector3(b.x + n.x * width * b.s * depth, b.y + n.y * half * b.s * .95 * depth, b.z + n.z * width * b.s * depth);
    // Leaves near the top stand up instead of lying flat, where they would look like floating plates.
    const face = new THREE.Vector3(n.x, n.y * (n.y > 0 ? .25 : .7), n.z).add(new THREE.Vector3(r() - .5, (r() - .5) * .45, r() - .5).multiplyScalar(.95)).normalize(), size = (1.05 + r() * .6) * (1 - .2 * Math.max(0, n.y));
    const q4 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), face).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), r() * 6.283));
    const crownN = new THREE.Vector3(p.x / width, (p.y - centre) / half, p.z / width).normalize().lerp(n, .45).lerp(up, .18).normalize();
    const shade = Math.min(1, .5 + .34 * ((p.y - crownBase) / (height - crownBase)) + .2 * Math.max(0, n.y));
    list.push({ m: new THREE.Matrix4().compose(p, q4, new THREE.Vector3(size, size, size)), normal: crownN, shade });
  }
  const trunk = new THREE.CylinderGeometry(.11, .24, crownBase + half * .9, 7); trunk.translate(0, (crownBase + half * .9) / 2 - .2, 0);
  const limbs = [0, 1, 2, 3].map(i => { const long = half * (.5 + r() * .2), g = new THREE.CylinderGeometry(.03, .08, long, 5); g.translate(0, long / 2, 0); g.rotateZ(.42 + r() * .4); g.rotateY(i * 1.6 + seed + r()); g.translate(0, crownBase * (.98 + i * .12), 0); return g; });
  return { leaves: cards(list), wood: mergeGeometries([trunk, ...limbs]) };
}

function spruce(seed, height) {
  const r = rng(seed), list = [], tiers = 13;
  for (let t = 0; t < tiers; t++) {
    const k = t / (tiers - 1) * .95, y = .7 + k * (height - 1.1), radius = (1 - k) ** .85 * height * .2 + .22, n = Math.max(4, Math.round(9 - k * 5));
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + t * .7 + r() * .4, out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), droop = .5 + r() * .25;
      const length = radius * (1.05 + r() * .25), width = length * .8 + .25;
      // Card's +y points back at the trunk, so the bough hangs outward and down.
      const down = out.clone().multiplyScalar(Math.cos(droop)).add(new THREE.Vector3(0, -Math.sin(droop), 0)), yAxis = down.clone().negate(), xAxis = new THREE.Vector3(-out.z, 0, out.x), zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis);
      const p = new THREE.Vector3(0, y + .25, 0).addScaledVector(down, length * .52);
      const m = new THREE.Matrix4().makeBasis(xAxis.multiplyScalar(width), yAxis.multiplyScalar(length), zAxis).setPosition(p);
      list.push({ m, normal: out.clone().multiplyScalar(.8).add(new THREE.Vector3(0, .6, 0)).normalize(), shade: .5 + .42 * k + r() * .1 });
    }
  }
  const trunk = new THREE.CylinderGeometry(.04, .19, height - .4, 6); trunk.translate(0, height / 2 - .3, 0);
  return { leaves: cards(list), wood: trunk };
}

function leafMaterial(map) {
  return evenlyLit(new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: .45, side: THREE.DoubleSide, roughness: .9, envMapIntensity: .55 }), { thin: true });
}

// Photograph one tree so the far forest can be two crossed pictures instead of hundreds of cards.
function photograph(renderer, tree, materials, height, width) {
  const target = new THREE.WebGLRenderTarget(256, 256, { samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.SRGBColorSpace });
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-width, width, height, 0, .1, 60); camera.position.set(0, 0, 30);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8a80', 2.4)); const sun = new THREE.DirectionalLight('#ffffff', 2); sun.position.set(3, 5, 4); scene.add(sun);
  scene.add(new THREE.Mesh(tree.leaves, materials[0])); const wood = new THREE.Mesh(tree.wood, new THREE.MeshLambertMaterial({ color: '#3a332c' })); scene.add(wood);
  const old = renderer.getClearAlpha(), color = renderer.getClearColor(new THREE.Color());
  renderer.setClearColor('#6a6a66', 0); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.setClearColor(color, old);
  return target;
}

const AUTUMN = ['#c8641f', '#d98a24', '#b5432a', '#dcae3c', '#9c9a3a', '#7f8d3c', '#6f8440', '#cf7a2a'];

export function createTrees(world, chunks, renderer, { mobile, clear }) {
  const leaf = leafMaterial(leafTexture('leaf')), needle = leafMaterial(leafTexture('needle'));
  const bark = new THREE.MeshStandardMaterial({ color: '#5b5046', roughness: 1 });
  const n = mobile ? 130 : 260;
  const kinds = [
    { ...broadleaf(3, { height: 9.2, width: 3.5, crownBase: 2.4, count: n, lobes: 6 }), h: 9.8, w: 4.9, material: leaf, share: .3 },
    { ...broadleaf(17, { height: 12, width: 3.2, crownBase: 3, count: n, lobes: 7 }), h: 12.6, w: 6.3, material: leaf, share: .27 },
    { ...broadleaf(29, { height: 6.4, width: 2.9, crownBase: 1.3, count: Math.round(n * .8), lobes: 5 }), h: 7, w: 3.9, material: leaf, share: .15 },
    { ...spruce(5, 11.5), h: 12, w: 6, material: needle, share: .28, evergreen: true },
  ];
  const r = rng(42), color = new THREE.Color();
  const pick = () => { let v = r(), i = 0; while ((v -= kinds[i].share) > 0 && i < 3) i++; return i; };
  const tint = kind => (kind.evergreen ? color.set('#5a7a55') : color.set(AUTUMN[Math.floor(r() * AUTUMN.length)])).clone().offsetHSL((r() - .5) * .025, (r() - .5) * .1, (r() - .5) * .07);
  const near = kinds.map(() => ({ m: [], c: [] })), far = kinds.map(() => ({ m: [], c: [] }));

  const spots = [];
  for (const side of [1, -1]) {
    for (let z = ROAD_START; z > ROAD_END; z -= mobile ? 5.2 : 3.6) {
      // Trees come in stands with gaps, so the view opens up onto fields now and then.
      const stand = Math.sin(z * .017 + side * 1.7) + Math.sin(z * .041 + side) * .6; if (stand < -.35 && r() < .85) continue;
      // Lake side: single trees on the grass by the trail, so the water stays in view. North side: parkland that
      // thins out as the towers close in.
      const d = -z, zz = z + (r() - .5) * 4; if (side > 0 ? r() < .74 : r() < Math.min(.72, Math.max(0, (d - 250) / 1500))) continue;
      const x = side > 0 ? PAVED + 10.5 + r() * 4.5 : FAR_EDGE - 15 - r() * r() * 34;
      if (clear(x, zz) || spots.some(([a, b]) => Math.hypot(a - x, b - zz) < 6)) continue; // no tree grows through another
      spots.push([x, zz]);
      const i = pick(), s = .75 + r() * .5;
      near[i].m.push(at(x, groundY(x, zz) - .1, zz, s, s * (.9 + r() * .25), s, r() * 6.283)); near[i].c.push(tint(kinds[i]));
    }
  }
  // Woods between the first towers (High Park), and the line of trees on the Toronto Islands.
  const distant = (x, z, y) => { const i = pick(), s = .8 + r() * .6; far[i].m.push(at(x, y, z, s, s, s, r() * 3.14)); far[i].c.push(tint(kinds[i])); };
  for (let z = ROAD_START + 60; z > ROAD_END - 200; z -= mobile ? 3.4 : 1.9) { const d = -z; if (r() < Math.min(.8, Math.max(0, d / 1500))) continue; const x = FAR_EDGE - 40 - r() * 190; distant(x, z, groundY(x, Math.max(ROAD_END, z)) - .3); }
  for (let z = -POINT[0] - 6; z > -POINT[1] + 6; z -= mobile ? 3 : 1.6) distant(122 + r() * 120, z, WATER + 1.4);
  for (let z = -ISLANDS[0]; z > -ISLANDS[1]; z -= mobile ? 7 : 4) distant(392 + r() * 70, z, WATER + 1.2);

  const targets = [];
  kinds.forEach((kind, i) => {
    chunked(world, chunks, kind.leaves, kind.material, near[i].m, { cast: true, colors: near[i].c, reach: 430 });
    chunked(world, chunks, kind.wood, bark, near[i].m, { cast: true, reach: 300 });
    const target = photograph(renderer, kind, [kind.material], kind.h, kind.w); targets.push(target);
    const plane = new THREE.PlaneGeometry(kind.w * 2, kind.h); plane.translate(0, kind.h / 2, 0); const other = plane.clone(); other.rotateY(Math.PI / 2);
    const picture = mergeGeometries([plane, other]); picture.attributes.normal.array.forEach((_, k, a) => { a[k] = k % 3 === 1 ? 1 : 0; });
    chunked(world, chunks, picture, evenlyLit(new THREE.MeshLambertMaterial({ map: target.texture, alphaTest: .4, side: THREE.DoubleSide })), far[i].m, { colors: far[i].c, reach: 900 });
  });
  return { dispose() { targets.forEach(t => t.dispose()); } };
}
