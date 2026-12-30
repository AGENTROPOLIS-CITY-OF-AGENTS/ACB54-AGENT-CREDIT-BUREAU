/* ACB54 · Agent Credit Bureau · NEURO TOKYO 2028
 *
 * An original, explorable 3D world for the ACB54 hackathon entry. You arrive
 * on the plaza of the bureau's black glass tower in a Tokyo business district
 * at night, walk in through the ENTITY54 gate (default deny) and visit the
 * stations of the process: Passport, Evidence vault, Scoring lab, Certificate,
 * Disputes and corrections, Receipts. Human agents staff every station, and
 * one applicant walks the whole route. Every figure shown is fictional.
 *
 * Built in code: city, tower, atrium, stations, signs, textures. People:
 * Universal Animation Library by Quaternius (CC0 1.0). three.js (MIT).
 */
(function () {
  "use strict";
  var THREE = window.THREE;
  var stage = document.getElementById("stage");
  var BOOT = window.ACB54_BOOT || { log: function () {}, fail: function (m) { var f = document.getElementById("fallback"); if (f) { f.hidden = false; f.querySelector("p").textContent = m; } }, ready: function () { document.body.classList.add("ready"); } };
  function fail(msg) { BOOT.fail(msg); }
  if (!THREE || !stage) { fail("The 3D engine did not load."); return; }

  var coarse = window.matchMedia && matchMedia("(pointer: coarse)").matches;
  var HIGH = !(coarse || Math.min(screen.width, screen.height) < 700);
  /* LITE: phones and tablets, or ?lite. No shadows, no post-processing, pixel ratio 1. */
  var LITE = !HIGH || /[?&#]lite\b/.test(location.search + location.hash) || window.ACB54_LITE === true;
  if (/[?&#]full\b/.test(location.search + location.hash)) LITE = false;
  BOOT.log("Device: " + (coarse ? "touch" : "mouse") + ", " + (LITE ? "light" : "full") + " graphics");
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ================= renderer, scene, camera ================= */
  var renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: LITE, powerPreference: LITE ? "default" : "high-performance" }); }
  catch (e) { fail("WebGL is not available in this browser" + (e && e.message ? " (" + e.message + ")" : "") + "."); return; }
  try { var gl = renderer.getContext(), dbg = gl.getExtension("WEBGL_debug_renderer_info"); BOOT.log("WebGL " + (renderer.capabilities.isWebGL2 ? "2" : "1") + (dbg ? ", " + gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : "")); } catch (e) {}
  renderer.domElement.addEventListener("webglcontextlost", function (e) { e.preventDefault(); fail("The phone's graphics chip stopped the 3D view (WebGL context lost). Try again in light mode."); }, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LITE ? 1 : 1.6));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = !LITE;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);
  BOOT.log("Building the district");
  var ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020306);
  scene.fog = new THREE.FogExp2(0x03060b, 0.0052);
  var camera = new THREE.PerspectiveCamera(62, 1, 0.08, 700);

  /* ================= small helpers ================= */
  function rng(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var R = rng(2028);
  function cv(w, h) { var c = document.createElement("canvas"); c.width = w; c.height = h || w; return c; }
  function ctex(c, repeat, linear) { var t = new THREE.CanvasTexture(c); if (!linear) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
  var JP = (function () { try { var c = cv(8).getContext("2d"); c.font = "40px sans-serif"; return Math.abs(c.measureText("\u4fe1\u7528\u5c40").width - c.measureText("\uffff\uffff\uffff").width) > 2; } catch (e) { return false; } })();
  var JFONT = "'Hiragino Kaku Gothic ProN','Noto Sans JP','Yu Gothic','Meiryo',sans-serif";
  var SANS = "'Inter','Helvetica Neue',Arial," + JFONT;
  var MONO = "ui-monospace,'SF Mono',Menlo,Consolas,monospace";
  var CYAN = "#00d9ef", RED = "#ff2a3c", INK = "#eef4f7", MUTED = "#8b98a3";

  /* ---------- procedural surface maps (height -> normal + roughness) ---------- */
  function noiseCanvas(n, cells, seed, blur) {
    var r = rng(seed), c = cv(n), g = c.getContext("2d"), s = n / cells;
    for (var y = 0; y < cells; y++) for (var x = 0; x < cells; x++) { var v = Math.floor(r() * 255); g.fillStyle = "rgb(" + v + "," + v + "," + v + ")"; g.fillRect(x * s, y * s, s + 1, s + 1); }
    if (!blur) return c; var c2 = cv(n), g2 = c2.getContext("2d"); g2.filter = "blur(" + blur + "px)"; g2.drawImage(c, 0, 0); return c2;
  }
  function heightToNormal(src, strength) {
    var n = src.width, d = src.getContext("2d").getImageData(0, 0, n, n).data, out = cv(n), og = out.getContext("2d"), img = og.createImageData(n, n), o = img.data;
    function h(x, y) { x = (x + n) % n; y = (y + n) % n; return d[(y * n + x) * 4] / 255; }
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      var dx = (h(x + 1, y) - h(x - 1, y)) * strength, dy = (h(x, y + 1) - h(x, y - 1)) * strength, l = Math.sqrt(dx * dx + dy * dy + 1), i = (y * n + x) * 4;
      o[i] = (-dx / l * 0.5 + 0.5) * 255; o[i + 1] = (-dy / l * 0.5 + 0.5) * 255; o[i + 2] = (1 / l * 0.5 + 0.5) * 255; o[i + 3] = 255;
    }
    og.putImageData(img, 0, 0); return out;
  }
  var TS = HIGH ? 512 : 256;
  /* wet asphalt: grain + puddles (puddles are smooth and mirror-like) */
  var asphalt = (function () {
    var hgt = noiseCanvas(TS, TS / 2, 11, 0), g = hgt.getContext("2d");
    g.globalAlpha = 0.5; g.drawImage(noiseCanvas(TS, 24, 12, 3), 0, 0); g.globalAlpha = 1;
    var rough = cv(TS), rg = rough.getContext("2d"); rg.fillStyle = "#c8c8c8"; rg.fillRect(0, 0, TS, TS);
    var pud = noiseCanvas(TS, 6, 13, TS / 24), pd = pud.getContext("2d").getImageData(0, 0, TS, TS).data, ri = rg.getImageData(0, 0, TS, TS), rd = ri.data, gr = noiseCanvas(TS, TS / 4, 14, 0).getContext("2d").getImageData(0, 0, TS, TS).data;
    for (var i = 0; i < rd.length; i += 4) { var p = pd[i] / 255, wet = p > 0.58 ? Math.min(1, (p - 0.58) * 6) : 0; var v = (0.62 + gr[i] / 255 * 0.3) * (1 - wet) + 0.05 * wet; rd[i] = rd[i + 1] = rd[i + 2] = v * 255; }
    rg.putImageData(ri, 0, 0);
    return { normal: ctex(heightToNormal(hgt, 2.2), true, true), rough: ctex(rough, true, true) };
  })();
  /* polished black terrazzo for the atrium */
  var terrazzo = (function () {
    var c = cv(TS), g = c.getContext("2d"), r = rng(21); g.fillStyle = "#07080a"; g.fillRect(0, 0, TS, TS);
    for (var i = 0; i < TS * 6; i++) { var v = r(); g.fillStyle = v < 0.7 ? "rgba(60,66,72," + (0.3 + r() * 0.4) + ")" : v < 0.95 ? "rgba(140,150,158,0.5)" : "rgba(0,200,225,0.35)"; var s = 0.6 + r() * (TS / 220); g.fillRect(r() * TS, r() * TS, s, s); }
    g.strokeStyle = "rgba(0,0,0,0.85)"; g.lineWidth = 2; g.strokeRect(1, 1, TS - 2, TS - 2);
    return ctex(c, true);
  })();
  var brushed = (function () {
    var c = cv(TS), g = c.getContext("2d"), r = rng(31); g.fillStyle = "#808080"; g.fillRect(0, 0, TS, TS);
    for (var i = 0; i < TS * 3; i++) { var y = r() * TS, v = 90 + r() * 80; g.fillStyle = "rgba(" + v + "," + v + "," + v + ",0.35)"; g.fillRect(0, y, TS, 0.6 + r()); }
    return ctex(c, true, true);
  })();
  var concreteN = ctex(heightToNormal(noiseCanvas(TS, TS / 3, 41, 1), 1.6), true, true);

  /* ================= materials ================= */
  var M = {
    asphalt: new THREE.MeshStandardMaterial({ color: 0x15171a, roughnessMap: asphalt.rough, normalMap: asphalt.normal, normalScale: new THREE.Vector2(0.6, 0.6), metalness: 0.05 }),
    pavement: new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.72, normalMap: concreteN, normalScale: new THREE.Vector2(0.4, 0.4) }),
    granite: new THREE.MeshPhysicalMaterial({ color: 0x0a0b0d, roughness: 0.16, metalness: 0.0, clearcoat: 0.8, clearcoatRoughness: 0.12, normalMap: concreteN, normalScale: new THREE.Vector2(0.08, 0.08) }),
    terrazzo: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: terrazzo, roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06 }),
    curb: new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.8, normalMap: concreteN }),
    black: new THREE.MeshStandardMaterial({ color: 0x060709, roughness: 0.42, metalness: 0.55 }),
    matte: new THREE.MeshStandardMaterial({ color: 0x0a0b0d, roughness: 0.85, metalness: 0.05 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.32, metalness: 0.95, roughnessMap: brushed }),
    darkSteel: new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.3, metalness: 0.9, roughnessMap: brushed }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x0b1318, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false, clearcoat: 1, side: THREE.DoubleSide, envMapIntensity: 1.6 }),
    tint: new THREE.MeshPhysicalMaterial({ color: 0x050a0d, roughness: 0.05, metalness: 0.8, transparent: true, opacity: 0.55, depthWrite: false, clearcoat: 1, envMapIntensity: 1.4 }),
    paint: new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x0a0e0d, roughness: 0.8 }),
    bark: new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: 0.95 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.9 }),
    plant: new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.6, metalness: 0.7 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.5, metalness: 0.05 })
  };
  M.asphalt.roughness = 1;
  var GLOWS = [];
  function emis(color, base, opts) { var m = new THREE.MeshStandardMaterial(Object.assign({ color: 0x000000, emissive: color, emissiveIntensity: base, roughness: 0.4 }, opts || {})); m.userData.base = base; GLOWS.push(m); return m; }
  function glowTex(tex, base, opts) { return emis(0xffffff, base, Object.assign({ emissiveMap: tex }, opts || {})); }
  M.led = emis(0xe9f4ff, 2.4); M.cyan = emis(0x00d9ef, 2.2); M.red = emis(0xff2a3c, 2.0); M.cyanSoft = emis(0x00d9ef, 0.9); M.warm = emis(0xffe2c2, 1.6);
  M.sigOff = new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.4 });

  /* ================= static batching + colliders ================= */
  var batches = new Map(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _one = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
  function put(geo, mat, x, y, z, ry, rx, shadow) {
    _e.set(rx || 0, ry || 0, 0); _q.setFromEuler(_e); _p.set(x, y, z); _m.compose(_p, _q, _one);
    var g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(_m);
    ["uv1", "uv2"].forEach(function (a) { if (g.attributes[a]) g.deleteAttribute(a); });
    var k = mat.uuid + (shadow ? ":s" : ""); if (!batches.has(k)) batches.set(k, { mat: mat, geos: [], shadow: !!shadow }); batches.get(k).geos.push(g);
  }
  function worldUV(g, w, h, d, s) {
    var uv = g.attributes.uv, spans = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (var f = 0; f < 6; f++) for (var k = 0; k < 4; k++) { var i = f * 4 + k; uv.setXY(i, uv.getX(i) * spans[f][0] / s, uv.getY(i) * spans[f][1] / s); }
    return g;
  }
  function box(w, h, d, mat, x, y, z, ry, shadow, uvs) { var g = new THREE.BoxGeometry(w, h, d); if (uvs) worldUV(g, w, h, d, uvs); put(g, mat, x, y, z, ry, 0, shadow); }
  function plane(w, h, u, v, mat, x, y, z, ry, rx) { var g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v); put(g, mat, x, y, z, ry, rx, false); }
  function flush() {
    batches.forEach(function (b) { var geo = THREE.BufferGeometryUtils.mergeGeometries(b.geos, false); if (!geo) return; var mesh = new THREE.Mesh(geo, b.mat); mesh.castShadow = b.shadow; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.updateMatrix(); scene.add(mesh); });
    batches.clear();
  }
  var solids = [];             /* [x0, x1, z0, z1, tag] the walker cannot enter */
  function solid(x0, x1, z0, z1, tag) { var s = [Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1), tag || ""]; solids.push(s); return s; }
  var walkable = [];           /* meshes a tap can walk to */

  /* ================= signs ================= */
  function sign(lines, w, h, opts) {
    opts = opts || {}; var c = cv(w, h), g = c.getContext("2d");
    g.fillStyle = opts.bg || "#020304"; g.fillRect(0, 0, w, h);
    if (opts.frame) { g.strokeStyle = opts.frame; g.lineWidth = Math.max(3, h * 0.025); g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth); }
    var total = lines.reduce(function (s, l) { return s + l.size * (l.lh || 1.22); }, 0), y = (h - total) / 2;
    lines.forEach(function (l) {
      g.font = (l.weight || 700) + " " + l.size + "px " + (l.font || SANS); g.textAlign = l.align || "center"; g.textBaseline = "top"; g.fillStyle = l.color || INK;
      try { g.letterSpacing = (l.track || 0) + "px"; } catch (e) {}
      g.fillText(l.text, l.align === "left" ? w * 0.06 : w / 2, y + l.size * 0.1, w * 0.9); try { g.letterSpacing = "0px"; } catch (e) {}
      y += l.size * (l.lh || 1.22);
    });
    return ctex(c);
  }

  /* ================= the city: Tokyo 2028 ================= */
  var ROADS = [-185, -135, -85, -35, 35, 85, 135, 185], RW = 10, EXT = 235;
  (function ground() {
    var far = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.95 }));
    far.rotation.x = -Math.PI / 2; far.position.y = -0.03; far.receiveShadow = true; scene.add(far); walkable.push(far);
    function road(x, z, w, d) { var g = new THREE.PlaneGeometry(w, d), uv = g.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, (x + (uv.getX(i) - 0.5) * w) / 9, (z - (uv.getY(i) - 0.5) * d) / 9); put(g, M.asphalt, x, 0.012, z, 0, -Math.PI / 2, false); }
    ROADS.forEach(function (r) { road(0, r, 2 * EXT, RW); road(r, 0, RW, 2 * EXT); });
    ROADS.forEach(function (r) {
      for (var s = -EXT; s < EXT; s += 6) { if (ROADS.some(function (o) { return Math.abs(s + 1.5 - o) < RW / 2 + 3.5; })) continue; box(0.14, 0.01, 3, M.paint, r, 0.022, s + 1.5); box(3, 0.01, 0.14, M.paint, s + 1.5, 0.022, r); }
    });
    function zebra(cx, cz, alongX) { for (var k = -RW / 2 + 0.8; k <= RW / 2 - 0.8; k += 1.1) { if (alongX) box(0.55, 0.012, 3.2, M.paint, cx + k, 0.024, cz); else box(3.2, 0.012, 0.55, M.paint, cx, 0.024, cz + k); } }
    ROADS.forEach(function (rx) { ROADS.forEach(function (rz) { if (Math.hypot(rx, rz) > 150) return; zebra(rx, rz + RW / 2 + 2.2, true); zebra(rx, rz - RW / 2 - 2.2, true); zebra(rx + RW / 2 + 2.2, rz, false); zebra(rx - RW / 2 - 2.2, rz, false); }); });
    zebra(0, 35, true);
  })();
  var EDGES = [-EXT + 5, -185, -135, -85, -35, 35, 85, 135, 185, EXT - 5], blocks = [], pads = [];
  for (var bi = 0; bi < EDGES.length - 1; bi++) for (var bj = 0; bj < EDGES.length - 1; bj++) {
    var x0 = EDGES[bi] + (bi === 0 ? 0 : RW / 2), x1 = EDGES[bi + 1] - (bi === EDGES.length - 2 ? 0 : RW / 2);
    var z0 = EDGES[bj] + (bj === 0 ? 0 : RW / 2), z1 = EDGES[bj + 1] - (bj === EDGES.length - 2 ? 0 : RW / 2);
    var isHQ = x0 < 0 && x1 > 0 && z0 < 0 && z1 > 0;
    box(x1 - x0, 0.15, z1 - z0, isHQ ? M.granite : M.pavement, (x0 + x1) / 2, 0.075, (z0 + z1) / 2, 0, false, isHQ ? 0 : 4);
    box(x1 - x0, 0.17, 0.25, M.curb, (x0 + x1) / 2, 0.085, z0 + 0.12); box(x1 - x0, 0.17, 0.25, M.curb, (x0 + x1) / 2, 0.085, z1 - 0.12);
    box(0.25, 0.17, z1 - z0, M.curb, x0 + 0.12, 0.085, (z0 + z1) / 2); box(0.25, 0.17, z1 - z0, M.curb, x1 - 0.12, 0.085, (z0 + z1) / 2);
    pads.push([x0, x1, z0, z1]);
    if (!isHQ) blocks.push([x0, x1, z0, z1]);
  }
  /* office curtain walls: 8 x 8 cells a tile, spandrels, mullions, mostly cool light */
  function officeTex(seed, warm, lit) {
    var r = rng(seed), base = cv(256), glow = cv(256), g = base.getContext("2d"), e = glow.getContext("2d");
    g.fillStyle = "#050608"; g.fillRect(0, 0, 256, 256); e.fillStyle = "#000"; e.fillRect(0, 0, 256, 256);
    for (var y = 0; y < 8; y++) { var on = r() < 0.8; for (var x = 0; x < 8; x++) {
      var px = x * 32 + 2, py = y * 32 + 8, gl = g.createLinearGradient(0, py, 0, py + 22); gl.addColorStop(0, "#141c24"); gl.addColorStop(1, "#080b0f"); g.fillStyle = gl; g.fillRect(px, py, 28, 22);
      if (on && r() < lit) { var t = r(), col = warm && t < 0.35 ? [255, 214, 172] : t < 0.94 ? [212, 232, 246] : [110, 226, 242], a = 0.3 + r() * 0.5;
        e.fillStyle = "rgba(" + col.join(",") + "," + a + ")"; e.fillRect(px, py, 28, 22); e.fillStyle = "rgba(0,0,0,0.5)"; e.fillRect(px, py + 14 + r() * 5, 28, 1.5); g.fillStyle = "rgba(" + col.join(",") + ",0.3)"; g.fillRect(px, py, 28, 22); }
    } g.fillStyle = "#030304"; g.fillRect(0, y * 32, 256, 7); }
    for (var m = 0; m < 8; m++) { g.fillStyle = "#020203"; g.fillRect(m * 32, 0, 2, 256); }
    return { map: ctex(base, true), emi: ctex(glow, true) };
  }
  var OFFICE = [officeTex(11, true, 0.48), officeTex(29, false, 0.4), officeTex(47, true, 0.3), officeTex(83, false, 0.56)].map(function (t) {
    var m = new THREE.MeshStandardMaterial({ color: 0xffffff, map: t.map, emissive: 0xffffff, emissiveMap: t.emi, emissiveIntensity: 0.85, roughness: 0.18, metalness: 0.7 }); m.userData.base = 0.85; GLOWS.push(m); return m;
  });
  function shopTex(seed) {
    var r = rng(seed), c = cv(256, 128), g = c.getContext("2d"), tone = ["#3f4a54", "#55473a", "#2f3d48", "#463a3c"][seed % 4], bg = g.createLinearGradient(0, 0, 0, 128);
    bg.addColorStop(0, tone); bg.addColorStop(1, "#0b0c0e"); g.fillStyle = bg; g.fillRect(0, 0, 256, 128); g.fillStyle = "rgba(235,245,250,0.55)"; g.fillRect(0, 0, 256, 6);
    for (var y = 30; y < 120; y += 30) { g.fillStyle = "rgba(0,0,0,0.6)"; g.fillRect(0, y + 18, 256, 4); for (var x = 4; x < 252; x += 7 + r() * 9) { g.fillStyle = ["#d9dde1", "#9aa6b0", "#c43b45", "#2bb7c8", "#6b737b", "#eef2f4"][Math.floor(r() * 6)]; var w = 4 + r() * 7, hh = 6 + r() * 12; g.fillRect(x, y + 18 - hh, w, hh); } }
    for (var m = 0; m < 256; m += 64) { g.fillStyle = "#050607"; g.fillRect(m, 0, 3, 128); }
    return ctex(c, true);
  }
  var SHOPS = [1, 2, 3, 4, 5, 6].map(function (s) { return glowTex(shopTex(s), 0.85, { color: 0x111315, roughness: 0.15, metalness: 0.4 }); });
  var SHOP_NAMES = [["\u30b3\u30f3\u30d3\u30cb 24H", "24H MART", INK], ["\u30ab\u30d5\u30a7", "CAFE", CYAN], ["\u66f8\u5e97 BOOKS", "BOOKS", INK], ["\u85ac\u5c40", "PHARMACY", CYAN], ["\u30e9\u30fc\u30e1\u30f3", "RAMEN", RED],
    ["33.3FM RECORDS", "33.3FM RECORDS", RED], ["\u5bff\u53f8", "SUSHI", INK], ["CHAOS MALL", "CHAOS MALL", CYAN], ["\u30d9\u30fc\u30ab\u30ea\u30fc", "BAKERY", INK], ["\u4e0d\u52d5\u7523", "REAL ESTATE", MUTED], ["\u30b8\u30e0 24H", "GYM 24H", CYAN], ["\u5c45\u9152\u5c4b", "IZAKAYA", RED]];
  var SHOP_SIGNS = SHOP_NAMES.map(function (s) { return glowTex(sign([{ text: JP ? s[0] : s[1], size: 58, color: s[2], track: 4, font: JP ? JFONT : MONO }], 512, 96), 1.0); });
  var aviation = [], crownSpots = [];
  function tower(x0, x1, z0, z1, h) {
    var w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, m = OFFICE[Math.floor(R() * OFFICE.length)], pod = h > 40 ? 6.5 : 0, fh = h - pod, fy = pod + fh / 2;
    plane(w, fh, w / 12.8, fh / 28, m, cx, fy, z1, 0); plane(w, fh, w / 12.8, fh / 28, m, cx, fy, z0, Math.PI);
    plane(d, fh, d / 12.8, fh / 28, m, x1, fy, cz, Math.PI / 2); plane(d, fh, d / 12.8, fh / 28, m, x0, fy, cz, -Math.PI / 2);
    box(w - 0.2, h - 0.2, d - 0.2, M.black, cx, h / 2, cz, 0, true); plane(w, d, 1, 1, M.roof, cx, h + 0.02, cz, 0, -Math.PI / 2);
    box(w + 0.3, 0.9, 0.3, M.black, cx, h + 0.45, z1); box(w + 0.3, 0.9, 0.3, M.black, cx, h + 0.45, z0); box(0.3, 0.9, d, M.black, x1, h + 0.45, cz); box(0.3, 0.9, d, M.black, x0, h + 0.45, cz);
    if (pod) { box(w + 1.2, pod, d + 1.2, M.black, cx, pod / 2 + 0.15, cz); plane(w * 0.8, 3.6, 2, 1, SHOPS[Math.floor(R() * SHOPS.length)], cx, 2.2, z1 + 0.62, 0); box(w + 1.8, 0.25, 1.8, M.steel, cx, 4.4, z1 + 1.2); }
    for (var f = Math.max(pod, 3.5) + 14; f < h - 2; f += 14) box(w + 0.25, 0.22, d + 0.25, M.black, cx, f, cz);
    for (var k = 0, n = 1 + Math.floor(R() * 3); k < n; k++) box(2 + R() * 4, 1.2 + R() * 2, 2 + R() * 3, M.plant, cx + (R() - 0.5) * (w - 6), h + 0.8, cz + (R() - 0.5) * (d - 6));
    if (h > 55) aviation.push(x0 + 0.6, h + 1.2, z1 - 0.6, x1 - 0.6, h + 1.2, z0 + 0.6);
    if (h > 110) { box(0.5, 14, 0.5, M.steel, cx, h + 7, cz); aviation.push(cx, h + 14.4, cz); }
    solid(x0 - (pod ? 0.6 : 0) - 0.3, x1 + (pod ? 0.6 : 0) + 0.3, z0 - (pod ? 0.6 : 0) - 0.3, z1 + (pod ? 0.6 : 0) + 0.3);
    return { cx: cx, cz: cz, w: w, h: h, z1: z1 };
  }
  function facing(x0, x1, z0, z1) { var cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; return Math.abs(cx) > Math.abs(cz) ? [-Math.sign(cx), 0] : [0, -Math.sign(cz)]; }
  function shopRow(x0, x1, z0, z1) {
    var h = 4.6 + R() * 1.6, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, f = facing(x0, x1, z0, z1);
    box(w, h, d, M.black, cx, h / 2 + 0.15, cz, 0, true); box(w + 0.2, 0.5, d + 0.2, M.darkSteel, cx, h + 0.4, cz);
    var len = f[0] ? d : w, ry = f[0] ? (f[0] > 0 ? Math.PI / 2 : -Math.PI / 2) : (f[1] > 0 ? 0 : Math.PI);
    var fx = f[0] ? (f[0] > 0 ? x1 : x0) + f[0] * 0.03 : cx, fz = f[1] ? (f[1] > 0 ? z1 : z0) + f[1] * 0.03 : cz;
    plane(len - 0.6, 2.7, (len - 0.6) / 6, 1, SHOPS[Math.floor(R() * SHOPS.length)], fx, 1.55, fz, ry);
    plane(len - 0.6, 1.2, (len - 0.6) / 12.8, 1.2 / 3.5, OFFICE[Math.floor(R() * 4)], fx, h - 0.9, fz, ry);
    var sm = SHOP_SIGNS[Math.floor(R() * SHOP_SIGNS.length)], sw = Math.min(len - 1.5, 6.4), aw = f[0] ? [0.9, 0.16, len - 0.4] : [len - 0.4, 0.16, 0.9];
    box(aw[0], aw[1], aw[2], M.steel, fx + f[0] * 0.45, 3.1, fz + f[1] * 0.45); plane(sw, sw / 5.33, 1, 1, sm, fx + f[0] * 0.04, 3.65, fz + f[1] * 0.04, ry);
    solid(x0 - 0.3, x1 + 0.3, z0 - 0.3, z1 + 0.3);
  }
  var talls = [];
  blocks.forEach(function (b) {
    var bx0 = b[0] + 1.5, bx1 = b[1] - 1.5, bz0 = b[2] + 1.5, bz1 = b[3] - 1.5, nx = bx1 - bx0 > 30 ? 2 : 1, nz = bz1 - bz0 > 30 ? 2 : 1;
    for (var i = 0; i < nx; i++) for (var j = 0; j < nz; j++) {
      var lx0 = bx0 + (bx1 - bx0) * i / nx, lx1 = bx0 + (bx1 - bx0) * (i + 1) / nx, lz0 = bz0 + (bz1 - bz0) * j / nz, lz1 = bz0 + (bz1 - bz0) * (j + 1) / nz, ins = 1 + R() * 2.2;
      lx0 += ins; lx1 -= ins; lz0 += ins; lz1 -= ins;
      var near = Math.hypot(Math.max(lx0, Math.min(0, lx1)), Math.max(lz0, Math.min(0, lz1)));
      if (near < 60) { shopRow(lx0, lx1, lz0, lz1); continue; }
      var h = near < 110 ? 22 + R() * 34 : near < 170 ? 34 + R() * 62 : 46 + R() * 96; if (R() < 0.06 && near > 110) h = 150 + R() * 40;
      talls.push(tower(lx0, lx1, lz0, lz1, h));
    }
  });
  talls.filter(function (t) { return t.cz < -40 && Math.abs(t.cx) > 40 && Math.abs(t.cx) < 140 && t.h > 50; }).sort(function (a, b) { return b.h - a.h; }).slice(0, 2).forEach(function (t, i) {
    var txt = [[{ text: "AGENTROPOLIS", size: 96, color: CYAN, track: 10 }, { text: JP ? "\u6771\u4eac \u00b7 TOKYO 2028" : "TOKYO 2028", size: 44, color: INK, track: 6, font: MONO }],
      [{ text: "NEURO META X", size: 84, color: INK, track: 10 }, { text: "WIRED CHAOS", size: 40, color: CYAN, track: 8, font: MONO }]][i];
    var sw = Math.min(t.w - 2, 26); plane(sw, sw / 4, 1, 1, glowTex(sign(txt, 1024, 256), 1.1), t.cx, t.h - sw / 8 - 1.5, t.z1 + 0.08, 0);
  });

  /* street furniture */
  var poolTex = (function () { var c = cv(128), g = c.getContext("2d"), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, "rgba(220,238,255,0.5)"); gr.addColorStop(0.45, "rgba(200,228,255,0.14)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return ctex(c); })();
  var poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 });
  function lamp(x, z, dx, dz) {
    box(0.16, 7, 0.16, M.steel, x, 3.65, z, 0, true); box(dx ? 1.8 : 0.1, 0.1, dz ? 1.8 : 0.1, M.steel, x + dx * 0.9, 7.1, z + dz * 0.9);
    box(dx ? 0.7 : 0.32, 0.12, dz ? 0.7 : 0.32, M.black, x + dx * 1.75, 7.05, z + dz * 1.75); box(dx ? 0.6 : 0.24, 0.03, dz ? 0.6 : 0.24, M.led, x + dx * 1.75, 6.98, z + dz * 1.75);
    plane(11, 11, 1, 1, poolMat, x + dx * 2.6, 0.17, z + dz * 2.6, 0, -Math.PI / 2); solid(x - 0.2, x + 0.2, z - 0.2, z + 0.2);
  }
  ROADS.forEach(function (r) {
    if (Math.abs(r) > 90) return;
    for (var s = -110; s <= 110; s += 16) { if (ROADS.some(function (o) { return Math.abs(s - o) < RW / 2 + 3; })) continue; var side = Math.round(s / 16) % 2 === 0 ? 1 : -1; lamp(s, r + side * (RW / 2 + 0.6), 0, -side); lamp(r + side * (RW / 2 + 0.6), s, -side, 0); }
  });
  function clump(r, seed) {
    var g = new THREE.IcosahedronGeometry(r, 3), p = g.attributes.position, v = new THREE.Vector3();
    for (var i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); var n = Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 - seed) * Math.sin(v.z * 3.7 + seed * 0.5); v.multiplyScalar(1 + n * 0.22 + Math.sin(v.x * 11 + v.z * 13 + seed) * 0.05); p.setXYZ(i, v.x, v.y * 0.82, v.z); }
    g.computeVertexNormals(); return g;
  }
  function tree(x, z, s, y0) {
    y0 = y0 || 0.15; put(new THREE.CylinderGeometry(0.1 * s, 0.17 * s, 3.4 * s, 10), M.bark, x, 1.7 * s + y0, z, 0, 0, true);
    for (var k = 0; k < 9; k++) { var a = k / 9 * Math.PI * 2 + R(), rr = k === 0 ? 0 : (0.6 + R() * 0.6) * s; put(clump((0.8 + R() * 0.45) * s, R() * 10), M.leaf, x + Math.cos(a) * rr, (3.7 + R() * 1.3) * s + y0, z + Math.sin(a) * rr, R() * 3, 0, true); }
    solid(x - 0.3, x + 0.3, z - 0.3, z + 0.3);
  }
  for (var tx = -26; tx <= 26; tx += 6.5) { if (Math.abs(tx) < 7) continue; tree(tx, 41.6, 1); }
  for (var tz = -26; tz <= 26; tz += 7) { tree(41.6, tz, 1); tree(-41.6, tz, 1); }
  [-6.4, 6.4].forEach(function (x) { [29.4, 40.6].forEach(function (z) {
    var fz = z < 35 ? 0.16 : -0.16; box(0.14, 4.6, 0.14, M.steel, x, 2.45, z, 0, true); box(0.36, 0.95, 0.3, M.black, x, 4.4, z);
    box(0.2, 0.2, 0.02, M.red, x, 4.68, z + fz); box(0.2, 0.2, 0.02, M.sigOff, x, 4.4, z + fz); box(0.2, 0.2, 0.02, M.sigOff, x, 4.12, z + fz);
    box(0.3, 0.55, 0.22, M.black, x + (x < 0 ? 0.32 : -0.32), 2.6, z); box(0.2, 0.18, 0.02, M.cyan, x + (x < 0 ? 0.32 : -0.32), 2.48, z - fz * 0.75);
  }); });

  /* elevated line and commuter train */
  var VZ = -85, VY = 10.5;
  box(2 * EXT, 1.1, 9, M.black, 0, VY - 0.55, VZ, 0, true); box(2 * EXT, 1.0, 0.3, M.pavement, 0, VY + 0.5, VZ + 4.35); box(2 * EXT, 1.0, 0.3, M.pavement, 0, VY + 0.5, VZ - 4.35);
  for (var px = -EXT + 10; px < EXT; px += 24) { if (ROADS.some(function (o) { return Math.abs(px - o) < RW / 2 + 1; })) continue; box(1.4, VY - 1.1, 2.4, M.pavement, px, (VY - 1.1) / 2, VZ, 0, true); }
  var train = new THREE.Group(), trainBody = new THREE.MeshStandardMaterial({ color: 0xc7ccd2, roughness: 0.3, metalness: 0.8 }), trainWin = emis(0xdcecf6, 1.2), trainStripe = emis(0x00d9ef, 1.4);
  for (var c3 = 0; c3 < 6; c3++) { var car = new THREE.Mesh(new THREE.BoxGeometry(19.4, 3.1, 2.9), trainBody); car.position.x = c3 * 20; car.castShadow = true; train.add(car);
    var wn = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.9, 2.94), trainWin); wn.position.set(c3 * 20, 0.45, 0); train.add(wn); var st = new THREE.Mesh(new THREE.BoxGeometry(19.4, 0.16, 2.95), trainStripe); st.position.set(c3 * 20, -0.55, 0); train.add(st); }
  train.position.set(-300, VY + 1.65, VZ + 1.6); scene.add(train);

  /* traffic: black taxis and white cars */
  var NC = HIGH ? 26 : 14, bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 0.85, 1.8), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.7, clearcoat: 1, clearcoatRoughness: 0.05 }), NC);
  var tops = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 0.62, 1.62), new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.05, metalness: 0.9 }), NC);
  var lg = new THREE.BoxGeometry(0.05, 0.16, 1.5), heads = new THREE.InstancedMesh(lg, emis(0xf1f7ff, 3.0), NC), tails = new THREE.InstancedMesh(lg, emis(0xff2236, 2.4), NC), roofs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.22, 0.24), emis(0x00d9ef, 1.6), NC);
  [bodies, tops].forEach(function (m) { m.castShadow = true; m.receiveShadow = true; });
  [bodies, tops, heads, tails, roofs].forEach(function (m) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); });
  var cars = [], LANES = [[35, 1], [-35, 1], [35, 0], [-35, 0], [85, 1], [-85, 0]];
  for (var ci = 0; ci < NC; ci++) { var L = LANES[ci % LANES.length], dir = ci % 2 ? 1 : -1, taxi = R() < 0.4; cars.push({ ax: L[1] === 1, line: L[0] + dir * 2.4, dir: dir, s: -EXT + R() * 2 * EXT, v: (9 + R() * 6) * (reduced ? 0.4 : 1), taxi: taxi }); bodies.setColorAt(ci, new THREE.Color(taxi ? 0x0b0c0e : R() < 0.6 ? 0xdfe3e7 : 0x4a5058)); }
  bodies.instanceColor.needsUpdate = true;
  var _hide = new THREE.Matrix4().makeScale(0, 0, 0), _cm = new THREE.Matrix4(), _cq = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _cp = new THREE.Vector3(), _off = new THREE.Vector3();
  function placeCars() {
    cars.forEach(function (c, i) {
      _cq.setFromAxisAngle(_up, c.ax ? (c.dir > 0 ? 0 : Math.PI) : (c.dir > 0 ? -Math.PI / 2 : Math.PI / 2));
      var x = c.ax ? c.s : c.line, z = c.ax ? c.line : c.s;
      function set(m, ox, oy, oz) { _off.set(ox, oy, oz).applyQuaternion(_cq); _cp.set(x + _off.x, oy, z + _off.z); _cm.compose(_cp, _cq, _one); m.setMatrixAt(i, _cm); }
      set(bodies, 0, 0.62, 0); set(tops, -0.25, 1.33, 0); set(heads, 2.21, 0.72, 0); set(tails, -2.21, 0.74, 0); if (c.taxi) set(roofs, -0.3, 1.76, 0); else roofs.setMatrixAt(i, _hide);
    });
    [bodies, tops, heads, tails, roofs].forEach(function (m) { m.instanceMatrix.needsUpdate = true; });
  }
  placeCars();

  /* ================= the ACB54 tower ================= */
  var HQ = { x0: -14, x1: 14, z0: -26, z1: -4, atrium: 9 };
  var atriumY = 0.15;
  (function hq() {
    var W = HQ.x1 - HQ.x0, D = HQ.z1 - HQ.z0, cz = (HQ.z0 + HQ.z1) / 2, A = HQ.atrium;
    var hqGlass = new THREE.MeshStandardMaterial({ color: 0xffffff, map: OFFICE[1].map, emissive: 0xffffff, emissiveMap: OFFICE[1].emissiveMap, emissiveIntensity: 0.55, roughness: 0.06, metalness: 0.92 });
    hqGlass.userData.base = 0.55; GLOWS.push(hqGlass);
    /* shaft 1: 9 to 66 m, setback 2: 66 to 112 m, crown to 150 m */
    function shaft(x0, x1, z0, z1, y0, y1) {
      var w = x1 - x0, d = z1 - z0, h = y1 - y0, cx = (x0 + x1) / 2, czz = (z0 + z1) / 2, yc = (y0 + y1) / 2;
      plane(w, h, w / 12.8, h / 28, hqGlass, cx, yc, z1, 0); plane(w, h, w / 12.8, h / 28, hqGlass, cx, yc, z0, Math.PI);
      plane(d, h, d / 12.8, h / 28, hqGlass, x1, yc, czz, Math.PI / 2); plane(d, h, d / 12.8, h / 28, hqGlass, x0, yc, czz, -Math.PI / 2);
      box(w - 0.3, h, d - 0.3, M.black, cx, yc, czz, 0, true);
      [[x0, z1], [x1, z1], [x0, z0], [x1, z0]].forEach(function (c) { box(0.5, h, 0.5, M.darkSteel, c[0], yc, c[1]); box(0.06, h, 0.06, M.cyanSoft, c[0] + (c[0] < 0 ? -0.26 : 0.26), yc, c[1] + (c[1] > cz ? 0.26 : -0.26)); });
      box(w + 0.8, 0.6, d + 0.8, M.darkSteel, cx, y1 + 0.3, czz, 0, true);
    }
    shaft(HQ.x0, HQ.x1, HQ.z0, HQ.z1, A + 0.15, 66);
    shaft(-11, 11, -23, -7, 66.9, 112);
    shaft(-8, 8, -20, -10, 112.9, 150);
    var crown = glowTex(sign([{ text: "ACB54", size: 150, color: INK, track: 16, weight: 800 }, { text: JP ? "\u30a8\u30fc\u30b8\u30a7\u30f3\u30c8\u4fe1\u7528\u5c40  \u00b7  AGENT CREDIT BUREAU" : "AGENT CREDIT BUREAU", size: 40, color: CYAN, track: 6, font: MONO }], 1024, 300), 1.3);
    plane(14, 4.1, 1, 1, crown, 0, 144, -9.94, 0); plane(14, 4.1, 1, 1, crown, 0, 144, -20.06, Math.PI);
    box(0.4, 18, 0.4, M.steel, 0, 159, -15); aviation.push(-8, 151, -10, 8, 151, -10, -8, 151, -20, 8, 151, -20, 0, 168.4, -15, -11, 113, -7, 11, 113, -7, -14, 67, -4, 14, 67, -4);
    /* atrium envelope: glass front and sides with black steel mullions, solid back */
    var FZ = HQ.z1, FY = atriumY + A / 2;
    [[HQ.x0, -3.2], [3.2, HQ.x1]].forEach(function (seg) { var w = seg[1] - seg[0]; box(w, A, 0.06, M.glass, (seg[0] + seg[1]) / 2, FY, FZ); solid(seg[0], seg[1], FZ - 0.25, FZ + 0.25); });
    box(6.4, A - 3.4, 0.06, M.glass, 0, atriumY + 3.4 + (A - 3.4) / 2, FZ);
    for (var mx = HQ.x0; mx <= HQ.x1 + 0.01; mx += 2.4) box(0.12, A, 0.3, M.darkSteel, mx, FY, FZ, 0, true);
    box(W, 0.4, 0.4, M.darkSteel, 0, atriumY + 3.3, FZ); box(W, 0.5, 0.5, M.darkSteel, 0, atriumY + A, FZ);
    [HQ.x0, HQ.x1].forEach(function (x) { box(0.06, A, D, M.glass, x, FY, cz); for (var mz = HQ.z0; mz <= HQ.z1; mz += 2.4) box(0.3, A, 0.12, M.darkSteel, x, FY, mz, 0, true); solid(x - 0.25, x + 0.25, HQ.z0, HQ.z1); });
    box(W, A, 0.4, M.black, 0, FY, HQ.z0 - 0.2, 0, true); solid(HQ.x0, HQ.x1, HQ.z0 - 0.5, HQ.z0 + 0.1);
    /* interior shell: terrazzo floor, slatted ceiling with linear light */
    var fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), M.terrazzo); fl.rotation.x = -Math.PI / 2; fl.position.set(0, atriumY + 0.006, cz); fl.receiveShadow = true;
    var uv = fl.geometry.attributes.uv; for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W / 3, uv.getY(i) * D / 3); scene.add(fl); walkable.push(fl);
    plane(W, D, 1, 1, M.matte, 0, atriumY + A - 0.02, cz, 0, Math.PI / 2);
    for (var sx = HQ.x0 + 1; sx < HQ.x1; sx += 0.6) box(0.08, 0.5, D - 0.4, M.wood, sx, atriumY + A - 0.3, cz);
    for (var lx = -10; lx <= 10; lx += 5) box(0.08, 0.03, D - 2, M.led, lx, atriumY + A - 0.56, cz);
    /* entrance canopy and sliding doors */
    box(10, 0.3, 4.6, M.darkSteel, 0, atriumY + 4.6, FZ + 2.3, 0, true); box(9.4, 0.03, 0.08, M.led, 0, atriumY + 4.44, FZ + 3.8); box(9.4, 0.03, 0.08, M.led, 0, atriumY + 4.44, FZ + 1.2);
    [-4.6, 4.6].forEach(function (x) { box(0.25, 4.6, 0.25, M.darkSteel, x, atriumY + 2.3, FZ + 4.4, 0, true); solid(x - 0.2, x + 0.2, FZ + 4.2, FZ + 4.6); });
    /* name on the canopy and the entry stone */
    plane(7, 0.62, 1, 1, glowTex(sign([{ text: "ACB54  \u00b7  AGENT CREDIT BUREAU", size: 64, color: INK, track: 10, weight: 700 }], 1024, 92, { bg: "#000" }), 1.2), 0, atriumY + 4.95, FZ + 4.62, 0);
  })();
  var doors = [];
  [-1, 1].forEach(function (s) { var d = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.3, 0.05), M.glass); d.position.set(s * 1.6, atriumY + 1.65, HQ.z1); scene.add(d); var fr = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 0.08), M.darkSteel); fr.position.y = 1.6; d.add(fr); doors.push({ mesh: d, side: s }); });
  var doorSolid = solid(-3.2, 3.2, HQ.z1 - 0.2, HQ.z1 + 0.2, "door"), doorOpen = 0;

  /* plaza: reflecting pool, benches, planters, trees, totem */
  (function plaza() {
    var pool = new THREE.Mesh(new THREE.BoxGeometry(14, 0.12, 5.5), new THREE.MeshPhysicalMaterial({ color: 0x010203, roughness: 0.02, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.0 }));
    pool.position.set(-12, 0.22, 16); pool.receiveShadow = true; scene.add(pool); box(14.4, 0.32, 0.2, M.darkSteel, -12, 0.31, 18.85); box(14.4, 0.32, 0.2, M.darkSteel, -12, 0.31, 13.15); box(0.2, 0.32, 5.9, M.darkSteel, -19.1, 0.31, 16); box(0.2, 0.32, 5.9, M.darkSteel, -4.9, 0.31, 16);
    box(14.2, 0.02, 0.04, M.cyan, -12, 0.47, 18.75); solid(-19.2, -4.8, 13, 19);
    for (var bx = 6; bx <= 20; bx += 7) { box(3.2, 0.45, 0.8, M.granite, bx, 0.38, 16, 0, true); box(3.0, 0.05, 0.04, M.cyanSoft, bx, 0.17, 16.42); solid(bx - 1.6, bx + 1.6, 15.6, 16.4); }
    [[-22, 6], [22, 6], [-22, 24], [22, 24], [-24, -16], [24, -16]].forEach(function (p) { box(3.4, 0.8, 3.4, M.darkSteel, p[0], 0.55, p[1], 0, true); solid(p[0] - 1.7, p[0] + 1.7, p[1] - 1.7, p[1] + 1.7); tree(p[0], p[1], 1.15, 0.95); });
    /* the ENTITY54 totem on the axis */
    box(1.2, 5.4, 0.5, M.black, 0, 2.85, 10, 0, true); solid(-0.7, 0.7, 9.7, 10.3);
    var tt = glowTex(sign([{ text: "ENTITY54", size: 64, color: RED, track: 8 }, { text: "DEFAULT DENY", size: 34, color: INK, track: 6, font: MONO }, { text: "SLIP REQUIRED", size: 26, color: MUTED, track: 4, font: MONO }], 256, 768, { bg: "#000" }), 1.2);
    plane(1.0, 3.0, 1, 1, tt, 0, 3.4, 10.26, 0); plane(1.0, 3.0, 1, 1, tt, 0, 3.4, 9.74, Math.PI);
    box(1.2, 0.05, 0.52, M.red, 0, 5.56, 10);
  })();

  /* ================= stations in the atrium ================= */
  var STAGE_Y = atriumY;
  var screens = [];
  function panel(lines, w, h, worldW, x, y, z, ry, opts) {
    var m = glowTex(sign(lines, w, h, opts), 1.0, { roughness: 0.25, metalness: 0.2 }); var mesh = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldW * h / w), m); mesh.position.set(x, y, z); mesh.rotation.y = ry || 0; scene.add(mesh); return mesh;
  }
  function glassRoom(x0, x1, z0, z1, doorX, accent) {
    var h = 3.2, y = STAGE_Y + h / 2;
    box(x1 - x0, h, 0.04, M.glass, (x0 + x1) / 2, y, z0); box(0.04, h, z1 - z0, M.glass, x0, y, (z0 + z1) / 2); box(0.04, h, z1 - z0, M.glass, x1, y, (z0 + z1) / 2);
    box(doorX - 0.8 - x0, h, 0.04, M.glass, (x0 + doorX - 0.8) / 2, y, z1); box(x1 - doorX - 0.8, h, 0.04, M.glass, (doorX + 0.8 + x1) / 2, y, z1);
    [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [doorX - 0.8, z1], [doorX + 0.8, z1]].forEach(function (c) { box(0.08, h, 0.08, M.darkSteel, c[0], y, c[1]); });
    box(x1 - x0, 0.08, 0.08, M.darkSteel, (x0 + x1) / 2, STAGE_Y + h, z1); box(x1 - x0 - 0.2, 0.02, 0.05, accent, (x0 + x1) / 2, STAGE_Y + 0.03, z1 - 0.06);
    solid(x0, doorX - 0.8, z1 - 0.15, z1 + 0.15); solid(doorX + 0.8, x1, z1 - 0.15, z1 + 0.15); solid(x0 - 0.15, x0 + 0.15, z0, z1); solid(x1 - 0.15, x1 + 0.15, z0, z1);
  }
  /* 1 · ENTITY54 gate: turnstiles with glass flaps across the atrium */
  var GATE_Z = -8, flaps = [], gateSolids = [], gateAllowed = false;
  (function gate() {
    [-4, -2, 0, 2, 4].forEach(function (x) { box(0.28, 1.02, 1.6, M.darkSteel, x, STAGE_Y + 0.51, GATE_Z, 0, true); box(0.3, 0.02, 1.5, M.cyanSoft, x, STAGE_Y + 1.03, GATE_Z); solid(x - 0.16, x + 0.16, GATE_Z - 0.8, GATE_Z + 0.8); });
    [-3, -1, 1, 3].forEach(function (x, i) {
      [-1, 1].forEach(function (s) {
        var piv = new THREE.Group(); piv.position.set(x + s * 0.86, STAGE_Y + 0.62, GATE_Z); scene.add(piv);
        var f = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.62, 0.018), M.glass); f.position.x = -s * 0.36; piv.add(f);
        var edge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.62, 0.02), M.red); edge.position.x = -s * 0.72; piv.add(edge);
        flaps.push({ piv: piv, side: s, lane: i, open: 0, edge: edge });
      });
      gateSolids.push(solid(x - 0.86, x + 0.86, GATE_Z - 0.08, GATE_Z + 0.08, "flap"));
    });
    box(8.4, 1.2, 0.03, M.glass, -9.3, STAGE_Y + 0.6, GATE_Z); box(8.4, 1.2, 0.03, M.glass, 9.3, STAGE_Y + 0.6, GATE_Z);
    box(8.4, 0.05, 0.06, M.steel, -9.3, STAGE_Y + 1.22, GATE_Z); box(8.4, 0.05, 0.06, M.steel, 9.3, STAGE_Y + 1.22, GATE_Z);
    solid(-13.6, -5, GATE_Z - 0.1, GATE_Z + 0.1); solid(5, 13.6, GATE_Z - 0.1, GATE_Z + 0.1);
  })();
  var gateSignDeny = sign([{ text: "ENTITY54", size: 70, color: RED, track: 10 }, { text: "DEFAULT DENY  \u00b7  PRESENT A SLIP", size: 34, color: INK, track: 4, font: MONO }], 1024, 200, { bg: "#000" });
  var gateSignAllow = sign([{ text: "ENTITY54", size: 70, color: CYAN, track: 10 }, { text: "ALLOW  \u00b7  acb54:receipt:write", size: 34, color: INK, track: 4, font: MONO }], 1024, 200, { bg: "#000" });
  var gateSign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.17), glowTex(gateSignDeny, 1.1)); gateSign.position.set(0, STAGE_Y + 3.6, GATE_Z - 0.2); scene.add(gateSign);
  var gateSignBack = gateSign.clone(); gateSignBack.rotation.y = Math.PI; gateSignBack.position.z = GATE_Z - 0.24; scene.add(gateSignBack);
  box(6.2, 1.3, 0.1, M.black, 0, STAGE_Y + 3.6, GATE_Z - 0.22); [-2.6, 2.6].forEach(function (x) { box(0.03, 5.2, 0.03, M.steel, x, STAGE_Y + 6.7, GATE_Z - 0.22); });

  /* 2 · Passport desk */
  box(4.4, 1.05, 0.9, M.black, -8.5, STAGE_Y + 0.525, -12.2, 0, true); box(4.6, 0.06, 1.05, M.granite, -8.5, STAGE_Y + 1.08, -12.2, 0, true); box(4.4, 0.02, 0.03, M.cyan, -8.5, STAGE_Y + 0.15, -11.73);
  solid(-10.8, -6.2, -12.75, -11.65);
  panel([{ text: JP ? "\u65c5\u5238  PASSPORT" : "PASSPORT", size: 66, color: CYAN, track: 10 }, { text: "ONE IDENTITY KEY  \u00b7  ONE SIGNED HISTORY", size: 30, color: INK, track: 3, font: MONO }], 1024, 220, 5.2, -8.5, STAGE_Y + 3.2, -13.4, 0, { bg: "#000" });
  box(5.4, 1.4, 0.12, M.black, -8.5, STAGE_Y + 3.2, -13.5);
  [-9.6, -7.4].forEach(function (x) { box(0.5, 0.34, 0.03, M.cyanSoft, x, STAGE_Y + 1.32, -12.45, 0); });

  /* 3 · Evidence vault: glass room with evidence racks */
  glassRoom(-13.5, -5.2, -25.4, -16.2, -9.2, M.cyan);
  for (var rk = 0; rk < 3; rk++) for (var rs = -1; rs <= 1; rs += 2) {
    var rx = -12 + rk * 2.6, rz = -21.2 + rs * 2.2;
    box(1.6, 2.6, 0.7, M.black, rx, STAGE_Y + 1.3, rz, 0, true); solid(rx - 0.8, rx + 0.8, rz - 0.35, rz + 0.35);
    for (var dr = 0; dr < 6; dr++) box(1.4, 0.03, 0.02, dr % 3 === 1 ? M.cyan : M.cyanSoft, rx, STAGE_Y + 0.35 + dr * 0.4, rz + (rs > 0 ? -0.36 : 0.36));
  }
  panel([{ text: JP ? "\u8a3c\u62e0  EVIDENCE" : "EVIDENCE", size: 64, color: CYAN, track: 10 }, { text: "READ BY NEMOTRON  \u00b7  RECORDED SERVER-SIDE", size: 28, color: INK, track: 3, font: MONO }], 1024, 200, 4.4, -9.35, STAGE_Y + 3.0, -25.15, 0, { bg: "#000" });

  /* 4 · Scoring lab: the LED wall on the back of the atrium */
  var scoreCanvas = cv(2048, 640), scoreTex = ctex(scoreCanvas), scoreMat = glowTex(scoreTex, 1.0, { roughness: 0.3 });
  var scoreWall = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.125), scoreMat); scoreWall.position.set(0, STAGE_Y + 3.3, -25.55); scene.add(scoreWall);
  box(10.4, 3.5, 0.2, M.black, 0, STAGE_Y + 3.3, -25.7); box(10.4, 0.03, 0.05, M.cyan, 0, STAGE_Y + 1.53, -25.55);
  [-2.6, 2.6].forEach(function (x) { box(1.6, 1.05, 0.7, M.black, x, STAGE_Y + 0.525, -21.8, 0, true); box(1.7, 0.04, 0.8, M.granite, x, STAGE_Y + 1.07, -21.8); solid(x - 0.8, x + 0.8, -22.15, -21.45); box(0.6, 0.38, 0.03, M.cyanSoft, x, STAGE_Y + 1.33, -22.05); });
  var AGENTS_DEMO = [{ id: "ledger-ai", score: 869, p: 0.94, t: 0.91, b: 0.62, n: 48 }, { id: "route-runner", score: 642, p: 0.78, t: 0.7, b: 0.4, n: 21 }, { id: "echo-farm", score: 403, p: 0.31, t: 0.5, b: 0.2, n: 37 }];
  function drawScore(t) {
    var g = scoreCanvas.getContext("2d"), W = 2048, H = 640; g.fillStyle = "#010203"; g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(0,217,239,0.06)"; for (var x = 0; x < W; x += 32) g.fillRect(x, 0, 1, H); for (var y = 0; y < H; y += 32) g.fillRect(0, y, W, 1);
    g.font = "800 52px " + SANS; g.fillStyle = CYAN; g.textAlign = "left"; try { g.letterSpacing = "8px"; } catch (e) {} g.fillText(JP ? "\u4fe1\u7528\u8a55\u4fa1  SCORING LAB" : "SCORING LAB", 60, 90); try { g.letterSpacing = "0px"; } catch (e) {}
    g.font = "600 30px " + MONO; g.fillStyle = INK; g.fillText("score = 300 + 700 \u00d7 depth \u00d7 (0.7 p + 0.2 t + 0.1 breadth)", 60, 150);
    g.fillStyle = MUTED; g.font = "500 22px " + MONO; g.fillText("plain math anyone can recompute  \u00b7  same-owner jobs count zero  \u00b7  demo data, fictional agents", 60, 190);
    AGENTS_DEMO.forEach(function (a, i) {
      var y = 260 + i * 120, pulse = 0.5 + 0.5 * Math.sin(t * 1.3 + i), fill = (a.score - 300) / 700;
      g.fillStyle = INK; g.font = "700 34px " + MONO; g.fillText(a.id, 60, y + 40);
      g.fillStyle = "#0d1116"; g.fillRect(420, y, 1200, 52); var col = a.score >= 750 ? CYAN : a.score >= 500 ? "#7fe8f6" : RED;
      g.fillStyle = col; g.globalAlpha = 0.85; g.fillRect(420, y, 1200 * fill, 52); g.globalAlpha = 0.25 * pulse; g.fillRect(420 + 1200 * fill - 8, y, 8, 52); g.globalAlpha = 1;
      g.fillStyle = INK; g.font = "800 46px " + SANS; g.fillText(String(a.score), 1660, y + 44);
      g.fillStyle = MUTED; g.font = "500 20px " + MONO; g.fillText("p " + a.p.toFixed(2) + "  t " + a.t.toFixed(2) + "  breadth " + a.b.toFixed(2) + "  jobs " + a.n, 1780, y + 40);
    });
    scoreTex.needsUpdate = true;
  }
  drawScore(0);

  /* 5 · Certificate: plinth with the floating two-sided card */
  var CERT = { x: 0, z: -15 };
  (function plinth() {
    var p = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 1.0, 64), M.granite); p.position.set(CERT.x, STAGE_Y + 0.5, CERT.z); p.castShadow = true; p.receiveShadow = true; scene.add(p);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.012, 8, 128), M.cyan); ring.rotation.x = Math.PI / 2; ring.position.set(CERT.x, STAGE_Y + 1.0, CERT.z); scene.add(ring);
    var ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.01, 8, 128), M.cyanSoft); ring2.rotation.x = Math.PI / 2; ring2.position.set(CERT.x, STAGE_Y + 0.02, CERT.z); scene.add(ring2);
    solid(CERT.x - 1.3, CERT.x + 1.3, CERT.z - 1.3, CERT.z + 1.3);
  })();
  function certFace(front) {
    var c = cv(720, 1020), g = c.getContext("2d"), W = 720, H = 1020;
    var bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "#04080b"); bg.addColorStop(1, "#010203"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = CYAN; g.lineWidth = 6; g.strokeRect(18, 18, W - 36, H - 36); g.strokeStyle = "rgba(0,217,239,0.35)"; g.lineWidth = 2; g.strokeRect(34, 34, W - 68, H - 68);
    g.fillStyle = RED; g.fillRect(W - 120, 34, 86, 6);
    g.textAlign = "center"; g.fillStyle = CYAN; g.font = "800 38px " + SANS; try { g.letterSpacing = "8px"; } catch (e) {}
    g.fillText(front ? "AGENT CREDIT PASSPORT" : "CERTIFICATE OF EVIDENCE", W / 2, 110); try { g.letterSpacing = "0px"; } catch (e) {}
    g.fillStyle = MUTED; g.font = "500 22px " + MONO; g.fillText("ACB54  \u00b7  TOKYO 2028  \u00b7  DEMO", W / 2, 150);
    if (front) {
      g.fillStyle = INK; g.font = "700 46px " + MONO; g.fillText("ledger-ai", W / 2, 300);
      g.beginPath(); g.arc(W / 2, 520, 150, Math.PI * 0.75, Math.PI * 2.25); g.strokeStyle = "#11171d"; g.lineWidth = 22; g.stroke();
      g.beginPath(); g.arc(W / 2, 520, 150, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * (869 - 300) / 700)); g.strokeStyle = CYAN; g.stroke();
      g.fillStyle = INK; g.font = "800 112px " + SANS; g.fillText("869", W / 2, 555); g.fillStyle = MUTED; g.font = "500 24px " + MONO; g.fillText("OF 1000", W / 2, 600);
      [["DEPTH", "0.92"], ["PROOF", "0.94"], ["ON TIME", "0.91"], ["BREADTH", "0.62"]].forEach(function (r, i) { var y = 740 + i * 52; g.textAlign = "left"; g.fillStyle = MUTED; g.font = "500 24px " + MONO; g.fillText(r[0], 90, y); g.textAlign = "right"; g.fillStyle = INK; g.font = "700 26px " + MONO; g.fillText(r[1], W - 90, y); });
    } else {
      [["I", "IDENTITY", "One key, one passport."], ["II", "ACCEPTANCE", "Who accepted which exact version."], ["III", "CORRECTION", "Corrections add, never rewrite."]].forEach(function (r, i) {
        var y = 260 + i * 200; g.textAlign = "left"; g.fillStyle = i === 2 ? RED : CYAN; g.font = "800 30px " + MONO; g.fillText("CLAUSE " + r[0] + "  " + r[1], 80, y);
        g.fillStyle = INK; g.font = "500 30px " + SANS; g.fillText(r[2], 80, y + 52); g.fillStyle = "#151b21"; g.fillRect(80, y + 90, W - 160, 2);
      });
      g.textAlign = "center"; g.fillStyle = MUTED; g.font = "500 22px " + MONO; g.fillText("Ed25519 signed  \u00b7  SHA-256 chained", W / 2, 900); g.fillText("verify in any browser", W / 2, 936);
    }
    return ctex(c);
  }
  var card = new THREE.Group(); card.position.set(CERT.x, STAGE_Y + 2.15, CERT.z); scene.add(card);
  (function () {
    var body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.7, 0.02), new THREE.MeshPhysicalMaterial({ color: 0x020304, metalness: 0.8, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 0.25, iridescenceIOR: 1.5, iridescenceThicknessRange: [320, 420] }));
    card.add(body);
    var fm = new THREE.MeshBasicMaterial({ map: certFace(true), toneMapped: false, transparent: true, opacity: 0.96 }), bm = new THREE.MeshBasicMaterial({ map: certFace(false), toneMapped: false, transparent: true, opacity: 0.96 });
    var f = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.65), fm); f.position.z = 0.012; card.add(f);
    var b = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 1.65), bm); b.position.z = -0.012; b.rotation.y = Math.PI; card.add(b);
    var edge = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.008, 6, 160), M.cyan); edge.scale.set(0.47, 0.66, 1); card.add(edge);
  })();
  var certLight = new THREE.PointLight(0x9ff3ff, 6, 5, 2); certLight.position.set(CERT.x, STAGE_Y + 2.2, CERT.z + 1.2); scene.add(certLight);

  /* 6 · Disputes and corrections: glass room, red accent */
  glassRoom(5.2, 13.5, -25.4, -16.2, 9.2, M.red);
  box(3.6, 0.06, 1.4, M.granite, 9.4, STAGE_Y + 0.76, -21.2, 0, true); [-1.6, 1.6].forEach(function (dx) { box(0.08, 0.73, 1.2, M.darkSteel, 9.4 + dx, STAGE_Y + 0.37, -21.2); }); solid(7.5, 11.3, -22, -20.4);
  panel([{ text: "ORIGINAL", size: 44, color: MUTED, track: 6 }, { text: "receipt #0412", size: 30, color: INK, font: MONO }, { text: "accepted v3", size: 26, color: MUTED, font: MONO }], 512, 360, 1.1, 8.4, STAGE_Y + 1.35, -21.4, 0, { bg: "#05070a", frame: "#2a3036" });
  panel([{ text: "CORRECTION", size: 44, color: RED, track: 6 }, { text: "receipt #0419", size: 30, color: INK, font: MONO }, { text: "supersedes #0412", size: 26, color: RED, font: MONO }], 512, 360, 1.1, 10.4, STAGE_Y + 1.35, -21.4, 0, { bg: "#05070a", frame: RED });
  box(0.9, 0.02, 0.02, M.red, 9.4, STAGE_Y + 1.35, -21.38);
  panel([{ text: JP ? "\u8a02\u6b63  DISPUTES" : "DISPUTES", size: 64, color: RED, track: 10 }, { text: "A CORRECTION ADDS  \u00b7  NOTHING IS REWRITTEN", size: 28, color: INK, track: 3, font: MONO }], 1024, 200, 4.4, 9.35, STAGE_Y + 3.0, -25.15, 0, { bg: "#000" });

  /* 7 · Receipts: verify kiosks and the hash chain overhead */
  var chain = [];
  (function receipts() {
    [[7, -10.2], [9, -10.2], [11, -10.2]].forEach(function (k) {
      box(0.5, 1.15, 0.4, M.black, k[0], STAGE_Y + 0.575, k[1], 0, true); solid(k[0] - 0.3, k[0] + 0.3, k[1] - 0.25, k[1] + 0.25);
      var s = panel([{ text: "VERIFY", size: 40, color: CYAN, track: 6 }, { text: "sha256 \u2192 prev", size: 22, color: INK, font: MONO }, { text: "ed25519 \u2713", size: 22, color: CYAN, font: MONO }], 256, 320, 0.46, k[0], STAGE_Y + 1.38, k[1] - 0.21, Math.PI, { bg: "#020406", frame: "#0f2a30" });
      s.rotation.x = 0.35; s.rotation.order = "YXZ"; s.rotation.set(-0.35, Math.PI, 0);
    });
    panel([{ text: JP ? "\u9818\u53ce\u66f8  RECEIPTS" : "RECEIPTS", size: 64, color: CYAN, track: 10 }, { text: "SIGNED  \u00b7  CHAINED  \u00b7  ANYONE CAN CHECK", size: 28, color: INK, track: 3, font: MONO }], 1024, 200, 4.6, 9, STAGE_Y + 3.0, -9.36, Math.PI, { bg: "#000" });
    box(4.8, 1.0, 0.1, M.black, 9, STAGE_Y + 3.0, -9.28);
    for (var i = 0; i < 9; i++) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), new THREE.MeshPhysicalMaterial({ color: 0x020304, roughness: 0.12, metalness: 0.6, clearcoat: 1, emissive: 0x00d9ef, emissiveIntensity: 0.25 }));
      b.position.set(-8 + i * 2, STAGE_Y + 6.3, -12); scene.add(b); chain.push(b);
      if (i) box(1.38, 0.03, 0.03, M.cyanSoft, -9 + i * 2, STAGE_Y + 6.3, -12);
    }
  })();

  /* ================= people ================= */
  var people = [], hero = null, staffSpecs = [
    { x: -5.8, z: -6.9, face: Math.PI * 0.85, tone: "red" }, { x: -8.5, z: -13.0, face: 0, tone: "cyan" }, { x: -10.6, z: -19.0, face: 0.5, tone: "cyan" },
    { x: -2.6, z: -22.6, face: 0, tone: "ink" }, { x: 2.6, z: -22.6, face: 0, tone: "ink" }, { x: 1.9, z: -16.6, face: -0.6, tone: "cyan" },
    { x: 10.6, z: -19.2, face: -0.4, tone: "red" }, { x: 12.2, z: -11.6, face: -1.2, tone: "cyan" }, { x: 5.6, z: -6.9, face: -Math.PI * 0.85, tone: "red" }];
  var HERO_ROUTE = [[0, 30, 0], [2.2, 14, 0], [2.2, 4, 0], [0.6, 1.2, 0], [1, -6.6, 2.6], [1, -9.6, 0], [-6.5, -10.8, 4], [-9.2, -15.0, 0], [-9.2, -17.6, 4], [-9.2, -15.0, 0], [0, -20.5, 4.5], [0.8, -12.9, 4],
    [9.2, -15.0, 0], [9.2, -17.8, 4], [9.2, -15.0, 0], [9, -11.6, 4], [3, -9.6, 0], [3, -6.4, 2], [0.6, 1.2, 0], [2.2, 4, 0], [2.2, 24, 0], [20, 30, 0], [0, 30, 1]];
  function suit(tone, hero) {
    var col = hero ? 0x060607 : tone === "red" ? 0x1e060a : tone === "cyan" ? 0x03161b : tone === "ink" ? 0x101215 : 0x0c0d10;
    return new THREE.MeshPhysicalMaterial({ color: col, roughness: hero ? 0.34 : 0.48, metalness: 0.06, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(hero ? 0x3a0a12 : tone === "cyan" ? 0x0f3a44 : 0x1b232a), clearcoat: hero ? 0.5 : 0.2, clearcoatRoughness: 0.35 });
  }
  var jointMat = new THREE.MeshPhysicalMaterial({ color: 0x2a2e33, roughness: 0.2, metalness: 1, clearcoat: 0.6, clearcoatRoughness: 0.15 });
  function heroLabel() {
    var c = cv(512, 96), g = c.getContext("2d"); g.fillStyle = "rgba(0,0,0,0.7)"; g.fillRect(0, 0, 512, 96); g.fillStyle = RED; g.fillRect(0, 0, 6, 96);
    g.font = "700 34px " + MONO; g.fillStyle = INK; g.textBaseline = "middle"; g.fillText("APPLICANT \u00b7 A-54", 28, 48);
    var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex(c), transparent: true, depthWrite: false, toneMapped: false })); s.scale.set(1.2, 0.225, 1); return s;
  }
  function loadPeople() {
    if (!THREE.GLTFLoader || !THREE.SkeletonUtils) return;
    var loader = new THREE.GLTFLoader(), onHuman = function (gltf) {
      var clips = {}; gltf.animations.forEach(function (c) { clips[c.name] = new THREE.AnimationClip(c.name, c.duration, c.tracks.filter(function (t) { return !/\.scale$/.test(t.name); })); });
      if (!clips.Idle_Loop || !clips.Walk_Loop) return;
      function person(seed, tone, isHero, height) {
        var o = THREE.SkeletonUtils.clone(gltf.scene), r = rng(seed), m = suit(tone, isHero);
        o.traverse(function (n) { if (!n.isMesh) return; n.castShadow = true; n.receiveShadow = true; n.frustumCulled = false; n.material = /Main/.test(n.material.name) ? m : jointMat; });
        o.scale.setScalar((height || (1.66 + r() * 0.22)) / 1.8);
        var mixer = new THREE.AnimationMixer(o), acts = { idle: mixer.clipAction(clips.Idle_Loop), walk: mixer.clipAction(clips.Walk_Loop) };
        acts.idle.time = r() * acts.idle.getClip().duration; acts.idle.play();
        scene.add(o); var p = { obj: o, mixer: mixer, acts: acts, cur: "idle", rate: 0.92 + r() * 0.16 }; people.push(p); return p;
      }
      staffSpecs.forEach(function (s, i) { var p = person(100 + i * 7, s.tone, false); p.obj.position.set(s.x, STAGE_Y, s.z); p.obj.rotation.y = s.face; });
      hero = person(54, "hero", true, 1.84); hero.leg = 0; hero.wait = 0; hero.obj.position.set(0, groundY(0, 30), 30); hero.speed = 1.32;
      hero.label = heroLabel(); hero.label.position.y = 2.25 / (1.84 / 1.8); hero.obj.add(hero.label);
      var r = rng(77);
      for (var i = 0; i < (HIGH ? 20 : 10); i++) {
        var p = person(300 + i, ["ink", "red", "cyan", "ink", "ink"][i % 5], false), lane = i % 4;
        p.walk = { axis: lane < 2 ? "x" : "z", line: [28.6, 40.4, 28.6, -28.6][lane] + (r() - 0.5) * 0.6, dir: r() < 0.5 ? 1 : -1, s: (r() - 0.5) * 100, v: 1.15 + r() * 0.35 };
        play(p, "walk"); p.acts.walk.time = r() * 1.2;
      }
    };
    var embedded = window.ACB54_GLB_B64;
    if (embedded) {
      try {
        var bin = atob(embedded), buf = new Uint8Array(bin.length);
        for (var bi = 0; bi < bin.length; bi++) buf[bi] = bin.charCodeAt(bi);
        window.ACB54_GLB_B64 = null;
        loader.parse(buf.buffer, "", onHuman, function () { /* people are optional */ });
      } catch (e) { /* people are optional */ }
    } else {
      loader.load("ual-human.glb", onHuman, undefined, function () { /* people are optional */ });
    }
  }
  function play(p, name) { if (p.cur === name) return; p.acts[name].reset().play(); p.acts[p.cur].crossFadeTo(p.acts[name], 0.35, false); p.cur = name; }
  var _hv = new THREE.Vector3();
  function updatePeople(dt) {
    people.forEach(function (p) { p.mixer.update(dt * p.rate); });
    people.forEach(function (p) {
      if (!p.walk) return; var w = p.walk; w.s += w.dir * w.v * dt; if (w.s > 60) w.s = -60; if (w.s < -60) w.s = 60;
      var x = w.axis === "x" ? w.s : w.line, z = w.axis === "x" ? w.line : w.s; p.obj.position.set(x, groundY(x, z), z);
      p.obj.rotation.y = w.axis === "x" ? (w.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (w.dir > 0 ? 0 : Math.PI);
    });
    if (!hero) return;
    if (hero.wait > 0) { hero.wait -= dt; play(hero, "idle"); return; }
    var tgt = HERO_ROUTE[(hero.leg + 1) % HERO_ROUTE.length], o = hero.obj;
    _hv.set(tgt[0] - o.position.x, 0, tgt[1] - o.position.z); var dist = _hv.length();
    /* the gate flap in the applicant's lane opens for it, then closes */
    heroAtGate = Math.abs(o.position.z - GATE_Z) < 1.6 && Math.abs(o.position.x - 1) < 1.2 ? 1 : Math.abs(o.position.z - GATE_Z) < 1.6 && Math.abs(o.position.x - 3) < 1.2 ? 3 : 0;
    if (dist < 0.08) { hero.leg = (hero.leg + 1) % HERO_ROUTE.length; hero.wait = tgt[2] || 0; if (hero.leg === 0) o.position.set(0, groundY(0, 30), 30); return; }
    play(hero, "walk"); var step = Math.min(dist, hero.speed * dt); _hv.normalize();
    o.position.x += _hv.x * step; o.position.z += _hv.z * step; o.position.y = groundY(o.position.x, o.position.z);
    var want = Math.atan2(_hv.x, _hv.z), cur = o.rotation.y, dd = ((want - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI; o.rotation.y = cur + dd * Math.min(1, dt * 6);
  }
  var heroAtGate = 0;

  /* ================= lights, sky, environment ================= */
  scene.add(new THREE.HemisphereLight(0x18242e, 0x040506, 0.35));
  var moon = new THREE.DirectionalLight(0xbfd6ff, 0.65); moon.position.set(-60, 90, 70); moon.castShadow = true;
  moon.shadow.mapSize.set(HIGH ? 2048 : 1024, HIGH ? 2048 : 1024); var sc = moon.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 10; sc.far = 260; moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.03;
  moon.target.position.set(0, 0, -2); scene.add(moon); scene.add(moon.target);
  /* atrium: four downlights over the stations, one casting shadows */
  [[-8, -13, true], [0, -15.5, false], [8, -13, false], [0, -22, false]].forEach(function (l) {
    var s = new THREE.SpotLight(0xeaf3ff, 120, 18, 0.75, 0.55, 2); s.position.set(l[0], STAGE_Y + 8.6, l[1]); s.target.position.set(l[0], STAGE_Y, l[1]); s.castShadow = l[2] && HIGH;
    if (s.castShadow) { s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0005; } scene.add(s); scene.add(s.target);
  });
  [[-9.3, -20.8, 0x00d9ef], [9.3, -20.8, 0xff2a3c], [0, -6, 0xeaf3ff], [0, 8, 0xd7ecff]].forEach(function (l) { var p = new THREE.PointLight(l[2], l[2] === 0xd7ecff ? 30 : 14, 12, 2); p.position.set(l[0], STAGE_Y + 2.8, l[1]); scene.add(p); });
  var hallTint = new THREE.PointLight(0x00d9ef, 10, 16, 2); hallTint.position.set(0, STAGE_Y + 0.6, -25); scene.add(hallTint);
  var skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: {},
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 top = vec3(0.004,0.007,0.014); vec3 hor = vec3(0.035,0.055,0.075); vec3 c = mix(hor, top, smoothstep(-0.02, 0.45, h)); c += vec3(0.0,0.02,0.025) * exp(-abs(h) * 18.0); gl_FragColor = vec4(c, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
  var sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), skyMat); sky.renderOrder = -1; scene.add(sky);
  (function environment() {
    var env = new THREE.Scene(); env.background = new THREE.Color(0x020306);
    var dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat); env.add(dome);
    var r = rng(9);
    for (var i = 0; i < 90; i++) { var a = r() * Math.PI * 2, h = 0.4 + r() * 8, col = r() < 0.7 ? 0xcfe6f6 : r() < 0.85 ? 0x00d9ef : 0xff2a3c;
      var m = new THREE.Mesh(new THREE.PlaneGeometry(1 + r() * 5, h), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })); m.position.set(Math.cos(a) * 40, h / 2 + r() * 6, Math.sin(a) * 40); m.lookAt(0, m.position.y, 0); m.material.color.multiplyScalar(0.4 + r() * 1.4); env.add(m); }
    var soft = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: 0x8fa8bc })); soft.position.set(0, 40, 0); soft.rotation.x = Math.PI / 2; env.add(soft);
    try { var pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(env, 0.02).texture; scene.environmentIntensity = 0.75; } catch (e) {}
  })();
  /* light rain around the viewer */
  var RN = HIGH ? 1800 : 900, rp = new Float32Array(RN * 6), rr = rng(5);
  for (var ri = 0; ri < RN; ri++) { var ax = (rr() - 0.5) * 60, ay = rr() * 26, az = (rr() - 0.5) * 60; rp.set([ax, ay, az, ax + 0.04, ay - 0.6, az], ri * 6); }
  var rainG = new THREE.BufferGeometry(); rainG.setAttribute("position", new THREE.BufferAttribute(rp, 3));
  var rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: 0x9fb6c6, transparent: true, opacity: 0.14, depthWrite: false })); rain.frustumCulled = false; scene.add(rain);
  var avG = new THREE.BufferGeometry(); avG.setAttribute("position", new THREE.BufferAttribute(new Float32Array(aviation), 3));
  var avMat = new THREE.PointsMaterial({ color: 0xff2a3c, size: 3, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }); scene.add(new THREE.Points(avG, avMat));

  flush();
  BOOT.log("District built");

  /* ================= post: bloom, grain, vignette ================= */
  var composer = null, bloom = null;
  if (!LITE) try {
    var rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: HIGH ? 4 : 0 });
    composer = new THREE.EffectComposer(renderer, rt); composer.addPass(new THREE.RenderPass(scene, camera));
    bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.5, 0.82); composer.addPass(bloom);
    var grade = new THREE.ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform sampler2D tDiffuse; uniform float t; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + t) * 43758.5453); }\nvoid main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - 0.5; float v = smoothstep(0.85, 0.2, length(d * vec2(1.1, 1.0))); c.rgb *= mix(0.55, 1.0, v); c.rgb *= vec3(0.96, 1.0, 1.03); c.rgb += (h(vUv * 1000.0) - 0.5) * 0.018; gl_FragColor = c; }" });
    composer.addPass(grade); composer.addPass(new THREE.OutputPass()); composer.grade = grade;
  } catch (e) { composer = null; }

  /* ================= walking, looking, stops ================= */
  function groundY(x, z) {
    for (var i = 0; i < pads.length; i++) { var p = pads[i]; if (x > p[0] && x < p[1] && z > p[2] && z < p[3]) return 0.15; }
    return 0.01;
  }
  var EYE = 1.66, me = { x: 0, z: 26, yaw: 0, pitch: 0.05, fly: false, y: 0 };
  var walkTo = null, tween = null, keys = {}, joy = { x: 0, y: 0 };
  function blocked(x, z) {
    for (var i = 0; i < solids.length; i++) { var s = solids[i]; if (s.off) continue; if (x > s[0] - 0.28 && x < s[1] + 0.28 && z > s[2] - 0.28 && z < s[3] + 0.28) return true; }
    return Math.abs(x) > 220 || Math.abs(z) > 220;
  }
  var STOPS = {
    street: { pos: [0, 26], yaw: 0, pitch: 0.12, label: "Street", title: "NEURO Tokyo 2028", text: "The Agent Credit Bureau's tower stands in a Tokyo business district at night. Walk the plaza, cross the street, or go in through the glass doors to the ENTITY54 gate." },
    gate: { pos: [0, -3.2], yaw: 0, pitch: -0.02, label: "Gate", title: "ENTITY54 gate", text: "Default deny. Writing a receipt needs a slip with the scope acb54:receipt:write. No slip, no entry, for agents and visitors alike." },
    passport: { pos: [-5.2, -9.6], yaw: 0.62, pitch: -0.04, label: "Passport", title: "Passport", text: "Each agent holds one passport: its identity key and the history of the work it has signed. The passport is what a VC looks up." },
    evidence: { pos: [-9.2, -16.9], yaw: 0, pitch: 0.0, label: "Evidence", title: "Evidence vault", text: "Evidence is read by NVIDIA Nemotron on Nebius Token Factory. The server records every reading itself, so nobody can claim a reading the model never made." },
    scoring: { pos: [0, -17.4], yaw: 0, pitch: 0.16, label: "Scoring", title: "Scoring lab", text: "The score is plain math anyone can recompute: 300 + 700 \u00d7 depth \u00d7 (0.7 proof + 0.2 on time + 0.1 breadth). Jobs between agents with the same owner count for nothing." },
    certificate: { pos: [2.4, -11.9], yaw: 0.6, pitch: 0.08, label: "Certificate", title: "Certificate", text: "The certificate shows the score and every input it came from, signed by the bureau. Turn around it: the back carries its three clauses." },
    disputes: { pos: [9.2, -16.9], yaw: 0, pitch: 0.0, label: "Disputes", title: "Disputes and corrections", text: "A correction is a new receipt that points at the original. Nothing is ever rewritten, so the whole history stays checkable." },
    receipts: { pos: [9, -13.6], yaw: Math.PI, pitch: 0.1, label: "Receipts", title: "Receipts", text: "Every receipt is Ed25519 signed and chained to the one before it by SHA-256. Anyone can verify the whole ledger in a browser, offline." },
    skyline: { pos: [-38, 62], yaw: -0.42, pitch: 0.3, y: 34, fly: true, label: "Skyline", title: "The district", text: "The bureau's tower rises 150 metres over the district. Drag to look around; pick a stop below to come back down." }
  };
  var INSIDE = ["passport", "evidence", "scoring", "certificate", "disputes", "receipts"];
  function goStop(id) {
    var s = STOPS[id]; if (!s) return;
    if (INSIDE.indexOf(id) >= 0 && !gateAllowed) { id = "gate"; s = STOPS.gate; ui.prompt(true); }
    tween = { t: 0, dur: reduced ? 0.01 : 1.8, from: { x: me.x, z: me.z, y: me.y, yaw: me.yaw, pitch: me.pitch }, to: { x: s.pos[0], z: s.pos[1], y: s.y || 0, yaw: s.yaw, pitch: s.pitch }, fly: !!s.fly };
    walkTo = null; ui.info(s); ui.active(id);
  }
  function lerpAngle(a, b, t) { var d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + d * t; }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function updateWalker(dt) {
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / tween.dur); var k = ease(tween.t), f = tween.from, to = tween.to;
      me.x = f.x + (to.x - f.x) * k; me.z = f.z + (to.z - f.z) * k; me.y = f.y + (to.y - f.y) * k; me.yaw = lerpAngle(f.yaw, to.yaw, k); me.pitch = f.pitch + (to.pitch - f.pitch) * k;
      if (tween.t >= 1) { me.fly = tween.fly; tween = null; }
    } else {
      var fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) - joy.y, side = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
      var sp = (keys.ShiftLeft || keys.ShiftRight ? 4.6 : 2.2) * (me.fly ? 6 : 1) * dt, dx = 0, dz = 0;
      if (fwd || side) { walkTo = null; var sy = Math.sin(me.yaw), cy = Math.cos(me.yaw); dx = (-sy * fwd + cy * side) * sp; dz = (-cy * fwd - sy * side) * sp; }
      else if (walkTo) { var vx = walkTo.x - me.x, vz = walkTo.z - me.z, d = Math.hypot(vx, vz); if (d < 0.15) walkTo = null; else { var st = Math.min(d, 2.2 * dt); dx = vx / d * st; dz = vz / d * st; me.yaw = lerpAngle(me.yaw, Math.atan2(-vx, -vz), Math.min(1, dt * 4)); } }
      if (dx || dz) {
        if (me.fly) { me.x += dx; me.z += dz; }
        else { if (!blocked(me.x + dx, me.z)) me.x += dx; else if (walkTo) walkTo = null; if (!blocked(me.x, me.z + dz)) me.z += dz; else if (walkTo) walkTo = null; me.bob = (me.bob || 0) + Math.hypot(dx, dz) * 2.4; }
      }
    }
    var gy = groundY(me.x, me.z), eyeY = me.fly ? me.y : gy + EYE + Math.sin(me.bob || 0) * 0.025;
    if (me.fly && !tween) me.y = Math.max(me.y, 6);
    camera.position.set(me.x, me.fly || (tween && tween.fly) ? Math.max(me.y, gy + EYE) : eyeY, me.z);
    if (tween && !tween.fly && tween.from.y > 0) camera.position.y = Math.max(gy + EYE, me.y);
    var cp = Math.cos(me.pitch); camera.lookAt(me.x - Math.sin(me.yaw) * cp, camera.position.y + Math.sin(me.pitch), me.z - Math.cos(me.yaw) * cp);
    /* gate prompt when you reach the turnstiles without a slip */
    if (!gateAllowed && Math.abs(me.z - GATE_Z) < 3.2 && Math.abs(me.x) < 6 && !me.fly) ui.prompt(true);
  }
  function setLook(dx, dy) { me.yaw -= dx * 0.0042; me.pitch = Math.max(-1.2, Math.min(1.2, me.pitch - dy * 0.0036)); }
  var ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function tapWalk(cx, cy) {
    var r = renderer.domElement.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
    var hit = ray.intersectObjects(walkable, false)[0]; if (hit && hit.distance < 60) { walkTo = { x: hit.point.x, z: hit.point.z }; if (me.fly) { me.fly = false; } }
  }
  var pointers = new Map(), dragged = 0;
  renderer.domElement.addEventListener("pointerdown", function (e) { pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); dragged = 0; renderer.domElement.setPointerCapture(e.pointerId); });
  renderer.domElement.addEventListener("pointermove", function (e) { var p = pointers.get(e.pointerId); if (!p) return; var dx = e.clientX - p.x, dy = e.clientY - p.y; dragged += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY; if (pointers.size === 1) { tween = null; setLook(dx, dy); } });
  function end(e) { var p = pointers.get(e.pointerId); pointers.delete(e.pointerId); if (p && dragged < 8) tapWalk(e.clientX, e.clientY); }
  renderer.domElement.addEventListener("pointerup", end); renderer.domElement.addEventListener("pointercancel", function (e) { pointers.delete(e.pointerId); });
  window.addEventListener("keydown", function (e) { if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return; keys[e.code] = true; if (/Arrow/.test(e.code)) e.preventDefault(); if (e.code === "Space" && !gateAllowed && ui.prompting) { allowGate(); } });
  window.addEventListener("keyup", function (e) { keys[e.code] = false; });
  window.addEventListener("blur", function () { keys = {}; });

  /* the gate decision */
  function allowGate() { if (gateAllowed) return; gateAllowed = true; gateSign.material.emissiveMap = ctex(gateSignAllow.image); gateSign.material.needsUpdate = true; gateSignBack.material = gateSign.material; flaps.forEach(function (f) { f.edge.material = M.cyan; }); ui.prompt(false); ui.toast("Slip checked  \u00b7  scope acb54:receipt:write  \u00b7  ALLOW"); }
  function updateGate(dt) {
    flaps.forEach(function (f) { var want = gateAllowed || heroAtGate === [-3, -1, 1, 3][f.lane] ? 1 : 0; f.open += (want - f.open) * Math.min(1, dt * 5); f.piv.rotation.y = f.side * f.open * 1.45; });
    gateSolids.forEach(function (s) { s.off = gateAllowed; });
    var near = Math.min(Math.hypot(me.x, me.z - HQ.z1), hero ? Math.hypot(hero.obj.position.x, hero.obj.position.z - HQ.z1) : 99) < 4.5 ? 1 : 0;
    doorOpen += (near - doorOpen) * Math.min(1, dt * 4); doors.forEach(function (d) { d.mesh.position.x = d.side * (1.6 + doorOpen * 2.9); }); doorSolid.off = doorOpen > 0.75;
  }

  /* ================= HUD ================= */
  var ui = (function () {
    var info = document.getElementById("info"), it = info.querySelector("h2"), ix = info.querySelector("p"), chips = document.getElementById("stops"), prompt = document.getElementById("prompt"), toastEl = document.getElementById("toast");
    var order = ["street", "gate", "passport", "evidence", "scoring", "certificate", "disputes", "receipts", "skyline"];
    order.forEach(function (id) { var b = document.createElement("button"); b.type = "button"; b.textContent = STOPS[id].label; b.dataset.id = id; b.addEventListener("click", function () { goStop(id); }); chips.appendChild(b); });
    document.getElementById("allow").addEventListener("click", function () { allowGate(); });
    var api = { prompting: false };
    var infoTimer = 0, pinned = false;
    api.info = function (s) {
      it.textContent = s.title; ix.textContent = s.text; info.classList.remove("closed");
      /* phones: show the text for a few seconds, then fold to one line so the world stays clear */
      clearTimeout(infoTimer); if (coarse && !pinned) infoTimer = setTimeout(function () { info.classList.add("closed"); }, 6500);
    };
    api.active = function (id) { Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute("aria-pressed", b.dataset.id === id ? "true" : "false"); }); };
    api.prompt = function (on) { if (gateAllowed) on = false; if (on === api.prompting) return; api.prompting = on; prompt.hidden = !on; if (on) api.info(STOPS.gate); };
    var tt = 0; api.toast = function (msg) { toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(tt); tt = setTimeout(function () { toastEl.hidden = true; }, 4200); };
    info.querySelector(".close").addEventListener("click", function () { clearTimeout(infoTimer); info.classList.toggle("closed"); pinned = !info.classList.contains("closed"); });
    /* touch joystick */
    var pad = document.getElementById("joy"), knob = pad.querySelector("span"), jid = null;
    pad.addEventListener("pointerdown", function (e) { jid = e.pointerId; pad.setPointerCapture(jid); move(e); });
    pad.addEventListener("pointermove", function (e) { if (e.pointerId === jid) move(e); });
    function stop(e) { if (e.pointerId !== jid) return; jid = null; joy.x = joy.y = 0; knob.style.transform = ""; }
    pad.addEventListener("pointerup", stop); pad.addEventListener("pointercancel", stop);
    function move(e) { var r = pad.getBoundingClientRect(), dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2), dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2), l = Math.min(1, Math.hypot(dx, dy)) / (Math.hypot(dx, dy) || 1); joy.x = dx * l; joy.y = dy * l; knob.style.transform = "translate(" + joy.x * 34 + "px," + joy.y * 34 + "px)"; tween = null; }
    return api;
  })();

  /* ================= loop ================= */
  function resize() {
    var w = stage.clientWidth || window.innerWidth, h = stage.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 72 : 62; camera.updateProjectionMatrix();
    if (composer) { composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); }
  }
  window.addEventListener("resize", resize);
  var clock = new THREE.Clock(), elapsed = 0, scoreTick = 0;
  function frame() {
    requestAnimationFrame(frame);
    var dt = Math.min(clock.getDelta(), 0.05); elapsed += dt;
    updateWalker(dt); updateGate(dt); updatePeople(dt);
    if (!reduced) {
      train.position.x += dt * 16; if (train.position.x > 320) train.position.x = -420;
      cars.forEach(function (c) { c.s += c.dir * c.v * dt; if (c.s > EXT) c.s = -EXT; if (c.s < -EXT) c.s = EXT; }); placeCars();
      rain.position.set(camera.position.x, camera.position.y - 10, camera.position.z); var p = rainG.attributes.position.array;
      for (var i = 1; i < p.length; i += 6) { p[i] -= dt * 17; p[i + 3] -= dt * 17; if (p[i] < 0) { p[i] += 26; p[i + 3] += 26; } } rainG.attributes.position.needsUpdate = true;
      rain.visible = !(camera.position.z < HQ.z1 && camera.position.z > HQ.z0 && Math.abs(camera.position.x) < 14 && camera.position.y < 9);
      card.rotation.y += dt * 0.35; card.position.y = STAGE_Y + 2.15 + Math.sin(elapsed * 1.1) * 0.05;
      chain.forEach(function (b, i) { b.material.emissiveIntensity = 0.15 + 0.6 * Math.max(0, Math.sin(elapsed * 2 - i * 0.5)); b.rotation.y = elapsed * 0.2 + i; });
      scoreTick += dt; if (scoreTick > 0.12) { scoreTick = 0; drawScore(elapsed); }
    }
    avMat.opacity = 0.25 + 0.75 * Math.max(0, Math.sin(elapsed * 2.1));
    if (composer) { composer.grade.uniforms.t.value = elapsed % 100; composer.render(); } else renderer.render(scene, camera);
  }
  resize(); goStop("street"); tween = null; me.x = 0; me.z = 26; me.yaw = 0; me.pitch = 0.12;
  BOOT.log("Drawing the first frame");
  requestAnimationFrame(function () {
    try { updateWalker(0); if (composer) composer.render(); else renderer.render(scene, camera); }
    catch (e) { if (composer) { composer = null; BOOT.log("Effects off: " + e.message); try { renderer.render(scene, camera); } catch (e2) { fail("The 3D view could not draw: " + e2.message); return; } } else { fail("The 3D view could not draw: " + e.message); return; } }
    var glc = renderer.getContext && renderer.getContext();
    if (glc && glc.isContextLost && glc.isContextLost()) { fail("The phone's graphics chip stopped the 3D view."); return; }
    BOOT.ready(); requestAnimationFrame(frame); setTimeout(loadPeople, 300);
  });
  window.ACB54_WORLD = { goStop: goStop, allow: allowGate, me: me, hero: function () { return hero; }, people: function () { return people.length; }, solids: solids.length };
})();
