// =============================================
// BIKE — 3D Model + Physics
// =============================================

class Bike {
  constructor(scene, isPlayer, color = 0x00f5ff, accentColor = 0xff0090) {
    this.scene = scene;
    this.isPlayer = isPlayer;
    this.color = color;
    this.accentColor = accentColor;

    // Physics state
    this.speed = 0;
    this.maxSpeed = 85;       // km/h equiv
    this.acceleration = 0.12;
    this.braking = 0.22;
    this.friction = 0.018;
    this.turnSpeed = 0.028;
    this.nitro = 100;
    this.nitroActive = false;
    this.nitroRegen = 0.15;
    this.nitroDrain = 0.8;
    this.nitroBoost = 1.6;

    // Lap tracking
    this.lap = 1;
    this.trackProgress = 0;
    this.prevProgress = 0;
    this.crossedStart = false;
    this.finished = false;
    this.finishTime = 0;

    // Visual lean
    this.leanAngle = 0;
    this.wheelRot = 0;
    this.forkAngle = 0;

    // Create mesh
    this.mesh = new THREE.Group();
    this.buildBikeMesh();
    scene.add(this.mesh);

    // Spawn on track start
    this.mesh.position.copy(trackPoints[isPlayer ? 0 : 3]);
    this.mesh.position.y = 0.4;
    if (!isPlayer) this.mesh.position.x += 3;

    // Trail / exhaust
    this.trail = [];
    this.buildExhaust();
  }

  buildBikeMesh() {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: this.color, roughness: 0.3, metalness: 0.7
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: this.accentColor, roughness: 0.2, metalness: 0.8,
      emissive: this.accentColor, emissiveIntensity: 0.3
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x111122, roughness: 0.6, metalness: 0.5
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xaaaacc, roughness: 0.1, metalness: 1.0
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a22, roughness: 0.9, metalness: 0.0
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x888899, roughness: 0.2, metalness: 1.0
    });

    // ── FRAME ──
    const frameGeo = new THREE.BoxGeometry(0.25, 0.35, 1.6);
    this.frameM = new THREE.Mesh(frameGeo, darkMat);
    this.frameM.position.set(0, 0.55, 0);
    this.frameM.castShadow = true;
    this.mesh.add(this.frameM);

    // ── FUEL TANK ──
    const tankGeo = new THREE.BoxGeometry(0.5, 0.28, 0.7);
    const tank = new THREE.Mesh(tankGeo, bodyMat);
    tank.position.set(0, 0.78, 0.15);
    tank.castShadow = true;
    this.mesh.add(tank);

    // ── FAIRING (front nose) ──
    const fairingGeo = new THREE.ConeGeometry(0.32, 0.9, 5);
    const fairing = new THREE.Mesh(fairingGeo, bodyMat);
    fairing.rotation.x = Math.PI / 2;
    fairing.position.set(0, 0.65, 0.85);
    fairing.castShadow = true;
    this.mesh.add(fairing);

    // ── UPPER FAIRING ──
    const upperGeo = new THREE.BoxGeometry(0.48, 0.22, 0.55);
    const upper = new THREE.Mesh(upperGeo, bodyMat);
    upper.position.set(0, 0.9, 0.55);
    upper.castShadow = true;
    this.mesh.add(upper);

    // ── WINDSCREEN ──
    const wscreenGeo = new THREE.BoxGeometry(0.44, 0.3, 0.04);
    const wscreenMat = new THREE.MeshStandardMaterial({
      color: 0x88ddff, roughness: 0, metalness: 0,
      transparent: true, opacity: 0.4
    });
    const wscreen = new THREE.Mesh(wscreenGeo, wscreenMat);
    wscreen.position.set(0, 1.06, 0.65);
    wscreen.rotation.x = -0.2;
    this.mesh.add(wscreen);

    // ── SEAT ──
    const seatGeo = new THREE.BoxGeometry(0.42, 0.12, 0.65);
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
    const seat = new THREE.Mesh(seatGeo, seatMat);
    seat.position.set(0, 0.78, -0.25);
    this.mesh.add(seat);

    // ── TAIL ──
    const tailGeo = new THREE.BoxGeometry(0.38, 0.18, 0.5);
    const tail = new THREE.Mesh(tailGeo, bodyMat);
    tail.position.set(0, 0.72, -0.65);
    tail.castShadow = true;
    this.mesh.add(tail);

    // ── EXHAUST ──
    const exhGeo = new THREE.CylinderGeometry(0.045, 0.06, 0.7, 8);
    const exh = new THREE.Mesh(exhGeo, chromeMat);
    exh.rotation.z = Math.PI / 2 - 0.3;
    exh.position.set(0.18, 0.35, -0.5);
    this.mesh.add(exh);

    // ── HEADLIGHT ──
    const hlGeo = new THREE.BoxGeometry(0.3, 0.12, 0.06);
    const hlMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 3
    });
    const hl = new THREE.Mesh(hlGeo, hlMat);
    hl.position.set(0, 0.72, 1.08);
    this.mesh.add(hl);

    if (this.isPlayer) {
      this.headlight = new THREE.SpotLight(0xffffff, 3, 40, Math.PI/6, 0.3);
      this.headlight.position.set(0, 0.9, 1.1);
      this.headlight.target.position.set(0, -0.5, 8);
      this.mesh.add(this.headlight);
      this.mesh.add(this.headlight.target);
    }

    // ── TAILLIGHT ──
    const tlGeo = new THREE.BoxGeometry(0.28, 0.08, 0.04);
    const tlMat = new THREE.MeshStandardMaterial({
      color: 0xff1111, emissive: 0xff0000, emissiveIntensity: 2
    });
    const tl = new THREE.Mesh(tlGeo, tlMat);
    tl.position.set(0, 0.75, -0.9);
    this.mesh.add(tl);

    // ── ACCENT STRIPE ──
    const stripeGeo = new THREE.BoxGeometry(0.52, 0.04, 1.1);
    const stripe = new THREE.Mesh(stripeGeo, accentMat);
    stripe.position.set(0, 0.68, 0.1);
    this.mesh.add(stripe);

    // ── HANDLEBARS ──
    const hbGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6);
    const hb = new THREE.Mesh(hbGeo, chromeMat);
    hb.rotation.z = Math.PI / 2;
    hb.position.set(0, 1.0, 0.6);
    this.mesh.add(hb);

    // ── FRONT FORK ──
    this.forkGroup = new THREE.Group();
    this.forkGroup.position.set(0, 0.3, 0.75);
    this.mesh.add(this.forkGroup);

    const forkGeo = new THREE.BoxGeometry(0.22, 0.65, 0.1);
    const fork = new THREE.Mesh(forkGeo, darkMat);
    fork.position.set(0, 0.15, 0);
    this.forkGroup.add(fork);

    // ── WHEELS ──
    this.frontWheelGroup = new THREE.Group();
    this.frontWheelGroup.position.set(0, 0.32, 0.82);
    this.mesh.add(this.frontWheelGroup);
    this.buildWheel(this.frontWheelGroup, tireMat, rimMat);

    this.rearWheelGroup = new THREE.Group();
    this.rearWheelGroup.position.set(0, 0.32, -0.82);
    this.mesh.add(this.rearWheelGroup);
    this.buildWheel(this.rearWheelGroup, tireMat, rimMat);

    // ── RIDER ──
    this.buildRider();

    // Glow light under bike
    const underGlow = new THREE.PointLight(this.color, 1.2, 4);
    underGlow.position.set(0, 0, 0);
    this.mesh.add(underGlow);

    this.mesh.scale.setScalar(0.9);
    this.mesh.castShadow = true;
  }

  buildWheel(group, tireMat, rimMat) {
    // Tire
    const tireGeo = new THREE.TorusGeometry(0.32, 0.1, 12, 24);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.y = Math.PI/2;
    group.add(tire);

    // Rim
    const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.z = Math.PI/2;
    group.add(rim);

    // Spokes
    for (let i = 0; i < 6; i++) {
      const spokeGeo = new THREE.BoxGeometry(0.02, 0.44, 0.02);
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.rotation.x = (i / 6) * Math.PI;
      spoke.rotation.z = Math.PI/2;
      group.add(spoke);
    }
  }

  buildRider() {
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x8b6347, roughness: 0.8 });
    const suitMat = new THREE.MeshStandardMaterial({
      color: this.color, roughness: 0.5, metalness: 0.3
    });
    const helmetMat = new THREE.MeshStandardMaterial({
      color: this.accentColor, roughness: 0.1, metalness: 0.9,
      emissive: this.accentColor, emissiveIntensity: 0.2
    });

    // Torso (leaning forward)
    const torsoGeo = new THREE.BoxGeometry(0.38, 0.4, 0.55);
    const torso = new THREE.Mesh(torsoGeo, suitMat);
    torso.position.set(0, 1.12, 0.22);
    torso.rotation.x = -0.5;
    torso.castShadow = true;
    this.mesh.add(torso);

    // Head / Helmet
    const helmGeo = new THREE.SphereGeometry(0.18, 10, 10);
    const helm = new THREE.Mesh(helmGeo, helmetMat);
    helm.position.set(0, 1.5, 0.45);
    helm.castShadow = true;
    this.mesh.add(helm);

    // Visor
    const visorGeo = new THREE.BoxGeometry(0.28, 0.1, 0.12);
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x88ddff, transparent: true, opacity: 0.5, metalness: 0.5
    });
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, 1.5, 0.6);
    this.mesh.add(visor);

    // Arms
    [-0.2, 0.2].forEach(side => {
      const armGeo = new THREE.BoxGeometry(0.1, 0.12, 0.4);
      const arm = new THREE.Mesh(armGeo, suitMat);
      arm.position.set(side, 1.1, 0.55);
      arm.rotation.x = -0.8;
      this.mesh.add(arm);
    });

    // Legs
    [-0.14, 0.14].forEach(side => {
      const legGeo = new THREE.BoxGeometry(0.12, 0.5, 0.13);
      const leg = new THREE.Mesh(legGeo, suitMat);
      leg.position.set(side, 0.8, -0.05);
      this.mesh.add(leg);
    });
  }

  buildExhaust() {
    // Particle trail (simulated with sprite points)
    this.trailParticles = [];
  }

  // ── UPDATE ──
  update(keys, delta) {
    if (!this.isPlayer || this.finished) return;

    const spd = this.speed;
    const isNitro = this.nitroActive && this.nitro > 0;
    const speedMult = isNitro ? this.nitroBoost : 1;

    // Gas
    if (keys.gas) {
      this.speed = Math.min(this.maxSpeed * speedMult, this.speed + this.acceleration * speedMult);
    } else if (keys.brake) {
      this.speed = Math.max(-15, this.speed - this.braking);
    } else {
      // Friction
      if (Math.abs(this.speed) < 0.1) this.speed = 0;
      else this.speed -= Math.sign(this.speed) * this.friction * Math.abs(this.speed) * 0.15;
    }

    // Nitro logic
    if (keys.nitro && this.nitro > 0) {
      this.nitroActive = true;
      this.nitro = Math.max(0, this.nitro - this.nitroDrain);
    } else {
      this.nitroActive = false;
      this.nitro = Math.min(100, this.nitro + this.nitroRegen);
    }

    // Steering
    const steerFactor = Math.min(1, Math.abs(this.speed) / 20);
    if (keys.left) {
      this.mesh.rotation.y += this.turnSpeed * steerFactor;
      this.leanAngle = Math.min(this.leanAngle + 0.05, 0.22);
    } else if (keys.right) {
      this.mesh.rotation.y -= this.turnSpeed * steerFactor;
      this.leanAngle = Math.max(this.leanAngle - 0.05, -0.22);
    } else {
      this.leanAngle *= 0.85;
    }

    // Move
    const dir = new THREE.Vector3(
      -Math.sin(this.mesh.rotation.y),
      0,
      -Math.cos(this.mesh.rotation.y)
    );
    this.mesh.position.addScaledVector(dir, this.speed * 0.018);
    this.mesh.position.y = 0.36;

    // Visual lean
    this.mesh.rotation.z = this.leanAngle;

    // Wheel spin
    this.wheelRot += this.speed * 0.07;
    if (this.frontWheelGroup) this.frontWheelGroup.rotation.x = this.wheelRot;
    if (this.rearWheelGroup)  this.rearWheelGroup.rotation.x  = this.wheelRot;

    // Fork steer
    if (this.forkGroup) {
      this.forkGroup.rotation.y = keys.left ? 0.18 : keys.right ? -0.18 : 0;
    }

    // Track progress / laps
    this.updateLapTracking();
  }

  updateLapTracking() {
    const prog = getTrackProgress(this.mesh.position);
    const prev = this.prevProgress;

    // Detect crossing start/finish (progress wraps 0.95 → 0.05)
    if (prev > 0.85 && prog < 0.15) {
      if (this.lap < TOTAL_LAPS) {
        this.lap++;
      } else if (!this.finished) {
        this.finished = true;
        this.finishTime = performance.now();
        onPlayerFinished?.();
      }
    } else if (prev < 0.15 && prog > 0.85) {
      // going backwards — ignore
    }

    this.prevProgress = prog;
    this.trackProgress = prog;
  }
}

// Update opponent bike from network data
function updateOpponentBike(data) {
  if (!window.opponentBike) return;
  const b = window.opponentBike;
  b.mesh.position.set(data.x, data.y, data.z);
  b.mesh.rotation.y = data.ry;
  b.mesh.rotation.x = data.rx;
  b.mesh.rotation.z = data.rz;
  b.speed = data.speed;
  b.lap = data.lap;
  b.trackProgress = data.progress;

  // Wheel spin
  b.wheelRot = (b.wheelRot || 0) + b.speed * 0.07;
  if (b.frontWheelGroup) b.frontWheelGroup.rotation.x = b.wheelRot;
  if (b.rearWheelGroup)  b.rearWheelGroup.rotation.x  = b.wheelRot;
}

function handleOpponentFinish(data) {
  if (window.playerBike && !window.playerBike.finished) {
    endGame(false, data.name + ' WINS!');
  }
}
