import { useEffect, useRef } from 'react';
import { dataset } from './data.js';

const KINDS = [['cone', dataset.cone, '#ffd021', 'cone'], ['not', dataset.notCone, '#ff6b57', 'not a cone'], ['unknown', dataset.unknown, '#7fb0ff', 'unknown'], ['todo', dataset.clusters - dataset.labelled, '#46505a', 'not labelled yet']];
const n = value => value.toLocaleString('en-CA');

// One dot for every cluster in the first dataset, coloured by its label.
export default function Dataset() {
  const canvas = useRef(null);
  useEffect(() => {
    const element = canvas.current;
    const draw = () => {
      const width = element.clientWidth; if (!width) return;
      const ratio = Math.min(2, window.devicePixelRatio || 1), columns = Math.max(36, Math.min(92, Math.floor(width / 9))), step = width / columns, rows = Math.ceil(dataset.clusters / columns);
      element.width = width * ratio; element.height = rows * step * ratio; element.style.height = `${rows * step}px`;
      const ctx = element.getContext('2d'); ctx.scale(ratio, ratio);
      let i = 0;
      for (const [, count, colour] of KINDS) { ctx.fillStyle = colour; for (let k = 0; k < count; k++, i++) { ctx.beginPath(); ctx.arc((i % columns + .5) * step, (Math.floor(i / columns) + .5) * step, step * .33, 0, 7); ctx.fill(); } }
    };
    const observer = new ResizeObserver(draw); observer.observe(element.parentElement); draw();
    return () => observer.disconnect();
  }, []);
  return <figure className="dataset">
    <canvas ref={canvas} role="img" aria-label={`${n(dataset.clusters)} dots, one per cluster: ${KINDS.map(([, count, , name]) => `${n(count)} ${name}`).join(', ')}.`}/>
    <figcaption>
      <p>Each dot is one thing the LiDAR saw that might be a cone: {n(dataset.clusters)} from {dataset.frames} scans. The car’s current filter accepted only {dataset.filterAccepted} of them. So far I’ve labelled about 130 objects by hand, which covers {dataset.labelled} of the dots.</p>
      <ul>{KINDS.map(([id, count, colour, name]) => <li key={id}><i style={{ background: colour }}/><b>{n(count)}</b> {name}</li>)}</ul>
    </figcaption>
  </figure>;
}
