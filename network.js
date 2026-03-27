// =============================================
// NETWORK — Peer-to-Peer via PeerJS
// Uses free PeerJS cloud server (no backend needed)
// =============================================

let peer = null;
let conn = null;
let isHost = false;
let myName = '';
let opponentName = '';
let myRoomCode = '';
let networkReady = false;

const PEER_CONFIG = {
  host: '0.peerjs.com',
  port: 443,
  path: '/',
  secure: true,
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  }
};

function genRoomCode() {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

function setStatus(msg, type = '') {
  const el = document.getElementById('status-msg');
  if (!el) return;
  el.textContent = msg;
  el.className = type;
}

function setLobbyStatus(msg) {
  const el = document.getElementById('lobby-status');
  if (el) el.textContent = msg;
}

// ── CREATE ROOM (host) ──
function createRoom() {
  const nameEl = document.getElementById('name-create');
  myName = (nameEl?.value || '').trim() || 'RIDER_1';
  myRoomCode = genRoomCode();
  isHost = true;

  setStatus('Connecting to network...', '');
  initPeer(myRoomCode, () => {
    showLobby();
  });
}

// ── JOIN ROOM (guest) ──
function joinRoom() {
  const nameEl = document.getElementById('name-join');
  const codeEl = document.getElementById('room-code-input');
  myName = (nameEl?.value || '').trim() || 'RIDER_2';
  const code = (codeEl?.value || '').trim();

  if (code.length !== 4 || isNaN(code)) {
    setStatus('Enter a valid 4-digit race code.', 'error'); return;
  }

  setStatus('Joining race room...', '');
  isHost = false;
  myRoomCode = code;

  initPeer('mc_guest_' + Date.now(), () => {
    connectToHost(code);
  });
}

function initPeer(peerId, onReady) {
  if (peer) { try { peer.destroy(); } catch(e){} }

  // Load PeerJS dynamically if not present
  if (!window.Peer) {
    const s = document.createElement('script');
    s.src = 'https://unpkg.com/peerjs@1.4.7/dist/peerjs.min.js';
    s.onload = () => createPeer(peerId, onReady);
    s.onerror = () => setStatus('Network lib failed to load. Check internet.', 'error');
    document.head.appendChild(s);
  } else {
    createPeer(peerId, onReady);
  }
}

function createPeer(peerId, onReady) {
  const fullId = 'moto_' + peerId;
  peer = new Peer(fullId, PEER_CONFIG);

  peer.on('open', id => {
    console.log('[NET] Peer open:', id);
    networkReady = true;
    onReady?.();
  });

  peer.on('connection', c => {
    if (!isHost) return;
    conn = c;
    setupConn();
  });

  peer.on('error', err => {
    console.warn('[NET] PeerJS error:', err);
    if (err.type === 'peer-unavailable') {
      setStatus('Room not found. Check the code.', 'error');
      hideLobby();
    } else if (err.type === 'unavailable-id') {
      // Retry with different ID
      const retryId = peerId + '_' + Math.floor(Math.random()*100);
      setTimeout(() => createPeer(retryId, onReady), 500);
    } else {
      setStatus('Connection error: ' + err.type, 'error');
    }
  });
}

function connectToHost(code) {
  const hostId = 'moto_' + code;
  conn = peer.connect(hostId, {
    label: 'game',
    serialization: 'json',
    reliable: false
  });
  showLobby();
  setupConn();
}

function setupConn() {
  if (!conn) return;

  conn.on('open', () => {
    console.log('[NET] Connection open');
    // Send hello
    sendMsg({ type: 'hello', name: myName });
    setLobbyStatus('');
  });

  conn.on('data', data => {
    handleMsg(data);
  });

  conn.on('close', () => {
    console.log('[NET] Connection closed');
    if (gameRunning) {
      endGame(false, 'OPPONENT LEFT');
    }
  });

  conn.on('error', err => {
    console.warn('[NET] Conn error:', err);
  });
}

function sendMsg(data) {
  if (conn?.open) {
    try { conn.send(data); } catch(e) {}
  }
}

// ── SEND GAME STATE ──
let lastSent = 0;
function sendGameState(bike) {
  const now = performance.now();
  if (now - lastSent < 33) return; // ~30Hz
  lastSent = now;

  sendMsg({
    type: 'state',
    x: +bike.mesh.position.x.toFixed(2),
    y: +bike.mesh.position.y.toFixed(2),
    z: +bike.mesh.position.z.toFixed(2),
    ry: +bike.mesh.rotation.y.toFixed(3),
    rx: +bike.mesh.rotation.x.toFixed(3),
    rz: +bike.mesh.rotation.z.toFixed(3),
    speed: +bike.speed.toFixed(1),
    lap: bike.lap,
    progress: +bike.trackProgress.toFixed(3)
  });
}

// ── HANDLE MESSAGES ──
function handleMsg(data) {
  if (!data || !data.type) return;

  switch (data.type) {
    case 'hello':
      opponentName = data.name || 'OPPONENT';
      updateLobbySlots();
      if (isHost) {
        // Send back our info
        sendMsg({ type: 'hello_ack', name: myName });
        // If both ready, start countdown
        startLobbyCountdown();
      }
      break;

    case 'hello_ack':
      opponentName = data.name || 'OPPONENT';
      updateLobbySlots();
      break;

    case 'countdown':
      showCountdown(data.val);
      break;

    case 'start':
      startGame();
      break;

    case 'state':
      if (window.opponentBike) {
        updateOpponentBike(data);
      }
      break;

    case 'finish':
      handleOpponentFinish(data);
      break;
  }
}

// ── LOBBY COUNTDOWN ──
let countdownTimer = null;
function startLobbyCountdown() {
  let n = 3;
  showCountdown(n);
  sendMsg({ type: 'countdown', val: n });
  countdownTimer = setInterval(() => {
    n--;
    if (n > 0) {
      showCountdown(n);
      sendMsg({ type: 'countdown', val: n });
    } else {
      clearInterval(countdownTimer);
      showCountdown('GO!');
      setTimeout(() => {
        sendMsg({ type: 'start' });
        startGame();
      }, 700);
    }
  }, 1000);
}

function showCountdown(val) {
  const el = document.getElementById('countdown-display');
  if (!el) return;
  el.style.display = 'block';
  el.textContent = val;
  el.style.animation = 'none';
  el.offsetHeight; // reflow
  el.style.animation = 'pulse-glow 0.4s ease';
}

// ── UI HELPERS ──
function showLobby() {
  document.getElementById('main-menu').classList.add('hidden');
  document.getElementById('lobby-screen').classList.remove('hidden');
  document.getElementById('room-code-display').textContent = myRoomCode;
  setLobbyStatus(isHost ? 'Waiting for opponent to join...' : 'Connecting to host...');
  updateLobbySlots();
}

function hideLobby() {
  document.getElementById('lobby-screen').classList.add('hidden');
  document.getElementById('main-menu').classList.remove('hidden');
}

function leaveLobby() {
  if (conn) { try { conn.close(); } catch(e){} conn = null; }
  if (peer) { try { peer.destroy(); } catch(e){} peer = null; }
  networkReady = false;
  hideLobby();
}

function updateLobbySlots() {
  const container = document.getElementById('player-slots');
  if (!container) return;

  const youColor = isHost ? '#00f5ff' : '#ffe600';
  const oppColor = isHost ? '#ffe600' : '#00f5ff';

  container.innerHTML = `
    <div class="player-slot filled you" style="border-color:${youColor}">
      <div class="slot-icon">🏍️</div>
      <div class="slot-name ready" style="color:${youColor}">${myName}</div>
      <div class="pos-label">YOU</div>
    </div>
    <div class="player-slot ${opponentName ? 'filled' : ''}">
      <div class="slot-icon">${opponentName ? '🏍️' : '⏳'}</div>
      <div class="slot-name ${opponentName ? 'ready' : ''}">
        ${opponentName || '<span class="waiting-dots">WAITING</span>'}
      </div>
      <div class="pos-label">${opponentName ? 'OPPONENT' : ''}</div>
    </div>
  `;

  if (!opponentName) {
    container.querySelectorAll('.waiting-dots').forEach(el => {
      // Re-inject for animation restart
    });
  }
}

function switchTab(tab) {
  document.querySelectorAll('.menu-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.getElementById('tab-' + tab).classList.add('active');
  document.querySelectorAll('.menu-tab').forEach(t => {
    if (t.textContent.toLowerCase().includes(tab === 'create' ? 'create' : 'join'))
      t.classList.add('active');
  });
  setStatus('');
}

function backToMenu() {
  document.getElementById('finish-screen').classList.remove('active');
  document.getElementById('hud').classList.remove('active');
  document.getElementById('mobile-controls').style.display = 'none';
  document.getElementById('main-menu').classList.remove('hidden');
  leaveLobby();
  if (window.resetGame) resetGame();
}
