# 🏍️ MOTO CLASH — Online Bike Racing Game

A real-time 3D multiplayer bike racing game. Two players race head-to-head using a 4-digit room code — no account or server needed.

## 🎮 How to Play

- **Create Race** → Get a room code → Share with your friend
- **Join Race** → Enter the 4-digit code your friend shared
- Both players connect and race starts automatically after countdown

### Controls

| Action | Keyboard | Mobile |
|--------|----------|--------|
| Accelerate | W / ↑ | Gas button |
| Brake | S / ↓ | Brake button |
| Steer Left | A / ← | Left button |
| Steer Right | D / → | Right button |
| Nitro Boost | Shift / Space | NOS button |

## 🚀 Deploy to GitHub Pages (Step-by-Step)

### Step 1 — Install Git (if not already)
Download from https://git-scm.com

### Step 2 — Create GitHub Repository
1. Go to https://github.com and sign in (or create account)
2. Click **+ New repository**
3. Name it: `moto-clash`
4. Set to **Public**
5. Click **Create repository**

### Step 3 — Upload your game files
Open a terminal/command prompt in the `bikegame` folder:

```bash
git init
git add .
git commit -m "Initial commit - MOTO CLASH"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/moto-clash.git
git push -u origin main
```

### Step 4 — Enable GitHub Pages
1. In your GitHub repo, click **Settings**
2. Scroll down to **Pages** (left sidebar)
3. Under **Source**, select `Deploy from a branch`
4. Branch: `main`, Folder: `/ (root)`
5. Click **Save**

### Step 5 — Your game is live! 🎉
GitHub will give you a URL like:
```
https://YOUR_USERNAME.github.io/moto-clash/
```
Share this URL with your friend — they just open it in Chrome/Firefox and enter your room code!

---

## 🌐 How Multiplayer Works (No Server!)
The game uses **PeerJS** (free WebRTC peer-to-peer library):
- When you create a room, your browser becomes the "host"
- The room code maps to your browser's peer ID
- Your opponent connects directly to your browser — no server in the middle
- Game state (position, speed, laps) is sent ~30 times per second

This means the game works **100% free** with no server costs.

---

## 📱 Play Store Preparation (Future)
To upload to Google Play Store later:
1. Wrap in **Capacitor** (free, by Ionic):
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap init "MOTO CLASH" "com.yourname.motoclash"
   npx cap add android
   npx cap copy
   npx cap open android
   ```
2. Build APK in Android Studio → Upload to Play Store
3. Cost: $25 one-time developer registration fee

---

## 💰 Monetization Options (When Ready)
- **AdMob** — show ads between races (Google's ad network)
- **In-app purchases** — bike skins, nitro packs via Capacitor + Play Billing
- **Premium tracks** — unlock with payment
- Estimated revenue: varies — most casual games earn $0.5–$3 RPM on ads

---

## 🛠 Tech Stack
- **Three.js r128** — 3D rendering engine
- **PeerJS 1.4.7** — WebRTC peer-to-peer networking
- **Vanilla JS** — no framework needed
- **Google Fonts** — Orbitron + Rajdhani
- **GitHub Pages** — free hosting

---

## 📁 File Structure
```
moto-clash/
├── index.html          ← Main game + UI
├── src/
│   └── game/
│       ├── network.js  ← P2P multiplayer (PeerJS)
│       ├── track.js    ← 3D track + city environment
│       ├── bike.js     ← Bike physics + 3D model
│       └── main.js     ← Game loop, camera, controls
└── README.md
```
