// One WebGL viewer shared by the training player and the exercise library.
import { WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, Mesh, Group, PlaneGeometry, BoxGeometry, CylinderGeometry, ShadowMaterial, MeshStandardMaterial, PCFSoftShadowMap, PMREMGenerator, CanvasTexture, SRGBColorSpace, NeutralToneMapping } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { solve, poseAt } from './rig3d.js';
import { buildCharacter } from './character2.js';
import { EXERCISES, ANIMATED } from './exercises.js';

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

function buildProps() {
  const wood = new MeshStandardMaterial({ color: '#C9A27E', roughness: 0.8 });
  const steel = new MeshStandardMaterial({ color: '#8C939B', roughness: 0.35, metalness: 0.6 });
  const door = new Group();
  for (const z of [-50, 50]) { const post = new Mesh(new BoxGeometry(9, 232, 5), wood); post.position.set(4, 116, z); post.castShadow = true; door.add(post); }
  const lintel = new Mesh(new BoxGeometry(9, 9, 105), wood); lintel.position.set(4, 236, 0); lintel.castShadow = true; door.add(lintel);
  const bar = new Mesh(new CylinderGeometry(1.7, 1.7, 100, 20), steel); bar.rotation.x = Math.PI / 2; bar.position.set(0, 213, 0); bar.castShadow = true; door.add(bar);
  return { doorBar: door };
}

export function animationFor(exId) { return ANIMATED[exId] || null; }

export function createViewer() {
  const canvas = document.createElement('canvas');
  canvas.className = 'viewer-canvas';
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  const scene = new Scene();
  scene.background = gradientTexture();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const cam = new PerspectiveCamera(30, 4 / 3, 10, 3000);
  scene.add(new HemisphereLight('#fff1e2', '#b98a66', 0.55));
  const sun = new DirectionalLight('#fff4e8', 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 10, far: 1000 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  const fill = new DirectionalLight('#ffd9b8', 0.9);
  scene.add(fill, fill.target);
  const floor = new Mesh(new PlaneGeometry(4000, 4000), new ShadowMaterial({ opacity: 0.14 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.7; floor.receiveShadow = true; scene.add(floor);
  const mat = new Mesh(new RoundedBoxGeometry(210, 1.6, 76, 3, 0.8), new MeshStandardMaterial({ color: '#8D8883', roughness: 0.95 }));
  mat.position.y = -0.8; mat.receiveShadow = true; scene.add(mat);
  const ch = buildCharacter();
  scene.add(ch.root);
  const props = buildProps();
  for (const p of Object.values(props)) { p.visible = false; scene.add(p); }

  let ex = EXERCISES.idle, yaw = 0, spin = 0, running = false, t0 = 0, raf = 0, speed = 1, dragging = null;

  function setExercise(exId, muscles = {}) {
    const anim = animationFor(exId);
    ex = EXERCISES[anim || 'idle'];
    mat.position.x = ex.matX;
    for (const [k, p] of Object.entries(props)) p.visible = ex.props.includes(k);
    ch.highlight(muscles.primary || [], muscles.secondary || []);
    cam.fov = ex.camera.fov || 30; cam.updateProjectionMatrix();
    spin = anim ? 0 : 0.35;                       // turn slowly so every highlighted muscle comes into view
    yaw = !anim && (muscles.primary || []).some(m => BACK.includes(m)) ? Math.PI * 0.85 : 0;
    t0 = performance.now();
    return !!anim;
  }
  function placeCamera() {
    const [px, py, pz] = ex.camera.pos, [tx, ty, tz] = ex.camera.target;
    const dx = px - tx, dz = pz - tz, c = Math.cos(yaw), s = Math.sin(yaw);
    cam.position.set(tx + dx * c - dz * s, py, tz + dx * s + dz * c);
    cam.lookAt(tx, ty, tz);
    sun.position.set(tx + 140, ty + 280, tz + 170); sun.target.position.set(tx, ty, tz);
    fill.position.set(tx - 180, ty + 90, tz - 120); fill.target.position.set(tx, ty, tz);
  }
  function resize() {
    const w = canvas.clientWidth || 320, h = canvas.clientHeight || 240;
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
    renderAt(((now - t0) / 1000 * speed / ex.dur) % 1);
  }
  function renderAt(t) {
    if (canvas.width !== Math.floor((canvas.clientWidth || 320) * renderer.getPixelRatio())) resize();
    ch.apply(solve(poseAt(ex, t)));
    placeCamera();
    renderer.render(scene, cam);
  }
  canvas.addEventListener('pointerdown', e => { dragging = { x: e.clientX, yaw }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (dragging) yaw = dragging.yaw + (e.clientX - dragging.x) * 0.012; });
  const end = () => { dragging = null; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

  return {
    canvas, setExercise, renderAt, resize,
    mount(el) { el.appendChild(canvas); resize(); },
    start() { if (!running) { running = true; last = 0; raf = requestAnimationFrame(frame); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    setSpeed(v) { speed = v; },
  };
}
