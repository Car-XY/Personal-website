// Draws public/images/hand-landmarks.svg: a hand the way a tracking model sees it, as 21 joints and the lines
// between them, joined the way MediaPipe draws them: around the palm and along each finger. Every joint is posed in 3D (palm to the viewer, y up, one unit from wrist to middle knuckle)
// and then projected, so the fingers foreshorten like real ones. Run: node scripts/hand-landmarks.mjs
import fs from 'node:fs';

const rad = degrees => degrees * Math.PI / 180;
const spin = (a, b, angle) => { const c = Math.cos(rad(angle)), s = Math.sin(rad(angle)); return [a * c - b * s, a * s + b * c]; };

// Knuckle, bone lengths, spread to the side, and how far each joint bends towards the viewer.
const FINGERS = [
  { knuckle: [-.42, .93, .02], bones: [.44, .28, .24], spread: -24, bend: [6, 8, 6] },
  { knuckle: [-.17, 1.03, .05], bones: [.5, .32, .26], spread: -11, bend: [6, 10, 6] },
  { knuckle: [.08, 1.01, .03], bones: [.46, .31, .25], spread: 2, bend: [8, 12, 8] },
  { knuckle: [.31, .9, -.03], bones: [.36, .23, .22], spread: 16, bend: [10, 12, 8] },
];
const THUMB = [[-.24, .13, .08], [-.55, .36, .16], [-.83, .55, .18], [-1.09, .68, .16]];

const finger = ({ knuckle, bones, spread, bend }) => {
  const joints = [knuckle]; let angle = 0;
  bones.forEach((length, i) => {
    angle += bend[i];
    const [x, y, z] = joints.at(-1), up = length * Math.cos(rad(angle));
    joints.push([x + up * Math.sin(rad(spread)), y + up * Math.cos(rad(spread)), z + length * Math.sin(rad(angle))]);
  });
  return joints;
};

const POSE = { turn: 8, tip: -8, roll: -4 }, EYE = 6;
const project = ([x, y, z]) => {
  y -= .9; [x, z] = spin(x, z, POSE.turn); [y, z] = spin(y, z, POSE.tip); [x, y] = spin(x, y, -POSE.roll);
  const near = EYE / (EYE - z);
  return [x * near, -y * near, near];
};

const wrist = project([.1, 0, 0]), thumb = THUMB.map(project), fingers = FINGERS.map(finger).map(joints => joints.map(project));
// The palm runs from the thumb across the knuckles and back down to the wrist.
const chains = [[wrist, ...thumb], [thumb[1], ...fingers.map(joints => joints[0]), wrist], ...fingers];
const all = chains.flat(), SCALE = 400, PAD = 40;
const [left, top] = [0, 1].map(k => Math.min(...all.map(p => p[k])));
const place = ([x, y, near]) => [(x - left) * SCALE + PAD, (y - top) * SCALE + PAD, near];
const width = Math.round((Math.max(...all.map(p => p[0])) - left) * SCALE + PAD * 2);
const height = Math.round((Math.max(...all.map(p => p[1])) - top) * SCALE + PAD * 2);
const n = value => +value.toFixed(1);

const lines = chains.map(chain => `<path d="M${chain.map(place).map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}"/>`).join('');
// Fingertips get a bigger dot.
const dot = (joint, size) => { const [x, y, near] = place(joint); return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(size * near ** 2)}"/>`; };
const dots = [wrist, ...[thumb, ...fingers].flatMap(joints => joints.slice(0, -1))].map(joint => dot(joint, 14)).join('') + [thumb, ...fingers].map(joints => dot(joints.at(-1), 23)).join('');
fs.writeFileSync(new URL('../public/images/hand-landmarks.svg', import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><g fill="none" stroke-linejoin="round" stroke-linecap="round"><g stroke="#0b0d10" stroke-width="22">${lines}</g><g stroke="#fff" stroke-width="11">${lines}</g></g><g fill="#fff" stroke="#0b0d10" stroke-width="5">${dots}</g></svg>\n`);
console.log(width, height);
