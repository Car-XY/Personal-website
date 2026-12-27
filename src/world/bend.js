// The road is modelled dead straight, then bent on the GPU so it curves and rolls like a real highway.
// Everything else (car, camera, signs, scroll timing) can keep thinking in straight-line metres.
//
// The bend is measured in the car's own frame: at the car the offset and slope are zero, so the car,
// the camera and anything beside them stay exactly where the straight model says they are.
import * as THREE from 'three';

const X = [[24, 1500, 0], [8, 620, .6]];     // [amplitude m, wavelength m, phase]: left and right
const Y = [[3.2, 820, 0], [.9, 370, 1]];     // hills

const sum = (waves, z) => waves.reduce((v, [a, l, p]) => v + a * Math.sin(z * 2 * Math.PI / l + p), 0);
const slope = (waves, z) => waves.reduce((v, [a, l, p]) => v + a * 2 * Math.PI / l * Math.cos(z * 2 * Math.PI / l + p), 0);
const curvature = (waves, z) => waves.reduce((v, [a, l, p]) => v - a * (2 * Math.PI / l) ** 2 * Math.sin(z * 2 * Math.PI / l + p), 0);

export const bendUniforms = { uBend: { value: new THREE.Vector4() }, uBendZ: { value: 0 } };

export function setBendOrigin(z) {
  bendUniforms.uBendZ.value = z;
  bendUniforms.uBend.value.set(sum(X, z), sum(Y, z), slope(X, z), slope(Y, z));
}

// How far the road has moved sideways and up at `z`, seen from a car at `z0`.
export function bendOffset(z, z0) {
  const d = z - z0;
  return { x: sum(X, z) - sum(X, z0) - slope(X, z0) * d, y: sum(Y, z) - sum(Y, z0) - slope(Y, z0) * d };
}
// Signed curvature under the car, for a little body roll.
export const roadCurvature = z => curvature(X, z);

const glsl = waves => waves.map(([a, l, p]) => `${a.toFixed(3)}*sin(z*${(2 * Math.PI / l).toFixed(8)}+${p.toFixed(3)})`).join('+');
const HEADER = `
uniform vec4 uBend; uniform float uBendZ;
vec3 bendRoad(vec3 w){ float z=w.z; vec2 c=vec2(${glsl(X)},${glsl(Y)})-uBend.xy-uBend.zw*(z-uBendZ); return vec3(w.xy+c,z); }
`;
const PROJECT = `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelMatrix * mvPosition;
mvPosition.xyz = bendRoad( mvPosition.xyz );
mvPosition = viewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
`;
const WORLD = `#include <worldpos_vertex>
#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || NUM_SPOT_LIGHT_COORDS > 0
  worldPosition.xyz = bendRoad( worldPosition.xyz );
#endif
`;

export function bendMaterial(material) {
  if (material.userData.bent) return material;
  material.userData.bent = true;
  const previous = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer);
    Object.assign(shader.uniforms, bendUniforms);
    shader.vertexShader = HEADER + shader.vertexShader.replace('#include <project_vertex>', PROJECT).replace('#include <worldpos_vertex>', WORLD);
  };
  material.customProgramCacheKey = () => `${key}|bend`;
  return material;
}

const solidDepth = bendMaterial(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));

// Bend every mesh under `root`, shadows included.
export function bendObject(root) {
  root.traverse(object => {
    if (!object.isMesh && !object.isLineSegments) return;
    (Array.isArray(object.material) ? object.material : [object.material]).forEach(bendMaterial);
    object.frustumCulled = false; // bounding volumes describe the straight road, not the bent one
    if (object.castShadow) {
      const map = object.material.alphaTest > 0 ? object.material.map : null;
      object.customDepthMaterial = map ? bendMaterial(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .5 })) : solidDepth;
    }
  });
  return root;
}
