// The road is modelled dead straight, then curved on the GPU like a real highway. Everything else (car,
// camera, signs, scroll timing) can keep thinking in straight-line metres.
//
// The curve is measured from the car and never changes, the way a long steady bend looks from the driver's
// seat. So the distance never swings from side to side: things only come closer.
import * as THREE from 'three';

const CURVE = 9e-5; // metres sideways per metre ahead, squared: 8 m at 300 m

export const bendUniforms = { uBendZ: { value: 0 } };
export function setBendOrigin(z) { bendUniforms.uBendZ.value = z; }

// How far the road has moved sideways at `z`, seen from a car at `z0`.
export function bendOffset(z, z0) { return { x: CURVE * (z - z0) ** 2, y: 0 }; }

const HEADER = `
uniform float uBendZ;
vec3 bendRoad(vec3 w){ float d=w.z-uBendZ; return vec3(w.x+${CURVE.toFixed(8)}*d*d,w.y,w.z); }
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
