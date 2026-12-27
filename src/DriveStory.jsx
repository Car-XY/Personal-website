import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { BEATS, SCROLL_LENGTH_VH, INTRO_SECONDS, narrationState, smooth, lidarAt, restPoint } from './drive-story.js';
import { SIGNS, renderSign, loadSignFonts } from './signs.js';
import { prefersStaticVisuals } from './visuals.js';
import { links, subtitle, signDetails } from './data.js';
import { audio } from './audio.js';
import Wordmark from './Wordmark.jsx';
import EmailLink from './EmailLink.jsx';
import Entry, { External } from './Entry.jsx';

const DriveScene = lazy(() => import('./DriveScene.jsx'));

// The scrollable height is cached (and refreshed on resize) so reading progress each frame never forces a layout.
let scrollMax = 0;
function measureScroll() { scrollMax = document.documentElement.scrollHeight - window.innerHeight; }
const scrollProgress = () => (scrollMax > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollMax)) : 0);

// Drive to a stop at a believable speed instead of teleporting. Any wheel, touch or key takes over.
let jump = 0;
function driveTo(p) {
  cancelAnimationFrame(jump); measureScroll();
  const from = window.scrollY, to = p * scrollMax, ms = 900 + Math.min(2600, Math.abs(to - from) * .35), t0 = performance.now();
  const stop = () => { cancelAnimationFrame(jump); ['wheel', 'touchstart', 'keydown'].forEach(e => window.removeEventListener(e, stop)); };
  ['wheel', 'touchstart', 'keydown'].forEach(e => window.addEventListener(e, stop, { passive: true }));
  const step = now => { const t = Math.min(1, (now - t0) / ms); window.scrollTo(0, from + (to - from) * smooth(0, 1, t)); if (t < 1) jump = requestAnimationFrame(step); else stop(); };
  jump = requestAnimationFrame(step);
}

function SoundIcon({ on }) {
  return <svg width="22" height="22" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7.5h3l4-3.5v12l-4-3.5H3z" fill="currentColor"/>{on ? <path d="M13 7a4 4 0 0 1 0 6M15 5a7 7 0 0 1 0 10" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round"/> : <path d="M13.5 8l4 4m0-4l-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>}</svg>;
}

function Header({ controls }) {
  return <header className="drive-header">
    <Wordmark/>
    <nav aria-label="Site">
      {controls}
      <a className="link hide-small" href={links.resume} target="_blank" rel="noreferrer">Résumé</a>
      <a className="sign-button" href="/portfolio/">Full portfolio</a>
    </nav>
  </header>;
}

// Captions, like the ones under a video: written out as you scroll.
function Captions({ state }) {
  if (!state) return null;
  const { beat, shown, opacity } = state;
  return <div className={`captions captions-${beat.id}`} style={{ opacity }} aria-hidden="true">
    <p><span className="said">{beat.line.slice(0, shown)}</span><span className="unsaid">{beat.line.slice(shown)}</span></p>
    {beat.id === 'hero' && <p className="scroll-cue">Scroll to drive</p>}
  </div>;
}

// The route so far, as a strip of road on the right edge. The drive loop moves the marker directly.
function Route({ progress, markerRef }) {
  return <nav className="route" aria-label="Jump along the drive">
    {BEATS.map(beat => <button key={beat.id} className={progress >= beat.start ? 'passed' : ''} style={{ top: `${restPoint(beat) * 100}%` }} onClick={() => driveTo(restPoint(beat))}><span>{beat.label}</span></button>)}
    <i ref={markerRef} aria-hidden="true"/>
  </nav>;
}

function Ending({ live = false, active = true, elRef }) {
  return <section ref={elRef} className={`ending ${live ? 'is-live' : ''}`} aria-label="Contact" inert={!active}>
    <div className="ending-main">
      <a className="sign-button is-white" href="/portfolio/">See my full portfolio</a>
      <EmailLink className="link">Email me</EmailLink>
      <a className="link" href={links.resume} target="_blank" rel="noreferrer">Résumé</a>
    </div>
    <p><External href={links.github}>GitHub</External><External href={links.linkedin}>LinkedIn</External><External href={links.devpost}>Devpost</External></p>
  </section>;
}

function Gate({ onStart, leaving, ready }) {
  // Focus the dialog itself (not the button) so nothing shows a focus ring until someone tabs.
  const dialog = useRef(null);
  useEffect(() => { dialog.current?.focus({ preventScroll: true }); }, []);
  return <div ref={dialog} tabIndex={-1} className={`gate ${leaving ? 'is-leaving' : ''} ${ready ? 'is-ready' : ''}`} role="dialog" aria-modal="true" aria-labelledby="gate-title" inert={leaving}>
    {/* Once the scene is drawn, the name stands in the landscape as 3D letters and this copy steps back. */}
    <h1 id="gate-title">Cary Li</h1>
    <div className="gate-panel">
      <p>{subtitle}</p>
      <div><button className="sign-button is-large" onClick={() => onStart(true)}>Start the drive</button><button className="link" onClick={() => onStart(false)}>Start without sound</button></div>
    </div>
  </div>;
}

// What a sign says, in full. Opens beside the road when the sign is clicked.
function SignPanel({ id, onClose }) {
  const dialog = useRef(null), detail = signDetails[id];
  useEffect(() => { const d = dialog.current; if (!d.open) d.showModal(); document.documentElement.classList.add('panel-open'); return () => document.documentElement.classList.remove('panel-open'); }, []);
  const heading = detail.heading || detail.entries[0].name;
  return <dialog ref={dialog} className={`panel panel-${detail.colour}`} aria-label={heading} onClose={onClose} onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
    <div className="panel-inner">
      <header><h2>{heading}</h2><button className="panel-close" onClick={() => dialog.current.close()}>Close</button></header>
      {detail.entries.map(entry => <Entry key={entry.id} entry={detail.heading ? entry : { ...entry, name: entry.role, role: '' }}/>)}
    </div>
  </dialog>;
}

function SignImage({ id }) {
  const [src, setSrc] = useState(null), spec = SIGNS[id];
  useEffect(() => { let live = true; loadSignFonts().then(() => { if (live) setSrc(renderSign(id, 80).toDataURL()); }); return () => { live = false; }; }, [id]);
  return src ? <img src={src} alt={spec.label} width={Math.round(spec.w * 80)} height={Math.round(spec.h * 80)}/> : <div className="sign-slot" style={{ aspectRatio: `${spec.w} / ${spec.h}` }}/>;
}

// Reduced motion, save-data, ?view=static, or no WebGL: the same story as a still page.
function StaticDrive() {
  const [open, setOpen] = useState(null);
  return <main className="static-drive">
    <section className="static-hero">
      <h1>Cary Li</h1><p>{BEATS[0].line}</p>
      <img src="/images/drive-poster.webp" width="1600" height="900" alt="Cary’s navy sports car parked beside the highway in front of large white letters spelling Cary Li"/>
    </section>
    <ol>{BEATS.filter(b => b.sign).map(beat => <li key={beat.id}>
      <p>{beat.line}</p><SignImage id={beat.sign}/>
      {signDetails[beat.id] && <button className="link" onClick={() => setOpen(beat.id)}>More about {beat.label === 'Working on now' ? 'the cone classifier' : beat.label}</button>}
    </li>)}</ol>
    <section className="static-end"><p>{BEATS.at(-1).line}</p><Ending/></section>
    {open && <SignPanel id={open} onClose={() => setOpen(null)}/>}
  </main>;
}

export default function DriveStory() {
  const [staticOnly] = useState(() => prefersStaticVisuals({ reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches, saveData: !!navigator.connection?.saveData, search: window.location.search }));
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  // gate (start screen) → intro (the car merges onto the 401 on a timer) → drive (scroll takes over).
  const [phase, setPhase] = useState(() => (!staticOnly && window.scrollY < 40 ? 'gate' : 'drive'));
  const [soundOn, setSoundOn] = useState(false);
  const [view, setView] = useState({ p: 0, narration: narrationState(0), endingOn: false, scan: false });
  const [panel, setPanel] = useState(null), [target, setTarget] = useState(null);
  const progress = useRef(0), velocity = useRef(0), scan = useRef(0), scanChoice = useRef(null);
  const markerRef = useRef(null), endingRef = useRef(null), hotspot = useRef(null), carspot = useRef(null);
  const intro = useRef(phase === 'gate' ? 0 : 1), introClock = useRef(null), readyRef = useRef(false), shownTarget = useRef(null);
  readyRef.current = ready;
  const showStatic = staticOnly || failed, driving = phase === 'drive';

  // The page can't scroll until the car has merged and is waiting in its lane.
  useEffect(() => {
    document.documentElement.classList.toggle('gate-open', !driving && !showStatic);
    return () => document.documentElement.classList.remove('gate-open');
  }, [driving, showStatic]);

  useEffect(() => {
    if (showStatic) return;
    if (ready) { audio.preload(); return; }
    const timer = setTimeout(() => setFailed(true), 25000);
    return () => clearTimeout(timer);
  }, [showStatic, ready]);

  // One loop: ease toward the scroll position, then derive everything from the eased value.
  useEffect(() => {
    if (showStatic) return;
    measureScroll();
    window.addEventListener('resize', measureScroll);
    const observer = new ResizeObserver(measureScroll); observer.observe(document.body);
    progress.current = scrollProgress();
    let frame, last = performance.now(), lastKey = '';
    const tick = now => {
      frame = requestAnimationFrame(tick);
      if (window.__drive?.paused) { last = now; return; }
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      // The intro clock only runs once the car is on screen, so a slow load doesn't skip the merge.
      if (introClock.current != null && intro.current < 1 && readyRef.current) {
        introClock.current += dt;
        intro.current = Math.min(1, introClock.current / INTRO_SECONDS);
        if (intro.current >= 1) setPhase('drive');
      }
      // A critically damped spring toward the scroll position: each wheel notch eases in and out instead
      // of kicking the car to a new speed, and it settles without overshooting (the car never rolls back).
      const goal = scrollProgress();
      // If the page is already scrolled behind the start screen (e.g. restored scroll), skip the intro.
      if (introClock.current == null && intro.current < 1 && goal > .005) { intro.current = 1; setPhase('drive'); }
      const w = 5.5, x0 = progress.current - goal, v0 = velocity.current, decay = Math.exp(-w * dt), x1 = (x0 + (v0 + w * x0) * dt) * decay;
      velocity.current = (v0 - w * (v0 + w * x0) * dt) * decay;
      if (x1 * x0 < 0 || (Math.abs(x1) < 1e-6 && Math.abs(velocity.current) < 1e-5)) { progress.current = goal; velocity.current = 0; }
      else progress.current = goal + x1;
      const p = progress.current;
      // The LiDAR view comes on by itself at the Formula Racing exit; the button overrides it until the next change.
      const auto = lidarAt(p) > .5 ? 1 : 0;
      if (scanChoice.current?.auto !== undefined && scanChoice.current.auto !== auto) scanChoice.current = null;
      const wanted = scanChoice.current ? scanChoice.current.on : auto, move = dt / 1.25;
      scan.current += Math.max(-move, Math.min(move, wanted - scan.current));
      if (markerRef.current) markerRef.current.style.transform = `translate(-50%, ${p * markerRef.current.parentElement.clientHeight}px)`;
      const ending = smooth(.965, .995, p);
      if (endingRef.current) { endingRef.current.style.opacity = ending; endingRef.current.style.transform = `translateY(${(1 - ending) * 16}px)`; }
      // React only re-renders when something discrete changes: a letter, a fade step, a passed stop.
      const n = narrationState(p), passed = BEATS.filter(b => p >= b.start).length, dark = scan.current > .45;
      const key = `${n?.beat.id}|${n?.shown}|${n?.opacity.toFixed(2)}|${passed}|${ending > .6}|${dark}|${wanted}`;
      if (key !== lastKey) { lastKey = key; setView({ p, narration: n, endingOn: ending > .6, dark, scan: !!wanted }); }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', measureScroll); observer.disconnect(); };
  }, [showStatic]);

  // The scene reports where the signs and the car are; lay real buttons over them.
  const place = useCallback(rects => {
    const place = (el, r) => { el.style.transform = `translate(${r.x}px, ${r.y}px)`; el.style.width = `${r.width}px`; el.style.height = `${r.height}px`; };
    const near = rects.signs.find(r => signDetails[r.id] && r.width > 90) || null;
    if ((near?.id ?? null) !== shownTarget.current) { shownTarget.current = near?.id ?? null; setTarget(shownTarget.current); }
    if (near && hotspot.current) place(hotspot.current, near);
    if (rects.car && carspot.current) place(carspot.current, rects.car);
  }, []);

  useEffect(() => {
    const visibility = () => { if (document.hidden) audio.suspend(); else audio.wake(); };
    const keys = event => { if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return; if (event.key === 'h' || event.key === 'H') audio.horn(); if (event.key === 'l' || event.key === 'L') toggleScan(); };
    document.addEventListener('visibilitychange', visibility); window.addEventListener('keydown', keys);
    return () => { document.removeEventListener('visibilitychange', visibility); window.removeEventListener('keydown', keys); audio.stop(); };
  }, []);

  function toggleScan() {
    const auto = lidarAt(progress.current) > .5 ? 1 : 0, now = scanChoice.current ? scanChoice.current.on : auto;
    scanChoice.current = { on: now ? 0 : 1, auto };
  }
  const start = useCallback(withSound => {
    setPhase('intro'); introClock.current = 0; audio.setMuted(!withSound); setSoundOn(withSound);
    if (withSound) audio.start();
  }, []);
  const toggleSound = useCallback(() => {
    const on = !soundOn; audio.setMuted(!on); if (on && !audio.active) audio.start(); setSoundOn(on);
  }, [soundOn]);

  if (showStatic) return <div className="drive-page is-static"><Header/><StaticDrive/></div>;

  const controls = driving && <>
    <button className={`scan-button ${view.scan ? 'is-on' : ''}`} onClick={toggleScan} aria-pressed={view.scan}>LiDAR view</button>
    <button className="sound-button" onClick={toggleSound} aria-pressed={soundOn} aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}><SoundIcon on={soundOn}/></button>
  </>;
  return <div className={`drive-page phase-${phase} ${view.dark ? 'is-scanning' : ''}`}>
    <a className="skip-link" href="/portfolio/">Skip the drive and read the full portfolio</a>
    <div className="drive-stage">
      <Suspense fallback={null}><DriveScene progress={progress} intro={intro} lidar={scan} onReady={() => setReady(true)} onError={() => setFailed(true)} onFrame={place}/></Suspense>
    </div>
    {driving && <button ref={carspot} className="carspot" onClick={() => audio.horn()} aria-label="Honk the horn" title="Honk"/>}
    {driving && target && <button ref={hotspot} className={`hotspot ${view.narration?.beat.id === target ? 'is-near' : ''}`} onClick={() => setPanel(target)}><span>{signDetails[target].entries.length > 1 ? 'See the projects' : 'Read more'}</span></button>}
    <Header controls={controls}/>
    {driving && <Captions state={view.narration}/>}
    {driving && <Route progress={view.p} markerRef={markerRef}/>}
    <Ending live active={view.endingOn} elRef={endingRef}/>
    {!driving && <Gate onStart={start} leaving={phase === 'intro'} ready={ready}/>}
    {panel && <SignPanel key={panel} id={panel} onClose={() => setPanel(null)}/>}
    <main className="scroll-track" style={{ height: `${SCROLL_LENGTH_VH}vh` }}>
      {driving && <h1 className="sr-only">Cary Li</h1>}
      <ol className="sr-only">{BEATS.map(beat => <li key={beat.id}>{beat.line} {beat.sign && SIGNS[beat.sign].label}</li>)}</ol>
    </main>
  </div>;
}
