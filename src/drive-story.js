// The scroll drive, described as data plus pure functions of scroll progress (0 → 1).
// Distances are metres along the Gardiner (the car drives toward −z).

export const SCROLL_LENGTH_VH = 1240;

export const BEATS = [
  { id: 'hero',         label: 'Start',              start: 0, end: .0694, line: 'Hi, I’m Cary. I’m a first-year engineering student who likes building things that drive.' },
  { id: 'onramp',       label: 'The Gardiner',           start: .1156, end: .185,  sign: 'onramp',       at: 160,  line: 'I went to high school in Aurora, just north of Toronto. Now I’m at U of T.' },
  { id: 'gantry',       label: 'About me',           start: .185, end: .2636, sign: 'gantry',       at: 310,  line: 'One semester in, and I’m on two race car teams.' },
  { id: 'distance',     label: 'What’s ahead',       start: .2636, end: .3376, sign: 'distance',     at: 460,  line: 'I started coding about a year ago. The next few signs are what I’ve done since.' },
  { id: 'utfr',         label: 'Formula Racing',     start: .3376, end: .4671, sign: 'utfr',         at: 640,  line: 'This is how a LiDAR, a laser scanner, sees the road. I’m teaching our driverless car which shapes are cones.', lane: 3.75 },
  { id: 'bluesky',      label: 'Blue Sky Solar',     start: .4671, end: .5457,  sign: 'bluesky',      at: 800,  line: 'For the solar car, I help write the C++ simulator that looks for the most energy-efficient race speeds.', lane: 3.75 },
  { id: 'projects',     label: 'Projects',           start: .5457, end: .6336, sign: 'projects',     at: 960,  line: 'These are the projects I’ve built so far.' },
  { id: 'podcast',      label: 'Podcast',            start: .6336, end: .703,  sign: 'podcast',      at: 1120, line: 'I also co-host a podcast. We cold-email researchers and ask them to come on.' },
  { id: 'construction', label: 'Working on now',     start: .703, end: .777,  sign: 'construction', at: 1280, line: 'Right now I’m labelling cones by hand, so the car has examples to learn from.' },
  { id: 'message',      label: 'Internships',        start: .777, end: .851,  sign: 'message',      at: 1440, line: 'I’m looking for a Summer 2027 internship in software or hardware, May to August.' },
  { id: 'hands',        label: 'Robotic hands',      start: .851, end: .928, sign: 'hands',        at: 1600, line: 'Next up: a model that helps robotic hands learn from human input. A physical demo is coming soon.' },
  { id: 'arrive',       label: 'Contact',            start: .945, end: 1.01, line: 'That’s me. If you’re hiring for Summer 2027, feel free to reach out!' },
];
export const beatById = id => BEATS.find(beat => beat.id === id);

export const PARK_DISTANCE = 1740;
export const PARK_LANE = 7.6;
export const OVERPASSES = [555, 1040];

// After "Start the drive" the car pulls off the shoulder and merges on a timer (not scroll), then waits in
// its lane, behind the chase camera, for the visitor to scroll. intro runs 0 → 1.
export const INTRO_DISTANCE = 62, INTRO_SECONDS = 4.2;
export function introOffset(t) {
  // Pull away gently, then roll to a stop: ease in slower than ease out.
  const s = clamp01(t), d = s * s * s * (s * (s * 6 - 15) + 10);
  return { d: -INTRO_DISTANCE * (1 - d), x: PARK_LANE * (1 - smoother(.2, .8, t)) };
}

// The Formula Student course: blue cones on the left of the exit lane, yellow on the right.
const UTFR = BEATS.find(b => b.id === 'utfr').at;
export const CONES = Array.from({ length: 13 }, (_, i) => UTFR - 30 + i * 6.5).flatMap(d => [{ d, x: 3.75 - 1.9, side: 'blue' }, { d: d + 3.2, x: 3.75 + 2.1, side: 'yellow' }]);
// Tyre stacks beside the cone course, for the classifier to reject, and the row of traffic cones that closes
// the lane at the work zone.
const WORK = BEATS.find(b => b.id === 'construction').at;
export const TYRES = [-9, 9, 24, 39].map(o => ({ d: UTFR + o, x: 8.3 }));
export const TAPER = Array.from({ length: 21 }, (_, i) => ({ d: WORK - 62 + i * 5.6, x: 5.7 - Math.min(i, 7) * .44 }));

// Monotone cubic (Fritsch–Carlson) through [x, y] keys: smooth speed, never reverses.
export function monotoneCubic(keys) {
  const n = keys.length, xs = keys.map(k => k[0]), ys = keys.map(k => k[1]);
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return x => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// Slow approach to each sign (so it can be read), quicker stretches between them.
export const HOLD = [49, 20]; // the car is this far from the sign while its line is on screen
function distanceKeys() {
  const keys = [[0, 0], [.051, 0], [.1064, 62]];
  for (const beat of BEATS) {
    if (!beat.sign) continue;
    const len = beat.end - beat.start;
    keys.push([beat.start + len * .25, beat.at - HOLD[0]], [beat.start + len * .78, beat.at - HOLD[1]]);
  }
  keys.push([.945, PARK_DISTANCE - 34], [.985, PARK_DISTANCE], [1, PARK_DISTANCE]);
  return keys;
}
export const distanceAt = monotoneCubic(distanceKeys());

export const clamp01 = v => Math.max(0, Math.min(1, v));
export const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smoother = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
export const lerp = (a, b, t) => a + (b - a) * t;

export function beatAt(p) {
  return BEATS.find(beat => p >= beat.start && p < beat.end) || null;
}
export function localProgress(beat, p) { return clamp01((p - beat.start) / (beat.end - beat.start)); }
// The point to jump to for a beat: its line is fully written and its sign is easy to read.
export const restPoint = beat => (beat.id === 'hero' ? 0 : beat.id === 'arrive' ? 1 : lerp(beat.start, beat.end, .62));

// Lateral position is a function of distance, not of scroll, so a lane change is always the same shape on
// the road however fast someone scrolls. Middle lane; right lane for both exits; shoulder to park.
const EXIT_IN = [UTFR - 125, UTFR - 48], EXIT_OUT = [BEATS.find(b => b.id === 'bluesky').at + 8, BEATS.find(b => b.id === 'bluesky').at + 84], PARK_IN = [PARK_DISTANCE - 95, PARK_DISTANCE - 14];
const laneAtDistance = d => 3.75 * (smoother(...EXIT_IN, d) - smoother(...EXIT_OUT, d)) + PARK_LANE * smoother(...PARK_IN, d);
export const laneAt = p => laneAtDistance(distanceAt(p));

// Turn signal: −1 left, 1 right, 0 off. It comes on before the car starts to move across and stays on
// until the lane change is done.
export function signalAt(p, intro = 1) {
  if (intro < 1) return intro > 0 && intro < .8 ? -1 : 0;
  const d = distanceAt(p);
  if (p >= .999) return 0;
  for (const [[a, b], side] of [[EXIT_IN, 1], [EXIT_OUT, -1], [PARK_IN, 1]]) if (d > a - 24 && d < b - 3) return side;
  return 0;
}

export function carPoseAt(p, intro = 1) {
  if (intro < 1) {
    const e = .01, o = introOffset(intro), a = introOffset(Math.min(1, intro + e)), b = introOffset(Math.max(0, intro - e));
    const dd = a.d - b.d, yaw = dd > .02 ? -Math.atan2(a.x - b.x, dd) : 0;
    return { x: o.x, z: -(distanceAt(p) + o.d), yaw, distance: distanceAt(p) + o.d };
  }
  const d = distanceAt(p), e = .5;
  return { x: laneAtDistance(d), z: -d, yaw: -Math.atan2(laneAtDistance(d + e) - laneAtDistance(d - e), 2 * e), distance: d };
}

// How much of the world is shown as the LiDAR sees it: 0 none, 1 all. It spreads out from the car.
export function lidarAt(p) { return smooth(.3435, .361, p) * (1 - smooth(.4477, .4699, p)); }
// Morning at the start, late afternoon by the time the car reaches Toronto.
export function timeOfDayAt(p) { return smooth(.42, .97, p); }
// Downtown is a small hazy shape across the bay at first, and full size on arrival.
export function skylineAt(p) { return smooth(-.1, .96, p); }

// Camera orbit angle around the car. 0 = directly behind, π = directly in front.
// Negative angles orbit on the road side (left of the car), never behind the guardrail.
const FRONT = -(Math.PI - .84), CHASE = -.1, PARKED = -.62;
export const FRONT_ANGLE = FRONT;
export function cameraAt(p, { portrait = false, intro = 1, aspect = 16 / 9 } = {}) {
  const car = carPoseAt(p, intro);
  const toChase = smoother(.04, .97, intro), toPark = smoother(.935, .995, p);
  const theta = lerp(FRONT, CHASE, toChase) + ((portrait ? -.3 : PARKED) - CHASE) * toPark;
  const r = lerp(portrait ? 12.5 : 8.6, portrait ? 13.5 : 10, toChase) + toPark * (portrait ? 0 : .2);
  const h = lerp(portrait ? 1.5 : 1.15, portrait ? 3.5 : 2.7, toChase) + toPark * (portrait ? -1.5 : -1.2);
  // The chase camera follows most, not all, of a lane change, so the car visibly moves across the frame.
  const follow = lerp(car.x, car.x * .86, toChase * (1 - toPark));
  const position = [follow + Math.sin(theta) * r, h, car.z + Math.cos(theta) * r];
  // The aim stays put for the whole drive, a little to the right, where the signs are. Panning to each sign
  // and back made the whole background swing from side to side.
  const pull = portrait ? 6.2 : 4.4;
  const look = smoother(.45, 1, intro);
  const chase = [follow + pull, portrait ? 3.2 : 1.9, car.z - 24];
  const parked = portrait ? [car.x + 5, .2, car.z - 24] : [car.x + 8.6 + Math.max(0, 16 / 9 - aspect) * 2, 3.6, car.z - 24];
  const front = [car.x + (portrait ? 0 : -.9), portrait ? 1.9 : 1.25, car.z];
  const target = [0, 1, 2].map(i => lerp(front[i], lerp(chase[i], parked[i], toPark), look));
  return { position, target };
}

// On a tall phone screen roadside signs are smaller and closer to the lane, so they fit beside the car.
export const PORTRAIT_SIGN = { x: 10.6, scale: .7, gantry: .62, gantryX: 5.9 };

// Where each sign stands. x is lateral (+ is the right shoulder), y the bottom edge of the board.
export const SIGN_LAYOUT = {
  onramp:       { x: 15.2, y: 2.3, kind: 'post' },
  gantry:       { x: 1.2,  y: 6.4, kind: 'gantry' },
  distance:     { x: 15.6, y: 2.2, kind: 'post' },
  utfr:         { x: 15.4, y: 2.2, kind: 'post' },
  bluesky:      { x: 15.4, y: 2.2, kind: 'post' },
  projects:     { x: 14.6, y: 1.1, kind: 'post' },
  podcast:      { x: 17.4,  y: 4.0, kind: 'billboard' },
  construction: { x: 14.0, y: 1.4, kind: 'post' },
  message:      { x: 1.2,  y: 6.4, kind: 'gantry' },
  hands:        { x: 17.4, y: 3.2, kind: 'billboard' },
};

// Narration: a line starts being written as its sign comes up (the page writes it out on a timer, so it always
// finishes, even if the visitor stops scrolling), then fades before the next one starts.
export function narrationState(p) {
  const beat = beatAt(p);
  if (!beat?.line) return null;
  const t = localProgress(beat, p), hero = beat.id === 'hero', arrive = beat.id === 'arrive';
  const shown = hero ? beat.line.length : (t > .04 ? beat.line.length : 0);
  const fade = arrive ? 0 : smooth(hero ? .6 : .9, .98, t);
  return { beat, shown, opacity: 1 - fade };
}

// Everything the car passes close to, for the rush of air as it goes by. `pan` is −1 left … 1 right.
export const PASSED = [
  ...BEATS.filter(b => b.sign).map(b => { const { kind, x } = SIGN_LAYOUT[b.sign]; return { d: b.at, pan: kind === 'gantry' ? .9 : Math.min(.8, x / 18), strength: kind === 'gantry' ? .8 : .55, size: 6 }; }),
  ...OVERPASSES.map(d => ({ d, pan: 0, strength: .7, size: 4 })),
];

// Auto scroll: how fast it moves through the drive (progress per second) at each point. It slows to a crawl
// while a line is on screen, long enough to read the line and its sign, and picks up in between.
export const readingSeconds = beat => 1.8 + (beat.line.length + (beat.sign ? 35 : 0)) / 28;
const AUTO = (() => {
  const keys = [[0, 0]]; let time = 0;
  // Between signs the time depends on the metres to cover, so no stretch is a sprint.
  const travel = (p, speed) => Math.max(1.6, (distanceAt(p) - distanceAt(keys.at(-1)[1])) / speed);
  const go = (seconds, p) => { if (p > keys.at(-1)[1]) { time += seconds; keys.push([time, p]); } };
  for (const beat of BEATS) {
    const at = t => beat.start + (beat.end - beat.start) * t;
    if (beat.id === 'hero') { go(2.6, .03); continue; }
    if (beat.id === 'arrive') { go(5.5, .99); go(.6, 1); continue; }
    go(travel(at(.2), 42), at(.2)); go(readingSeconds(beat), at(.82));
  }
  return { at: monotoneCubic(keys), seconds: time };
})();
export const AUTO_SECONDS = AUTO.seconds, autoProgress = AUTO.at;
// The moment in the auto scroll that matches a scroll position, so it can pick up from anywhere.
export function autoTime(p) {
  let a = 0, b = AUTO_SECONDS; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (AUTO.at(m) < p) a = m; else b = m; }
  return a;
}
