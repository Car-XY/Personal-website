// Everything you hear on the drive. One rule keeps sound and picture together: the scene calls `frame`
// once per drawn frame with the numbers it just drew (speed, position, whether an indicator bulb is lit),
// and every level is worked out from those. Nothing runs on its own timer except the horn recording.
import { PASSED } from './drive-story.js';

export const IDLE_GAIN = .06, MAX_GAIN = .32, IDLE_RATE = .7, MAX_RATE = 1.32;
const RISE = .1, FALL = .7; // seconds: revs up quickly, settles more slowly
const HORN_VOLUME = .5;
const RUMBLE_AT = [6.24, 6.66], RUMBLE_PITCH = .42, TYRE = .8; // matches the grooves in world/terrain.js

export const clamp01 = v => Math.max(0, Math.min(1, v));
// Car speed in m/s → throttle 0–1. A gentle scroll lands around a third, a fast fling near full.
export function throttleFor(speed) { return 1 - Math.exp(-Math.max(0, speed || 0) / 45); }
// Wind and tyres: silent when stopped, then rising with speed.
export function airFor(speed) { return clamp01(Math.max(0, speed || 0) / 60) ** 1.4 * .16; }

// The rush of air as signs, bridges and other cars go by. Each object's part depends only on how far the
// listener (the camera) is from it, so it always peaks exactly as the object passes.
export function passingAir({ listener, speed, traffic = [] }) {
  let level = 0, pan = 0;
  const add = (gap, reach, strength, side) => { const v = strength * Math.exp(-((gap / reach) ** 2)); level += v; pan += v * side; };
  const moving = clamp01((speed - 1) / 24);
  if (moving > 0) for (const o of PASSED) { const gap = o.d - listener; if (Math.abs(gap) < 60) add(gap, o.size + speed * .06, o.strength * moving, o.pan); }
  for (const v of traffic) { const gap = Math.max(0, Math.abs(v.d - listener) - v.length / 2); if (gap < 60) add(gap, 9, v.length > 10 ? .85 : .5, -.65); }
  return { level: Math.min(1, level), pan: level > 0 ? pan / level : 0 };
}
// Tyres on the rumble strip: on only while a tyre is over the grooves and the car is rolling.
export function rumbleFor({ x, speed }) {
  const over = [x - TYRE, x + TYRE].some(tyre => tyre > RUMBLE_AT[0] - .12 && tyre < RUMBLE_AT[1] + .12);
  return over ? clamp01(speed / 5) : 0;
}

export class DriveAudio {
  constructor() {
    this.muted = false; this.active = false; this.throttle = 0; this.isHonking = false;
    this.generation = 0; this.hornToken = 0; this.blink = false; this.scan = 0; this.levels = { air: 0, pass: 0, pan: 0, rumble: 0, sweep: 0 };
    this.engine = this.clip('/audio/engine-cruise.wav'); this.engine.loop = true;
    this.hornSample = this.clip('/audio/car-horn.mp3');
  }
  clip(src) { const clip = new Audio(src); clip.preload = 'none'; return clip; }
  get clips() { return [this.engine, this.hornSample]; }

  gain() { return this.active && !this.muted ? IDLE_GAIN + (MAX_GAIN - IDLE_GAIN) * this.throttle : 0; }
  rate() { return IDLE_RATE + (MAX_RATE - IDLE_RATE) * this.throttle; }

  // Fetch the recording ahead of time, so the engine answers the moment "Start the drive" is pressed.
  preload() {
    this.bytes ??= fetch('/audio/engine-cruise.wav').then(response => { if (!response.ok) throw new Error('Recording unavailable'); return response.arrayBuffer(); }).catch(() => { this.bytes = null; return null; });
    return this.bytes;
  }
  async prepareEngine() {
    const Context = window.AudioContext || window.webkitAudioContext; if (!Context) return null;
    this.ctx ??= new Context(); this.ctx.resume().catch(() => {});
    if (!this.engineGain) { this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0; this.engineGain.connect(this.ctx.destination); }
    this.buildRoad();
    this.engineBufferPromise ??= this.preload().then(bytes => { if (!bytes) throw new Error('Recording unavailable'); return this.ctx.decodeAudioData(bytes.slice(0)); }).catch(() => { this.engineBufferPromise = null; return null; });
    return this.engineBufferPromise;
  }
  async playEngine() {
    const generation = this.generation, buffer = await this.prepareEngine().catch(() => null);
    if (!this.active || generation !== this.generation || document.hidden) return;
    if (!buffer) { this.apply(true); if (this.engine.paused !== false) this.play(this.engine, this.engine.volume, false); return; }
    if (!this.engineSource) {
      const source = this.ctx.createBufferSource(); source.buffer = buffer; source.loop = true;
      source.playbackRate.value = this.rate(); source.connect(this.engineGain); this.engineSource = source; source.start();
    }
    this.apply(true);
  }
  play(clip, volume, restart = true, onError = () => {}) {
    clip.muted = this.muted; clip.volume = volume;
    try { if (restart) clip.currentTime = 0; Promise.resolve(clip.play()).catch(onError); } catch { onError(); }
  }

  // The road sounds are shaped noise, made here rather than recorded, so they can follow the car exactly.
  buildRoad() {
    const { ctx } = this; if (this.road || !ctx.createBiquadFilter || !ctx.createBuffer) return;
    const seconds = 2, noise = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), data = noise.getChannelData(0);
    for (let i = 0, last = 0; i < data.length; i++) { last = last * .82 + (Math.random() * 2 - 1) * .5; data[i] = last; }
    for (let i = 0, n = ctx.sampleRate * .05 | 0; i < n; i++) data[i] = data[i] * i / n + data[data.length - n + i] * (1 - i / n) * .9; // hide the loop point
    const out = ctx.createGain(); out.gain.value = this.muted ? 0 : 1; out.connect(ctx.destination);
    const layer = (type, frequency, q) => {
      const source = ctx.createBufferSource(); source.buffer = noise; source.loop = true;
      const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = frequency; filter.Q.value = q;
      const gain = ctx.createGain(); gain.gain.value = 0; source.connect(filter); filter.connect(gain); source.start(0, Math.random()); return { filter, gain };
    };
    const air = layer('lowpass', 420, .3), pass = layer('bandpass', 520, .5), sweep = layer('bandpass', 1400, 5);
    air.gain.connect(out); sweep.gain.connect(out);
    const pan = ctx.createStereoPanner?.(); if (pan) { pass.gain.connect(pan); pan.connect(out); } else pass.gain.connect(out);
    const buzz = ctx.createOscillator(); buzz.type = 'sawtooth'; buzz.frequency.value = 40;
    const dull = ctx.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 260;
    const rumble = ctx.createGain(); rumble.gain.value = 0; buzz.connect(dull); dull.connect(rumble); rumble.connect(out); buzz.start();
    this.road = { out, air, pass, pan, sweep, buzz, rumble };
  }
  // The indicator relay: a short knock when the bulb lights and a lower one when it goes out.
  tick(on) {
    if (!this.road || this.muted || !this.active) return;
    const { ctx } = this, now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'square'; osc.frequency.setValueAtTime(on ? 1900 : 1350, now); osc.frequency.exponentialRampToValueAtTime(on ? 620 : 430, now + .012);
    gain.gain.setValueAtTime(.05, now); gain.gain.exponentialRampToValueAtTime(.0004, now + .03);
    osc.connect(gain); gain.connect(this.road.out); osc.start(now); osc.stop(now + .04);
  }

  /** Called by the scene once per drawn frame. */
  frame({ dt, speed, x = 0, listener = 0, blink = false, scan = 0, traffic = [] }) {
    this.drive(speed, dt);
    if (blink !== this.blink) { this.blink = blink; this.tick(blink); }
    const passing = passingAir({ listener, speed, traffic }), wave = dt > 0 ? Math.abs(scan - this.scan) / dt : 0; this.scan = scan;
    this.levels = { air: airFor(speed), pass: passing.level * .42, pan: passing.pan, rumble: rumbleFor({ x, speed }) * .2, sweep: clamp01(wave / 1.2) * .22 };
    if (!this.road || !this.active) return;
    const { road, levels } = this, now = this.ctx.currentTime, set = (param, value, tau = .03) => param.setTargetAtTime(value, now, tau);
    set(road.air.gain.gain, levels.air, .08); set(road.air.filter.frequency, 260 + speed * 9);
    set(road.pass.gain.gain, levels.pass, .02); set(road.pass.filter.frequency, 380 + levels.pass * 900); if (road.pan) set(road.pan.pan, levels.pan);
    set(road.rumble.gain, levels.rumble, .015); set(road.buzz.frequency, Math.min(160, Math.max(18, speed / RUMBLE_PITCH)), .02);
    set(road.sweep.gain.gain, levels.sweep, .04); set(road.sweep.filter.frequency, 500 + scan * 2600);
  }
  drive(speed, dt) {
    const target = throttleFor(speed), tau = target > this.throttle ? RISE : FALL;
    this.throttle += (target - this.throttle) * (1 - Math.exp(-Math.max(0, dt) / tau));
    this.apply();
  }
  apply(force = false) {
    const gain = this.gain(), rate = this.rate();
    // Only touch the audio graph when something audible changed.
    if (!force && Math.abs(gain - this.appliedGain) < .002 && Math.abs(rate - this.appliedRate) < .004) return;
    this.appliedGain = gain; this.appliedRate = rate;
    this.engine.muted = this.muted; this.engine.volume = gain;
    try { this.engine.preservesPitch = false; this.engine.playbackRate = rate; } catch { /* fixed pitch fallback */ }
    if (this.engineGain) {
      const now = this.ctx.currentTime;
      this.engineGain.gain.setTargetAtTime(this.engineSource ? gain : 0, now, .04);
      this.engineSource?.playbackRate.setTargetAtTime(rate, now, .04);
    }
  }

  // "Start the drive": the engine settles into its idle hum, and the car takes it from there.
  start() { this.stop(); this.active = true; this.throttle = 0; this.playEngine(); }
  clearHorn() { this.hornCleanup?.(); this.hornCleanup = null; this.hornSample.pause(); this.hornToken++; this.isHonking = false; }
  // While the horn sounds, `isHonking` is true and the scene holds the headlamps at full beam.
  horn() {
    if (this.muted) return;
    this.clearHorn(); this.isHonking = true;
    const token = this.hornToken, voice = this.clip('/audio/car-horn.mp3'); this.hornSample = voice;
    const finish = () => { if (token !== this.hornToken || !this.isHonking) return; this.clearHorn(); };
    let timer;
    const safety = () => { clearTimeout(timer); const s = Number.isFinite(voice.duration) && voice.duration > 0 ? voice.duration : 2; timer = setTimeout(finish, Math.min(15000, s * 1000 + 500)); };
    voice.addEventListener('ended', finish); voice.addEventListener('error', finish); voice.addEventListener('loadedmetadata', safety); safety();
    this.hornCleanup = () => { clearTimeout(timer); voice.removeEventListener('ended', finish); voice.removeEventListener('error', finish); voice.removeEventListener('loadedmetadata', safety); };
    this.play(voice, HORN_VOLUME, true, finish);
  }
  // Tab hidden: silence everything without forgetting where the engine was.
  suspend() { this.ctx?.suspend?.().catch?.(() => {}); this.engine.pause(); this.clearHorn(); }
  wake() { if (!this.active) return; this.ctx?.resume().catch(() => {}); this.playEngine(); }
  hush() {
    if (!this.road) return; const now = this.ctx.currentTime, { air, pass, sweep, rumble } = this.road;
    [air.gain, pass.gain, sweep.gain, rumble].forEach(node => node.gain.setTargetAtTime(0, now, .03));
  }
  stop() {
    this.active = false; this.generation++; this.clearHorn(); this.clips.forEach(clip => clip.pause()); this.hush();
    if (this.engineSource) { this.engineSource.stop(); this.engineSource.disconnect(); this.engineSource = null; }
    this.apply(true);
  }
  setMuted(muted) {
    this.muted = muted; this.clips.forEach(clip => { clip.muted = muted; }); if (muted) this.clearHorn();
    this.road?.out.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, .02); this.apply(true); return muted;
  }
  toggleMute() { return this.setMuted(!this.muted); }
}
export const audio = new DriveAudio();
