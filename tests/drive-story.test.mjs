import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BEATS, SIGN_LAYOUT, PARK_DISTANCE, PARK_LANE, INTRO_DISTANCE, OVERPASSES, CONES, TYRES, TAPER, distanceAt, laneAt, signalAt, carPoseAt, cameraAt, narrationState, beatAt, lidarAt, restPoint, AUTO_SECONDS, autoProgress, autoTime } from '../src/drive-story.js';
import { bendOffset } from '../src/world/bend.js';
import { SIGNS } from '../src/signs.js';

const at = id => BEATS.find(b => b.id === id);

test('beats run in order without overlapping, and every sign beat has artwork and a position', () => {
  for (let i = 1; i < BEATS.length; i++) assert.ok(BEATS[i].start >= BEATS[i - 1].end - 1e-9, `${BEATS[i].id} overlaps ${BEATS[i - 1].id}`);
  for (const beat of BEATS.filter(b => b.sign)) {
    assert.ok(SIGNS[beat.sign] && SIGN_LAYOUT[beat.sign]); assert.ok(SIGNS[beat.sign].label.length > 10, 'each sign has a text alternative');
    assert.ok(beat.at > 0 && beat.at < PARK_DISTANCE);
    for (const o of OVERPASSES) assert.ok(Math.abs(o - beat.at) > 40, `${beat.id} is hidden by an overpass`);
  }
});

test('the car never reverses, starts parked on the shoulder, merges in the intro, and ends parked', () => {
  let previous = -Infinity;
  for (let i = 0; i <= 200; i++) { const d = carPoseAt(0, i / 200).distance; assert.ok(d >= previous - 1e-9, 'intro never reverses'); previous = d; }
  for (let i = 0; i <= 4000; i++) { const d = distanceAt(i / 4000); assert.ok(d >= previous - 1e-9); previous = d; }
  const parked = carPoseAt(0, 0), merged = carPoseAt(0, 1);
  assert.equal(parked.x, PARK_LANE); assert.equal(parked.distance, -INTRO_DISTANCE);
  assert.ok(Math.abs(merged.x) < 1e-9); assert.ok(Math.abs(merged.distance) < 1e-9);
  const last = carPoseAt(0, .9999); assert.ok(Math.abs(last.z - merged.z) < .01 && Math.abs(last.x - merged.x) < .01 && Math.abs(last.yaw - merged.yaw) < .01, 'the scroll drive picks up where the intro ends');
  assert.equal(distanceAt(1), PARK_DISTANCE); assert.ok(Math.abs(laneAt(1) - PARK_LANE) < 1e-9);
});

test('motion is continuous: no jumps in position, heading or camera, on scroll or in the intro', () => {
  for (const portrait of [false, true]) for (const [n, f] of [[4000, t => [carPoseAt(t), cameraAt(t, { portrait })]], [1000, t => [carPoseAt(0, t), cameraAt(0, { portrait, intro: t })]]]) {
    let before = f(0);
    for (let i = 1; i <= n; i++) {
      const now = f(i / n), [car, cam] = now, [car0, cam0] = before, step = Math.hypot(car.x - car0.x, car.z - car0.z);
      assert.ok(step < 1.6, `car jumps ${step.toFixed(2)} m at ${i / n}`); assert.ok(Math.abs(car.yaw - car0.yaw) < .02, `heading jumps at ${i / n}`);
      assert.ok(Math.hypot(...cam.position.map((v, k) => v - cam0.position[k])) < step + .25, `camera jumps at ${i / n}`);
      assert.ok(Math.hypot(...cam.target.map((v, k) => v - cam0.target[k])) < step + .5, `aim jumps at ${i / n}`);
      before = now;
    }
  }
});

test('each sign is close enough to read while its line is on screen', () => {
  for (const beat of BEATS.filter(b => b.sign)) for (const t of [.35, .5, .75]) { const gap = beat.at - distanceAt(beat.start + (beat.end - beat.start) * t); assert.ok(gap > 15 && gap < 45, `${beat.id}: ${gap.toFixed(1)} m ahead`); }
});

test('the camera opens in front of the car, chases from behind, and stays on the road side of the guardrail', () => {
  const open = cameraAt(0, { intro: 0 }).position, car = carPoseAt(0, 0);
  assert.ok(open[2] < car.z && open[0] < car.x);
  for (let t = 0; t <= 1; t += .02) assert.ok(cameraAt(0, { intro: t }).position[0] < 9);
  for (let p = 0; p <= 1; p += .01) { const c = cameraAt(p).position; assert.ok(c[2] > carPoseAt(p).z, `behind the car at ${p}`); assert.ok(c[0] > -7.5 && c[0] < 9, 'between the median and the guardrail'); }
});

test('captions are written out in full well before they fade, and jumps land on finished captions', () => {
  for (const beat of BEATS) {
    const s = narrationState(restPoint(beat)); assert.equal(s.beat.id, beat.id); assert.equal(s.shown, beat.line.length, beat.id); assert.equal(s.opacity, 1);
  }
  assert.equal(beatAt(.09), null, 'no caption while the car pulls away');
});

test('the car keeps to the lane through both exits, drives between the cones, and misses everything beside it', () => {
  for (let p = at('utfr').start + .035; p < at('bluesky').end - .02; p += .001) assert.ok(Math.abs(laneAt(p) - 3.75) < .06, `lane ${laneAt(p).toFixed(2)} at ${p.toFixed(3)}`);
  for (let p = 0; p <= 1; p += .0005) { const c = carPoseAt(p); for (const o of [...CONES, ...TYRES, ...TAPER]) if (Math.abs(o.d - c.distance) < 2.6) assert.ok(Math.abs(o.x - c.x) > 1.3, `touches something at ${o.d} m`); }
});

test('turn signals come on before each lane change, point the right way, and are off while cruising', () => {
  for (let p = 0; p < .998; p += .0005) { const v = laneAt(p + .0005) - laneAt(p); if (Math.abs(v) > .03) assert.equal(signalAt(p), Math.sign(v), `at ${p.toFixed(4)}`); }
  assert.equal(signalAt(0, 0), 0); assert.equal(signalAt(0, .3), -1);
  for (const id of ['hero', 'onramp', 'gantry', 'distance', 'bluesky', 'projects', 'podcast', 'construction', 'message', 'hands', 'arrive']) assert.equal(signalAt(restPoint(at(id))), 0, `off at ${id}`);
});

test('the LiDAR view is on at the Formula Racing exit and nowhere else', () => {
  assert.equal(lidarAt(restPoint(at('utfr'))), 1);
  for (const beat of BEATS) if (beat.id !== 'utfr') assert.equal(lidarAt(restPoint(beat)), 0);
});

test('the road bends away from the car but never under it', () => {
  for (const z0 of [62, -300, -900, -1740]) {
    const here = bendOffset(z0, z0); assert.ok(Math.abs(here.x) < 1e-9 && Math.abs(here.y) < 1e-9);
    const near = bendOffset(z0 - 3, z0); assert.ok(Math.hypot(near.x, near.y) < .02, 'flat under the wheelbase');
  }
  assert.ok(Math.max(...[0, -300, -700, -1100].map(z => Math.abs(bendOffset(z - 300, z).x))) > 8, 'and visibly curved ahead');
});

test('the landing page has no free-flight or garage leftovers', () => {
  const page = readFileSync('src/DriveStory.jsx', 'utf8');
  assert.doesNotMatch(page, /garage|free.?flight|TopDown/i); assert.match(page, /href="\/portfolio\/"/);
});

test('auto scroll runs the whole drive forward, gives time to read each sign, and picks up from anywhere', () => {
  assert.ok(AUTO_SECONDS > 60 && AUTO_SECONDS < 95, `${AUTO_SECONDS.toFixed(0)} s`);
  assert.equal(autoProgress(0), 0); assert.equal(autoProgress(AUTO_SECONDS), 1);
  let last = 0; for (let t = 0; t <= AUTO_SECONDS; t += .05) { const p = autoProgress(t); assert.ok(p >= last && p - last < .004, `jumps at ${t}`); last = p; }
  for (const beat of BEATS.filter(b => b.sign)) {
    let written = 0; for (let t = 0; t <= AUTO_SECONDS; t += .05) { const s = narrationState(autoProgress(t)); if (s?.beat === beat && s.shown === beat.line.length && s.opacity > .6) written += .05; }
    assert.ok(written > 3 && written < 10, `${beat.id}: ${written.toFixed(1)} s to read`);
  }
  for (const p of [0, .02, .2, .5, .77, .93, .98]) assert.ok(Math.abs(autoProgress(autoTime(p)) - p) < 1e-5);
});
