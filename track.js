// =============================================
// TRACK — 3D Cyberpunk City Race Track
// =============================================

let trackScene, trackPoints = [], trackLength = 0;
const TRACK_WIDTH = 14;
const TOTAL_LAPS = 3;

// Smooth closed loop waypoints (city circuit)
const WAYPOINTS = [
  [0,   0,  0],
  [80,  0, -20],
  [160, 0, -60],
  [200, 0, -140],
  [180, 0, -220],
  [100, 0, -260],
  [20,  0, -240],
  [-60, 0, -200],
  [-100,0, -130],
  [-80, 0, -50],
  [-20, 0, -10],
];

function catmullRom(p0, p1, p2, p3, t) {
  return p1.clone().multiplyScalar(2)
    .add(p0.clone().negate().add(p2).multiplyScalar(t))
    .add(p0.clone().multiplyScalar(2).sub(p1.clone().multiplyScalar(5)).add(p2.clone().multiplyScalar(4)).sub(p3).multiplyScalar(t*t))
    .add(p0.clone().negate().add(p1.clone().multiplyScalar(3)).sub(p2.clone().multiplyScalar(3)).add(p3).multiplyScalar(t*t*t))
    .multiplyScalar(0.5);
}

function buildTrackCurve() {
  const pts = WAYPOINTS.map(w => new THREE.Vector3(w[0], w[1], w[2]));
  const n = pts.length;
  const curve = [];
  const STEPS = 20;

  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < STEPS; s++) {
      curve.push(catmullRom(p0, p1, p2, p3, s / STEPS));
    }
  }
  return curve;
}

function buildTrack(scene) {
  trackScene = scene;
  trackPoints = buildTrackCurve();

  // Compute cumulative distances
  let dist = 0;
  trackPoints[0]._dist = 0;
  for (let i = 1; i < trackPoints.length; i++) {
    dist += trackPoints[i].distanceTo(trackPoints[i-1]);
    trackPoints[i]._dist = dist;
  }
  trackLength = dist + trackPoints[trackPoints.length-1].distanceTo(trackPoints[0]);

  buildRoadMesh(scene);
  buildEnvironment(scene);
  buildBarriers(scene);
  buildStartLine(scene);
  return trackPoints;
}

function buildRoadMesh(scene) {
  const pts = trackPoints;
  const n = pts.length;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < n; i++) {
    const cur = pts[i];
    const next = pts[(i+1) % n];
    const dir = next.clone().sub(cur).normalize();
    const right = new THREE.Vector3(-dir.z, 0, dir.x);

    const left0  = cur.clone().add(right.clone().multiplyScalar(-TRACK_WIDTH/2));
    const right0 = cur.clone().add(right.clone().multiplyScalar( TRACK_WIDTH/2));

    // Road surface (slightly below)
    left0.y  = -0.02;
    right0.y = -0.02;

    positions.push(left0.x,  left0.y,  left0.z);
    positions.push(right0.x, right0.y, right0.z);

    normals.push(0,1,0, 0,1,0);
    const u = i / n;
    uvs.push(0, u * 10, 1, u * 10);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2, b = a + 1;
    const c = ((i+1) % n) * 2, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal',   new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv',       new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Road material — dark asphalt with lane markings via texture
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x111118,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.3
  });

  const road = new THREE.Mesh(geo, roadMat);
  road.receiveShadow = true;
  scene.add(road);

  // Glowing edge strips
  buildEdgeStrips(scene, pts);
}

function buildEdgeStrips(scene, pts) {
  const n = pts.length;
  const leftPts = [], rightPts = [];

  for (let i = 0; i < n; i++) {
    const cur = pts[i];
    const next = pts[(i+1) % n];
    const dir = next.clone().sub(cur).normalize();
    const right = new THREE.Vector3(-dir.z, 0, dir.x);

    leftPts.push(cur.clone().add(right.clone().multiplyScalar(-TRACK_WIDTH/2 + 0.3)));
    rightPts.push(cur.clone().add(right.clone().multiplyScalar( TRACK_WIDTH/2 - 0.3)));
  }

  [leftPts, rightPts].forEach((pArr, side) => {
    const color = side === 0 ? 0x00f5ff : 0xff0090;
    const geo = new THREE.BufferGeometry().setFromPoints(pArr);
    const mat = new THREE.LineBasicMaterial({ color, linewidth: 2 });
    const line = new THREE.Line(geo, mat);
    line.position.y = 0.05;
    scene.add(line);
  });
}

function buildEnvironment(scene) {
  // Ground plane
  const groundGeo = new THREE.PlaneGeometry(800, 800);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x060810, roughness: 1, metalness: 0 });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.1;
  ground.receiveShadow = true;
  scene.add(ground);

  // City skyline (simple building silhouettes)
  buildBuildings(scene);

  // Street lights along track
  buildStreetLights(scene);

  // Ground grid lines (cyberpunk vibe)
  buildGroundGrid(scene);
}

function buildBuildings(scene) {
  const colors = [0x0a0e1a, 0x080c14, 0x060810];
  const winColors = [0x00f5ff, 0xff0090, 0xffe600, 0x8800ff];

  for (let i = 0; i < 80; i++) {
    const w = 8 + Math.random() * 20;
    const h = 20 + Math.random() * 120;
    const d = 8 + Math.random() * 20;
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({
      color: colors[Math.floor(Math.random() * colors.length)],
      roughness: 0.8, metalness: 0.3
    });
    const mesh = new THREE.Mesh(geo, mat);

    // Place buildings away from track center
    const angle = (i / 80) * Math.PI * 2;
    const r = 200 + Math.random() * 200;
    mesh.position.set(Math.cos(angle) * r, h/2, Math.sin(angle) * r);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    trackScene.add(mesh);

    // Window lights
    if (Math.random() > 0.3) {
      const wc = winColors[Math.floor(Math.random() * winColors.length)];
      const windowLight = new THREE.PointLight(wc, 0.5, 30);
      windowLight.position.set(mesh.position.x, mesh.position.y + h * 0.3 * Math.random(), mesh.position.z);
      trackScene.add(windowLight);
    }
  }
}

function buildStreetLights(scene) {
  const pts = trackPoints;
  const n = pts.length;

  for (let i = 0; i < n; i += 8) {
    const cur = pts[i];
    const next = pts[(i+1) % n];
    const dir = next.clone().sub(cur).normalize();
    const right = new THREE.Vector3(-dir.z, 0, dir.x);

    [-1, 1].forEach(side => {
      const base = cur.clone().add(right.clone().multiplyScalar(side * (TRACK_WIDTH/2 + 2)));

      // Pole
      const poleGeo = new THREE.CylinderGeometry(0.12, 0.15, 8, 6);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x222233, metalness: 0.8, roughness: 0.3 });
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.copy(base).setComponent(1, 4);
      pole.castShadow = true;
      scene.add(pole);

      // Light head
      const headGeo = new THREE.BoxGeometry(1, 0.3, 0.5);
      const headMat = new THREE.MeshStandardMaterial({
        color: 0x00f5ff, emissive: 0x00f5ff, emissiveIntensity: 2
      });
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.copy(base).setComponent(1, 8.2);
      scene.add(head);

      // Actual point light
      const light = new THREE.PointLight(0x00f5ff, 1.5, 25);
      light.position.copy(base).setComponent(1, 8);
      light.castShadow = false;
      scene.add(light);
    });
  }
}

function buildGroundGrid(scene) {
  const size = 600, divisions = 60;
  const grid = new THREE.GridHelper(size, divisions, 0x001122, 0x001122);
  grid.position.y = -0.08;
  grid.material.opacity = 0.4;
  grid.material.transparent = true;
  scene.add(grid);
}

function buildBarriers(scene) {
  const pts = trackPoints;
  const n = pts.length;
  const barrierH = 1.2;
  const barrierMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a2e, roughness: 0.5, metalness: 0.5
  });
  const glowMatL = new THREE.MeshStandardMaterial({
    color: 0x00f5ff, emissive: 0x00f5ff, emissiveIntensity: 0.5
  });
  const glowMatR = new THREE.MeshStandardMaterial({
    color: 0xff0090, emissive: 0xff0090, emissiveIntensity: 0.5
  });

  for (let i = 0; i < n; i++) {
    const cur = pts[i];
    const next = pts[(i+1) % n];
    const dir = next.clone().sub(cur).normalize();
    const right = new THREE.Vector3(-dir.z, 0, dir.x);
    const segLen = cur.distanceTo(next);

    [-1, 1].forEach(side => {
      const offset = side * (TRACK_WIDTH/2 + 0.5);
      const pos = cur.clone().add(right.clone().multiplyScalar(offset));
      pos.y = barrierH / 2;

      const bGeo = new THREE.BoxGeometry(0.4, barrierH, segLen + 0.1);
      const mat = i % 3 === 0 ? (side < 0 ? glowMatL : glowMatR) : barrierMat;
      const barrier = new THREE.Mesh(bGeo, mat);
      barrier.position.copy(pos);
      barrier.rotation.y = Math.atan2(dir.x, dir.z);
      barrier.castShadow = true;
      scene.add(barrier);
    });
  }
}

function buildStartLine(scene) {
  const p = trackPoints[0];
  const next = trackPoints[1];
  const dir = next.clone().sub(p).normalize();
  const right = new THREE.Vector3(-dir.z, 0, dir.x);

  // Checkered pattern
  const cols = 8;
  for (let c = 0; c < cols; c++) {
    const isWhite = c % 2 === 0;
    const geo = new THREE.BoxGeometry(TRACK_WIDTH / cols, 0.05, 1.5);
    const mat = new THREE.MeshStandardMaterial({
      color: isWhite ? 0xffffff : 0x111111,
      roughness: 0.5
    });
    const tile = new THREE.Mesh(geo, mat);
    const offset = (c - cols/2 + 0.5) * (TRACK_WIDTH / cols);
    tile.position.copy(p).add(right.clone().multiplyScalar(offset));
    tile.position.y = 0.01;
    scene.add(tile);
  }

  // Start arch
  buildStartArch(scene, p, right, dir);
}

function buildStartArch(scene, pos, right, dir) {
  const archMat = new THREE.MeshStandardMaterial({
    color: 0x00f5ff, emissive: 0x00f5ff, emissiveIntensity: 1,
    metalness: 0.8, roughness: 0.2
  });

  // Two pillars
  [-1, 1].forEach(side => {
    const pillarGeo = new THREE.CylinderGeometry(0.3, 0.3, 12, 8);
    const pillar = new THREE.Mesh(pillarGeo, archMat);
    pillar.position.copy(pos).add(right.clone().multiplyScalar(side * TRACK_WIDTH/2));
    pillar.position.y = 6;
    scene.add(pillar);
  });

  // Top beam
  const beamGeo = new THREE.BoxGeometry(TRACK_WIDTH + 2, 0.6, 0.6);
  const beam = new THREE.Mesh(beamGeo, archMat);
  beam.position.copy(pos);
  beam.position.y = 12;
  beam.rotation.y = Math.atan2(dir.x, dir.z);
  scene.add(beam);

  // Glow light on arch
  const archLight = new THREE.PointLight(0x00f5ff, 3, 20);
  archLight.position.copy(pos);
  archLight.position.y = 12;
  scene.add(archLight);
}

// ── TRACK PROGRESS ──
function getTrackProgress(position) {
  let minDist = Infinity, minIdx = 0;
  const n = trackPoints.length;

  for (let i = 0; i < n; i++) {
    const d = position.distanceTo(trackPoints[i]);
    if (d < minDist) { minDist = d; minIdx = i; }
  }

  return minIdx / n; // 0..1
}

function getPositionOnTrack(progress) {
  const n = trackPoints.length;
  const idx = Math.floor(progress * n) % n;
  return trackPoints[idx];
}

function getTrackTangent(progress) {
  const n = trackPoints.length;
  const idx = Math.floor(progress * n) % n;
  const next = (idx + 1) % n;
  return trackPoints[next].clone().sub(trackPoints[idx]).normalize();
}
