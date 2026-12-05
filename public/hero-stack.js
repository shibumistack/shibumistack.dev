// Home hero scene: four glass plates (Bun, SQLite, Hono, Zod) stack, get packed
// into a container image, and land on a VPS grid. src/pages/index.js drives it,
// one beat per terminal line. Loaded on demand; the terminal demo runs without it.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export function createStack({ canvas, stage, reduced, light, nameSource }) {
  /* ---------------- scene ---------------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
  const pixelRatio = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const scene = new THREE.Scene();
  if (!light) scene.background = new THREE.Color(getComputedStyle(document.body).backgroundColor);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const CAM = new THREE.Vector3(10, 8.4, 10);
  camera.position.copy(CAM);
  camera.lookAt(0, 1.15, 0);

  // Light theme: transparent canvas, ink on paper, so the page texture shows through.
  // Dark theme: bloom needs an opaque target, so the scene is filled with the (flat) page color.
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  if (!light) composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.5, 1.02));
  composer.addPass(new OutputPass());

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const unit = 8.2 / stage.clientWidth;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(w, h);
    camera.left = (-unit * w) / 2; camera.right = (unit * w) / 2;
    camera.top = (unit * h) / 2; camera.bottom = (-unit * h) / 2;
    camera.updateProjectionMatrix();
  }
  resize();

  const key = new THREE.DirectionalLight(0xfff0d8, 1.5);
  key.position.set(-5, 12, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.5, far: 30 });
  key.shadow.radius = 9;
  key.shadow.blurSamples = 20;
  key.shadow.bias = -0.0004;
  scene.add(key);

  const root = new THREE.Group();
  scene.add(root);

  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: light ? 0.14 : 0.3 }));
  catcher.rotation.x = -Math.PI / 2;
  catcher.receiveShadow = true;
  catcher.material.depthWrite = false;
  root.add(catcher);

  /* ---------------- palette ---------------- */
  // Dark values above 1 feed the bloom pass. Light theme uses plain ink colors.
  const tone = (dark, lit, k = 1) => new THREE.Color(light ? lit : dark).multiplyScalar(light ? 1 : k);
  const ORANGE = tone(0xff8648, 0xe95f19, 3.2), EDGE = tone(0xeee5d7, 0x272016);
  const CREAM = tone(0xf2e2c4, 0x3b2f1f, 1.25), CREAM_LIVE = tone(0xf2e2c4, 0x3b2f1f, 0.98);
  const FRESH = tone(0xff8648, 0xe95f19, 1.9), FLASH = tone(0xffa066, 0xf0792e, 2.7);
  const GOLD_DIM = tone(0xd9a441, 0x7a5a1c, 1.1), GOLD = tone(0xffc45c, 0x8f6410, 1.9), GOLD_SOFT = tone(0xf0b552, 0x7d5c18, 1.02);
  const WALL = tone(0xff8648, 0xffffff, 1.5), WALL_LIVE = tone(0xf0b552, 0xffffff, 1.1); // light walls are painted in their own colors
  const NAME = tone(0xff7a33, 0xe95f19, 2.6), NAME_LIVE = tone(0xff7a33, 0xd15515, 1.0);
  const PASS = tone(0x78e88f, 0x3d8f50, 2.2), EDGE_GLASS = tone(0xf2e2c4, 0x272016, 1.5);
  const TRACE = light ? 1 : 1.3, GRID = light ? 0.95 : 0.26, GHOST = light ? 0.34 : 0.22;

  /* ---------------- textures ---------------- */
  const WORDS = ["Bun", "SQLite", "Hono", "Zod"];
  const S = 4, T = 0.13, TIGHT = 1.75, H = S / 2;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const texture = (c, srgb = true) => {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  };
  const surface = (w, h = w) => {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    return [c, c.getContext("2d")];
  };

  /* one glass plate: faint sheen, hairline inset, its own word etched in mono */
  function plate(word, k) {
    const [c, x] = surface(1024);
    const g = x.createLinearGradient(0, 0, 1024, 1024);
    g.addColorStop(0, "rgba(255,255,255,.2)"); g.addColorStop(0.5, "rgba(255,255,255,.06)"); g.addColorStop(1, "rgba(255,255,255,.15)");
    x.fillStyle = g; x.fillRect(0, 0, 1024, 1024);
    x.strokeStyle = "rgba(255,255,255,.32)"; x.lineWidth = 3;
    x.strokeRect(20, 20, 984, 984);
    x.translate(1024 - 270 - k * 172, 1024 - 240);
    x.rotate(-Math.PI / 2);
    x.font = `600 112px ${MONO}`;
    x.letterSpacing = "12px";
    x.fillStyle = "#fff";
    x.fillText(word.toUpperCase(), 92, 0);
    return texture(c);
  }

  function stencil(text) {
    const [c, x] = surface(512);
    if (text) {
      x.font = `600 30px ${MONO}`;
      x.letterSpacing = "6px";
      x.fillStyle = "#fff";
      x.textAlign = "center";
      x.translate(512 - 40, 256); x.rotate(-Math.PI / 2);
      x.fillText(text, 0, 0);
    } else {
      x.shadowColor = "#fff"; x.shadowBlur = 14;
      x.strokeStyle = "#fff"; x.lineWidth = 2.5;
      x.strokeRect(44, 44, 424, 424);
    }
    return texture(c, false);
  }

  /* ---------------- objects ---------------- */
  class Spring {
    constructor(v, k = 95, d = 14) { this.v = v; this.t = v; this.vel = 0; this.k = k; this.d = d; }
    set(v) { this.v = v; this.t = v; this.vel = 0; }
    to(t) { this.t = t; if (reduced) this.set(t); }
    step(dt) { this.vel += (-this.k * (this.v - this.t) - this.d * this.vel) * dt; this.v += this.vel * dt; }
  }

  const slab = new THREE.Group();
  root.add(slab);
  const box = new THREE.BoxGeometry(S, T, S);
  const edgeGeo = new THREE.EdgesGeometry(box);
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const sheets = WORDS.map((word, i) => {
    const side = new THREE.MeshBasicMaterial({ color: tone(0xf2e2c4, 0x3b2f1f), transparent: true, opacity: 0, depthWrite: false });
    const top = new THREE.MeshBasicMaterial({ map: plate(word, i), color: CREAM.clone(), transparent: true, opacity: 0, depthWrite: false });
    const edge = new THREE.LineBasicMaterial({ color: EDGE_GLASS.clone(), transparent: true, opacity: 0, depthWrite: false });
    const mesh = new THREE.Mesh(box, [side, side, top, hidden, side, side]);
    mesh.add(new THREE.LineSegments(edgeGeo, edge));
    mesh.castShadow = true;
    mesh.renderOrder = 10 + i;
    mesh.visible = false;
    slab.add(mesh);
    return { mesh, top, side, edge, y: new Spring(0), tiltX: new Spring(0, 70, 9), tiltZ: new Spring(0, 70, 9) };
  });

  const squareLine = (size, material) => {
    const h = size / 2;
    const geo = new THREE.BufferGeometry().setFromPoints([[-h, -h], [h, -h], [h, h], [-h, h]].map(([a, b]) => new THREE.Vector3(a, 0, b)));
    const line = new THREE.LineLoop(geo, material);
    line.computeLineDistances();
    return line;
  };
  const flat = (size, material, y) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
    m.rotation.x = -Math.PI / 2; m.position.y = y;
    return m;
  };
  const decal = (map, color) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0, depthWrite: false });
  const line = (color) => new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false });

  const ghost = squareLine(S, new THREE.LineDashedMaterial({ color: EDGE.clone(), transparent: true, opacity: 0, dashSize: 0.12, gapSize: 0.12 }));
  ghost.position.y = 0.01;
  root.add(ghost);

  const seam = squareLine(S + 0.05, line(ORANGE.clone()));
  seam.position.y = TIGHT - T / 2 - 0.01;
  slab.add(seam);

  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 14), new THREE.MeshBasicMaterial({ color: tone(0xffa066, 0xe95f19, 9) }));
  bead.position.y = TIGHT - T / 2;
  bead.visible = false;
  slab.add(bead);
  function perimeter(p, h) {
    const t = (p % 1) * 4, side = Math.floor(t), f = t - side;
    const c = [[h, h], [h, -h], [-h, -h], [-h, h], [h, h]];
    return [c[side][0] + (c[side + 1][0] - c[side][0]) * f, c[side][1] + (c[side + 1][1] - c[side][1]) * f];
  }
  function lap(ms, laps = 1) {
    bead.visible = true;
    tween(ms, (p) => {
      const [bx, bz] = perimeter(p * laps, H + 0.03);
      bead.position.x = bx; bead.position.z = bz;
      bead.scale.setScalar(p > 0.82 ? (1 - p) / 0.18 : 1);
      if (p === 1) bead.visible = false;
    });
  }

  const [sheenCanvas, sheenX] = surface(256, 4);
  {
    const l = sheenX.createLinearGradient(0, 0, 256, 0);
    l.addColorStop(0.36, "rgba(255,255,255,0)"); l.addColorStop(0.5, "rgba(255,255,255,1)"); l.addColorStop(0.64, "rgba(255,255,255,0)");
    sheenX.fillStyle = l; sheenX.fillRect(0, 0, 256, 4);
  }
  const sheenMap = new THREE.CanvasTexture(sheenCanvas);
  const TOP = TIGHT + 3 * T + T / 2;
  const sheen = flat(S, decal(sheenMap, tone(0xfff1dc, 0xf0792e, 1.8)), TOP + 0.004);
  sheen.renderOrder = 30;
  slab.add(sheen);

  /* the image: an open-top container built around the stack */
  const CW = S + 0.44, CH = 1.1;
  function wall(lines) {
    const [c, x] = surface(1024, 290);
    const ink = light ? "233,95,25" : "255,255,255";
    x.fillStyle = `rgba(${ink},.12)`;
    x.fillRect(0, 0, 1024, 290);
    x.fillStyle = `rgba(${ink},${light ? 0.7 : 0.5})`; // rails and corner posts
    x.fillRect(0, 0, 1024, 12); x.fillRect(0, 278, 1024, 12);
    x.fillRect(0, 0, 14, 290); x.fillRect(1010, 0, 14, 290);
    if (lines) {
      x.fillStyle = light ? "rgba(245,240,228,.94)" : "rgba(20,10,4,.55)";
      x.fillRect(40, 62, 944, 168);
      x.fillStyle = light ? "#272016" : "#fff";
      x.font = `600 56px ${MONO}`;
      x.letterSpacing = "6px";
      x.fillText(lines[0], 68, 138);
      x.font = `500 34px ${MONO}`;
      x.globalAlpha = 0.75;
      x.fillText(lines[1], 68, 198);
    }
    return new THREE.MeshBasicMaterial({ map: texture(c), color: WALL.clone(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  }
  const crate = new THREE.Group();
  const wallGeo = new THREE.PlaneGeometry(CW, CH);
  const crateWalls = [
    [wall(), 0, 0, CW / 2],
    [wall(["LINUX IMAGE AMD64", "A1B2C3D · 45 MIB"]), Math.PI / 2, CW / 2, 0],
    [wall(), Math.PI, 0, -CW / 2],
    [wall(), -Math.PI / 2, -CW / 2, 0],
  ].map(([material, turn, px, pz], n) => {
    const m = new THREE.Mesh(wallGeo, material);
    m.rotation.y = turn; m.position.set(px, 0, pz);
    m.renderOrder = n < 2 ? 42 : 5; // far walls behind the plates, near walls in front
    crate.add(m);
    return material;
  });
  const crateLine = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(CW, CH, CW)), line(ORANGE.clone()));
  crateLine.renderOrder = 43;
  crate.add(crateLine);
  crate.position.y = TIGHT - T / 2 - 0.12 + CH / 2;
  slab.add(crate);

  const ringMap = stencil();
  const rings = [0, 1, 2].map(() => { const r = flat(S / 0.828, decal(ringMap, 0xffffff), 0.03); root.add(r); return r; });

  const [glowCanvas, glowX] = surface(256);
  {
    const r = glowX.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.45, "rgba(255,255,255,.35)"); r.addColorStop(1, "rgba(255,255,255,0)");
    glowX.fillStyle = r; glowX.fillRect(0, 0, 256, 256);
  }
  const glow = flat(S * 1.9, decal(new THREE.CanvasTexture(glowCanvas), 0xff7a33), 0.008);
  glow.visible = !light;
  root.add(glow);

  const [nameCanvas, nameX] = surface(1024);
  nameX.font = `700 84px ${MONO}`;
  nameX.letterSpacing = "4px"; nameX.textAlign = "center"; nameX.fillStyle = "#fff";
  nameX.fillText("quiet-bamboo", 512, 950);
  const nameTag = flat(S, decal(texture(nameCanvas, false), NAME.clone()), TOP + 0.008);
  nameTag.renderOrder = 31;
  slab.add(nameTag);

  /* the VPS: a grid floor, faded out radially, with a socket moulded to the container */
  const CELL = 0.7, SERVER = CELL * 8, FLOOR = CELL * 26;
  const server = new THREE.Group();
  root.add(server);
  const [tile, tileX] = surface(128);
  tileX.strokeStyle = "#fff"; tileX.shadowColor = "#fff";
  for (const [blur, width] of light ? [[0, 3.2]] : [[10, 2.5], [0, 1.6]]) {
    tileX.shadowBlur = blur; tileX.lineWidth = width;
    for (const v of [0, 128]) {
      tileX.beginPath(); tileX.moveTo(v, -20); tileX.lineTo(v, 148); tileX.stroke();
      tileX.beginPath(); tileX.moveTo(-20, v); tileX.lineTo(148, v); tileX.stroke();
    }
  }
  const tileMap = texture(tile, false);
  tileMap.wrapS = tileMap.wrapT = THREE.RepeatWrapping;
  tileMap.repeat.set(26, 26);
  const [fadeCanvas, fadeX] = surface(256);
  {
    const r = fadeX.createRadialGradient(128, 128, 18, 128, 128, 128);
    r.addColorStop(0, "#fff"); r.addColorStop(0.3, light ? "#8c8c8c" : "#5a5a5a"); r.addColorStop(0.62, "#000");
    fadeX.fillStyle = r; fadeX.fillRect(0, 0, 256, 256);
  }
  const gridMaterial = decal(tileMap, GOLD_DIM.clone());
  gridMaterial.alphaMap = new THREE.CanvasTexture(fadeCanvas);
  const WELL = 0.3, R0 = (CELL * 20) / 6, R1 = (CELL * 21) / 6;
  const wellAt = (x, z) => 1 - Math.min(1, Math.max(0, (Math.max(Math.abs(x), Math.abs(z)) - R0) / (R1 - R0)));
  const gridGeo = new THREE.PlaneGeometry(FLOOR, FLOOR, 156, 156);
  gridGeo.rotateX(-Math.PI / 2);
  const gridPos = gridGeo.attributes.position;
  const gridFall = Float32Array.from({ length: gridPos.count }, (_, n) => wellAt(gridPos.getX(n), gridPos.getZ(n)));
  const grid = new THREE.Mesh(gridGeo, gridMaterial);
  grid.position.y = 0.02;
  const moldRim = squareLine(R1 * 2, line(GOLD_SOFT.clone()));
  moldRim.position.y = 0.024;
  const moldFloor = squareLine(R0 * 2, line(GOLD_DIM.clone()));
  root.add(moldRim, moldFloor);
  let well = 0;
  function setWell(depth) {
    well = depth;
    for (let n = 0; n < gridPos.count; n++) gridPos.setY(n, -depth * gridFall[n]);
    gridPos.needsUpdate = true;
    moldFloor.position.y = 0.024 - depth;
    moldRim.material.opacity = moldFloor.material.opacity = 0.55 * Math.min(1, depth / WELL);
  }
  const serverEdge = squareLine(SERVER, line(GOLD_DIM.clone()));
  serverEdge.position.y = 0.024;
  const serverLabel = flat(SERVER + 2, decal(stencil("YOUR VPS"), GOLD_DIM.clone()), 0.03);
  server.add(grid, serverEdge, serverLabel);

  /* light traces racing along the grid lines */
  const traceGeo = new THREE.PlaneGeometry(0.045, 1.5);
  const traces = Array.from({ length: 12 }, (_, n) => {
    const m = new THREE.Mesh(traceGeo, new THREE.MeshBasicMaterial({ color: GOLD_DIM.clone(), transparent: true, opacity: 0, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    const alongX = n % 2 === 0;
    if (alongX) m.rotation.z = Math.PI / 2;
    server.add(m);
    return { m, alongX, line: (Math.floor(Math.random() * 15) - 7) * CELL, pos: Math.random() * 16 - 8, speed: (n % 4 < 2 ? 1 : -1) * (2.2 + Math.random() * 3.2) };
  });
  let traceOn = 0, traceBoost = 1;
  const traceColor = GOLD_DIM.clone().multiplyScalar(TRACE);

  /* sparks: one pool, reseeded per burst */
  const N = 220;
  const sparkPos = new Float32Array(N * 3).fill(-99), sparkVel = new Float32Array(N * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, color: ORANGE.clone(), transparent: true, opacity: 0, depthWrite: false }));
  sparks.frustumCulled = false;
  root.add(sparks);
  let sparkGravity = 0, sparkFloor = -100;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const SPARK_SEAL = tone(0xff9a5c, 0xe95f19, 3.4), SPARK_UPLOAD = tone(0xffb27d, 0xd9741f, 2.6);
  function burst(kind) {
    const seal = kind === "seal";
    for (let i = 0; i < N; i++) {
      const j = i * 3;
      if (seal) {
        const [px, pz] = perimeter(Math.random(), H);
        sparkPos.set([px, TIGHT + rnd(-0.05, 0.3), pz], j);
        sparkVel.set([px * rnd(0.05, 0.45), rnd(0.4, 2.6), pz * rnd(0.05, 0.45)], j);
      } else {
        sparkPos.set([rnd(-H, H) * 0.9, rnd(0.3, 1.1), rnd(-H, H) * 0.9], j);
        sparkVel.set([0, -rnd(0.9, 2.8), 0], j);
      }
    }
    sparkGravity = seal ? -1.1 : 0;
    sparkFloor = seal ? -100 : 0.04;
    sparks.material.color.copy(seal ? SPARK_SEAL : SPARK_UPLOAD);
    tween(seal ? 1900 : 1250, (p) => (sparks.material.opacity = 1 - p * p));
  }

  const offset = new Spring(0, 75, 9);
  const float = new Spring(0.06, 30, 10);
  const zoom = new Spring(0.9, 26, 9);
  const camY = new Spring(0, 22, 9);

  /* ---------------- tweens ---------------- */
  let tweens = [];
  let generation = 0;
  const ease = (p) => 1 - Math.pow(1 - p, 3);
  function tween(dur, fn, delay = 0) {
    if (reduced) return fn(1);
    tweens.push({ t: -delay, dur, fn });
  }
  const later = (ms, fn) => { const g = generation; setTimeout(() => g === generation && fn(), reduced ? 0 : ms); };

  let ringIndex = 0;
  function pulse(color, y, strength = 0.85, delay = 0, spread = 0.9) {
    const r = rings[ringIndex++ % rings.length];
    tween(1300, (p) => {
      r.material.color.copy(color); r.position.y = y;
      r.scale.setScalar(1 + p * spread); r.material.opacity = strength * (1 - p);
    }, delay);
  }

  /* ---------------- story beats, one per terminal line ---------------- */
  function reset() {
    generation++;
    tweens = [];
    sheets.forEach((s, i) => {
      s.mesh.visible = false; s.top.color.copy(CREAM); s.edge.color.copy(EDGE_GLASS);
      s.top.opacity = s.side.opacity = s.edge.opacity = 0;
      s.y.k = 120; s.y.d = 22;
      s.y.set(TIGHT + i * T); s.tiltX.set(0); s.tiltZ.set(0);
    });
    offset.k = 75; offset.d = 9;
    offset.set(0); float.set(0.06); zoom.set(0.9); camY.set(0);
    seam.material.opacity = 0; glow.material.opacity = 0; ghost.material.opacity = 0;
    bead.visible = false; sparks.material.opacity = 0;
    sheen.material.opacity = 0; sheen.rotation.z = 0;
    crate.scale.set(1, 1, 1);
    crateLine.material.opacity = 0; crateLine.material.color.copy(ORANGE);
    crateWalls.forEach((w) => { w.opacity = 0; w.color.copy(WALL); });
    rings.forEach((r) => (r.material.opacity = 0));
    setWell(0);
    nameTag.material.opacity = 0; nameTag.material.color.copy(NAME);
    document.querySelectorAll(".hero-fly").forEach((el) => el.remove());
    nameSource()?.classList.remove("is-glowing");
    [grid, serverEdge, serverLabel].forEach((o) => { o.material.opacity = 0; o.material.color.copy(GOLD_DIM); });
    traceOn = 0; traceBoost = 1; traceColor.copy(GOLD_DIM).multiplyScalar(TRACE);
  }

  function footprint() {
    tween(700, (p) => (ghost.material.opacity = GHOST * p));
    pulse(EDGE, 0.03, 0.25, 0, 0.25);
  }

  function named() { later(450, () => nameSource()?.classList.add("is-glowing")); }

  // The project name lifts off the terminal answer and lands on the stack, already in the plate's plane.
  function flyName() {
    const show = () => tween(320, (p) => (nameTag.material.opacity = p));
    const src = nameSource();
    if (reduced || !src) return show();
    src.classList.remove("is-glowing");
    const range = document.createRange();
    range.selectNodeContents(src);
    const from = range.getBoundingClientRect();
    slab.updateWorldMatrix(true, false);
    const v = slab.localToWorld(new THREE.Vector3(0, nameTag.position.y, 1.61)).project(camera);
    const frame = canvas.getBoundingClientRect();
    const dx = frame.left + ((v.x + 1) / 2) * frame.width - (from.left + from.width / 2);
    const dy = frame.top + ((1 - v.y) / 2) * frame.height - (from.top + from.height / 2);
    const scale = stage.clientWidth / 660;
    const el = document.createElement("span");
    el.className = "hero-fly"; el.textContent = src.textContent;
    el.style.left = `${from.left}px`; el.style.top = `${from.top}px`;
    document.body.append(el);
    const end = `translate(${dx}px, ${dy}px) matrix(${0.99 * scale}, ${0.5 * scale}, ${-0.99 * scale}, ${0.5 * scale}, 0, 0)`;
    el.animate([
      { transform: "translate(0px, 0px) matrix(1, 0, 0, 1, 0, 0)", opacity: 1 },
      { transform: end, opacity: 1, offset: 0.82 },
      { transform: end, opacity: 0 },
    ], { duration: 1300, easing: "cubic-bezier(.65, 0, .35, 1)" }).onfinish = () => el.remove();
    later(1000, show);
  }

  function drop() {
    sheets.forEach((s, i) => later(i * 240, () => {
      const target = TIGHT + i * T;
      s.mesh.visible = true;
      s.top.color.copy(FRESH);
      if (i) tween(600, (p) => sheets[i - 1].top.color.lerpColors(FRESH, CREAM, p));
      if (!reduced) {
        s.y.v = target + 6; s.y.vel = -4;
        s.tiltX.v = (i % 2 ? 1 : -1) * 0.1; s.tiltZ.v = (i % 2 ? -1 : 1) * 0.08;
      }
      s.y.to(target); s.tiltX.to(0); s.tiltZ.to(0);
      tween(300, (p) => { s.top.opacity = p; s.side.opacity = 0.24 * p; s.edge.opacity = 0.8 * p; });
      tween(700, (p) => (glow.material.opacity = Math.max(glow.material.opacity, 0.035 * (i + 1) * p)), 250);
      later(400, () => { offset.vel -= 1.5; pulse(FRESH, 0.03, 0.3, 0, 0.22); });
    }));
    later(1300, flyName);
    zoom.to(0.95);
  }

  function installed() {
    later(350, () => sheets.forEach((s, i) => later(i * 110, () => {
      s.y.vel += 1.3;
      tween(500, (p) => s.top.color.lerpColors(FLASH, CREAM, p));
    })));
  }

  function seal() {
    sheets.forEach((s, i) => { s.y.k = 150; s.y.d = 17; s.y.to(TIGHT + i * T); });
    later(230, () => {
      sheets.forEach((s) => tween(1200, (p) => s.top.color.lerpColors(FLASH, CREAM, p)));
      tween(1000, (p) => { sheenMap.offset.x = 0.75 - 1.5 * p; sheen.material.opacity = 0.55 * Math.sin(p * Math.PI); }, 650);
      pulse(ORANGE, 0.03);
      burst("seal");
      zoom.to(1.02);
      tween(600, (p) => (seam.material.opacity = 0.9 * p));
      tween(900, (p) => (glow.material.opacity = 0.14 + 0.06 * p));
      lap(1500, 1.25);
    });
  }

  function shipStart() {
    pulse(ORANGE, 0.03, 0.5, 0, 0.4);
    offset.vel += 2; zoom.to(1.0);
  }

  function sweep(turn) {
    sheen.rotation.z = turn;
    tween(520, (p) => { sheenMap.offset.x = 0.75 - 1.5 * p; sheen.material.opacity = 0.7 * Math.sin(p * Math.PI); });
  }

  function passed() { sheets.forEach((s) => tween(600, (p) => s.edge.color.lerpColors(PASS, EDGE_GLASS, p))); }

  function buildImage() {
    zoom.to(1.0);
    tween(850, (p) => { crate.scale.set(1, 0.02 + 0.98 * p, 1); crateLine.material.opacity = Math.min(1, p * 3); });
  }

  function pack() {
    pulse(ORANGE, 0.03, 0.5, 0, 0.3);
    offset.vel -= 1.2;
    tween(600, (p) => crateWalls.forEach((w) => (w.opacity = p)));
  }

  function upload() {
    offset.k = 55; offset.d = 13;
    tween(900, (p) => {
      server.scale.setScalar(0.86 + 0.14 * p);
      grid.material.opacity = GRID * p;
      serverEdge.material.opacity = p;
      serverLabel.material.opacity = p;
      traceOn = p;
      ghost.material.opacity = GHOST * (1 - p);
    });
    offset.to(-(TIGHT - T / 2) + 1.15);
    camY.to(-0.42); zoom.to(0.98);
    later(380, () => burst("upload"));
  }

  function pushed() {
    traceBoost = 2;
    tween(1400, (p) => (traceBoost = 2 - p));
    pulse(GOLD_DIM, 0.05, 0.35, 0, 0.4);
  }

  function waiting() { float.to(0.09); }

  function preflight() { pulse(GOLD_DIM, 0.05, 0.4, 0, 0.18); }

  function verifyImage() {
    burst("upload");
    crateWalls.forEach((w) => tween(500, (p) => w.color.lerpColors(FLASH, WALL, p)));
  }

  function land() {
    tween(380, (p) => setWell(WELL * p));
    offset.k = 110; offset.d = 16;
    offset.to(-(TIGHT - T / 2) + 0.12 - WELL + 0.03);
    float.to(0);
  }

  function heartbeat() {
    later(4500, () => { pulse(GOLD, 0.05, 0.13, 0, 0.22); heartbeat(); });
  }

  function live() {
    pulse(GOLD, 0.05, 0.4, 0, 0.3);
    zoom.to(1.02);
    tween(700, (p) => {
      [grid, serverEdge, serverLabel].forEach((o) => o.material.color.lerpColors(GOLD_DIM, GOLD_SOFT, p));
      traceColor.lerpColors(GOLD_DIM, GOLD_SOFT, p).multiplyScalar(light ? 1 : 1.1);
      traceOn = 1 - 0.65 * p; traceBoost = 1 - 0.65 * p;
      crateLine.material.color.lerpColors(ORANGE, GOLD_SOFT, p);
      crateLine.material.opacity = 1 - 0.3 * p;
      crateWalls.forEach((w) => { w.color.lerpColors(WALL, WALL_LIVE, p); w.opacity = 1 - 0.12 * p; });
      nameTag.material.color.lerpColors(NAME, NAME_LIVE, p);
      sheets.forEach((s) => { s.top.color.lerpColors(CREAM, CREAM_LIVE, p); s.edge.opacity = 0.8 - 0.35 * p; });
      grid.material.opacity = GRID * (1 + 0.15 * p);
      glow.material.opacity = 0.2 - 0.1 * p;
    });
    heartbeat();
  }

  /* ---------------- render loop ---------------- */
  let pointer = 0, sway = 0, last = performance.now(), raf = 0, visible = true;
  const onPointer = (e) => (pointer = e.clientX / innerWidth - 0.5);
  addEventListener("pointermove", onPointer);
  addEventListener("resize", resize);
  const watcher = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
  watcher.observe(stage);

  function frame(now) {
    if (!canvas.isConnected) return dispose(); // page swapped out by main.js
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    tweens = tweens.filter((tw) => {
      tw.t += dt * 1000;
      if (tw.t < 0) return true;
      const p = Math.min(1, tw.t / tw.dur);
      tw.fn(p === 1 ? 1 : ease(p));
      return p < 1;
    });
    sheets.forEach((s) => {
      s.y.step(dt); s.tiltX.step(dt); s.tiltZ.step(dt);
      s.mesh.position.y = s.y.v;
      s.mesh.rotation.set(s.tiltX.v, 0, s.tiltZ.v);
    });
    if (sparks.material.opacity > 0.01) {
      for (let i = 0; i < N; i++) {
        const j = i * 3;
        sparkVel[j + 1] += sparkGravity * dt;
        sparkPos[j] += sparkVel[j] * dt; sparkPos[j + 1] += sparkVel[j + 1] * dt; sparkPos[j + 2] += sparkVel[j + 2] * dt;
        if (sparkPos[j + 1] < sparkFloor) sparkPos[j + 1] = -99;
      }
      sparkGeo.attributes.position.needsUpdate = true;
    }
    traces.forEach((t) => {
      t.pos += t.speed * dt * traceBoost;
      if (Math.abs(t.pos) > 8) { t.pos = -Math.sign(t.speed) * 8; t.line = (Math.floor(Math.random() * 15) - 7) * CELL; }
      t.m.position.x = t.alongX ? t.pos : t.line;
      t.m.position.z = t.alongX ? t.line : t.pos;
      t.m.position.y = 0.026 - well * wellAt(t.m.position.x, t.m.position.z);
      t.m.material.color.copy(traceColor);
      t.m.material.opacity = reduced ? 0 : traceOn * Math.max(0, 1 - Math.hypot(t.pos, t.line) / 5.6);
    });
    offset.step(dt); float.step(dt); zoom.step(dt); camY.step(dt);
    slab.position.y = offset.v + (reduced ? 0 : Math.sin(now / 1100) * float.v);
    sway += ((reduced ? 0 : pointer * 0.22) - sway) * 0.06;
    root.rotation.y = sway;
    camera.position.y = CAM.y + camY.v;
    camera.zoom = zoom.v;
    camera.updateProjectionMatrix();
    if (visible) composer.render();
  }
  raf = requestAnimationFrame(frame);

  function dispose() {
    generation++;
    cancelAnimationFrame(raf);
    removeEventListener("pointermove", onPointer);
    removeEventListener("resize", resize);
    watcher.disconnect();
    document.querySelectorAll(".hero-fly").forEach((el) => el.remove());
    scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) { m?.map?.dispose(); m?.alphaMap?.dispose(); m?.dispose(); }
    });
    composer.dispose();
    renderer.dispose();
  }

  return {
    reset,
    dispose,
    beats: {
      footprint, named, drop, installed, seal,
      shipStart, fetch: () => lap(600), test: () => sweep(0), check: () => sweep(Math.PI / 2), passed,
      buildImage, pack, upload, pushed, waiting, preflight, verifyImage, land, live,
    },
  };
}
