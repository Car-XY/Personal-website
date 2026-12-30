import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { addCarDetails, disposeSceneResources } from './car-details.js';
import { createCarLights } from './car-lights.js';
import { createHighway } from './world/highway.js';
import { createSky, MORNING, EVENING } from './world/sky.js';
import { createImagePass, createDetections } from './world/lidar.js';
import { bendOffset, setBendOrigin } from './world/bend.js';
import { loadSignFonts } from './signs.js';
import { carPoseAt, cameraAt, signalAt, timeOfDayAt, skylineAt, CONES, TYRES } from './drive-story.js';
import { audio } from './audio.js';

const WHEEL_PARTS = /Tyre|^o Wheel|WheelCentre|Bolt|BrakeDisc/i;

const SHELL = /Body_Plane|Doors|Roof|Mirrors|Wheel|Tyre|Glass|Windscreen|CarbonFront|CarbonBack/i;

// Re-pivot each rotating wheel part around its own centre so it can spin in place.
export function prepareWheels(car) {
  const parts = [];
  car.updateMatrixWorld(true);
  car.traverse(mesh => {
    if (!mesh.isMesh || !WHEEL_PARTS.test(mesh.name)) return;
    mesh.geometry = mesh.geometry.clone();
    mesh.geometry.computeBoundingBox();
    const c = mesh.geometry.boundingBox.getCenter(new THREE.Vector3());
    mesh.updateMatrix();
    const pivot = c.clone().applyMatrix4(mesh.matrix);
    mesh.geometry.translate(-c.x, -c.y, -c.z);
    mesh.position.copy(pivot);
    parts.push({ mesh, base: mesh.quaternion.clone() });
  });
  return parts;
}

function styleCar(car, originalTextures) {
  const swaps = new Map();
  const paint = mat => {
    if (!swaps.has(mat)) swaps.set(mat, new THREE.MeshPhysicalMaterial({ name: mat.name, color: '#0d2a55', metalness: .55, roughness: .34, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.15 }));
    return swaps.get(mat);
  };
  car.traverse(mesh => {
    if (!mesh.isMesh) return;
    // Only the outer shell casts a shadow. The grilles and engine parts are most of the model and sit inside it.
    mesh.castShadow = SHELL.test(mesh.name); mesh.receiveShadow = true;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    list.forEach(mat => {
      Object.values(mat).forEach(value => { if (value?.isTexture) originalTextures.add(value); });
      if (/WindscreenGlass|GlassFront|GlassBack/i.test(mat.name)) { mat.color.set('#172a31'); mat.transparent = true; mat.opacity = .84; mat.roughness = .1; mat.metalness = .7; }
    });
    const next = list.map(mat => (/BodyMaterial|RoofCanvas/i.test(mat.name) ? paint(mat) : mat));
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  });
  swaps.forEach((_, old) => old.dispose());
}

// Soft darkness under the car, where the sun's shadow map is too coarse to ground the tyres.
function contactShadow() {
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 256; const ctx = canvas.getContext('2d');
  ctx.filter = 'blur(13px)'; ctx.fillStyle = '#000'; ctx.fillRect(26, 30, 76, 196);
  if (ctx.filter === undefined) { const g = ctx.createRadialGradient(64, 128, 10, 64, 128, 120); g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent'); ctx.clearRect(0, 0, 128, 256); ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 256); }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 5.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, opacity: .72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10 }));
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = .02; return mesh;
}

/**
 * Draws the drive. Reads its state from refs every frame, so React never re-renders for motion:
 * `progress` (scroll 0–1), `intro` (0–1), `lidar` (0–1, how much of the LiDAR view to show).
 * `onFrame` receives where the car is on screen.
 */
export default function DriveScene({ progress, intro, lidar, geese, onReady, onError, onFrame }) {
  const host = useRef(null);
  const callbacks = useRef({});
  callbacks.current = { onReady, onError, onFrame };

  useEffect(() => {
    const container = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); }
    catch { callbacks.current.onError?.(); return; }
    const mobile = window.matchMedia('(max-width: 700px), (pointer: coarse)').matches;
    let ratio = Math.min(window.devicePixelRatio, mobile ? 1.4 : 1.6);
    renderer.setPixelRatio(ratio);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    const contextLost = event => { event.preventDefault(); callbacks.current.onError?.(); };
    renderer.domElement.addEventListener('webglcontextlost', contextLost);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(MORNING.fog, 90, 760);
    const camera = new THREE.PerspectiveCamera(36, 1, .5, 1500);
    const sky = createSky(renderer, { small: mobile }); scene.add(sky.mesh);
    scene.environment = sky.environment; scene.environmentIntensity = .85;
    const sun = new THREE.DirectionalLight(MORNING.sun, MORNING.light);
    sun.castShadow = true; sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 34, bottom: -26, near: 1, far: 190 });
    sun.shadow.bias = -.0005; sun.shadow.normalBias = .04;
    scene.add(sun, sun.target);
    const pass = createImagePass(renderer);

    let highway, detections, disposed = false, frame, car, rig, lights, wheels = [], announced = false, elapsed = 0, lastDistance = null, spin = 0;
    let speed = 0, decel = 0, brakeHold = 0, roll = 0, pitch = 0, view = null, portrait = false;
    const originalTextures = new Set();
    const draco = new DRACOLoader(); draco.setDecoderPath('/draco/');

    loadSignFonts().then(() => {
      if (disposed) return;
      highway = createHighway(renderer, { mobile });
      highway.layout({ portrait });
      scene.add(highway.world, highway.skyline);
      detections = createDetections(pass, [...CONES.map(c => ({ ...c })), ...TYRES.map(d => ({ ...d, side: 'no' }))]);
    });

    const loader = new GLTFLoader(); loader.setDRACOLoader(draco);
    loader.load('/models/car-xy.glb', gltf => {
      if (disposed) { disposeSceneResources(gltf.scene); return; }
      car = gltf.scene;
      const bounds = new THREE.Box3().setFromObject(car), size = bounds.getSize(new THREE.Vector3());
      car.scale.setScalar(4.55 / Math.max(size.x, size.z));
      const next = new THREE.Box3().setFromObject(car), center = next.getCenter(new THREE.Vector3());
      car.position.set(-center.x, -next.min.y + .005, -center.z);
      styleCar(car, originalTextures);
      addCarDetails(car);
      lights = createCarLights(car);
      wheels = prepareWheels(car);
      // The model's nose points along +z; turn it to face down the road (−z).
      const facing = new THREE.Group(); facing.rotation.y = Math.PI; facing.add(car);
      rig = new THREE.Group(); rig.userData.body = facing; rig.add(facing, contactShadow());
      scene.add(rig);
    }, undefined, () => { if (!disposed) callbacks.current.onError?.(); });

    const resize = () => {
      const { width, height } = container.getBoundingClientRect(); if (!width || !height) return;
      renderer.setPixelRatio(ratio); renderer.setSize(width, height, false); pass.setSize(width, height, ratio);
      portrait = width / height < .85;
      camera.aspect = width / height;
      // A squarer window keeps the width of the view, so signs beside the road still fit. On a phone held
      // sideways the picture moves down a little, clear of the header.
      camera.fov = portrait ? 48 : 2 * Math.atan(Math.tan(Math.PI / 10) * Math.max(1, 1.62 / camera.aspect)) * 180 / Math.PI;
      if (!portrait && height < 500) camera.setViewOffset(width, height, 0, -30, width, height); else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      highway?.layout({ portrait });
      if (announced) draw(0); // resizing clears the canvas, so redraw before the browser paints
    };
    const observer = new ResizeObserver(resize); observer.observe(container); resize();

    const target = new THREE.Vector3(), axis = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), corner = new THREE.Vector3();
    const fogA = new THREE.Color(MORNING.fog), fogB = new THREE.Color(EVENING.fog), sunA = new THREE.Color(MORNING.sun), sunB = new THREE.Color(EVENING.sun), sunDir = new THREE.Vector3();

    // Where the car sits on screen, in CSS pixels, so the page can lay a real (invisible) button over it.
    function carRect() {
      const { clientWidth: w, clientHeight: h } = container; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const cx of [-1, 1]) for (const cy of [.1, 1.2]) for (const cz of [-2.2, 2.2]) {
        corner.set(cx, cy, cz).applyMatrix4(rig.matrixWorld).project(camera);
        const x = (corner.x + 1) / 2 * w, y = (1 - corner.y) / 2 * h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
    }

    // How far left (−1) or right (1) of the camera a vehicle is.
    const right = new THREE.Vector3();
    function sideOf(v) {
      right.setFromMatrixColumn(camera.matrixWorld, 0); corner.set(v.group.position.x, 1, v.group.position.z + v.centre).sub(camera.position);
      return THREE.MathUtils.clamp(corner.dot(right) / Math.max(5, corner.length()), -1, 1) * .8;
    }

    function draw(dt) {
      elapsed += dt;
      const p = progress.current, t = intro?.current ?? 1, pose = carPoseAt(p, t), amount = lidar?.current ?? 0, evening = timeOfDayAt(p);
      view = cameraAt(p, { portrait, intro: t, aspect: camera.aspect });
      setBendOrigin(pose.z);
      // Auto scroll starting over cuts from the end back to the start. That is a cut, not a drive at great speed.
      let moved = lastDistance === null ? 0 : pose.distance - lastDistance; lastDistance = pose.distance;
      if (moved < -1000) moved = speed = decel = 0;
      const now = dt > 0 ? Math.abs(moved) / dt : 0, before = speed;
      speed += (now - speed) * (1 - Math.exp(-dt * 10));
      decel += ((before - speed) / Math.max(dt, 1e-3) - decel) * (1 - Math.exp(-dt * 9));
      // Brake lights: on while slowing down, and held while stopped in the lane, like waiting in traffic.
      const waiting = t >= 1 && p < .93 && speed < .4;
      if ((decel > 5 && speed > .3) || waiting) brakeHold = .3; else brakeHold -= dt;
      let blink = false;
      if (rig) {
        const settle = 1 - Math.exp(-dt * 6);
        // The body leans out of lane changes, squats under power and dips under braking.
        const steer = -pose.yaw * Math.min(1, speed / 18);
        roll += (THREE.MathUtils.clamp(steer * .16, -.03, .03) - roll) * settle;
        pitch += (THREE.MathUtils.clamp(decel * .0007, -.012, .014) - pitch) * settle;
        rig.position.set(pose.x, 0, pose.z); rig.rotation.y = pose.yaw;
        const body = rig.userData.body, buzz = Math.min(1, speed / 25);
        body.rotation.z = roll; body.rotation.x = -pitch;
        body.position.y = (Math.sin(elapsed * 17) + Math.sin(elapsed * 27.3) * .6) * .0022 * buzz;
        spin += moved / .34;
        wheels.forEach(({ mesh, base }) => { q.setFromAxisAngle(axis, spin); mesh.quaternion.copy(base).multiply(q); });
        blink = lights.update({ time: elapsed, dt, camera, signal: signalAt(p, t), braking: brakeHold > 0, flash: audio.flash }).blink;
      }
      camera.position.set(...view.position); camera.lookAt(target.set(...view.target)); camera.updateMatrixWorld();
      sky.mesh.position.copy(camera.position); sky.setTime(evening);
      scene.fog.color.copy(fogA).lerp(fogB, evening);
      sun.color.copy(sunA).lerp(sunB, evening); sun.intensity = THREE.MathUtils.lerp(MORNING.light, EVENING.light, evening);
      sunDir.copy(MORNING.dir).lerp(EVENING.dir, evening).normalize();
      // Snap the shadow camera to whole texels so shadow edges don't crawl as the car moves.
      const ahead = THREE.MathUtils.lerp(0, 16, THREE.MathUtils.smoothstep(t, .3, 1)), snap = 60 / sun.shadow.mapSize.x * 2, sx = Math.round(pose.x / snap) * snap, sz = Math.round((pose.z - ahead) / snap) * snap;
      sun.target.position.set(sx, 0, sz); sun.position.set(sx, 0, sz).addScaledVector(sunDir, 95); sun.target.updateMatrixWorld();
      if (geese?.current) { geese.current = false; highway?.geese.fly(); }
      highway?.update({ camera, carZ: pose.z, time: elapsed, dt, merging: t > 0 && t < 1, chasing: t >= 1, evening, approach: skylineAt(p), haze: scene.fog.color });
      const flock = highway?.geese.update({ dt, carZ: pose.z, time: elapsed });
      if (flock?.calls) audio.goose(flock.calls, THREE.MathUtils.clamp((flock.x - camera.position.x) / 40, -.8, .8), flock.level);
      detections?.update({ carZ: pose.z, amount, offset: bendOffset, camera });
      pass.render(scene, camera, { car: corner.set(pose.x, 0, pose.z).clone(), amount });
      // Sound is driven by the same numbers as the picture, in the same frame.
      audio.frame({ dt, speed, velocity: dt > 0 ? speed * Math.sign(moved || 1) : 0, x: pose.x, listener: -camera.position.z, blink, scan: amount, traffic: highway ? highway.traffic.passing.map(v => ({ d: -v.group.position.z - v.centre, length: v.length, speed: v.speed, pan: sideOf(v) })) : [] });
      if (highway && rig) callbacks.current.onFrame?.({ car: carRect() });
      if (car && highway && !announced) { announced = true; container.dataset.ready = 'true'; callbacks.current.onReady?.(); }
    }

    // If a slower computer can't keep up, trade resolution for smoothness (one step at a time).
    let last = null, slow = 0, frames = 0;
    function render(now) {
      frame = requestAnimationFrame(render);
      if (document.hidden) { last = null; return; }
      const raw = last === null ? 1 / 60 : (now - last) / 1000; last = now;
      if (announced && ++frames > 90 && raw < .2) { slow += (raw - slow) * .04; if (slow > .027 && ratio > .8) { ratio = Math.max(.8, ratio * .82); slow = 0; frames = 0; resize(); } }
      if (!debug?.paused) draw(Math.min(raw, .25));
    }
    // ?debug exposes the scene, and `step` draws one exact frame, for tests.
    const debug = /[?&]debug\b/.test(window.location.search) ? (window.__drive = { scene, camera, renderer, THREE, audio, progress, intro, lidar, step: draw, get state() { return { speed, decel, roll, pitch, braking: brakeHold > 0, ratio, view, x: rig?.position.x, z: rig?.position.z, yaw: rig?.rotation.y, highway }; } }) : null;
    frame = requestAnimationFrame(render);

    return () => {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', contextLost);
      draco.dispose(); highway?.dispose(); disposeSceneResources(scene, originalTextures); disposeSceneResources(pass.overlay);
      sky.dispose(); pass.dispose(); renderer.dispose(); renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} className="drive-canvas" aria-hidden="true" />;
}
