// =============================================
// MAIN GAME ENGINE — Three.js 3D Racing
// =============================================

let renderer, scene, camera, clock;
let playerBike, opponentBike;
let gameRunning = false;
let animFrameId = null;

// Input state
const keys = { gas: false, brake: false, left: false, right: false, nitro: false };
const mobileKeys = { gas: false, brake: false, left: false, right: false, nitro: false };

// Race stats
let raceStartTime = 0;
let raceFinished = false;

// ── INIT ENGINE ──
function initEngine() {
  const canvas = document.getElementById('gameCanvas');
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020408);
  scene.fog = new THREE.FogExp2(0x020408, 0.008);

  // Camera
  camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 800);

  clock = new THREE.Clock();

  // Lighting
  setupLighting();

  // Track
  buildTrack(scene);

  // Resize handler
  window.addEventListener('resize', onResize);

  // Controls
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);

  // Start render (idle — no bikes yet)
  idleRender();
}

function setupLighting() {
  // Ambient (very dark)
  const ambient = new THREE.AmbientLight(0x0a0e1e, 0.8);
  scene.add(ambient);

  // Main directional (moon-like)
  const dirLight = new THREE.DirectionalLight(0x8899cc, 0.4);
  dirLight.position.set(50, 100, 50);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 400;
  dirLight.shadow.camera.left = -150;
  dirLight.shadow.camera.right = 150;
  dirLight.shadow.camera.top = 150;
  dirLight.shadow.camera.bottom = -150;
  dirLight.shadow.bias = -0.001;
  scene.add(dirLight);

  // Neon ambient fill (colored)
  const fill1 = new THREE.HemisphereLight(0x00f5ff, 0x020408, 0.25);
  scene.add(fill1);

  // Stars / distant glow
  buildStars();
}

function buildStars() {
  const starGeo = new THREE.BufferGeometry();
  const starCount = 800;
  const pos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount * 3; i += 3) {
    const theta = Math.random() * Math.PI * 2;
    const phi   = Math.acos(2 * Math.random() - 1);
    const r = 350 + Math.random() * 100;
    pos[i]   = r * Math.sin(phi) * Math.cos(theta);
    pos[i+1] = Math.abs(r * Math.cos(phi)); // above horizon only
    pos[i+2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.7, sizeAttenuation: true });
  scene.add(new THREE.Points(starGeo, starMat));
}

// ── GAME START ──
function startGame() {
  if (gameRunning) return;
  gameRunning = true;
  raceFinished = false;
  raceStartTime = performance.now();

  // Hide lobby
  document.getElementById('lobby-screen').classList.add('hidden');

  // Create bikes
  const playerColor   = isHost ? 0x00f5ff : 0xffe600;
  const opponentColor = isHost ? 0xffe600 : 0x00f5ff;
  const playerAccent  = isHost ? 0xff0090 : 0xff4400;
  const oppAccent     = isHost ? 0xff4400 : 0xff0090;

  window.playerBike   = playerBike   = new Bike(scene, true,  playerColor,   playerAccent);
  window.opponentBike = opponentBike = new Bike(scene, false, opponentColor, oppAccent);

  // Show HUD
  document.getElementById('hud').classList.add('active');

  // Show mobile controls on touch devices
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    document.getElementById('mobile-controls').style.display = 'block';
    document.getElementById('nitro-bar-wrap').style.display = 'block';
  }

  // Start game loop
  if (animFrameId) cancelAnimationFrame(animFrameId);
  gameLoop();
}

// ── GAME LOOP ──
function gameLoop() {
  animFrameId = requestAnimationFrame(gameLoop);
  const delta = clock.getDelta();

  if (!gameRunning) { renderer.render(scene, camera); return; }

  // Merge keyboard + mobile keys
  const allKeys = {
    gas:   keys.gas   || mobileKeys.gas,
    brake: keys.brake || mobileKeys.brake,
    left:  keys.left  || mobileKeys.left,
    right: keys.right || mobileKeys.right,
    nitro: keys.nitro || mobileKeys.nitro,
  };

  // Update player bike
  if (playerBike) {
    playerBike.update(allKeys, delta);
    updateHUD();
    updateCamera();
    sendGameState(playerBike);
  }

  // Update minimap
  updateMinimap();

  renderer.render(scene, camera);
}

function idleRender() {
  animFrameId = requestAnimationFrame(idleRender);
  renderer.render(scene, camera);

  // Slow orbit camera around track center
  const t = Date.now() * 0.0003;
  camera.position.set(
    Math.cos(t) * 120,
    60,
    Math.sin(t) * 120
  );
  camera.lookAt(0, 0, -80);
}

// ── CAMERA ──
const CAM_OFFSET = new THREE.Vector3(0, 3.5, -8.5);
const camTarget  = new THREE.Vector3();
const camPos     = new THREE.Vector3();

function updateCamera() {
  if (!playerBike) return;

  const bike = playerBike.mesh;
  const speedNorm = playerBike.speed / playerBike.maxSpeed;

  // Chase cam offset (pulls back at high speed)
  const backDist = 7 + speedNorm * 3;
  const heightOff = 3 + speedNorm * 0.5;

  const offset = new THREE.Vector3(0, heightOff, backDist);
  offset.applyEuler(new THREE.Euler(0, bike.rotation.y, 0));

  camPos.copy(bike.position).add(offset);
  camTarget.copy(bike.position).add(new THREE.Vector3(0, 1, 0)
    .add(new THREE.Vector3(
      -Math.sin(bike.rotation.y) * 5,
      0,
      -Math.cos(bike.rotation.y) * 5
    ))
  );

  camera.position.lerp(camPos, 0.12);
  camera.lookAt(camTarget);
}

// ── HUD ──
function updateHUD() {
  if (!playerBike) return;

  const spd = Math.abs(Math.round(playerBike.speed * 2.5));
  document.getElementById('hud-speed').textContent = spd;
  document.getElementById('hud-lap').textContent = `LAP ${Math.min(playerBike.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`;

  // Position (simple lap progress comparison)
  const myProg  = (playerBike.lap - 1) + playerBike.trackProgress;
  const oppProg = opponentBike ? (opponentBike.lap - 1) + opponentBike.trackProgress : 0;
  const pos = myProg >= oppProg ? '1<sup>st</sup>' : '2<sup>nd</sup>';
  document.getElementById('hud-pos').innerHTML = pos;

  // Nitro bar (mobile)
  const nb = document.getElementById('nitro-bar');
  if (nb) nb.style.width = playerBike.nitro + '%';
}

// ── MINIMAP ──
function updateMinimap() {
  const canvas = document.getElementById('minimap');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width = 120, H = canvas.height = 120;

  ctx.clearRect(0, 0, W, H);

  // Track bounds
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  trackPoints.forEach(p => {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
  });

  const padX = (maxX - minX) * 0.1;
  const padZ = (maxZ - minZ) * 0.1;
  const toX = x => ((x - minX + padX) / (maxX - minX + 2*padX)) * W;
  const toY = z => ((z - minZ + padZ) / (maxZ - minZ + 2*padZ)) * H;

  // Draw track
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(0,245,255,0.4)';
  ctx.lineWidth = 4;
  trackPoints.forEach((p, i) => {
    if (i === 0) ctx.moveTo(toX(p.x), toY(p.z));
    else ctx.lineTo(toX(p.x), toY(p.z));
  });
  ctx.closePath();
  ctx.stroke();

  // Draw player dot
  if (playerBike) {
    const px = toX(playerBike.mesh.position.x);
    const py = toY(playerBike.mesh.position.z);
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI*2);
    ctx.fillStyle = '#00f5ff';
    ctx.shadowColor = '#00f5ff';
    ctx.shadowBlur = 6;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Draw opponent dot
  if (opponentBike) {
    const ox = toX(opponentBike.mesh.position.x);
    const oy = toY(opponentBike.mesh.position.z);
    ctx.beginPath();
    ctx.arc(ox, oy, 4, 0, Math.PI*2);
    ctx.fillStyle = '#ffe600';
    ctx.shadowColor = '#ffe600';
    ctx.shadowBlur = 6;
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

// ── PLAYER FINISHED ──
function onPlayerFinished() {
  if (raceFinished) return;
  raceFinished = true;
  const elapsed = ((performance.now() - raceStartTime) / 1000).toFixed(2);
  sendMsg({ type: 'finish', name: myName, time: elapsed });
  endGame(true, 'YOU WIN! 🏆', elapsed);
}

function endGame(won, message, time) {
  if (raceFinished && !won) return; // don't double-trigger
  raceFinished = true;
  gameRunning = false;

  const titleEl = document.getElementById('finish-title');
  const statsEl = document.getElementById('finish-stats');

  titleEl.textContent = won ? 'WINNER!' : 'DEFEAT';
  titleEl.className = 'finish-title ' + (won ? 'win' : 'lose');

  const elapsed = time || ((performance.now() - raceStartTime) / 1000).toFixed(2);
  statsEl.innerHTML = `
    ${message || ''}<br>
    Finish Time: <strong style="color:var(--neon-cyan)">${elapsed}s</strong><br>
    Laps Completed: <strong style="color:var(--neon-yellow)">${TOTAL_LAPS}</strong>
  `;

  setTimeout(() => {
    document.getElementById('finish-screen').classList.add('active');
  }, 800);
}

// ── RESET ──
function resetGame() {
  gameRunning = false;
  raceFinished = false;
  if (playerBike)   { scene.remove(playerBike.mesh);   playerBike = null; window.playerBike = null; }
  if (opponentBike) { scene.remove(opponentBike.mesh); opponentBike = null; window.opponentBike = null; }
  document.getElementById('hud').classList.remove('active');
  document.getElementById('mobile-controls').style.display = 'none';
  document.getElementById('finish-screen').classList.remove('active');
  if (animFrameId) cancelAnimationFrame(animFrameId);
  idleRender();
}

// ── CONTROLS ──
function onKeyDown(e) {
  switch (e.code) {
    case 'ArrowUp':   case 'KeyW': keys.gas   = true; break;
    case 'ArrowDown': case 'KeyS': keys.brake  = true; break;
    case 'ArrowLeft': case 'KeyA': keys.left   = true; break;
    case 'ArrowRight':case 'KeyD': keys.right  = true; break;
    case 'ShiftLeft': case 'Space': keys.nitro = true; break;
  }
  e.preventDefault();
}
function onKeyUp(e) {
  switch (e.code) {
    case 'ArrowUp':   case 'KeyW': keys.gas   = false; break;
    case 'ArrowDown': case 'KeyS': keys.brake  = false; break;
    case 'ArrowLeft': case 'KeyA': keys.left   = false; break;
    case 'ArrowRight':case 'KeyD': keys.right  = false; break;
    case 'ShiftLeft': case 'Space': keys.nitro = false; break;
  }
}

// ── MOBILE CONTROLS ──
function mobilePress(action, val) {
  mobileKeys[action] = val;
  const btnMap = { gas:'btn-gas', brake:'btn-brake', left:'btn-left', right:'btn-right', nitro:'btn-nitro' };
  const el = document.getElementById(btnMap[action]);
  if (el) val ? el.classList.add('pressed') : el.classList.remove('pressed');
}

// ── RESIZE ──
function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// ── LOADING SEQUENCE ──
window.addEventListener('load', () => {
  const bar  = document.getElementById('load-bar');
  const text = document.getElementById('load-text');

  const steps = [
    [10,  'LOADING SHADERS...'],
    [30,  'BUILDING CITY...'],
    [55,  'PAVING TRACK...'],
    [75,  'TUNING ENGINES...'],
    [90,  'WARMING UP...'],
    [100, 'READY TO RACE!'],
  ];

  let i = 0;
  function nextStep() {
    if (i >= steps.length) {
      setTimeout(() => {
        document.getElementById('loading-screen').classList.add('hidden');
        document.getElementById('main-menu').classList.remove('hidden');
        initEngine();
      }, 400);
      return;
    }
    const [pct, msg] = steps[i++];
    bar.style.width = pct + '%';
    text.textContent = msg;
    setTimeout(nextStep, 280 + Math.random() * 200);
  }
  nextStep();
});
