// ACB54 hologram certificate: a two-sided, physically lit 3D object.
// Front: the Agent Credit Passport. Back: the Certificate of Evidence with the
// three clauses (identity, acceptance, correction). Drag or swipe to turn it;
// a holographic foil layer shifts colour with the viewing angle. Black is the
// dominant colour, with red, cyan and lime accents. Everything printed on it is
// drawn from the live passport data.
import * as THREE from './vendor/three/three.module.min.js';
import { RoomEnvironment } from './vendor/three/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from './vendor/three/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/three/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/three/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/three/jsm/postprocessing/OutputPass.js';

const CYAN = '#00d9ef', RED = '#f23e52', LIME = '#b9f25b', INK = '#f2f7fa', MUTED = '#8a98a3';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Card size in world units (portrait, like a passport), thickness and corner radius.
const W = 2.0, H = 3.0, D = 0.1, R = 0.16;
const TEX_W = 1200, TEX_H = 1800;

export function mountHologram(host) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.style.touchAction = 'pan-y';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'ACB54 hologram certificate. Drag or swipe sideways to turn it over.');
  host.append(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.06);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0.0, 8.2);

  // Lights: neutral key that casts the card's shadow; red, lime and cyan rims for the edges.
  const key = new THREE.DirectionalLight(0xffffff, 2.0);
  key.position.set(2.5, 5, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 8;
  key.shadow.camera.left = -3; key.shadow.camera.right = 3; key.shadow.camera.top = 3; key.shadow.camera.bottom = -3;
  scene.add(key);
  const rimRed = new THREE.PointLight(0xf23e52, 26, 12, 2);
  rimRed.position.set(-3.2, 1.6, -1.8);
  scene.add(rimRed);
  const rimLime = new THREE.PointLight(0xb9f25b, 14, 10, 2);
  rimLime.position.set(3.2, -1.2, -1.2);
  scene.add(rimLime);
  const fill = new THREE.PointLight(0x00d9ef, 3, 10, 2);
  fill.position.set(-1.5, -2.2, 3);
  scene.add(fill);

  // Stage: black metal disc, glowing lip, orbit rings and a faint projector cone.
  const floorY = -1.95;
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.8, 0.2, 128),
    new THREE.MeshPhysicalMaterial({ color: 0x020203, metalness: 0.85, roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.3, envMapIntensity: 0.12 }),
  );
  disc.position.y = floorY;
  disc.receiveShadow = true;
  scene.add(disc);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.016, 12, 200), new THREE.MeshBasicMaterial({ color: 0x00d9ef }));
  lip.rotation.x = Math.PI / 2;
  lip.position.y = floorY + 0.11;
  scene.add(lip);
  const orbits = new THREE.Group();
  orbits.position.y = floorY + 0.25;
  scene.add(orbits);
  [[2.2, 0x00d9ef, 0.0], [2.45, 0xb9f25b, 0.35], [2.0, 0xf23e52, -0.5]].forEach(([r, c, tilt]) => {
    const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 6, 220), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55 }));
    o.rotation.x = Math.PI / 2 + tilt * 0.15;
    o.rotation.y = tilt;
    orbits.add(o);
  });
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(1.9, 3.6, 72, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x00d9ef, transparent: true, opacity: 0.015, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  cone.rotation.x = Math.PI;
  cone.position.y = floorY + 1.9;
  scene.add(cone);

  // Score ring lying on the stage: its arc is the score.
  const ringGroup = new THREE.Group();
  ringGroup.position.y = floorY + 0.14;
  ringGroup.rotation.x = -Math.PI / 2;
  scene.add(ringGroup);
  ringGroup.add(new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.014, 8, 220), new THREE.MeshBasicMaterial({ color: 0x1a1d20 })));
  let ringArc = null;

  // Receipt motes: one per counted receipt (cyan), grey for same-owner jobs that count zero.
  const motes = new THREE.Group();
  motes.position.y = floorY + 0.6;
  scene.add(motes);

  // ---------- The certificate ----------
  const card = new THREE.Group();
  scene.add(card);

  const body = new THREE.Mesh(
    slabGeometry(W, H, D, R),
    new THREE.MeshPhysicalMaterial({ color: 0x030405, metalness: 0.75, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.5, iridescence: 0.8, iridescenceIOR: 1.7, iridescenceThicknessRange: [200, 700] }),
  );
  body.castShadow = true;
  card.add(body);

  // Glowing gradient rim: cyan top-left through lime to red bottom-right, on both sides.
  const rimGeo = new THREE.EdgesGeometry(slabGeometry(W + 0.012, H + 0.012, D + 0.012, R), 25);
  const pos = rimGeo.getAttribute('position');
  const cols = new Float32Array(pos.count * 3);
  const cA = new THREE.Color(CYAN), cB = new THREE.Color(LIME), cC = new THREE.Color(RED), tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp((pos.getX(i) / W - pos.getY(i) / H) * 0.5 + 0.5, 0, 1);
    if (t < 0.5) tmp.lerpColors(cA, cB, t * 2); else tmp.lerpColors(cB, cC, (t - 0.5) * 2);
    cols.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  rimGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  card.add(new THREE.LineSegments(rimGeo, new THREE.LineBasicMaterial({ vertexColors: true, toneMapped: false })));

  const frontCanvas = makeCanvas(), backCanvas = makeCanvas();
  const frontTex = canvasTexture(frontCanvas, renderer), backTex = canvasTexture(backCanvas, renderer);
  const faceGeo = new THREE.ShapeGeometry(roundedShape(W - 0.08, H - 0.08, R - 0.04), 24);
  fitUVs(faceGeo, W - 0.08, H - 0.08);
  const front = faceMesh(faceGeo, frontTex);
  front.position.z = D / 2 + 0.024; // in front of the bevel (0.018), so the print is not hidden inside the slab
  card.add(front);
  const back = faceMesh(faceGeo, backTex);
  back.position.z = -(D / 2 + 0.024);
  back.rotation.y = Math.PI;
  card.add(back);
  const foilF = foilMesh(faceGeo);
  foilF.position.z = D / 2 + 0.03;
  card.add(foilF);
  const foilB = foilMesh(faceGeo);
  foilB.position.z = -(D / 2 + 0.03);
  foilB.rotation.y = Math.PI;
  card.add(foilB);

  // ---------- Post ----------
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.28, 0.3, 0.86));
  composer.addPass(new OutputPass());

  function resize() {
    const w = host.clientWidth || 600;
    const h = Math.round(Math.max(440, Math.min(720, w * 1.15)));
    renderer.setSize(w, h, false);
    canvas.style.width = '100%';
    canvas.style.height = h + 'px';
    composer.setSize(w, h);
    camera.aspect = w / h;
    // Fit the card: about 3.7 units of height and 2.7 of width in view.
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.z = Math.max(3.7 / 2 / half, 2.7 / camera.aspect / 2 / half) + 0.3;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  // ---------- Turning: drag or swipe, with inertia; flip and reset animate ----------
  const turn = { yaw: -0.35, pitch: 0.06, vYaw: 0, target: null, dragging: false, lastX: 0, lastY: 0, idle: 0 };
  canvas.addEventListener('pointerdown', (e) => {
    turn.dragging = true; turn.target = null; turn.lastX = e.clientX; turn.lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!turn.dragging) return;
    const dx = e.clientX - turn.lastX, dy = e.clientY - turn.lastY;
    turn.lastX = e.clientX; turn.lastY = e.clientY;
    turn.vYaw = dx * 0.012;
    turn.yaw += turn.vYaw;
    turn.pitch = THREE.MathUtils.clamp(turn.pitch + dy * 0.004, -0.35, 0.35);
    turn.idle = 0;
  });
  const end = () => { turn.dragging = false; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('dblclick', () => flip());
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { turn.target = null; turn.yaw -= 0.3; }
    if (e.key === 'ArrowRight') { turn.target = null; turn.yaw += 0.3; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); }
  });

  const facing = () => (Math.cos(turn.yaw) >= 0 ? 'front' : 'back');
  function flip() {
    const base = Math.round(turn.yaw / Math.PI) * Math.PI;
    turn.target = base + Math.PI;
    turn.vYaw = 0;
  }
  function reset() {
    turn.target = Math.round(turn.yaw / (2 * Math.PI)) * 2 * Math.PI - 0.35;
    turn.pitch = 0.06;
    turn.vYaw = 0;
  }

  let shown = 300, targetScore = 300, visible = true, lastFace = 'front';
  const listeners = [];
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host);
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (!visible) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    if (turn.target !== null) {
      turn.yaw += (turn.target - turn.yaw) * (reduced ? 1 : 0.12);
      if (Math.abs(turn.target - turn.yaw) < 0.002) { turn.yaw = turn.target; turn.target = null; }
    } else if (!turn.dragging) {
      turn.yaw += turn.vYaw;
      turn.vYaw *= 0.92;
      turn.idle += dt;
      if (!reduced && turn.idle > 4 && Math.abs(turn.vYaw) < 0.0005) turn.yaw += Math.sin(t * 0.5) * 0.0016;
    }
    card.rotation.set(turn.pitch, turn.yaw, 0);
    card.position.y = 0.2 + (reduced ? 0 : Math.sin(t * 1.0) * 0.05);
    orbits.rotation.y = reduced ? 0 : t * 0.08;
    motes.rotation.y = reduced ? 0 : -t * 0.22;
    foilF.material.uniforms.uTime.value = t;
    foilB.material.uniforms.uTime.value = t;
    if (Math.abs(targetScore - shown) > 0.5) { shown += (targetScore - shown) * (reduced ? 1 : 0.06); setArc(shown); }
    const f = facing();
    if (f !== lastFace) { lastFace = f; listeners.forEach((fn) => fn(f)); }
    composer.render();
  });

  function setArc(score) {
    if (ringArc) { ringGroup.remove(ringArc); ringArc.geometry.dispose(); }
    const frac = Math.max(0.001, (score - 300) / 700);
    const color = score >= 750 ? 0xb9f25b : score >= 500 ? 0x00d9ef : 0xf23e52;
    ringArc = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.03, 10, 240, frac * Math.PI * 2), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    ringGroup.add(ringArc);
  }

  function setMotes(p) {
    motes.clear();
    const n = Math.min(60, p.inputs.counted), zero = Math.min(30, p.inputs.same_owner_weight_zero);
    const geo = new THREE.IcosahedronGeometry(0.03, 1);
    const on = new THREE.MeshBasicMaterial({ color: 0x00d9ef, toneMapped: false }), off = new THREE.MeshBasicMaterial({ color: 0x3a3f44 });
    for (let i = 0; i < n + zero; i++) {
      const m = new THREE.Mesh(geo, i < n ? on : off);
      const a = (i / (n + zero)) * Math.PI * 2, r = 2.0 + (i % 4) * 0.1;
      m.position.set(Math.cos(a) * r, Math.sin(a * 3) * 0.25, Math.sin(a) * r);
      motes.add(m);
    }
  }

  return {
    update(p) {
      drawFront(frontCanvas.getContext('2d'), p);
      drawBack(backCanvas.getContext('2d'), p);
      frontTex.needsUpdate = true;
      backTex.needsUpdate = true;
      setMotes(p);
      targetScore = p.score;
      if (reduced) { shown = targetScore; setArc(shown); }
    },
    flip,
    reset,
    onFace(fn) { listeners.push(fn); },
  };
}

// ---------- Geometry and materials ----------

function roundedShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function slabGeometry(w, h, d, r) {
  const g = new THREE.ExtrudeGeometry(roundedShape(w, h, r), { depth: d, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 5, curveSegments: 18 });
  g.translate(0, 0, -d / 2);
  return g;
}

function fitUVs(geo, w, h) {
  const p = geo.getAttribute('position'), uv = geo.getAttribute('uv');
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  uv.needsUpdate = true;
}

function makeCanvas() {
  const c = document.createElement('canvas');
  c.width = TEX_W; c.height = TEX_H;
  return c;
}

function canvasTexture(c, renderer) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

// The print is unlit and not tone mapped, so its blacks stay black and the text
// stays sharp; the foil layer on top supplies the angle-dependent shine.
function faceMesh(geo, tex) {
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, color: 0xe6e6e6, toneMapped: false }));
}

// Holographic foil: a thin-film rainbow that shifts with the viewing angle, a
// slow diagonal sheen and sparse glints. Additive and faint, so the black stays black.
function foilMesh(geo) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position,1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      vec3 palette(float x){
        // cyan -> lime -> red, the ACB54 accents
        x = fract(x);
        vec3 c = vec3(0.0,0.85,0.94), l = vec3(0.73,0.95,0.36), r = vec3(0.95,0.24,0.32);
        return x < 0.333 ? mix(c,l,x*3.0) : x < 0.666 ? mix(l,r,(x-0.333)*3.0) : mix(r,c,(x-0.666)*3.0);
      }
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){
        float facing = clamp(abs(dot(vN, vV)), 0.0, 1.0);
        float phase = vUv.x*0.7 + vUv.y*1.1 + (1.0-facing)*2.0 + vV.x*0.9;
        vec3 film = palette(phase);
        float band = fract(vUv.x - vUv.y*0.6 - uTime*0.05);
        float sheen = 1.0 - smoothstep(0.0, 0.06, abs(band - 0.5));
        float grain = hash(floor(vUv*vec2(240.0,360.0)));
        float glints = step(0.997, grain) * (0.5 + 0.5*sin(uTime*3.0 + grain*40.0));
        float edge = pow(1.0-facing, 2.0);
        vec3 col = film * (0.01 + 0.12*edge) + film*sheen*0.05 + vec3(glints)*0.3;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  return new THREE.Mesh(geo, mat);
}

// ---------- Print: front and back ----------

function frame(g, accentA, accentB) {
  // Black dominant: near-black print with only faint coloured light at the corners.
  g.fillStyle = '#030405'; g.fillRect(0, 0, TEX_W, TEX_H);
  const tl = g.createRadialGradient(0, 0, 10, 0, 0, TEX_W * 0.7);
  tl.addColorStop(0, 'rgba(0,217,239,0.10)'); tl.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = tl; g.fillRect(0, 0, TEX_W, TEX_H);
  const br = g.createRadialGradient(TEX_W, TEX_H, 10, TEX_W, TEX_H, TEX_W * 0.7);
  br.addColorStop(0, 'rgba(242,62,82,0.10)'); br.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = br; g.fillRect(0, 0, TEX_W, TEX_H);
  // fine guilloche lines, barely visible
  g.strokeStyle = 'rgba(255,255,255,0.025)'; g.lineWidth = 1;
  for (let i = -TEX_H; i < TEX_W; i += 22) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + TEX_H * 0.6, TEX_H); g.stroke(); }
  for (let i = 0; i < 120; i++) {
    const x = (i * 9301 + 49297) % TEX_W, y = (i * 233280 + 1237) % TEX_H;
    g.fillStyle = `rgba(230,240,245,${0.08 + (i % 5) * 0.05})`; g.fillRect(x, y, 2, 2);
  }
  const gr = g.createLinearGradient(0, 0, TEX_W, TEX_H);
  gr.addColorStop(0, accentA); gr.addColorStop(0.5, LIME); gr.addColorStop(1, accentB);
  g.strokeStyle = gr; g.lineWidth = 6; rr(g, 26, 26, TEX_W - 52, TEX_H - 52, 54); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 2; rr(g, 48, 48, TEX_W - 96, TEX_H - 96, 40); g.stroke();
  [[60, 60, CYAN], [TEX_W - 60, 60, LIME], [60, TEX_H - 60, LIME], [TEX_W - 60, TEX_H - 60, RED]].forEach(([x, y, c]) => diamond(g, x, y, 12, c));
}

function drawFront(g, p) {
  frame(g, CYAN, RED);
  [CYAN, LIME, LIME, LIME, RED].forEach((c, i) => diamond(g, TEX_W / 2 - 80 + i * 40, 120, 10, c));
  text(g, 'AGENTROPOLIS / ACB54 · NEBIUS AI BUILDER', TEX_W / 2, 196, '600 30px ui-monospace, Menlo, monospace', CYAN, 'center', 3);
  text(g, 'AGENT CREDIT', TEX_W / 2, 310, '900 104px Inter, system-ui, sans-serif', INK, 'center', 4, CYAN);
  text(g, 'PASSPORT', TEX_W / 2, 420, '900 104px Inter, system-ui, sans-serif', INK, 'center', 6, CYAN);
  g.strokeStyle = CYAN; g.lineWidth = 3; rr(g, 200, 460, TEX_W - 400, 70, 35); g.stroke();
  text(g, clip(`${p.agent} · ${p.operator || ''}`, 34), TEX_W / 2, 507, '700 34px ui-monospace, Menlo, monospace', INK, 'center', 2);

  // Emblem: the three pillars orbiting the ACB54 seal.
  box(g, 90, 570, TEX_W - 180, 430, CYAN);
  const cx = TEX_W / 2, cy = 785;
  g.lineWidth = 3;
  ellipse(g, cx, cy, 380, 120, -0.25, 'rgba(185,242,91,0.8)');
  ellipse(g, cx, cy, 340, 150, 0.3, 'rgba(242,62,82,0.8)');
  ellipse(g, cx, cy, 300, 90, 0.05, 'rgba(0,217,239,0.7)');
  g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 2; g.strokeRect(cx - 150, cy - 110, 300, 220);
  ring(g, cx, cy, 120, RED, 8); ring(g, cx, cy, 98, CYAN, 3);
  text(g, '54', cx, cy + 22, '900 78px Inter, system-ui, sans-serif', INK, 'center', 0, CYAN);
  text(g, 'ACB', cx, cy + 62, '700 22px ui-monospace, Menlo, monospace', CYAN, 'center', 4);
  label(g, 'IDENTITY', 170, 640, CYAN); label(g, 'ACCEPTANCE', TEX_W - 330, 680, LIME); label(g, 'CORRECTION', TEX_W - 330, 960, RED);

  // Score panel, from live receipts.
  const sc = p.score >= 750 ? LIME : p.score >= 500 ? CYAN : RED;
  box(g, 90, 1040, 500, 300, RED);
  g.fillStyle = RED; rrFill(g, 92, 1042, 496, 64, [26, 26, 0, 0]);
  text(g, 'ACB54 SCORE', 120, 1088, '900 40px Inter, system-ui, sans-serif', '#fff', 'left', 3);
  text(g, String(p.score), 120, 1270, '900 150px Inter, system-ui, sans-serif', INK, 'left', 0, sc);
  text(g, '/ 1000', 470, 1270, '700 40px ui-monospace, Menlo, monospace', MUTED, 'left');
  box(g, 620, 1040, 490, 300, LIME);
  text(g, 'FROM SIGNED RECEIPTS', 865, 1100, '800 30px ui-monospace, Menlo, monospace', LIME, 'center', 2);
  [['counted', p.inputs.counted], ['same-owner, zero', p.inputs.same_owner_weight_zero], ['superseded', p.inputs.superseded]].forEach(([k, v], i) => {
    text(g, k, 660, 1170 + i * 56, '500 30px Inter, system-ui, sans-serif', MUTED, 'left');
    text(g, String(v), 1070, 1170 + i * 56, '800 34px Inter, system-ui, sans-serif', INK, 'right');
  });

  box(g, 90, 1370, TEX_W - 180, 180, CYAN);
  text(g, 'Make agent reputation portable by making', TEX_W / 2, 1440, '700 38px Inter, system-ui, sans-serif', INK, 'center');
  text(g, 'the evidence verifiable.', TEX_W / 2, 1490, '700 38px Inter, system-ui, sans-serif', INK, 'center');
  text(g, 'READ BY NEMOTRON · SCORED BY MATH · CHECKED BY ANYONE', TEX_W / 2, 1532, '600 22px ui-monospace, Menlo, monospace', LIME, 'center', 2);

  footer(g, p);
}

function drawBack(g, p) {
  frame(g, LIME, RED);
  text(g, 'AGENTROPOLIS / ACB54 · RECEIPTS YOU CAN VERIFY', TEX_W / 2, 150, '600 28px ui-monospace, Menlo, monospace', CYAN, 'center', 3);
  text(g, 'CERTIFICATE', TEX_W / 2, 270, '900 100px Inter, system-ui, sans-serif', INK, 'center', 5, CYAN);
  text(g, 'OF EVIDENCE', TEX_W / 2, 380, '900 100px Inter, system-ui, sans-serif', INK, 'center', 5, CYAN);
  text(g, 'Every number on the front comes from the clauses below.', TEX_W / 2, 450, '500 32px Inter, system-ui, sans-serif', MUTED, 'center');

  const clauses = [
    ['CLAUSE I', 'IDENTITY', 'Bind each agent to its accountable operator.', `${p.operator || 'unbound'} · ${p.inputs.distinct_acceptor_operators} acceptor operators`, CYAN],
    ['CLAUSE II', 'ACCEPTANCE', 'Record who accepted the exact work version.', `${p.inputs.counted} counted · ${p.inputs.accepted} accepted · ${p.inputs.on_time} on time`, LIME],
    ['CLAUSE III', 'CORRECTION', 'Supersede, never rewrite. Corrections stay visible.', `${p.inputs.superseded} superseded · score follows the chain`, RED],
  ];
  clauses.forEach(([n, title, line, live, c], i) => {
    const y = 510 + i * 250;
    box(g, 90, y, TEX_W - 180, 220, c);
    diamond(g, 130, y + 52, 10, c);
    text(g, n, 156, y + 62, '700 28px ui-monospace, Menlo, monospace', c, 'left', 3);
    text(g, title, 130, y + 128, '900 62px Inter, system-ui, sans-serif', INK, 'left', 3);
    text(g, line, 130, y + 172, '500 30px Inter, system-ui, sans-serif', MUTED, 'left');
    text(g, clip(live, 44), TEX_W - 130, y + 62, '700 26px ui-monospace, Menlo, monospace', INK, 'right');
  });

  g.strokeStyle = RED; g.lineWidth = 4; rr(g, 260, 1290, TEX_W - 520, 100, 50); g.stroke();
  text(g, `${p.score} / 1000`, TEX_W / 2 - 40, 1360, '900 54px Inter, system-ui, sans-serif', INK, 'center');
  text(g, 'LIVE', TEX_W / 2 + 200, 1358, '800 36px ui-monospace, Menlo, monospace', RED, 'center', 3);

  text(g, 'HOW TO CHECK IT', TEX_W / 2, 1450, '800 30px ui-monospace, Menlo, monospace', LIME, 'center', 3);
  text(g, 'Download the ledger and public key. Your browser', TEX_W / 2, 1500, '500 30px Inter, system-ui, sans-serif', INK, 'center');
  text(g, 'checks every hash, signature and supersession.', TEX_W / 2, 1542, '500 30px Inter, system-ui, sans-serif', INK, 'center');

  footer(g, p);
}

function footer(g, p) {
  text(g, 'CERTIFICATE NO.', 100, 1600, '600 22px ui-monospace, Menlo, monospace', MUTED, 'left', 2);
  text(g, clip(`ACB54 / ${p.agent}`.toUpperCase(), 26), 100, 1640, '800 32px ui-monospace, Menlo, monospace', INK, 'left');
  text(g, 'ISSUED BY', 100, 1680, '600 22px ui-monospace, Menlo, monospace', MUTED, 'left', 2);
  text(g, clip(`ACB54 · key ${p.issued_by || ''}`, 30), 100, 1712, '600 26px Inter, system-ui, sans-serif', INK, 'left');
  ring(g, TEX_W / 2 + 40, 1650, 52, RED, 5); ring(g, TEX_W / 2 + 40, 1650, 40, CYAN, 2);
  text(g, '54', TEX_W / 2 + 40, 1664, '900 38px Inter, system-ui, sans-serif', INK, 'center');
  g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(760, 1630); g.lineTo(1100, 1630); g.stroke();
  text(g, 'ACCOUNTABLE OPERATOR', 1100, 1668, '600 22px ui-monospace, Menlo, monospace', MUTED, 'right', 2);
  text(g, 'PROTOTYPE · NOT AN UNDERWRITING DECISION · NO LENDING, WALLET OR TRADING', TEX_W / 2, 1752, '600 19px ui-monospace, Menlo, monospace', MUTED, 'center', 1);
}

// ---------- 2D helpers ----------
function text(g, s, x, y, font, color, align = 'left', spacing = 0, glow = null) {
  g.save();
  g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
  if ('letterSpacing' in g) g.letterSpacing = spacing + 'px';
  if (glow) { g.shadowColor = glow; g.shadowBlur = 10; }
  g.fillText(s, x, y);
  g.restore();
}
function rr(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
function rrFill(g, x, y, w, h, r) { rr(g, x, y, w, h, r); g.fill(); }
function box(g, x, y, w, h, c) {
  g.save(); g.fillStyle = 'rgba(0,0,0,0.6)'; rr(g, x, y, w, h, 28); g.fill();
  g.strokeStyle = c; g.lineWidth = 3; g.shadowColor = c; g.shadowBlur = 14; rr(g, x, y, w, h, 28); g.stroke(); g.restore();
}
function diamond(g, x, y, s, c) { g.save(); g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 12; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.fill(); g.restore(); }
function ellipse(g, x, y, rx, ry, rot, c) { g.save(); g.strokeStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.stroke(); g.restore(); }
function ring(g, x, y, r, c, w) { g.save(); g.strokeStyle = c; g.lineWidth = w; g.shadowColor = c; g.shadowBlur = 16; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); g.restore(); }
function label(g, s, x, y, c) { diamond(g, x - 18, y - 10, 8, c); text(g, s, x, y, '800 28px ui-monospace, Menlo, monospace', c, 'left', 2); }
const clip = (s, n) => (String(s).length > n ? String(s).slice(0, n - 1) + '…' : String(s));
