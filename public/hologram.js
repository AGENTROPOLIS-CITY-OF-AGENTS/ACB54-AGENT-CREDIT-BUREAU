// ACB54 hologram passport: a physically lit, iridescent credit passport in WebGL.
// Everything on it is drawn from the live passport data. Falls back silently
// to the flat card when WebGL is not available.
import * as THREE from './vendor/three/three.module.min.js';
import { RoomEnvironment } from './vendor/three/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from './vendor/three/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/three/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/three/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/three/jsm/postprocessing/OutputPass.js';

const CYAN = 0x00d9ef, RED = 0xf23e52, LIME = 0xb9f25b;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function mountHologram(host) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.append(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', 'Hologram of the ACB54 agent credit passport');
  renderer.domElement.setAttribute('role', 'img');

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03060a);
  scene.fog = new THREE.FogExp2(0x03060a, 0.07);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0.35, 7.2);

  // Lights: cool key, red rim, lime kicker, soft shadow onto the plinth.
  const key = new THREE.DirectionalLight(0xdff8ff, 2.4);
  key.position.set(3, 5, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 6;
  scene.add(key);
  const rim = new THREE.PointLight(RED, 30, 12, 2);
  rim.position.set(-3.5, 1.2, -2);
  scene.add(rim);
  const kick = new THREE.PointLight(LIME, 12, 10, 2);
  kick.position.set(3.2, -1.4, 1.5);
  scene.add(kick);

  // Plinth with a brushed-metal look and an emissive cyan lip.
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(2.3, 2.5, 0.22, 96),
    new THREE.MeshPhysicalMaterial({ color: 0x0b1118, metalness: 0.9, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
  );
  plinth.position.y = -1.95;
  plinth.receiveShadow = true;
  scene.add(plinth);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(2.32, 0.018, 12, 160), new THREE.MeshBasicMaterial({ color: CYAN }));
  lip.rotation.x = Math.PI / 2;
  lip.position.y = -1.83;
  scene.add(lip);

  // Volumetric-looking projector cone from the plinth to the card.
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(1.8, 3.2, 64, 1, true),
    new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  cone.rotation.x = Math.PI;
  cone.position.y = -0.25;
  scene.add(cone);

  // The passport card: rounded slab, iridescent clearcoat, data texture on the face.
  const face = document.createElement('canvas');
  face.width = 1600; face.height = 1000;
  const faceTex = new THREE.CanvasTexture(face);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const card = new THREE.Group();
  const slab = new THREE.Mesh(
    roundedSlab(3.2, 2.0, 0.06, 0.14),
    new THREE.MeshPhysicalMaterial({ color: 0x0a1620, metalness: 0.55, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 620], sheen: 0.4, sheenColor: new THREE.Color(CYAN) }),
  );
  slab.castShadow = true;
  card.add(slab);
  const facePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.04, 1.9),
    new THREE.MeshPhysicalMaterial({ map: faceTex, emissiveMap: faceTex, emissive: 0xffffff, emissiveIntensity: 0.55, transparent: true, metalness: 0.2, roughness: 0.35, clearcoat: 1 }),
  );
  facePlane.position.z = 0.036;
  card.add(facePlane);
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(roundedSlab(3.22, 2.02, 0.065, 0.14), 30), new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.7 }));
  card.add(edge);
  scene.add(card);

  // Score ring behind the card: its arc is the score.
  const ringGroup = new THREE.Group();
  ringGroup.position.z = -0.6;
  scene.add(ringGroup);
  const ringBase = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.012, 8, 200), new THREE.MeshBasicMaterial({ color: 0x1d3442 }));
  ringGroup.add(ringBase);
  let ringArc = null;

  // Receipt motes: one particle per counted receipt, orbiting.
  const motes = new THREE.Group();
  scene.add(motes);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.7, 0.55, 0.78);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function resize() {
    const w = host.clientWidth || 600, h = Math.max(320, Math.min(520, w * 0.62));
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = h + 'px';
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  const pointer = { x: 0, y: 0 };
  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
  });
  host.addEventListener('pointerleave', () => { pointer.x = 0; pointer.y = 0; });

  let shown = 300, target = 300, visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(host);
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    if (!visible) return;
    const t = clock.getElapsedTime();
    const k = reduced ? 1 : 0.06;
    card.rotation.y += ((reduced ? 0 : Math.sin(t * 0.4) * 0.18) + pointer.x * 0.35 - card.rotation.y) * 0.08;
    card.rotation.x += (pointer.y * 0.18 - card.rotation.x) * 0.08;
    card.position.y = reduced ? 0 : Math.sin(t * 1.1) * 0.05;
    motes.rotation.y = reduced ? 0 : t * 0.25;
    lip.material.color.setHSL(0.52, 1, 0.45 + Math.sin(t * 2) * 0.05);
    if (Math.abs(target - shown) > 0.5) {
      shown += (target - shown) * k;
      setArc(shown);
    }
    composer.render();
  });

  function setArc(score) {
    if (ringArc) { ringGroup.remove(ringArc); ringArc.geometry.dispose(); }
    const frac = Math.max(0.001, (score - 300) / 700);
    const color = score >= 750 ? LIME : score >= 500 ? CYAN : RED;
    ringArc = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.035, 12, 220, frac * Math.PI * 2), new THREE.MeshBasicMaterial({ color }));
    ringArc.rotation.z = Math.PI / 2;
    ringArc.scale.x = -1;
    ringGroup.add(ringArc);
  }

  function setMotes(p) {
    motes.clear();
    const n = Math.min(60, p.inputs.counted);
    const zero = Math.min(30, p.inputs.same_owner_weight_zero);
    const geo = new THREE.SphereGeometry(0.035, 12, 12);
    for (let i = 0; i < n + zero; i++) {
      const counted = i < n;
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: counted ? CYAN : 0x40505c }));
      const a = (i / (n + zero)) * Math.PI * 2, r = 2.15 + (i % 3) * 0.12;
      m.position.set(Math.cos(a) * r, Math.sin(a * 2) * 0.35 - 0.2, Math.sin(a) * r * 0.55);
      motes.add(m);
    }
  }

  function drawFace(p) {
    const g = face.getContext('2d');
    const W = face.width, H = face.height;
    g.clearRect(0, 0, W, H);
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, 'rgba(4,22,32,0.92)'); bg.addColorStop(1, 'rgba(20,6,14,0.92)');
    g.fillStyle = bg; roundRect(g, 0, 0, W, H, 70); g.fill();
    g.strokeStyle = 'rgba(0,217,239,0.18)'; g.lineWidth = 2;
    for (let x = 0; x < W; x += 50) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += 50) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = '#00d9ef'; g.font = '800 58px Inter, system-ui, sans-serif'; g.fillText('ACB', 90, 140);
    g.fillStyle = '#edf7fc'; g.fillText('54', 220, 140);
    g.fillStyle = '#97adbb'; g.font = '600 30px ui-monospace, Menlo, monospace'; g.fillText('AGENT CREDIT PASSPORT · AGENTROPOLIS', 330, 132);
    g.fillStyle = '#edf7fc'; g.font = '800 76px Inter, system-ui, sans-serif'; g.fillText(clip(p.agent, 18), 90, 300);
    g.fillStyle = '#97adbb'; g.font = '500 40px Inter, system-ui, sans-serif'; g.fillText(clip(p.operator || '', 30), 90, 360);
    const color = p.score >= 750 ? '#b9f25b' : p.score >= 500 ? '#00d9ef' : '#f23e52';
    g.shadowColor = color; g.shadowBlur = 40; g.fillStyle = color; g.font = '900 300px Inter, system-ui, sans-serif';
    g.fillText(String(p.score), 80, 680);
    const sw = g.measureText(String(p.score)).width;
    g.shadowBlur = 0;
    g.fillStyle = '#97adbb'; g.font = '600 50px Inter, system-ui, sans-serif'; g.fillText('/ 1000', 80 + sw + 24, 680);
    const rows = [
      ['COUNTED RECEIPTS', p.inputs.counted], ['SAME-OWNER · ZERO', p.inputs.same_owner_weight_zero],
      ['SUPERSEDED', p.inputs.superseded], ['ACCEPTOR OPERATORS', p.inputs.distinct_acceptor_operators],
    ];
    g.font = '600 30px ui-monospace, Menlo, monospace';
    rows.forEach(([k, v], i) => { const y = 280 + i * 110; g.fillStyle = '#97adbb'; g.fillText(k, 1050, y); g.fillStyle = '#edf7fc'; g.font = '800 56px Inter, system-ui, sans-serif'; g.fillText(String(v), 1050, y + 56); g.font = '600 30px ui-monospace, Menlo, monospace'; });
    g.fillStyle = '#f23e52'; g.font = '700 28px ui-monospace, Menlo, monospace';
    g.fillText('PROTOTYPE · NOT AN UNDERWRITING DECISION · BACKED BY RECEIPTS ANYONE CAN VERIFY', 90, 900);
    g.fillStyle = '#97adbb'; g.fillText(`ISSUER ${p.issued_by}`, 90, 950);
    faceTex.needsUpdate = true;
  }

  return {
    update(p) {
      drawFace(p);
      setMotes(p);
      target = p.score;
      if (reduced) { shown = target; setArc(shown); }
    },
  };
}

function roundedSlab(w, h, d, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 4, curveSegments: 16 });
  g.translate(0, 0, -d / 2);
  return g;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
const clip = (s, n) => (String(s).length > n ? String(s).slice(0, n - 1) + '…' : String(s));
