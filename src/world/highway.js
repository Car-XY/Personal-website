// Puts the whole roadside together and keeps it moving.
import * as THREE from 'three';
import { BEATS, SIGN_LAYOUT, INTRO_DISTANCE, PARK_DISTANCE, OVERPASSES, PARK_LANE, FRONT_ANGLE, PORTRAIT_SIGN } from '../drive-story.js';
import { bendObject } from './bend.js';
import { createTerrain } from './terrain.js';
import { createTrees } from './trees.js';
import { createTraffic } from './vehicles.js';
import { createTowers, createLake, createLandmarks, TURBINE_AT } from './city.js';
import { createGeese } from './geese.js';
import { createSign } from './signs3d.js';
import { createFootbridge, RAMP, createCones, createExcavator, createGooseSign, createNameLetters, createSkyline } from './structures.js';

export function createHighway(renderer, { mobile }) {
  const world = new THREE.Group(), chunks = [], anisotropy = Math.min(mobile ? 4 : 12, renderer.capabilities.getMaxAnisotropy());
  createTerrain(world, chunks, { anisotropy });

  const WORK = BEATS.find(b => b.id === 'construction').at;
  // Keep trees out of the way of signs, bridges, the letters and the parking spot.
  const clear = (x, z) => {
    const d = -z;
    if (x > 0) {
      if (d > -INTRO_DISTANCE - 48 && d < -INTRO_DISTANCE + 12) return x < 62;
      if (d > PARK_DISTANCE - 30 || Math.abs(d - TURBINE_AT) < 14 || (d > 296 && d < 452)) return true;
      if (d > WORK - 62 && d < WORK + 34) return true;
      if (OVERPASSES.some(o => d > o - 6 && d < o + RAMP.length + 8)) return true;
      if (BEATS.some(b => b.sign && SIGN_LAYOUT[b.sign].kind !== 'gantry' && d > b.at - 62 && d < b.at + 75)) return x < 34;
    }
    return OVERPASSES.some(o => Math.abs(d - o) < 12);
  };
  const trees = createTrees(world, chunks, renderer, { mobile, clear });
  const signs = BEATS.filter(b => b.sign).map(b => createSign(world, b, { anisotropy, ppm: mobile ? 72 : 110 }));
  OVERPASSES.forEach((d, i) => createFootbridge(world, d, { arched: i === 1 }));
  createCones(world);
  createExcavator(world, 20.6, -(WORK - 13));

  createGooseSign(world, 12.8, -338);

  // The name stands beyond the guardrail, square to the opening camera and behind the parked car.
  const letters = createNameLetters(), a = FRONT_ANGLE + Math.PI;
  letters.rotation.y = FRONT_ANGLE; world.add(letters);

  const towers = createTowers(world, chunks, { mobile }), lake = createLake(world, chunks, { mobile }), landmarks = createLandmarks(world), geese = createGeese(world);
  const traffic = createTraffic(world, { mobile });
  bendObject(world);
  const skyline = createSkyline();
  let aside = 22; // how far right of straight ahead downtown sits; further on a phone, whose view is narrow

  return {
    world, signs, skyline, traffic, letters, geese,
    layout({ portrait }) {
      aside = portrait ? 66 : 22;
      const back = portrait ? 15 : 21.5, scale = portrait ? 1.6 : 4.55, along = portrait ? .2 : 1.6; // along: shifted to sit centred in the opening view
      letters.scale.setScalar(scale);
      letters.position.set(PARK_LANE + Math.sin(a) * back + Math.cos(FRONT_ANGLE) * along, portrait ? .85 : .95, INTRO_DISTANCE + Math.cos(a) * back - Math.sin(FRONT_ANGLE) * along);
      for (const { beat, mesh, holder } of signs) {
        const { kind, x } = SIGN_LAYOUT[beat.sign];
        if (kind === 'gantry') { mesh.scale.setScalar(portrait ? PORTRAIT_SIGN.gantry : 1); mesh.position.x = portrait ? PORTRAIT_SIGN.gantryX : x; }
        else { const s = portrait ? PORTRAIT_SIGN.scale * (kind === 'billboard' ? .84 : 1) : 1; holder.scale.setScalar(s); holder.position.x = portrait ? PORTRAIT_SIGN.x - x * s : 0; }
      }
      world.updateMatrixWorld(true);
    },
    update({ camera, carZ, time, dt, merging, chasing, evening, approach, haze }) {
      for (const c of chunks) c.mesh.visible = c.near > camera.position.z - c.reach && c.far < camera.position.z + 150;
      traffic.update({ carZ, time, dt, camera, merging, chasing });
      towers.setEvening(evening); lake.update(time); landmarks.update(time);
      skyline.position.set(camera.position.x + aside, camera.position.y - 4, camera.position.z - 640);
      skyline.userData.approach(approach, haze);
    },
    dispose() { trees.dispose(); },
  };
}
