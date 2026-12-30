// Highway sign faces, drawn to canvas. Sizes are in metres; drawing is in pixels (u = one metre).
import { BEATS } from './drive-story.js';

export const FONT = '"Overpass Variable", "Arial Narrow", Arial, sans-serif';
export const SIGN_FONTS = ['900', '800', '700', '600'].map(weight => `${weight} 64px "Overpass Variable"`);

export const COLORS = {
  green: '#006341', white: '#f6f6f1', blue: '#0b4ea2', orange: '#f08a1d', black: '#111213',
  amber: '#ffb000', navy: '#152238', yellow: '#f5b91a',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// A sign board: background, inset reflective border, rounded corners.
function board(ctx, x, y, w, h, u, fill, border = COLORS.white) {
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, u * .16); ctx.fill();
  ctx.strokeStyle = border; ctx.lineWidth = u * .07;
  roundRect(ctx, x + u * .1, y + u * .1, w - u * .2, h - u * .2, u * .1); ctx.stroke();
}

function text(ctx, str, x, y, { size, weight = 700, family = FONT, color = COLORS.white, align = 'left', max = Infinity, tracking = 0, style = '' }) {
  let s = size;
  const font = () => `${style} ${weight} ${s}px ${family}`.trim();
  ctx.font = font();
  while (ctx.measureText(str).width + tracking * str.length > max && s > 8) { s -= 2; ctx.font = font(); }
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${tracking}px`;
  ctx.fillText(str, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  return s;
}

function arrow(ctx, cx, cy, size, angle, color = COLORS.white) {
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle); ctx.fillStyle = color;
  const s = size;
  ctx.beginPath();
  ctx.moveTo(0, -s * .5); ctx.lineTo(s * .38, -s * .08); ctx.lineTo(s * .12, -s * .08); ctx.lineTo(s * .12, s * .5);
  ctx.lineTo(-s * .12, s * .5); ctx.lineTo(-s * .12, -s * .08); ctx.lineTo(-s * .38, -s * .08); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Exit signs: the number sits on a small tab above the main board, as on every 400-series highway.
function exitSign(ctx, W, H, u, { exit, title, line2, line3 }) {
  const tabH = u * 1.2, tabW = u * 3.3;
  board(ctx, W - tabW - u * .3, 0, tabW, tabH + u * .3, u, COLORS.green);
  text(ctx, `EXIT ${exit}`, W - tabW / 2 - u * .3, tabH * .8, { size: u * .72, weight: 800, align: 'center' });
  board(ctx, 0, tabH, W, H - tabH, u, COLORS.green);
  const left = u * .7, max = W - u * 1.4;
  text(ctx, title, left, tabH + u * 1.5, { size: u * 1.16, weight: 800, max });
  text(ctx, line2, left, tabH + u * 2.75, { size: u * .86, weight: 700, max: max - u * 2 });
  text(ctx, line3, left, tabH + u * 3.95, { size: u * .86, weight: 700, max: max - u * 2 });
  arrow(ctx, W - u * 1.6, tabH + u * 3.25, u * 2, Math.PI / 4);
}

// Service-sign pictograms, drawn in a 1 × 1 box.
const ICONS = {
  'Bridge simulator'(ctx) { // a truss bridge
    ctx.lineWidth = .08; ctx.beginPath(); ctx.moveTo(0, .72); ctx.lineTo(1, .72); ctx.moveTo(.06, .72); ctx.lineTo(.27, .3); ctx.lineTo(.73, .3); ctx.lineTo(.94, .72); ctx.moveTo(.27, .3); ctx.lineTo(.5, .72); ctx.lineTo(.73, .3); ctx.moveTo(.27, .3); ctx.lineTo(.27, .72); ctx.moveTo(.73, .3); ctx.lineTo(.73, .72); ctx.stroke();
  },
  Kera(ctx) { // a drop of blood
    ctx.beginPath(); ctx.moveTo(.5, 0); ctx.bezierCurveTo(.62, .26, .86, .44, .86, .66); ctx.arc(.5, .64, .36, .05, Math.PI - .05); ctx.bezierCurveTo(.14, .44, .38, .26, .5, 0); ctx.fill();
    ctx.strokeStyle = COLORS.blue; ctx.lineWidth = .07; ctx.beginPath(); ctx.arc(.5, .64, .22, .5, 1.6); ctx.stroke();
  },
  Anchor(ctx) {
    ctx.lineWidth = .1; ctx.beginPath(); ctx.arc(.5, .15, .1, 0, 7); ctx.moveTo(.5, .25); ctx.lineTo(.5, .92); ctx.moveTo(.28, .38); ctx.lineTo(.72, .38); ctx.stroke();
    ctx.beginPath(); ctx.arc(.5, .52, .39, .25, Math.PI - .25); ctx.stroke();
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(.5 + s * .5, .62); ctx.lineTo(.5 + s * .28, .66); ctx.lineTo(.5 + s * .44, .42); ctx.closePath(); ctx.fill(); }
  },
};

// 5 × 7 dot-matrix characters for the overhead message board.
const DOTS = {
  A: [14, 17, 17, 31, 17, 17, 17], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 14], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14],
  K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
  R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], 0: [14, 17, 19, 21, 25, 17, 14], 2: [14, 17, 1, 6, 8, 16, 31], 7: [31, 1, 2, 4, 8, 8, 8], ' ': [0, 0, 0, 0, 0, 0, 0],
};
function dotMatrix(ctx, line, x, y, pitch, color) {
  ctx.fillStyle = color;
  [...line].forEach((char, i) => DOTS[char].forEach((bits, row) => { for (let c = 0; c < 5; c++) if (bits >> (4 - c) & 1) { ctx.beginPath(); ctx.arc(x + (i * 6 + c + .5) * pitch, y + (row + .5) * pitch, pitch * .43, 0, 7); ctx.fill(); } }));
}

const at = id => BEATS.find(beat => beat.id === id).at;
export const LABELLED = { done: 514, total: 2188 };

export const SIGNS = {
  hands: {
    w: 14, h: 6.4, label: 'Next project: robotic hands that learn from people',
    draw(ctx, W, H, u, art) {
      ctx.fillStyle = '#dfe4e4'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = COLORS.blue; ctx.fillRect(W - u * 5.6, 0, u * 5.6, H);
      if (art) { const h = u * 5.4, w = h * art.width / art.height; ctx.drawImage(art, W - u * 2.75 - w / 2, u * .5, w, h); }
      text(ctx, 'Next project', u * .8, u * 1.55, { size: u * .78, weight: 700, color: COLORS.black });
      text(ctx, 'Robotic', u * .72, u * 3.2, { size: u * 1.75, weight: 900, color: COLORS.black });
      text(ctx, 'hands', u * .72, u * 4.75, { size: u * 1.75, weight: 900, color: COLORS.black });
      text(ctx, 'that learn from people', u * .8, u * 5.65, { size: u * .62, weight: 700, color: COLORS.black });
    },
  },
  onramp: {
    w: 12.8, h: 4.6, transparent: true, label: 'Gardiner Expressway East, Downtown Toronto',
    draw(ctx, W, H, u) {
      board(ctx, 0, 0, W, H, u, COLORS.green);
      text(ctx, 'Gardiner Expwy', u * .75, u * 1.65, { size: u * 1.12, weight: 700 });
      text(ctx, 'EAST', W - u * .75, u * 1.65, { size: u * .92, weight: 700, align: 'right' });
      ctx.fillStyle = COLORS.white; ctx.fillRect(u * .75, u * 2.2, W - u * 1.5, u * .06);
      text(ctx, 'Downtown Toronto', u * .75, u * 3.62, { size: u * 1.15, weight: 700 });
    },
  },
  gantry: {
    w: 15.5, h: 5.8, transparent: true, label: 'Cary Li. Engineering Science, University of Toronto, class of 2030',
    draw(ctx, W, H, u) {
      board(ctx, 0, 0, W, H, u, COLORS.green);
      text(ctx, 'Cary Li', u * .75, u * 2.25, { size: u * 2.05, weight: 900 });
      text(ctx, 'Engineering Science', u * .8, u * 3.68, { size: u * 1.02, weight: 700, max: W - u * 5 });
      text(ctx, 'University of Toronto', u * .8, u * 4.95, { size: u * 1.02, weight: 700, max: W - u * 5 });
      ctx.fillStyle = COLORS.yellow; roundRect(ctx, W - u * 4.1, u * .5, u * 3.5, u * 1.75, u * .1); ctx.fill();
      text(ctx, 'CLASS OF', W - u * 2.35, u * 1.15, { size: u * .58, weight: 800, color: COLORS.black, align: 'center' });
      text(ctx, '2030', W - u * 2.35, u * 2.05, { size: u * .95, weight: 900, color: COLORS.black, align: 'center' });
      arrow(ctx, W - u * 2.35, u * 3.95, u * 2.2, Math.PI);
    },
  },
  distance: {
    w: 14, h: 5, transparent: true, label: 'Coming up: Formula Racing, Blue Sky Solar, Projects',
    draw(ctx, W, H, u) {
      board(ctx, 0, 0, W, H, u, COLORS.green);
      // These are the real distances from this sign to the next three stops.
      [['Formula Racing', 'utfr'], ['Blue Sky Solar', 'bluesky'], ['Projects', 'projects']].forEach(([name, id], i) => {
        const y = u * (1.5 + i * 1.32);
        text(ctx, name, u * .7, y, { size: u * 1.08, weight: 700 });
        text(ctx, `${at(id) - at('distance')} m`, W - u * .7, y, { size: u * 1.08, weight: 700, align: 'right' });
      });
    },
  },
  utfr: {
    w: 12.6, h: 5.9, transparent: true, exit: true, label: 'Exit 1: U of T Formula Racing, Driverless. Cone Detection Project Lead',
    draw(ctx, W, H, u) { exitSign(ctx, W, H, u, { exit: '1', title: 'U of T Formula Racing', line2: 'Driverless car', line3: 'Cone detection lead' }); },
  },
  bluesky: {
    w: 12.6, h: 5.9, transparent: true, exit: true, label: 'Exit 2: Blue Sky Solar Racing, Gen 13 solar car. Energy simulation developer',
    draw(ctx, W, H, u) { exitSign(ctx, W, H, u, { exit: '2', title: 'Blue Sky Solar Racing', line2: 'Gen 13 solar car', line3: 'Energy simulation' }); },
  },
  projects: {
    w: 11, h: 6.25, transparent: true, label: 'Projects: Anchor, a habit tracker. Bridge simulator, first of 73 teams. Kera, hemoglobin from a photo',
    draw(ctx, W, H, u) {
      const rows = [['Anchor', 'Habit tracker'], ['Bridge simulator', 'First of 73 teams'], ['Kera', 'Hemoglobin from a photo']], gap = u * .2, bh = (H - gap * 2) / 3;
      rows.forEach(([name, sub], i) => {
        const y = i * (bh + gap);
        board(ctx, 0, y, W, bh, u, COLORS.blue);
        ctx.save(); ctx.translate(u * .5, y + (bh - u * 1.2) / 2); ctx.scale(u * 1.2, u * 1.2); ctx.fillStyle = ctx.strokeStyle = COLORS.white; ICONS[name](ctx); ctx.restore();
        text(ctx, name, u * 2.3, y + u * .92, { size: u * .84, weight: 800 });
        text(ctx, sub, u * 2.32, y + u * 1.55, { size: u * .56, weight: 600, max: W - u * 2.8 });
      });
    },
  },
  podcast: {
    w: 13, h: 5.6, label: 'The Fundamental Why, a podcast about physics and philosophy: 2,100+ subscribers',
    draw(ctx, W, H, u) {
      ctx.fillStyle = COLORS.navy; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
      text(ctx, '?', W - u * .75, H - u * .55, { size: u * 5.4, weight: 900, color: COLORS.yellow, align: 'right' });
      ctx.restore();
      text(ctx, 'The Fundamental', u * .7, u * 1.5, { size: u * 1.02, weight: 900, max: W - u * 4 });
      text(ctx, 'Why', u * .7, u * 2.68, { size: u * 1.02, weight: 900 });
      text(ctx, 'A physics and philosophy podcast', u * .7, u * 3.95, { size: u * .62, weight: 600, max: W - u * 4.6 });
      text(ctx, '2,100+ subscribers', u * .7, u * 4.9, { size: u * .66, weight: 800, color: COLORS.yellow });
    },
  },
  construction: {
    w: 9.4, h: 5.2, transparent: true, label: `Under construction: cone classifier, ${LABELLED.done} of ${LABELLED.total.toLocaleString('en-CA')} clusters labelled`,
    draw(ctx, W, H, u) {
      board(ctx, 0, 0, W, H, u, COLORS.orange, COLORS.black);
      text(ctx, 'CONE CLASSIFIER', W / 2, u * 1.4, { size: u * .98, weight: 800, color: COLORS.black, align: 'center', max: W - u * 1.2 });
      text(ctx, 'Under construction', W / 2, u * 2.3, { size: u * .72, weight: 700, color: COLORS.black, align: 'center' });
      const x = u * .8, y = u * 2.75, w = W - u * 1.6, h = u * .8, done = w * LABELLED.done / LABELLED.total;
      ctx.fillStyle = COLORS.black; roundRect(ctx, x, y, w, h, u * .08); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.rect(x + u * .1, y + u * .1, done - u * .1, h - u * .2); ctx.clip();
      ctx.fillStyle = COLORS.white; ctx.fillRect(x, y, w, h); ctx.fillStyle = COLORS.orange;
      for (let i = -1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(x + i * u * .6, y + h); ctx.lineTo(x + i * u * .6 + h, y); ctx.lineTo(x + i * u * .6 + h + u * .3, y); ctx.lineTo(x + i * u * .6 + u * .3, y + h); ctx.fill(); }
      ctx.restore();
      text(ctx, `${LABELLED.done} of ${LABELLED.total.toLocaleString('en-CA')} labelled`, W / 2, u * 4.5, { size: u * .78, weight: 800, color: COLORS.black, align: 'center' });
    },
  },
  message: {
    w: 15.5, h: 5, label: 'Looking for a Summer 2027 internship',
    draw(ctx, W, H, u) {
      ctx.fillStyle = '#26292c'; roundRect(ctx, 0, 0, W, H, u * .14); ctx.fill();
      ctx.fillStyle = '#0a0b0c'; ctx.fillRect(u * .3, u * .3, W - u * .6, H - u * .6);
      const pitch = u * .15, lines = ['LOOKING FOR A', 'SUMMER 2027', 'INTERNSHIP'];
      ctx.fillStyle = '#1d1a14';
      for (let y = u * .42; y < H - u * .42; y += pitch) for (let x = u * .42; x < W - u * .42; x += pitch) ctx.fillRect(x + pitch * .3, y + pitch * .3, pitch * .4, pitch * .4);
      lines.forEach((line, i) => dotMatrix(ctx, line, u * .42 + Math.round((W / 2 - u * .42) / pitch - (line.length * 6 - 1) / 2) * pitch, u * .42 + (1 + i * 9) * pitch, pitch, COLORS.amber));
    },
  },
};

// The picture on the last billboard (made by scripts/hand-landmarks.mjs).
let handArt = null;
const loadArt = () => new Promise(resolve => { const image = new Image(); image.onload = () => { handArt = image; resolve(); }; image.onerror = resolve; image.src = '/images/hand-landmarks.svg'; });

export async function loadSignFonts(timeout = 2500) {
  if (typeof document === 'undefined' || !document.fonts) return;
  const load = Promise.all([...SIGN_FONTS.map(font => document.fonts.load(font).catch(() => null)), handArt ? null : loadArt()]);
  await Promise.race([load, new Promise(resolve => setTimeout(resolve, timeout))]);
}

// Draw a sign at `ppm` pixels per metre (u = one metre in pixels).
export function renderSign(id, ppm = 110) {
  const spec = SIGNS[id];
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(spec.w * ppm); canvas.height = Math.round(spec.h * ppm);
  const ctx = canvas.getContext('2d');
  spec.draw(ctx, canvas.width, canvas.height, ppm, handArt);
  return canvas;
}

