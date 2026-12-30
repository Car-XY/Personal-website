import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { BEATS, SCROLL_LENGTH_VH, INTRO_SECONDS, AUTO_SECONDS, autoProgress, autoTime, narrationState, smooth, lidarAt, restPoint } from './drive-story.js';
import { SIGNS, renderSign, loadSignFonts } from './signs.js';
import { prefersStaticVisuals } from './visuals.js';
import { links, subtitle, signDetails } from './data.js';
import { audio } from './audio.js';
import Wordmark from './Wordmark.jsx';
import EmailLink from './EmailLink.jsx';
import Entry, { External } from './Entry.jsx';
import { hideLoader, hideLoaderWhenDrawn } from './loader.js';

const DriveScene = lazy(() => import('./DriveScene.jsx'));

// The scrollable height is cached (and refreshed on resize) so reading progress each frame never forces a layout.
let scrollMax = 0;
function measureScroll() { scrollMax = document.documentElement.scrollHeight - window.innerHeight; }
// Resizing or rotating changes how many pixels the drive is long, so put the page back at the same point of it.
// (A phone's address bar sliding away is ignored: correcting for that would fight the finger.)
let size = { w: window.innerWidth, h: window.innerHeight }, place01 = 0;
function keepPlace() {
  const w = window.innerWidth, h = window.innerHeight, moved = w !== size.w || Math.abs(h - size.h) > 120; size = { w, h };
  measureScroll(); if (moved && scrollMax > 0) window.scrollTo(0, place01 * scrollMax);
}
const scrollProgress = () => (scrollMax > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollMax)) : 0);

// Drive to a stop at a believable speed instead of teleporting. Any wheel, touch or key takes over.
let jump = 0;
function driveTo(p) {
  cancelAnimationFrame(jump); measureScroll();
  const from = window.scrollY, to = p * scrollMax, ms = 900 + Math.min(2600, Math.abs(to - from) * .35), t0 = performance.now();
  const stop = event => { if (/^[hl]$/i.test(event?.key)) return; cancelAnimationFrame(jump); ['wheel', 'touchstart', 'keydown'].forEach(e => window.removeEventListener(e, stop)); };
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

// Captions, like the ones under a video: written out as each sign comes up.
function Captions({ state, onOpen, onAuto }) {
  if (!state?.shown) return null;
  const { beat, shown, opacity } = state;
  const detail = signDetails[beat.id];
  return <div className={`captions captions-${beat.id}`} style={{ opacity }} inert={opacity < .4}>
    <p aria-hidden="true"><span className="said">{beat.line.slice(0, shown)}</span><span className="unsaid">{beat.line.slice(shown)}</span></p>
    {beat.id === 'hero' && <p className="caption-action"><span>Scroll, or </span><button onClick={onAuto}>turn on auto scroll</button></p>}
    {detail && <p className="caption-action"><button onClick={() => onOpen(beat.id)} aria-label={`Read more: ${detail.heading || detail.entries[0].name}`}>Read more</button></p>}
  </div>;
}

function AutoIcon({ on }) {
  return <svg width="22" height="22" viewBox="0 0 20 20" aria-hidden="true">{on ? <path d="M4.5 3.5h4v13h-4zM11.5 3.5h4v13h-4z" fill="currentColor"/> : <path d="M5 3l12 7-12 7z" fill="currentColor"/>}</svg>;
}

// The route so far, as a strip of road on the right edge. The drive loop moves the marker directly.
function Route({ progress, markerRef, onJump }) {
  return <nav className="route" aria-label="Jump along the drive">
    {BEATS.map(beat => <button key={beat.id} className={progress >= beat.start ? 'passed' : ''} style={{ top: `${restPoint(beat) * 100}%` }} onClick={() => { onJump(); driveTo(restPoint(beat)); }}><span>{beat.label}</span></button>)}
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
  return <div ref={dialog} tabIndex={-1} className={`gate ${leaving ? 'is-leaving' : ''}`} role="dialog" aria-modal="true" aria-labelledby="gate-title" inert={leaving}>
    {/* The name you see is the 3D letters in the landscape. */}
    <h1 id="gate-title" className="sr-only">Cary Li</h1>
    <div className="gate-panel">
      <p>{subtitle}</p>
      <div><button className="sign-button is-large" disabled={!ready} onPointerEnter={() => audio.preload()} onFocus={() => audio.preload()} onClick={() => onStart(true)}>Start the drive</button><button className="link" disabled={!ready} onClick={() => onStart(false)}>Start without sound</button></div>
    </div>
  </div>;
}

// What a sign says, in full. Opens beside the road when the sign is clicked.
function SignPanel({ id, onClose }) {
  const dialog = useRef(null), detail = signDetails[id];
  useEffect(() => { const d = dialog.current; if (!d.open) d.showModal(); d.firstElementChild.focus({ preventScroll: true }); document.documentElement.classList.add('panel-open'); return () => document.documentElement.classList.remove('panel-open'); }, []);
  const heading = detail.heading || detail.entries[0].name, [closing, setClosing] = useState(false);
  // Slide back out before the dialog really closes.
  useEffect(() => { if (!closing) return; const timer = setTimeout(() => dialog.current?.close(), 240); return () => clearTimeout(timer); }, [closing]);
  const close = () => setClosing(true);
  return <dialog ref={dialog} className={`panel panel-${detail.colour} ${closing ? 'is-closing' : ''}`} aria-label={heading} onClose={onClose} onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === dialog.current) close(); }}>
    <div className="panel-inner" tabIndex={-1}>
      <header><h2>{heading}</h2><button className="panel-close" onClick={close}>Close</button></header>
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
      <img src="/images/drive-poster.webp" width="1600" height="900" alt="A navy sports car parked beside the highway in front of large white letters spelling Cary Li"/>
    </section>
    <ol>{BEATS.filter(b => b.sign).map(beat => <li key={beat.id}>
      <p>{beat.line}</p><SignImage id={beat.sign}/>
      {signDetails[beat.id] && <button className="link" onClick={() => setOpen(beat.id)}>More about {beat.id === 'construction' ? 'the cone classifier' : beat.id === 'hands' ? 'the robotic hands' : beat.id === 'projects' || beat.id === 'podcast' ? `the ${beat.label.toLowerCase()}` : beat.label}</button>}
    </li>)}</ol>
    <section className="static-end"><p>{BEATS.at(-1).line}</p><Ending/></section>
    {open && <SignPanel id={open} onClose={() => setOpen(null)}/>}
  </main>;
}

const TAKE_OVER = ['wheel', 'touchmove', 'keydown'], SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

export default function DriveStory() {
  const [staticOnly] = useState(() => prefersStaticVisuals({ reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches, saveData: !!navigator.connection?.saveData, search: window.location.search }));
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  // gate (start screen) → intro (the car merges onto the Gardiner on a timer) → drive (scroll takes over).
  const [phase, setPhase] = useState(() => (!staticOnly && window.scrollY < 40 ? 'gate' : 'drive'));
  const [soundOn, setSoundOn] = useState(false);
  const [view, setView] = useState({ p: 0, narration: narrationState(0), endingOn: false, scan: false });
  const [panel, setPanel] = useState(null), [autoOn, setAutoOn] = useState(false);
  const progress = useRef(0), velocity = useRef(0), scan = useRef(0), scanChoice = useRef(null);
  const markerRef = useRef(null), endingRef = useRef(null), carspot = useRef(null);
  const intro = useRef(phase === 'gate' ? 0 : 1), introClock = useRef(null), readyRef = useRef(false);
  const auto = useRef(null), honks = useRef([]), geese = useRef(false); // auto: { time, y } while it is scrolling
  readyRef.current = ready;
  const canDrive = useRef(false); canDrive.current = phase === 'drive' && !panel;
  const showStatic = staticOnly || failed, driving = phase === 'drive';

  // The page can't scroll until the car has merged and is waiting in its lane.
  useEffect(() => {
    document.documentElement.classList.toggle('gate-open', !driving && !showStatic);
    return () => document.documentElement.classList.remove('gate-open');
  }, [driving, showStatic]);

  useEffect(() => {
    if (showStatic) return;
    if (ready) return;
    const timer = setTimeout(() => setFailed(true), 25000);
    return () => clearTimeout(timer);
  }, [showStatic, ready]);

  // The loading screen stays until the car is really on screen.
  useEffect(() => { if (showStatic) hideLoaderWhenDrawn(); else if (ready) hideLoader(); }, [showStatic, ready]);

  // If the 3D fails after starting, the still page takes over, and it has no sound.
  useEffect(() => { if (showStatic) audio.stop(); }, [showStatic]);

  // One loop: ease toward the scroll position, then derive everything from the eased value.
  useEffect(() => {
    if (showStatic) return;
    measureScroll();
    window.addEventListener('resize', keepPlace);
    const takeOver = event => { if (event.key === ' ' && event.target.closest?.('button, a')) return; if (event.type !== 'keydown' || SCROLL_KEYS.has(event.key)) pauseAuto(); };
    TAKE_OVER.forEach(name => window.addEventListener(name, takeOver, { passive: true }));
    const observer = new ResizeObserver(measureScroll); observer.observe(document.body);
    progress.current = scrollProgress();
    let frame, last = performance.now(), lastKey = '', line = '', written = 0;
    const tick = now => {
      frame = requestAnimationFrame(tick);
      if (window.__drive?.paused) { last = now; return; }
      const dt = Math.min(.25, (now - last) / 1000); last = now;
      // The intro clock only runs once the car is on screen, so a slow load doesn't skip the merge.
      if (introClock.current != null && intro.current < 1 && readyRef.current) {
        introClock.current += dt;
        intro.current = Math.min(1, introClock.current / INTRO_SECONDS);
        if (intro.current >= 1) setPhase('drive');
      }
      // A critically damped spring toward the scroll position: each wheel notch eases in and out instead
      // of kicking the car to a new speed, and it settles without overshooting (the car never rolls back).
      let goal = scrollProgress();
      if (auto.current && scrollMax > 0) {
        // The page not being where auto scroll left it means someone moved it (a scrollbar, a find, a screen
        // reader). A resize moves it too, but keeps the same point of the drive.
        const a = auto.current, moved = a.y !== null && a.max === scrollMax && Math.abs(window.scrollY - a.y) > 3;
        if (moved) pauseAuto();
        else { a.time += dt; goal = autoProgress(a.time); a.y = goal * scrollMax; a.max = scrollMax; window.scrollTo(0, a.y); if (a.time >= AUTO_SECONDS) pauseAuto(); }
      }
      place01 = goal;
      // If the page is already scrolled behind the start screen (e.g. restored scroll), skip the intro.
      if (introClock.current == null && intro.current < 1 && goal > .005) { intro.current = 1; setPhase('drive'); }
      const w = 5.5, x0 = progress.current - goal, v0 = velocity.current, decay = Math.exp(-w * dt), x1 = (x0 + (v0 + w * x0) * dt) * decay;
      velocity.current = (v0 - w * (v0 + w * x0) * dt) * decay;
      if (x1 * x0 < 0 || (Math.abs(x1) < 1e-6 && Math.abs(velocity.current) < 1e-5)) { progress.current = goal; velocity.current = 0; }
      else progress.current = goal + x1;
      const p = progress.current;
      // The LiDAR view comes on by itself at the Formula Racing exit; the button overrides it. Turned on by hand, it stays on.
      const byRoad = lidarAt(p) > .5 ? 1 : 0;
      if (scanChoice.current && !scanChoice.current.on && scanChoice.current.auto !== byRoad) scanChoice.current = null;
      const wanted = scanChoice.current ? scanChoice.current.on : byRoad, move = dt / 1.25;
      scan.current += Math.max(-move, Math.min(move, wanted - scan.current));
      if (markerRef.current) markerRef.current.style.transform = `translate(-50%, ${p * markerRef.current.parentElement.clientHeight}px)`;
      const ending = smooth(.965, .995, p);
      if (endingRef.current) { endingRef.current.style.opacity = ending; endingRef.current.style.visibility = ending > .01 ? 'visible' : 'hidden'; endingRef.current.style.transform = `translateY(${(1 - ending) * 16}px)`; }
      // React only re-renders when something discrete changes: a letter, a fade step, a passed stop.
      const n = narrationState(p);
      // Writing runs on a clock, not on scroll, so stopping anywhere still leaves a whole sentence.
      if (n?.beat.id !== line || !n?.shown) { line = n?.beat.id; written = 0; }
      if (n?.shown) { written = n.beat.id === 'hero' ? n.shown : Math.min(n.shown, written + dt * 78); n.shown = Math.ceil(written); }
      const passed = BEATS.filter(b => p >= b.start).length, dark = scan.current > .55;
      const key = `${n?.beat.id}|${n?.shown}|${n?.opacity.toFixed(2)}|${passed}|${ending > .6}|${dark}|${wanted}`;
      if (key !== lastKey) { lastKey = key; setView({ p, narration: n, endingOn: ending > .6, dark, scan: !!wanted }); }
    };
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', keepPlace); TAKE_OVER.forEach(name => window.removeEventListener(name, takeOver)); observer.disconnect(); };
  }, [showStatic]);

  // The scene reports where the car is; lay a real button over it.
  const place = useCallback(rects => {
    const el = carspot.current, r = rects.car; if (!el || !r) return;
    el.style.transform = `translate(${r.x}px, ${r.y}px)`; el.style.width = `${r.width}px`; el.style.height = `${r.height}px`;
  }, []);

  useEffect(() => {
    const visibility = () => { if (document.hidden) audio.suspend(); else audio.wake(); };
    const keys = event => { if (!canDrive.current || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return; if (event.key === 'h' || event.key === 'H') honk(); if (event.key === 'l' || event.key === 'L') toggleScan(); };
    document.addEventListener('visibilitychange', visibility); window.addEventListener('keydown', keys);
    return () => { document.removeEventListener('visibilitychange', visibility); window.removeEventListener('keydown', keys); audio.stop(); };
  }, []);

  // Honk three times in a row and something honks back (world/geese.js).
  function honk() {
    audio.horn(); const now = performance.now(); honks.current = [...honks.current.filter(t => now - t < 5000), now];
    if (honks.current.length >= 3) { honks.current = []; geese.current = true; }
  }
  // Auto scroll runs until someone scrolls, jumps or opens a sign. Only the button starts it again.
  function pauseAuto() { if (auto.current) { auto.current = null; setAutoOn(false); } }
  function toggleAuto() {
    if (auto.current) { pauseAuto(); return; }
    cancelAnimationFrame(jump); measureScroll();
    // From the very end, start over: cut back to the start instead of reversing the whole way.
    if (progress.current > .985) { window.scrollTo(0, 0); progress.current = 0; velocity.current = 0; }
    auto.current = { time: autoTime(progress.current), y: null, max: 0 }; setAutoOn(true);
  }
  // An open sign is a step in the browser's history, so Back closes it instead of leaving the site.
  function openPanel(id) { pauseAuto(); setPanel(id); try { window.history.pushState({ sign: id }, ''); } catch { /* not allowed in some embeds */ } }
  function closePanel() { setPanel(null); try { if (window.history.state?.sign) window.history.back(); } catch { /* as above */ } }
  useEffect(() => { const back = () => setPanel(null); window.addEventListener('popstate', back); return () => window.removeEventListener('popstate', back); }, []);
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
    <button className={`auto-button ${autoOn ? 'is-on' : ''}`} onClick={toggleAuto} aria-label={autoOn ? 'Pause auto scroll' : 'Auto scroll'}><AutoIcon on={autoOn}/><span>Auto scroll</span></button>
    <button className={`scan-button ${view.scan ? 'is-on' : ''}`} onClick={toggleScan} aria-pressed={view.scan}>LiDAR<span> view</span></button>
    <button className="sound-button" onClick={toggleSound} aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}><SoundIcon on={soundOn}/></button>
  </>;
  return <div className={`drive-page phase-${phase} ${view.dark ? 'is-scanning' : ''} ${view.endingOn ? 'is-ending' : ''}`}>
    <a className="skip-link" href="/portfolio/">Skip the drive and read the full portfolio</a>
    <div className="drive-stage">
      <Suspense fallback={null}><DriveScene progress={progress} intro={intro} lidar={scan} geese={geese} onReady={() => setReady(true)} onError={() => setFailed(true)} onFrame={place}/></Suspense>
    </div>
    {driving && <button ref={carspot} className="carspot" onClick={honk} aria-label="Honk the horn" title="Honk"/>}
    <Header controls={controls}/>
    {driving && <Captions state={view.narration} onOpen={openPanel} onAuto={toggleAuto}/>}
    {driving && <Route progress={view.p} markerRef={markerRef} onJump={pauseAuto}/>}
    <Ending live active={view.endingOn} elRef={endingRef}/>
    {!driving && <Gate onStart={start} leaving={phase === 'intro'} ready={ready}/>}
    {panel && <SignPanel key={panel} id={panel} onClose={closePanel}/>}
    <main className="scroll-track" style={{ height: `${SCROLL_LENGTH_VH}vh` }}>
      {driving && <h1 className="sr-only">Cary Li</h1>}
      <ol className="sr-only">{BEATS.map(beat => <li key={beat.id}>{beat.line} {beat.sign && SIGNS[beat.sign].label}</li>)}</ol>
    </main>
  </div>;
}
