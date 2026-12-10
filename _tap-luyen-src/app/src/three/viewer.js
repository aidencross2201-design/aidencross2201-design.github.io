// One WebGL viewer shared by the training player and the exercise library: the coach shows each exercise.
import { WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, Mesh, PlaneGeometry, ShadowMaterial, PCFShadowMap, PMREMGenerator, CanvasTexture, SRGBColorSpace, NeutralToneMapping, Vector3 } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadCoach } from './coach.js';
import { buildProps } from './props.js';
import { MOVES, IDLE, poseOf } from './moves.js';

const BACK = ['Lưng', 'Mông', 'Đùi sau', 'Bắp chân', 'Lưng dưới', 'Tay sau'];

function gradientTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 384;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(256, 170, 40, 256, 200, 380);
  grd.addColorStop(0, '#F7DEC1'); grd.addColorStop(0.6, '#EFC9A0'); grd.addColorStop(1, '#DDAE82');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 384);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  return t;
}

export function animationFor(exId) { return MOVES[exId] ? exId : null; }

// opts.url: where coach.glb is (default: next to the page); opts.canvas: draw into this canvas
export async function createViewer(opts = {}) {
  const canvas = opts.canvas || document.createElement('canvas');
  canvas.className = canvas.className || 'viewer-canvas';
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!opts.keepBuffer, powerPreference: 'low-power' });
  renderer.setPixelRatio(opts.pixelRatio || Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  const scene = new Scene();
  scene.background = gradientTexture();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const cam = new PerspectiveCamera(30, 4 / 3, 10, 4000);
  scene.add(new HemisphereLight('#fff1e2', '#b98a66', 0.7));
  const sun = new DirectionalLight('#fff4e8', 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 10, far: 1200 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  const fill = new DirectionalLight('#ffd9b8', 0.9);
  scene.add(fill, fill.target);
  const floor = new Mesh(new PlaneGeometry(5000, 5000), new ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.9; floor.receiveShadow = true; scene.add(floor);

  const coach = await loadCoach(opts.url || new URL('coach.glb', document.baseURI).href);
  scene.add(coach.root);
  const props = buildProps(scene);

  let move = IDLE, yaw = 0, spin = 0, running = false, t0 = 0, raf = 0, speed = 1, dragging = null;

  function setExercise(exId, muscles = {}) {
    const anim = animationFor(exId);
    move = anim ? MOVES[anim] : IDLE;
    coach.highlight(muscles.primary || [], muscles.secondary || []);
    spin = anim ? 0 : 0.35;                       // turn slowly so every highlighted muscle comes into view
    yaw = !anim && (muscles.primary || []).some(m => BACK.includes(m)) ? Math.PI * 0.85 : 0;
    t0 = performance.now();
    return !!anim;
  }
  const tgt = new Vector3(), dir = new Vector3();
  function placeCamera(c) {
    const fov = c.fov || 30;
    cam.fov = fov; cam.updateProjectionMatrix();
    tgt.set(...c.target);
    dir.set(...c.dir).normalize();
    // turn the view direction by the user's drag around the vertical axis
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    dir.set(dir.x * cy + dir.z * sy, dir.y, -dir.x * sy + dir.z * cy);
    // distance that fits the framed area (width, height in cm) for this canvas shape
    const [w, h] = c.fit || [200, 200];
    const tv = Math.tan(fov * Math.PI / 360);
    const dist = Math.max(h / 2 / tv, w / 2 / (tv * cam.aspect));
    cam.position.copy(tgt).addScaledVector(dir, dist);
    cam.lookAt(tgt);
    sun.position.set(tgt.x + 160, tgt.y + 300, tgt.z + 200); sun.target.position.copy(tgt);
    fill.position.set(tgt.x - 200, tgt.y + 90, tgt.z - 120); fill.target.position.copy(tgt);
    sun.target.updateMatrixWorld(); fill.target.updateMatrixWorld();
  }
  function resize() {
    const w = canvas.clientWidth || canvas.width || 320, h = canvas.clientHeight || canvas.height || 240;
    renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  let last = 0;
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (now - last < 30) return;               // about 30 frames per second is enough and saves battery
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    if (spin && !dragging) yaw += spin * dt;
    renderAt(((now - t0) / 1000 * speed / move.dur) % 1);
  }
  function renderAt(t) {
    if (!opts.fixedSize && canvas.width !== Math.floor((canvas.clientWidth || 320) * renderer.getPixelRatio())) resize();
    const pose = poseOf(move, t, coach.rig);
    coach.rig.apply(pose);
    props.set(typeof move.props === 'function' ? move.props(t, coach.rig, pose) : { ...(move.props || {}), ...(pose.props || {}) });
    placeCamera(pose.cam || move.cam);
    renderer.render(scene, cam);
  }
  canvas.addEventListener('pointerdown', e => { dragging = { x: e.clientX, yaw }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (dragging) yaw = dragging.yaw - (e.clientX - dragging.x) * 0.012; });
  const end = () => { dragging = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

  return {
    canvas, setExercise, renderAt, resize,
    mount(el) { el.appendChild(canvas); resize(); },
    start() { if (!running) { running = true; last = 0; raf = requestAnimationFrame(frame); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    setSpeed(v) { speed = v; },
    setYaw(v) { yaw = v; },
    duration: () => move.dur,
    rig: coach.rig, coach,
  };
}
