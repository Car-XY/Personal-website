import * as THREE from 'three';

export const ROAD_START = 300, ROAD_END = -2460;

export function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

export const at = (x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => new THREE.Matrix4().compose(
  new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));

export function instanced(geometry, material, matrices, { cast = false, receive = true } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = cast; mesh.receiveShadow = receive;
  return mesh;
}

// Split instances into stretches of road, so only the stretch near the car is drawn.
export function chunked(world, chunks, geometry, material, matrices, { size = 150, cast = false, colors = null, reach = 620 } = {}) {
  const groups = new Map();
  matrices.forEach((m, i) => {
    const key = Math.floor(m.elements[14] / size);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(i);
  });
  for (const [key, list] of groups) {
    const mesh = instanced(geometry, material, list.map(i => matrices[i]), { cast });
    if (colors) list.forEach((i, n) => mesh.setColorAt(n, colors[i]));
    world.add(mesh);
    chunks.push({ mesh, near: (key + 1) * size, far: key * size, reach });
  }
}

export function canvasTexture(width, height, draw, { repeat = false, anisotropy = 8 } = {}) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = anisotropy;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// Two-sided cards normally flip their lighting on the back face, which turns a crown into confetti. Cards seen
// almost edge-on also shrink away, because a thin sliver of leaves gives the trick up.
export function evenlyLit(material, { thin = false } = {}) {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;');
    if (thin) shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', 'diffuseColor.a *= smoothstep( .14, .5, abs( dot( normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ), normalize( vViewPosition ) ) ) );\n#include <alphatest_fragment>');
  };
  material.customProgramCacheKey = () => `${material.type}|even${thin ? '|thin' : ''}`;
  return material;
}

// Extrude a cross-section [[x, y], …] along the road in short steps, so it can follow the bend.
// Faces are flat across the profile and smooth along the road. u runs 0→1 across, v is metres / vScale.
export function sweep(profile, { z0 = ROAD_START, z1 = ROAD_END, step = 10, vScale = 1 } = {}) {
  const rows = Math.ceil((z0 - z1) / step), position = [], normal = [], uv = [], index = [];
  const width = profile.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - profile[i][0], p[1] - profile[i][1]), 0);
  let run = 0;
  for (let i = 0; i < profile.length - 1; i++) {
    const [ax, ay] = profile[i], [bx, by] = profile[i + 1], len = Math.hypot(bx - ax, by - ay);
    const nx = -(by - ay) / len, ny = (bx - ax) / len, base = position.length / 3;
    for (let r = 0; r <= rows; r++) {
      const z = z0 + (z1 - z0) * r / rows;
      position.push(ax, ay, z, bx, by, z); normal.push(nx, ny, 0, nx, ny, 0);
      uv.push(run / width, -z / vScale, (run + len) / width, -z / vScale);
      if (r < rows) { const a = base + r * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    run += len;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}
