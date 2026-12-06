// Home hero scene: four technical plates (Bun, SQLite, Hono, Zod) stack cleanly
// in space, wrap into a container image, and dock onto a minimal VPS plinth.
// src/pages/index.js drives it, one beat per terminal line.
import * as THREE from "three";

const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export function createStack({ canvas, stage, reduced, light, nameSource }) {
  /* ---------------- scene ---------------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const pixelRatio = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const CAM = new THREE.Vector3(10, 8.4, 10);
  camera.position.copy(CAM);
  camera.lookAt(0, 1.15, 0);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const unit = 8.9 / stage.clientWidth;
    renderer.setSize(w, h, false);
    camera.left = (-unit * w) / 2;
    camera.right = (unit * w) / 2;
    camera.top = (unit * h) / 2;
    camera.bottom = (-unit * h) / 2;
    camera.updateProjectionMatrix();
  }
  resize();

  const root = new THREE.Group();
  scene.add(root);

  /* ---------------- palette ---------------- */
  const tone = (dark, lit) => new THREE.Color(light ? lit : dark);
  const ACCENT = tone(0xe87b42, 0xd85a1a);
  const ACCENT_SOFT = tone(0xc98a5b, 0x9b5a2e);
  const PLATE_TOP = tone(0xded5c5, 0xffffff);
  const PLATE_FRESH = tone(0xf0b892, 0xfff1e2);
  const PLATE_SIDE = tone(0x9e927f, 0xd8cfc0);
  const EDGE_GLASS = tone(0xc8bfb0, 0x5c5246);
  const EDGE_SETTLED = tone(0x8e867a, 0x7a7062);
  const PASS = tone(0x6ec985, 0x2e8544);
  const PLINTH_FILL = tone(0x221b15, 0xe2d9c8);
  const PLINTH_TOP = tone(0x2b221b, 0xeee8db);
  const PLINTH_EDGE = tone(0x6b5f52, 0x998e7c);
  const TICK_COLOR = tone(0x9c8e7c, 0x665b4c);
  const WALL_COLOR = tone(0xded5c5, 0xffffff);
  const NAME_COLOR = tone(0xe87b42, 0xd85a1a);
  const NAME_SETTLED = tone(0xc78d62, 0xa84d1f);

  /* ---------------- textures ---------------- */
  const WORDS = ["Bun", "SQLite", "Hono", "Zod"];
  const S = 3.8, T = 0.12, TIGHT = 1.65;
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

  /* one technical plate: subtle matte gradient, hairline inset, mono label */
  function plate(word, k) {
    const [c, x] = surface(1024);
    const g = x.createLinearGradient(0, 0, 1024, 1024);
    if (light) {
      g.addColorStop(0, "rgba(252,249,242,.72)");
      g.addColorStop(0.55, "rgba(244,238,226,.54)");
      g.addColorStop(1, "rgba(236,229,214,.62)");
    } else {
      g.addColorStop(0, "rgba(255,255,255,.16)");
      g.addColorStop(0.55, "rgba(255,255,255,.06)");
      g.addColorStop(1, "rgba(255,255,255,.11)");
    }
    x.fillStyle = g;
    x.fillRect(0, 0, 1024, 1024);
    x.strokeStyle = light ? "rgba(59,49,36,.16)" : "rgba(255,255,255,.26)";
    x.lineWidth = 2.5;
    x.strokeRect(22, 22, 980, 980);
    x.translate(1024 - 270 - k * 172, 1024 - 240);
    x.rotate(-Math.PI / 2);
    x.font = `600 108px ${MONO}`;
    x.letterSpacing = "10px";
    x.fillStyle = light ? "#2b2319" : "#fff";
    x.fillText(word.toUpperCase(), 92, 0);
    return texture(c);
  }

  /* ---------------- objects ---------------- */
  class Spring {
    constructor(v, k = 95, d = 15) { this.v = v; this.t = v; this.vel = 0; this.k = k; this.d = d; }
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
    const side = new THREE.MeshBasicMaterial({ color: PLATE_SIDE.clone(), transparent: true, opacity: 0, depthWrite: false });
    const top = new THREE.MeshBasicMaterial({ map: plate(word, i), color: PLATE_TOP.clone(), transparent: true, opacity: 0, depthWrite: false });
    const edge = new THREE.LineBasicMaterial({ color: EDGE_GLASS.clone(), transparent: true, opacity: 0, depthWrite: false });
    const mesh = new THREE.Mesh(box, [side, side, top, hidden, side, side]);
    mesh.add(new THREE.LineSegments(edgeGeo, edge));
    mesh.renderOrder = 10 + i;
    mesh.visible = false;
    slab.add(mesh);
    return { mesh, top, side, edge, y: new Spring(0), tiltX: new Spring(0, 75, 11), tiltZ: new Spring(0, 75, 11) };
  });

  const squareLine = (size, material) => {
    const h = size / 2;
    const geo = new THREE.BufferGeometry().setFromPoints([
      [-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h],
    ].map(([a, b, c]) => new THREE.Vector3(a, b, c)));
    return new THREE.LineLoop(geo, material);
  };
  const flat = (size, material, y) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    return m;
  };
  const decal = (map, color) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0, depthWrite: false });
  const lineMat = (color) => new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false });

  /* subtle hairline seam at base of the sealed stack */
  const seam = squareLine(S + 0.04, lineMat(ACCENT.clone()));
  seam.position.y = TIGHT - T / 2 - 0.01;
  slab.add(seam);

  /* subtle specular sweep across the top plate */
  const [sheenCanvas, sheenX] = surface(256, 4);
  {
    const l = sheenX.createLinearGradient(0, 0, 256, 0);
    l.addColorStop(0.36, "rgba(255,255,255,0)");
    l.addColorStop(0.5, "rgba(255,255,255,1)");
    l.addColorStop(0.64, "rgba(255,255,255,0)");
    sheenX.fillStyle = l;
    sheenX.fillRect(0, 0, 256, 4);
  }
  const sheenMap = new THREE.CanvasTexture(sheenCanvas);
  const TOP = TIGHT + 3 * T + T / 2;
  const sheen = flat(S, decal(sheenMap, tone(0xfff1dc, 0xffffff)), TOP + 0.004);
  sheen.renderOrder = 30;
  slab.add(sheen);

  /* crisp technical scan line across the top of the stack */
  const [scanCanvas, scanX] = surface(256, 4);
  {
    const l = scanX.createLinearGradient(0, 0, 256, 0);
    l.addColorStop(0.2, "rgba(255,255,255,0)");
    l.addColorStop(0.49, "rgba(255,255,255,.18)");
    l.addColorStop(0.5, "rgba(255,255,255,1)");
    l.addColorStop(0.52, "rgba(255,255,255,.18)");
    l.addColorStop(0.8, "rgba(255,255,255,0)");
    scanX.fillStyle = l;
    scanX.fillRect(0, 0, 256, 4);
  }
  const scanMap = new THREE.CanvasTexture(scanCanvas);
  const scanBar = flat(S, decal(scanMap, ACCENT.clone()), TOP + 0.012);
  scanBar.renderOrder = 32;
  slab.add(scanBar);

  /* two crisp brand-orange checkmarks at the bottom-right edge that stay after test & check pass */
  const [tickCanvas, tickX] = surface(256);
  {
    tickX.translate(128, 128);
    tickX.rotate(-Math.PI / 2);
    tickX.strokeStyle = "#fff";
    tickX.lineCap = "round";
    tickX.lineJoin = "round";
    tickX.beginPath();
    tickX.arc(0, 0, 96, 0, Math.PI * 2);
    tickX.globalAlpha = 0.4;
    tickX.lineWidth = 10;
    tickX.stroke();
    tickX.globalAlpha = 1;
    tickX.lineWidth = 18;
    tickX.beginPath();
    tickX.moveTo(-38, 4);
    tickX.lineTo(-10, 34);
    tickX.lineTo(46, -28);
    tickX.stroke();
  }
  const tickTex = texture(tickCanvas, false);
  const tickMarks = [-0.08, -0.64].map((z) => {
    const m = flat(0.42, decal(tickTex, ACCENT.clone()), TOP + 0.016);
    m.position.set(1.48, TOP + 0.016, z);
    m.renderOrder = 33;
    slab.add(m);
    return m;
  });

  /* project name stencil on top plate */
  const [nameCanvas, nameX] = surface(1024);
  nameX.font = `700 82px ${MONO}`;
  nameX.letterSpacing = "4px";
  nameX.textAlign = "center";
  nameX.fillStyle = "#fff";
  nameX.fillText("quiet-bamboo", 512, 950);
  const nameTag = flat(S, decal(texture(nameCanvas, false), NAME_COLOR.clone()), TOP + 0.008);
  nameTag.renderOrder = 31;
  slab.add(nameTag);

  /* container enclosure around the stack */
  const CW = S + 0.4, CH = 1.02;
  function wall(lines) {
    const [c, x] = surface(1024, 280);
    const ink = light ? "39,32,22" : "232,223,208";
    x.fillStyle = `rgba(${ink},${light ? 0.04 : 0.06})`;
    x.fillRect(0, 0, 1024, 280);
    x.fillStyle = `rgba(${ink},${light ? 0.22 : 0.28})`;
    x.fillRect(0, 0, 1024, 8);
    x.fillRect(0, 272, 1024, 8);
    x.fillRect(0, 0, 10, 280);
    x.fillRect(1014, 0, 10, 280);
    if (lines) {
      x.fillStyle = light ? "rgba(250,247,240,.94)" : "rgba(24,18,13,.72)";
      x.fillRect(42, 60, 940, 160);
      x.strokeStyle = `rgba(${ink},0.24)`;
      x.lineWidth = 3;
      x.strokeRect(42, 60, 940, 160);
      x.fillStyle = light ? "#272016" : "#ece4d6";
      x.font = `600 50px ${MONO}`;
      x.letterSpacing = "5px";
      x.fillText(lines[0], 70, 132);
      x.font = `500 32px ${MONO}`;
      x.globalAlpha = 0.7;
      x.fillText(lines[1], 70, 190);
    }
    return new THREE.MeshBasicMaterial({
      map: texture(c),
      color: WALL_COLOR.clone(),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }
  const crate = new THREE.Group();
  const wallGeo = new THREE.PlaneGeometry(CW, CH);
  const crateWalls = [
    [wall(), 0, 0, CW / 2],
    [wall(["LINUX/AMD64 CONTAINER", "A1B2C3D · 45 MIB"]), Math.PI / 2, CW / 2, 0],
    [wall(), Math.PI, 0, -CW / 2],
    [wall(), -Math.PI / 2, -CW / 2, 0],
  ].map(([material, turn, px, pz], n) => {
    const m = new THREE.Mesh(wallGeo, material);
    m.rotation.y = turn;
    m.position.set(px, 0, pz);
    m.renderOrder = n < 2 ? 42 : 5;
    crate.add(m);
    return material;
  });
  const crateLine = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(CW, CH, CW)),
    lineMat(ACCENT.clone())
  );
  crateLine.renderOrder = 43;
  crate.add(crateLine);
  crate.position.y = TIGHT - T / 2 - 0.1 + CH / 2;
  slab.add(crate);

  /* ---------------- minimal VPS plinth ---------------- */
  const PW = CW + 1.5, PH = 0.26;
  const plinth = new THREE.Group();
  root.add(plinth);

  const plinthTopMat = new THREE.MeshBasicMaterial({ color: PLINTH_TOP.clone(), transparent: true, opacity: 0, depthWrite: false });
  const plinthSideMat = new THREE.MeshBasicMaterial({ color: PLINTH_FILL.clone(), transparent: true, opacity: 0, depthWrite: false });
  const plinthBox = new THREE.BoxGeometry(PW, PH, PW);
  const plinthMesh = new THREE.Mesh(plinthBox, [
    plinthSideMat, plinthSideMat, plinthTopMat, hidden, plinthSideMat, plinthSideMat,
  ]);
  plinthMesh.position.y = -PH / 2;
  plinthMesh.renderOrder = 1;
  plinth.add(plinthMesh);

  const plinthEdgeMat = lineMat(PLINTH_EDGE.clone());
  const plinthEdges = new THREE.LineSegments(new THREE.EdgesGeometry(plinthBox), plinthEdgeMat);
  plinthEdges.position.y = -PH / 2;
  plinthEdges.renderOrder = 2;
  plinth.add(plinthEdges);

  /* subtle corner docking brackets on the plinth top (exact container footprint) */
  const bh = (CW + 0.18) / 2;
  const bl = 0.34;
  const bracketPts = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      bracketPts.push(
        new THREE.Vector3(sx * bh, 0.006, sz * bh),
        new THREE.Vector3(sx * (bh - bl), 0.006, sz * bh),
        new THREE.Vector3(sx * bh, 0.006, sz * bh),
        new THREE.Vector3(sx * bh, 0.006, sz * (bh - bl))
      );
    }
  }
  const bracketMat = lineMat(TICK_COLOR.clone());
  const brackets = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(bracketPts), bracketMat);
  brackets.renderOrder = 3;
  plinth.add(brackets);

  /* hairline technical label along the plinth edge */
  const labelPlaneSize = PW - 0.1;
  const labelRowPx = 1024 - 58;
  const [labelCanvas, labelX] = surface(1024);
  labelX.font = `600 34px ${MONO}`;
  labelX.letterSpacing = "6px";
  labelX.fillStyle = "#fff";
  labelX.textAlign = "left";
  labelX.textBaseline = "middle";
  labelX.translate(labelRowPx, 1024 - 112);
  labelX.rotate(-Math.PI / 2);
  labelX.fillText("YOUR VPS · YOURDOMAIN.COM", 0, 0);
  const plinthLabelMat = decal(texture(labelCanvas, false), TICK_COLOR.clone());
  const plinthLabel = flat(labelPlaneSize, plinthLabelMat, 0.008);
  plinthLabel.renderOrder = 3;
  plinth.add(plinthLabel);

  /* tiny hardware status indicator dot aligned with the label midline */
  const ledMat = new THREE.MeshBasicMaterial({ color: TICK_COLOR.clone(), transparent: true, opacity: 0, depthWrite: false });
  const led = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), ledMat);
  led.rotation.x = -Math.PI / 2;
  led.position.set(
    (labelRowPx / 1024 - 0.5) * labelPlaneSize,
    0.01,
    ((1024 - 74) / 1024 - 0.5) * labelPlaneSize
  );
  led.renderOrder = 4;
  plinth.add(led);

  /* soft feathered "online" underglow beneath the plinth (no hard edge) */
  const [onlineGlowCanvas, onlineGlowX] = surface(256);
  {
    const g = onlineGlowX.createRadialGradient(128, 128, 10, 128, 128, 124);
    g.addColorStop(0, "rgba(255,134,72,.55)");
    g.addColorStop(0.45, "rgba(255,122,51,.22)");
    g.addColorStop(0.8, "rgba(255,122,51,.04)");
    g.addColorStop(1, "rgba(255,122,51,0)");
    onlineGlowX.fillStyle = g;
    onlineGlowX.fillRect(0, 0, 256, 256);
  }
  const onlineGlowMat = decal(new THREE.CanvasTexture(onlineGlowCanvas), 0xffffff);
  const onlineGlow = flat(PW * 1.48, onlineGlowMat, -PH - 0.01);
  onlineGlow.renderOrder = 0;
  plinth.add(onlineGlow);

  /* soft contact shadow directly under the container when it docks */
  const [shadowCanvas, shadowX] = surface(256);
  {
    const g = shadowX.createRadialGradient(128, 128, 36, 128, 128, 122);
    g.addColorStop(0, "rgba(0,0,0,.38)");
    g.addColorStop(0.65, "rgba(0,0,0,.14)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    shadowX.fillStyle = g;
    shadowX.fillRect(0, 0, 256, 256);
  }
  const dockShadowMat = decal(new THREE.CanvasTexture(shadowCanvas), 0xffffff);
  const dockShadow = flat(CW * 1.15, dockShadowMat, 0.004);
  dockShadow.renderOrder = 2;
  plinth.add(dockShadow);

  /* ---------------- springs & tweens ---------------- */
  const offset = new Spring(0, 75, 12);
  const float = new Spring(0.04, 30, 10);
  const zoom = new Spring(0.92, 26, 10);
  const camY = new Spring(0, 22, 10);

  let tweens = [];
  let generation = 0;
  let livePulse = false;
  const ease = (p) => 1 - Math.pow(1 - p, 3);
  function tween(dur, fn, delay = 0) {
    if (reduced) return fn(1);
    tweens.push({ t: -delay, dur, fn });
  }
  const later = (ms, fn) => {
    const g = generation;
    setTimeout(() => g === generation && fn(), reduced ? 0 : ms);
  };

  /* ---------------- story beats ---------------- */
  function reset() {
    generation++;
    tweens = [];
    livePulse = false;
    sheets.forEach((s, i) => {
      s.mesh.visible = false;
      s.top.color.copy(PLATE_TOP);
      s.edge.color.copy(EDGE_GLASS);
      s.top.opacity = s.side.opacity = s.edge.opacity = 0;
      s.y.k = 115; s.y.d = 20;
      s.y.set(TIGHT + i * T);
      s.tiltX.set(0); s.tiltZ.set(0);
    });
    offset.k = 75; offset.d = 12;
    offset.set(0); float.set(0.04); zoom.set(0.92); camY.set(0);
    seam.material.opacity = 0;
    sheen.material.opacity = 0; sheen.rotation.z = 0;
    scanBar.material.opacity = 0; scanBar.rotation.z = 0;
    tickMarks.forEach((t) => { t.material.opacity = 0; t.material.color.copy(ACCENT); t.scale.setScalar(1); });
    crate.scale.set(1, 1, 1);
    crateLine.material.opacity = 0; crateLine.material.color.copy(ACCENT);
    crateWalls.forEach((w) => { w.opacity = 0; w.color.copy(WALL_COLOR); });
    nameTag.material.opacity = 0; nameTag.material.color.copy(NAME_COLOR);
    document.querySelectorAll(".hero-fly").forEach((el) => el.remove());
    nameSource()?.classList.remove("is-glowing");

    plinth.position.y = -0.35;
    plinthTopMat.opacity = 0;
    plinthSideMat.opacity = 0;
    plinthSideMat.color.copy(PLINTH_FILL);
    plinthEdgeMat.opacity = 0;
    plinthEdgeMat.color.copy(PLINTH_EDGE);
    bracketMat.opacity = 0;
    bracketMat.color.copy(TICK_COLOR);
    plinthLabelMat.opacity = 0;
    plinthLabelMat.color.copy(TICK_COLOR);
    ledMat.opacity = 0;
    ledMat.color.copy(TICK_COLOR);
    dockShadowMat.opacity = 0;
    onlineGlowMat.opacity = 0;
  }

  /* Act 1: keep the ground completely quiet while layers drop */
  function footprint() {}

  function named() {
    later(350, () => nameSource()?.classList.add("is-glowing"));
  }

  function flyName() {
    const show = () => tween(240, (p) => (nameTag.material.opacity = p));
    const src = nameSource();
    if (reduced || !src) return show();
    src.classList.remove("is-glowing");
    const range = document.createRange();
    range.selectNodeContents(src);
    const from = range.getBoundingClientRect();
    slab.updateWorldMatrix(true, false);
    const frame = canvas.getBoundingClientRect();
    const project = (pt) => {
      const p = slab.localToWorld(pt.clone()).project(camera);
      return [frame.left + ((p.x + 1) / 2) * frame.width, frame.top + ((1 - p.y) / 2) * frame.height];
    };
    // Exact center and basis of "quiet-bamboo" on nameTag (text drawn at y=950 of 1024px)
    const zCenter = (935 / 1024 - 0.5) * S;
    const [tx, ty] = project(new THREE.Vector3(0, nameTag.position.y, zCenter));
    const [ux, uy] = project(new THREE.Vector3(1, nameTag.position.y, zCenter));
    const [vx, vy] = project(new THREE.Vector3(0, nameTag.position.y, zCenter + 1));
    // Measure exact world-unit width/height of the rendered label on the 1024px canvas
    const textWorldW = (nameX.measureText("quiet-bamboo").width / 1024) * S;
    const textWorldH = (82 / 1024) * S;
    const sx = textWorldW / Math.max(1, from.width);
    const sy = textWorldH / Math.max(1, from.height);
    const a = (ux - tx) * sx, b = (uy - ty) * sx;
    const c = (vx - tx) * sy, d = (vy - ty) * sy;
    const dx = tx - (from.left + from.width / 2);
    const dy = ty - (from.top + from.height / 2);

    const el = document.createElement("span");
    el.className = "hero-fly";
    el.textContent = src.textContent;
    el.style.left = `${from.left}px`;
    el.style.top = `${from.top}px`;
    el.style.transformOrigin = "center center";
    document.body.append(el);
    const end = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) matrix(${a.toFixed(4)}, ${b.toFixed(4)}, ${c.toFixed(4)}, ${d.toFixed(4)}, 0, 0)`;
    el.animate([
      { transform: "translate(0px, 0px) matrix(1, 0, 0, 1, 0, 0)", opacity: 1 },
      { transform: end, opacity: 1, offset: 0.85 },
      { transform: end, opacity: 0 },
    ], { duration: 900, easing: "cubic-bezier(.22, 1, .36, 1)" }).onfinish = () => el.remove();
    later(720, show);
  }

  function drop() {
    sheets.forEach((s, i) => later(i * 220, () => {
      const target = TIGHT + i * T;
      s.mesh.visible = true;
      s.top.color.copy(PLATE_FRESH);
      if (i) tween(550, (p) => sheets[i - 1].top.color.lerpColors(PLATE_FRESH, PLATE_TOP, p));
      if (!reduced) {
        s.y.v = target + 4.2;
        s.y.vel = -2.5;
        s.tiltX.v = (i % 2 ? 1 : -1) * 0.05;
        s.tiltZ.v = (i % 2 ? -1 : 1) * 0.04;
      }
      s.y.to(target);
      s.tiltX.to(0);
      s.tiltZ.to(0);
      tween(280, (p) => {
        s.top.opacity = 0.92 * p;
        s.side.opacity = 0.22 * p;
        s.edge.opacity = 0.72 * p;
      });
    }));
    later(950, () => {
      const last = sheets[sheets.length - 1];
      tween(600, (p) => last.top.color.lerpColors(PLATE_FRESH, PLATE_TOP, p));
      flyName();
    });
    zoom.to(0.96);
  }

  function installed() {}

  function seal() {
    tween(500, (p) => (seam.material.opacity = 0.7 * p));
  }

  /* Act 2: commit ready, test scan, check sweep, wrap, plinth, dock, live */
  function shipStart() {}

  function fetch() {
    offset.to(0.18);
  }

  function commitReady() {
    tween(420, (p) => {
      seam.material.opacity = 0.7 + 0.3 * Math.sin(p * Math.PI);
    });
  }

  function sweep(turn) {
    sheen.rotation.z = turn;
    tween(480, (p) => {
      sheenMap.offset.x = 0.75 - 1.5 * p;
      sheen.material.opacity = 0.45 * Math.sin(p * Math.PI);
    });
  }

  function runScan(turn) {
    scanBar.rotation.z = turn;
    tween(500, (p) => {
      scanMap.offset.x = 0.65 - 1.3 * p;
      scanBar.material.opacity = (light ? 0.75 : 0.9) * Math.sin(p * Math.PI);
    });
  }

  function showTick(index) {
    const t = tickMarks[index];
    if (!t) return;
    tween(320, (p) => {
      t.material.opacity = (light ? 0.88 : 0.95) * p;
      t.scale.setScalar(0.78 + 0.22 * p);
    });
  }

  function testScan() {
    runScan(0);
    sheets.forEach((s, i) => later(i * 90, () => {
      tween(340, (p) => {
        s.edge.color.lerpColors(EDGE_GLASS, ACCENT, Math.sin(p * Math.PI));
      });
    }));
  }

  function passed() {
    showTick(0);
    sheets.forEach((s) => tween(480, (p) => s.edge.color.lerpColors(ACCENT, EDGE_GLASS, p)));
  }

  function checkScan() {
    runScan(Math.PI / 2);
  }

  function checked() {
    showTick(1);
    const top = sheets[sheets.length - 1];
    tween(480, (p) => {
      top.edge.color.lerpColors(ACCENT, EDGE_GLASS, p);
    });
  }

  function buildImage() {
    zoom.to(0.98);
    tween(750, (p) => {
      crate.scale.set(1, 0.02 + 0.98 * p, 1);
      crateLine.material.opacity = 0.85 * Math.min(1, p * 2.5);
    });
  }

  function pack() {
    tween(550, (p) => crateWalls.forEach((w) => (w.opacity = 0.92 * p)));
  }

  function upload() {
    offset.k = 60; offset.d = 14;
    tween(750, (p) => {
      plinth.position.y = -0.35 * (1 - p);
      plinthTopMat.opacity = (light ? 0.85 : 0.92) * p;
      plinthSideMat.opacity = (light ? 0.9 : 0.95) * p;
      plinthEdgeMat.opacity = 0.7 * p;
      bracketMat.opacity = 0.65 * p;
      plinthLabelMat.opacity = 0.72 * p;
      ledMat.opacity = 0.55 * p;
      dockShadowMat.opacity = (light ? 0.25 : 0.45) * p;
    });
    offset.to(-(TIGHT - T / 2) + 0.95);
    camY.to(-0.32);
    zoom.to(0.96);
  }

  function pushed() {
    tween(500, (p) => bracketMat.color.lerpColors(ACCENT, TICK_COLOR, p));
  }

  function waiting() {
    float.to(0.055);
  }

  function preflight() {
    tween(450, (p) => ledMat.color.lerpColors(ACCENT, TICK_COLOR, p));
  }

  function verifyImage() {
    sweep(Math.PI / 4);
  }

  function land() {
    offset.k = 105; offset.d = 18;
    offset.to(-(TIGHT - T / 2) + 0.11);
    float.to(0);
    tween(500, (p) => {
      dockShadowMat.opacity = (light ? 0.42 : 0.72) * p;
    });
  }

  function live() {
    zoom.to(0.99);
    livePulse = true;
    tween(700, (p) => {
      plinthSideMat.color.lerpColors(PLINTH_FILL, ACCENT, p);
      plinthSideMat.opacity = (light ? 0.9 : 0.95) + (light ? 0.1 : 0.05) * p;
      plinthEdgeMat.color.lerpColors(PLINTH_EDGE, ACCENT, p);
      plinthEdgeMat.opacity = 0.7 + 0.3 * p;
      onlineGlowMat.opacity = (light ? 0.45 : 0.85) * p;
      crateLine.material.color.lerpColors(ACCENT, ACCENT_SOFT, p);
      crateLine.material.opacity = 0.85 - 0.25 * p;
      seam.material.opacity = 0.7 * (1 - 0.6 * p);
      nameTag.material.color.lerpColors(NAME_COLOR, NAME_SETTLED, p);
      sheets.forEach((s) => {
        s.edge.color.lerpColors(EDGE_GLASS, EDGE_SETTLED, p);
        s.edge.opacity = 0.72 - 0.22 * p;
      });
      ledMat.color.lerpColors(TICK_COLOR, PASS, p);
      ledMat.opacity = 0.95;
      bracketMat.opacity = 0.65 - 0.2 * p;
    });
  }

  /* ---------------- render loop & gentle peek drag ---------------- */
  let pointer = 0, sway = 0, last = performance.now(), raf = 0, visible = true;
  let dragging = false, lastX = 0;
  let dragYaw = 0, dragTarget = 0;

  const onPointerMove = (e) => {
    pointer = e.clientX / innerWidth - 0.5;
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    dragTarget = Math.max(-0.45, Math.min(0.45, dragTarget + dx * 0.008));
  };
  const onPointerDown = (e) => {
    dragging = true;
    lastX = e.clientX;
    stage.classList.add("is-dragging");
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onPointerUp = (e) => {
    if (!dragging) return;
    dragging = false;
    dragTarget = 0;
    stage.classList.remove("is-dragging");
    canvas.releasePointerCapture?.(e.pointerId);
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  addEventListener("pointermove", onPointerMove);
  addEventListener("pointerup", onPointerUp);
  addEventListener("pointercancel", onPointerUp);
  addEventListener("resize", resize);
  const watcher = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
  watcher.observe(stage);

  function frame(now) {
    if (!canvas.isConnected) return dispose();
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
    if (livePulse && !reduced) {
      ledMat.opacity = 0.68 + 0.28 * Math.sin(now / 900);
    }
    offset.step(dt); float.step(dt); zoom.step(dt); camY.step(dt);
    slab.position.y = offset.v + (reduced ? 0 : Math.sin(now / 1200) * float.v);
    dragYaw += (dragTarget - dragYaw) * (dragging ? 0.18 : 0.08);
    sway += ((reduced || dragging ? 0 : pointer * 0.14) - sway) * 0.06;
    root.rotation.y = dragYaw + sway;
    camera.position.y = CAM.y + camY.v;
    camera.zoom = zoom.v;
    camera.updateProjectionMatrix();
    if (visible) renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  function dispose() {
    generation++;
    cancelAnimationFrame(raf);
    canvas.removeEventListener("pointerdown", onPointerDown);
    removeEventListener("pointermove", onPointerMove);
    removeEventListener("pointerup", onPointerUp);
    removeEventListener("pointercancel", onPointerUp);
    removeEventListener("resize", resize);
    watcher.disconnect();
    stage.classList.remove("is-dragging");
    document.querySelectorAll(".hero-fly").forEach((el) => el.remove());
    scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) {
        m?.map?.dispose();
        m?.alphaMap?.dispose();
        m?.dispose();
      }
    });
    renderer.dispose();
  }

  return {
    reset,
    dispose,
    beats: {
      footprint, named, drop, installed, seal,
      shipStart, fetch, commitReady, test: testScan, passed, check: checkScan, checked,
      buildImage, pack, upload, pushed, waiting, preflight, verifyImage, land, live,
    },
  };
}
