// Puts the whole roadside together and keeps it moving.
import * as THREE from 'three';
import { BEATS, SIGN_LAYOUT, INTRO_DISTANCE, PARK_DISTANCE, OVERPASSES, ROCK_CUT, PARK_LANE, FRONT_ANGLE, PORTRAIT_SIGN } from '../drive-story.js';
import { bendObject } from './bend.js';
import { createTerrain, PAVED } from './terrain.js';
import { createTrees } from './trees.js';
import { createTraffic } from './vehicles.js';
import { createSign } from './signs3d.js';
import { createOverpass, createRockCut, createCones, createExcavator, createNameLetters, createSkyline } from './structures.js';

export function createHighway(renderer, { mobile }) {
  const world = new THREE.Group(), chunks = [], anisotropy = Math.min(mobile ? 4 : 12, renderer.capabilities.getMaxAnisotropy());
  createTerrain(world, chunks, { anisotropy });

  // Keep trees out of the way of signs, bridges, the rock cut, the letters and the parking spot.
  const clear = (x, z) => {
    const d = -z;
    if (x > 0) {
      if (d > -INTRO_DISTANCE - 48 && d < -INTRO_DISTANCE + 12) return x < 62;
      if (d > PARK_DISTANCE - 6) return x < 46;
      if (d > ROCK_CUT[0] - 6 && d < ROCK_CUT[1] + 6) return x < PAVED + 26;
      if (BEATS.some(b => b.sign && SIGN_LAYOUT[b.sign].kind !== 'gantry' && d > b.at - 62 && d < b.at + 8)) return x < 34;
    }
    return OVERPASSES.some(o => Math.abs(d - o) < 12);
  };
  const trees = createTrees(world, chunks, renderer, { mobile, clear });
  const signs = BEATS.filter(b => b.sign).map(b => createSign(world, b, { anisotropy, ppm: mobile ? 72 : 110 }));
  OVERPASSES.forEach(d => createOverpass(world, d));
  createRockCut(world, ...ROCK_CUT);
  createCones(world);
  createExcavator(world, 27, -BEATS.find(b => b.id === 'construction').at - 16);

  // The name stands beyond the guardrail, square to the opening camera and behind the parked car.
  const letters = createNameLetters(), back = 13.5, a = FRONT_ANGLE + Math.PI;
  letters.rotation.y = FRONT_ANGLE; world.add(letters);

  const traffic = createTraffic(world, { mobile });
  bendObject(world);
  const skyline = createSkyline();

  return {
    world, signs, skyline, traffic, letters,
    layout({ portrait }) {
      const scale = portrait ? 1.5 : 3.4, along = portrait ? .2 : 1.2; // along: shifted to sit centred in the opening view
      letters.scale.setScalar(scale);
      letters.position.set(PARK_LANE + Math.sin(a) * back + Math.cos(FRONT_ANGLE) * along, .85, INTRO_DISTANCE + Math.cos(a) * back - Math.sin(FRONT_ANGLE) * along);
      for (const { beat, mesh, holder } of signs) {
        const { kind, x } = SIGN_LAYOUT[beat.sign];
        if (kind === 'gantry') mesh.scale.setScalar(portrait ? PORTRAIT_SIGN.gantry : 1);
        else { const s = portrait ? PORTRAIT_SIGN.scale * (kind === 'billboard' ? .84 : 1) : 1; holder.scale.setScalar(s); holder.position.x = portrait ? PORTRAIT_SIGN.x - x * s : 0; }
      }
      world.updateMatrixWorld(true);
    },
    update({ camera, carZ, time, skylineOpacity }) {
      for (const c of chunks) c.mesh.visible = c.near > camera.position.z - c.reach && c.far < camera.position.z + 150;
      traffic.update({ carZ, time });
      skyline.position.set(camera.position.x + 62, camera.position.y - 4, camera.position.z - 640);
      skyline.userData.setOpacity(skylineOpacity);
    },
    dispose() { trees.dispose(); },
  };
}
