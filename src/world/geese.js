// Honk three times and a skein of Canada geese crosses the highway, honking back.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const FLIGHT_SECONDS = 9;
const COUNT = 11, ease = t => t * t * (3 - 2 * t);
// When each bird calls (seconds into the flight): once the car's own horn has finished.
const CALLS = [1.75, 2.1, 2.4, 2.9, 3.15, 3.8, 4.4, 4.7, 5.5, 6.3, 6.6, 7.3];

const ellipsoid = (rx, ry, rz, x, y, z, tilt = 0) => { const g = new THREE.SphereGeometry(1, 14, 10); g.scale(rx, ry, rz); g.rotateX(tilt); g.translate(x, y, z); return g.toNonIndexed(); };
function parts() {
  // A goose faces −z: brown body, pale chest and rump, long black neck, white chin strap.
  const neck = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .02, -.42], [0, .1, -.7], [0, .13, -1.0], [0, .15, -1.2]].map(p => new THREE.Vector3(...p))), 10, .062, 8).toNonIndexed();
  const beak = new THREE.ConeGeometry(.04, .16, 6); beak.rotateX(-Math.PI / 2); beak.translate(0, .15, -1.42);
  const tail = new THREE.ConeGeometry(.14, .34, 6); tail.scale(1, 1, .4); tail.rotateX(Math.PI / 2); tail.translate(0, .02, .66);
  // One wing, hinged at the shoulder: broad near the body, swept back to the tip.
  const wing = new THREE.BufferGeometry(), v = [[0, 0, -.26], [.62, .03, -.34], [1.12, 0, -.06], [1.32, -.02, .16], [.98, 0, .2], [.5, 0, .22], [0, 0, .24]], tri = [[0, 1, 6], [1, 5, 6], [1, 2, 5], [2, 4, 5], [2, 3, 4]];
  wing.setAttribute('position', new THREE.Float32BufferAttribute(tri.flatMap(t => t.flatMap(i => v[i])), 3)); wing.computeVertexNormals();
  return { body: ellipsoid(.19, .17, .52, 0, 0, 0), pale: mergeGeometries([ellipsoid(.165, .15, .3, 0, -.045, -.2), ellipsoid(.12, .1, .2, 0, -.05, .42), ellipsoid(.073, .05, .055, 0, .125, -1.245)]), black: mergeGeometries([neck, ellipsoid(.07, .068, .11, 0, .155, -1.27), beak.toNonIndexed(), tail.toNonIndexed()]), wing };
}

export function createGeese(world) {
  const { body, pale, black, wing } = parts(), group = new THREE.Group(); group.visible = false; world.add(group);
  const brown = new THREE.MeshStandardMaterial({ color: '#7b6650', roughness: .9 }), cream = new THREE.MeshStandardMaterial({ color: '#efe8da', roughness: .9 }), ink = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: .7 }), feather = new THREE.MeshStandardMaterial({ color: '#6d5a47', roughness: .9, side: THREE.DoubleSide });
  const birds = Array.from({ length: COUNT }, (_, i) => {
    const bird = new THREE.Group(), left = new THREE.Mesh(wing, feather), right = new THREE.Mesh(wing, feather);
    left.scale.x = -1; right.position.set(.12, .07, -.05); left.position.set(-.12, .07, -.05);
    bird.add(new THREE.Mesh(body, brown), new THREE.Mesh(pale, cream), new THREE.Mesh(black, ink), left, right); bird.scale.setScalar(1.75); group.add(bird);
    const rank = Math.ceil(i / 2), side = i % 2 ? 1 : -1; // the V: a leader, then pairs trailing back on each side
    return { bird, left, right, x: side * rank * 2.5 + Math.sin(i * 5) * .3, y: Math.sin(i * 3.1) * .35, z: rank * 2.9 + Math.cos(i * 7) * .3, phase: i * .9 };
  });
  let clock = null, called = 0;
  return {
    fly() { if (clock === null) { clock = 0; called = 0; } },
    get flying() { return clock !== null; },
    /** Moves the flock and returns how many birds called during this frame, with where the flock is. */
    update({ dt, carZ, time }) {
      if (clock === null) return null;
      clock += dt; const t = clock / FLIGHT_SECONDS; if (t >= 1) { clock = null; group.visible = false; return null; }
      // Up off the lake beside the car, across the road ahead and away over the towers, seen from behind so
      // the V shows.
      const e = ease(t) * .35 + t * .65; group.visible = true;
      group.position.set(30 - e * 78, 5 + ease(Math.min(1, t * 1.6)) * 7 + e * 9, carZ - 10 - e * 105); group.rotation.set(0, Math.atan2(78, 105), 0);
      for (const { bird, left, right, x, y, z, phase } of birds) {
        const beat = time * 13 + phase, flap = Math.sin(beat) * .62 + .12; bird.position.set(x, y - Math.cos(beat) * .09, z); right.rotation.z = flap; left.rotation.z = -flap;
      }
      let calls = 0; while (called < CALLS.length && CALLS[called] < clock) { called++; calls++; }
      return { calls, level: 1 - .6 * t, x: group.position.x, y: group.position.y, z: group.position.z };
    },
  };
}
