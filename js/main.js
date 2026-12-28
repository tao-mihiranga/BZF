// ---------------------------------------------------------------------------
// MORTAL COMBAT — Lanka Warriors
// Main orchestrator: renderer, camera rig, match flow, effects wiring.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { CHARACTERS, ROUND_TIME, ROUNDS_TO_WIN } from './config.js';
import { Arena } from './arena.js';
import { Fighter } from './fighter.js';
import { Referee } from './referee.js';
import { AIController } from './ai.js';
import { MODEL_MANIFEST, loadCharacterModel } from './modelLoader.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { AUDIO } from './audio.js';
import { ParticleSystem, RingPool, TimeManager, Shake, FloatingText, Flash } from './effects.js';
import { clamp, lerp, damp, dampAngle, rand, formatTime, TMP } from './utils.js';

class Game {
  constructor() {
    this.state = 'boot';
    this.paused = false;
    this.muted = false;
    this.p1 = null;
    this.p2 = null;
    this.p1Char = null;
    this.p2Char = null;
    this.ai = null;
    this.wins = [0, 0];
    this.round = 1;
    this.fightT = ROUND_TIME;
    this.roundWinner = null;
    this.resolveT = -1;
    this.matchOver = false;
    this.showcasePair = null;
    this.camMode = 'orbit';
    this.camPos = new THREE.Vector3(6, 2.4, 6);
    this.camLook = new THREE.Vector3(0, 1.2, 0);
    this.orbitT = rand(0, 100);
    this._cameraSnap = true;
    this.fightActive = false;
    this._emaDt = 1 / 60;
    this._fpsT = 0;
    this._prSteps = [1.75, 1.45, 1.2, 1.0];
    this._prIdx = 0;

    this._initRenderer();
    this._initScene();
    this._initUI();
    this._initInput();
    this._loop = this._loop.bind(this);
    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(this._loop);
  }

  // ------------------------------------------------------------- setup
  _initRenderer() {
    const canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: true, powerPreference: 'high-performance', stencil: false,
    });
    this._prIdx = 0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this._prSteps[0]));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x18102a);
    this.scene.fog = new THREE.FogExp2(0x3a2140, 0.018);

    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 220);
    this.camera.position.copy(this.camPos);
    this._configureCamera();

    // lights
    const hemi = new THREE.HemisphereLight(0x9a7bd0, 0x3a2418, 0.58);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xffb87e, 1.95);
    key.position.set(7, 12, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -7; key.shadow.camera.right = 7;
    key.shadow.camera.top = 7; key.shadow.camera.bottom = -7;
    key.shadow.camera.near = 2; key.shadow.camera.far = 30;
    key.shadow.bias = -0.00035;
    key.shadow.normalBias = 0.028;
    key.shadow.radius = 3.5;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x6a80ff, 0.92);
    rim.position.set(-8, 5, -7);
    this.scene.add(rim);
    const warmRim = new THREE.DirectionalLight(0xffa45b, 0.55);
    warmRim.position.set(6, 4.5, -8);
    this.scene.add(warmRim);
    const fill = new THREE.DirectionalLight(0xffd0b0, 0.36);
    fill.position.set(0, 4, 10);
    this.scene.add(fill);

    this.arena = new Arena(this.scene);

    // effects
    this.effects = {
      particles: new ParticleSystem(this.scene, 900),
      rings: new RingPool(this.scene, 5),
      time: new TimeManager(),
      shake: new Shake(),
      dmg: new FloatingText(),
      flash: new Flash(),
    };
    this.effects.dmg.setCamera(this.camera);

    // pedestal spotlights (character select)
    this.spots = [];
    for (const s of [-1, 1]) {
      const sp = new THREE.SpotLight(0xffe0c0, 0, 9, 0.5, 0.5, 1.2);
      sp.position.set(s * 1.35, 4.6, 2.4);
      sp.target.position.set(s * 1.35, 1, 0);
      this.scene.add(sp); this.scene.add(sp.target);
      this.spots.push(sp);
    }

    // referee
    this.referee = new Referee(this.scene);
    this.referee.reset();

    // Probe external GLB manifest (logs clear status & falls back cleanly if unavailable)
    this.modelAssets = {};
    for (const id of Object.keys(MODEL_MANIFEST)) {
      loadCharacterModel(id).then((res) => { this.modelAssets[id] = res; });
    }

    // Toggleable Character Inspector camera presets (front | side | face)
    this.inspector = null;
    window.BZFInspector = {
      manifest: MODEL_MANIFEST,
      view: (id = 'bhanuka', preset = 'front') => {
        this.inspector = { id, preset };
      },
      off: () => {
        this.inspector = null;
      },
    };

    // composer
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.55, 0.6, 0.78);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    window.addEventListener('resize', () => this._resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this._inFight() && !this.paused) this.pause();
    });
  }

  _initUI() {
    this.ui = new UI();
    this.ui.init({
      onStart: () => {
        AUDIO.resume();
        if (this.state !== 'title') return;
        AUDIO.uiTap();
        this.toSelect();
      },
      onSelect: (id) => {
        AUDIO.select();
        this.ui.selected = id;
        this._ensureShowcase();
        this._showcase();
      },
      onFight: (id) => {
        if (this.state !== 'select') return;
        AUDIO.select();
        this.toVS(id);
      },
      onSkipVS: () => { if (this.state === 'vs') this.startMatch(); },
      onRematch: () => { AUDIO.uiTap(); this.startMatch(); },
      onSelectScreen: () => { AUDIO.uiTap(); this.toSelect(); },
      onMenu: () => { AUDIO.uiTap(); this.toTitle(); },
      onPause: () => this.pause(),
      onResume: () => this.resume(),
      onRestart: () => { this.paused = false; this.ui.show(null); this.startMatch(); },
      onQuit: () => { this.paused = false; this.ui.show(null); this.toTitle(); },
      onMuteToggle: () => this.toggleMute(),
    });
    this.ui.setMuteIcon(this.muted);
  }

  _initInput() {
    this.input = new Input();
    this.input.attachKeyboard();
    this.input.attachTouch(
      document.getElementById('joy-zone'),
      document.getElementById('joy-knob'),
      [...document.querySelectorAll('.ctl-btn')],
      document.getElementById('joystick'),
    );
    this.input.onAny = () => {
      AUDIO.resume();
      if (this.state === 'title') { AUDIO.uiTap(); this.toSelect(); }
    };
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.paused) this.resume(); else this.pause();
      }
    });
  }

  _configureCamera() {
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    // A slightly wider vertical field of view preserves usable horizontal
    // framing on tall phones without distorting the models.
    this.camera.fov = this.camera.aspect < 0.85 ? 58 : 45;
    this.camera.updateProjectionMatrix();
  }

  _framingDistance(halfWidth, minDistance) {
    const aspect = Math.max(0.2, this.camera.aspect || 1);
    const horizontalTan = Math.tan((this.camera.fov || 45) * Math.PI / 360) * aspect;
    return Math.max(minDistance, halfWidth / Math.max(0.08, horizontalTan));
  }

  _resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this._configureCamera();
    this._cameraSnap = true;
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    if ((this.state === 'select' || this.state === 'vs') && this.p1 && this.p2) this._showcase();
    if (this.ui._checkOrientation) this.ui._checkOrientation();
  }

  toggleMute() {
    this.muted = !this.muted;
    AUDIO.setMuted(this.muted);
    this.ui.setMuteIcon(this.muted);
  }

  // --------------------------------------------------------- fighter mgmt
  _disposeFighter(f) {
    if (!f) return;
    this.scene.remove(f.group);
    f.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    });
  }

  _buildFighters(p1Id, p2Id) {
    if (this.p1Char === p1Id && this.p2Char === p2Id) return false;
    this._disposeFighter(this.p1);
    this._disposeFighter(this.p2);
    this.p1 = new Fighter(this.scene, p1Id, { isPlayer: true });
    this.p2 = new Fighter(this.scene, p2Id, { isPlayer: false });
    this.p1Char = p1Id; this.p2Char = p2Id;
    this.ai = new AIController(this.p2, this.p1, 0.55);
    return true;
  }

  _showcase() {
    // fighters on pedestals facing the camera
    this.p1.group.visible = true;
    this.p2.group.visible = true;
    const spread = this.camera.aspect < 0.85 ? 0.88 : 1.35;
    this.p1.resetForRound(-spread, 0.12);
    this.p2.resetForRound(spread, -0.12);
    this.p1.showcase = true; this.p2.showcase = true;
    this.p1.faceDir = 1; this.p2.faceDir = -1;
    this.p1.group.rotation.y = this.p1.yaw;
    this.p2.group.rotation.y = this.p2.yaw;
    this.spots.forEach((sp, i) => {
      sp.intensity = 55;
      sp.position.x = i === 0 ? -spread : spread;
      sp.target.position.x = i === 0 ? -spread : spread;
    });
    this._pedestals(true);
    this.ui.hideMarkers();
  }

  _pedestals(on) {
    if (!this._ped) {
      const geo = new THREE.CylinderGeometry(0.85, 0.95, 0.14, 28);
      const m = new THREE.MeshStandardMaterial({ color: 0x4a3c34, roughness: 0.7, metalness: 0.2 });
      this._ped = [new THREE.Mesh(geo, m), new THREE.Mesh(geo, m)];
      this._ped[0].position.set(-1.35, 0.07, 0);
      this._ped[1].position.set(1.35, 0.07, 0);
      this._ped.forEach((p) => { p.receiveShadow = true; p.castShadow = true; this.scene.add(p); });
    }
    const spread = this.camera.aspect < 0.85 ? 0.88 : 1.35;
    this._ped.forEach((p, i) => {
      p.visible = on;
      p.position.x = i === 0 ? -spread : spread;
      p.scale.setScalar(this.camera.aspect < 0.85 ? 0.72 : 1);
    });
    if (!on) for (const sp of this.spots) sp.intensity = 0;
  }

  // ------------------------------------------------------------ state flow
  toTitle() {
    this.state = 'title';
    this._cameraSnap = true;
    this.camMode = 'orbit';
    this.fightActive = false;
    this.ui.show('title');
    this.ui.showControls(false);
    this.ui.els.hud.classList.remove('visible');
    this.ui.clearAnnounce();
    this._pedestals(false);
    if (this.p1) { this.p1.group.visible = false; this.p2.group.visible = false; }
    this.referee.group.visible = false;
    AUDIO.stopBGM();
  }

  toSelect() {
    this.state = 'select';
    this._cameraSnap = true;
    this.camMode = 'select';
    this.fightActive = false;
    this._ensureShowcase();
    this._showcase();
    this.ui.show('select');
    this.ui.showControls(false);
    this.ui.els.hud.classList.remove('visible');
    this.ui.clearAnnounce();
    this.referee.group.visible = false;
  }

  _ensureShowcase() {
    const sel = this.ui.selected;
    const a = sel || 'nadeeka';
    const b = sel === 'bhanuka' ? 'nadeeka' : 'bhanuka';
    if (!this.p1) this._buildFighters(a, b);
    else if (this.p1Char !== a || this.p2Char !== b) this._buildFighters(a, b);
  }

  toVS(p1Id) {
    const p2Id = p1Id === 'nadeeka' ? 'bhanuka' : 'nadeeka';
    this._buildFighters(p1Id, p2Id);
    this.p1.group.visible = true;
    this.p2.group.visible = true;
    // Keep the versus shot on the same face-on showcase rig as select.
    this._showcase();
    this._pedestals(false);
    for (const sp of this.spots) sp.intensity = 35;
    this.referee.group.visible = true;
    this.referee.reset();
    this.state = 'vs';
    this._cameraSnap = true;
    this.camMode = 'versus';
    this.ui.showVS(p1Id, p2Id);
    this.ui.clearAnnounce();
    this._vsT = 2.3;
  }

  startMatch() {
    this.round = 1;
    this.wins = [0, 0];
    this.matchOver = false;
    this.ui.selected = this.p1Char;
    this.ui.show(null);
    this.ui.showControls(false);
    this.startRound();
  }

  startRound() {
    const f1 = this.p1, f2 = this.p2;
    f1.group.visible = true; f2.group.visible = true;
    const spread = this.camera.aspect < 0.85 ? 1.35 : 2.3;
    f1.resetForRound(-spread, Math.PI / 2);
    f2.resetForRound(spread, -Math.PI / 2);
    f1.playIntro(); f2.playIntro();
    this.ui.setNames(f1.def.name, f2.def.name);
    this.ui.setPips(this.wins[0], this.wins[1]);
    this.ui.resetGhosts();
    this.ui.els.hud.classList.add('visible');
    this.ui.clearAnnounce();
    this.ui.show(null);
    this.roundWinner = null;
    this.resolveT = -1;
    this.fightT = ROUND_TIME;
    this.fightActive = false;
    this.state = 'intro';
    this._cameraSnap = true;
    this.camMode = 'fight';
    this.referee.reset();
    this.referee.group.visible = true;
    this.referee.introSequence();
    this.ui.announce(`ROUND ${this.round}`, `${f1.def.name}  ·  ${f2.def.name}`, 'round', 1150);
    AUDIO.bell(1);
  }

  beginFight() {
    this.state = 'fight';
    this.fightActive = true;
    this.fightT = ROUND_TIME;
    if (this.p1) this.p1.beginFight();
    if (this.p2) this.p2.beginFight();
    this.ui.announce('FIGHT!', '', 'fight', 750);
    this.ui.showControls(true);
    AUDIO.bell(1);
    AUDIO.startBGM();
    this.arena.setCheer(0.5);
  }

  onKO(victim, attacker) {
    if (this.state !== 'fight') return;
    this.state = 'roundEnd';
    this.fightActive = false;
    this.roundWinner = attacker;
    this.effects.time.slowmo(0.22, 1.15);
    this.effects.shake.add(0.7);
    this.effects.flash.pulse('radial-gradient(circle, rgba(255,240,220,0.9), rgba(255,120,60,0.35))', 0.7);
    this.effects.rings.spawn(victim.pos, 0xffcc88, 3.4, 0.8);
    this.effects.particles.spawn({ pos: victim.pos.clone().setY(1), count: 40, colors: [0xffe0a0, 0xff9040, 0xffffff], speed: 4, up: 2, life: 0.8, size: 0.7, gravity: 6 });
    this.ui.announce('K.O.!', '', 'ko', 1700);
    this.ui.showControls(false);
    this.ui.hideMarkers();
    AUDIO.ko();
    AUDIO.crowdSwell(1.2);
    this.arena.setCheer(1.2);
    this.referee.koSequence(victim.pos.x);
    this.resolveT = 3.1;
    // winner celebrates shortly after the fall
    this._celebrateT = 1.0;
  }

  onTimeUp() {
    if (this.state !== 'fight') return;
    this.state = 'roundEnd';
    this.fightActive = false;
    const h1 = this.p1.hp, h2 = this.p2.hp;
    if (h1 === h2) {
      this.roundWinner = null;
      this.ui.announce('DRAW!', 'ROUND REPLAYED', 'time', 1500);
    } else {
      this.roundWinner = h1 > h2 ? this.p1 : this.p2;
      this.ui.announce('TIME!', `${this.roundWinner.def.name} TAKES THE ROUND`, 'time', 1500);
    }
    this.ui.showControls(false);
    this.ui.hideMarkers();
    AUDIO.bell(2);
    this.resolveT = 2.0;
  }

  resolveRound() {
    if (this.roundWinner) {
      const idx = this.roundWinner === this.p1 ? 0 : 1;
      this.wins[idx]++;
      this.ui.setPips(this.wins[0], this.wins[1]);
      if (this.wins[idx] >= ROUNDS_TO_WIN) {
        this.matchOver = true;
        this.onMatchEnd(this.roundWinner);
        return;
      }
      this.round++; // a drawn round is replayed, it does not advance the counter
    }
    this.startRound();
  }

  onMatchEnd(winner) {
    this.state = 'matchEnd';
    const loser = winner === this.p1 ? this.p2 : this.p1;
    winner.playVictory();
    loser.playDefeat();
    this.referee.matchEndSequence(winner.pos.x, winner.pos.z);
    this.ui.announce(`${winner.def.name} WINS`, 'REFEREE ASHAN RAISES THE WINNER', 'win', 2400);
    AUDIO.bell(2);
    AUDIO.crowdSwell(1.0);
    this.arena.setCheer(1.4);
    this._endT = 3.0;
  }

  pause() {
    if (this.state !== 'fight' && this.state !== 'intro' && this.state !== 'roundEnd' && this.state !== 'vs') return;
    this.paused = true;
    this.input.reset();
    this.ui.show('pause');
  }

  resume() {
    this.paused = false;
    this.ui.show(null);
  }

  _inFight() {
    return this.state === 'fight' || this.state === 'intro' || this.state === 'roundEnd';
  }

  // -------------------------------------------------------------- events
  _drainEvents(f) {
    for (const ev of f.events) {
      switch (ev.type) {
        case 'contact': this._onContact(ev); break;
        case 'swing':
          if (this.fightActive) AUDIO.whoosh();
          break;
        case 'jump': AUDIO.jump(); break;
        case 'land': {
          AUDIO.land();
          this.effects.particles.spawn({ pos: ev.f.pos.clone(), count: 8, colors: [0xb09a80, 0x8a7460], speed: 1.2, up: 0.5, life: 0.4, size: 0.5, gravity: 3 });
          break;
        }
        case 'ko': this.onKO(ev.victim, ev.attacker); break;
        case 'specialStart': {
          AUDIO.special();
          this.effects.flash.pulse('radial-gradient(circle, rgba(255,160,60,0.55), rgba(255,80,20,0.15))', 0.4);
          this.effects.shake.add(0.2);
          this.ui.announce(ev.f.def.specialName, ev.f.def.specialSub, 'special-move', 900);
          break;
        }
      }
    }
    f.events.length = 0;
  }

  _onContact(ev) {
    const { pos, res, move, attacker, victim } = ev;
    const blocked = res === 'blocked';
    const col = pos.clone();
    if (blocked) {
      this.effects.particles.spawn({ pos: col, count: 10, colors: [0x90d8ff, 0xffffff, 0x60a0ff], speed: 2.4, up: 0.8, life: 0.35, size: 0.5, gravity: 4 });
      AUDIO.block();
      this.effects.shake.add(0.08);
      this.effects.dmg.show(col, 'BLOCK', 'chip');
    } else {
      const heavy = !!move.heavy;
      this.effects.particles.spawn({
        pos: col, count: heavy ? 26 : 14,
        colors: heavy ? [0xffe0a0, 0xffb050, 0xff7030, 0xffffff] : [0xffe0a0, 0xffc060, 0xffffff],
        speed: heavy ? 4.2 : 3, up: 1.2, life: 0.5, size: heavy ? 0.75 : 0.55, gravity: 5,
      });
      this.effects.particles.spawn({ pos: col, count: 5, colors: [0xd99a6c, 0xb87b4f], speed: 1.6, up: 1.4, life: 0.6, size: 0.4, gravity: 7 });
      if (move.sfx === 'kick') AUDIO.kick(); else AUDIO.punch();
      if (heavy) {
        this.effects.shake.add(move.shake);
        this.effects.flash.pulse('radial-gradient(circle, rgba(255,255,255,0.55), rgba(255,180,80,0.2))', 0.28);
        this.effects.rings.spawn(col, 0xffd090, 1.8, 0.4);
        this.effects.time.hitstop(move.hitstop);
        AUDIO.crowdSwell(0.35);
        this.arena.setCheer(0.4);
      } else {
        this.effects.shake.add(move.shake * 0.7);
        this.effects.time.hitstop(move.hitstop);
      }
      this.effects.dmg.show(col, String(ev.dmg), heavy ? 'dmg big' : 'dmg');
      // combo counter
      attacker.comboCount++;
      attacker.comboT = 1.4;
      this.ui.combo(attacker === this.p1 ? 'l' : 'r', attacker.comboCount);
    }
  }

  _drainReferee() {
    for (const ev of this.referee.events) {
      switch (ev.type) {
        case 'whistle': AUDIO.count(); break;
        case 'raiseHand': this.beginFight(); break;
        case 'count':
          AUDIO.count();
          this.ui.announce(String(ev.n), '', 'count', 480);
          this.arena.setCheer(0.3);
          break;
        case 'koCall':
          this.ui.announce('K.O.!', '', 'ko', 1200);
          AUDIO.crowdSwell(0.8);
          break;
        case 'raiseWinner':
          AUDIO.select();
          this.effects.flash.pulse('radial-gradient(circle, rgba(255,220,150,0.4), rgba(255,160,60,0.1))', 0.3);
          break;
      }
    }
    this.referee.events.length = 0;
  }

  // ---------------------------------------------------------------- loop
  _loop() {
    const realDt = Math.min(this.clock.getDelta(), 0.05);
    const dt = this.effects.time.update(realDt);

    // fps adapt
    this._emaDt = this._emaDt * 0.95 + realDt * 0.05;
    this._fpsT += realDt;
    if (this._fpsT > 2.5) {
      this._fpsT = 0;
      if (this._emaDt > 0.026 && this._prIdx < this._prSteps.length - 1) {
        this._prIdx++;
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this._prSteps[this._prIdx]));
        if (this._prIdx >= 2) this.bloom.enabled = false;
        this._resize();
      }
    }

    if (!this.paused) {
      this._update(dt, realDt);
    }
    this.composer.render();
  }

  _update(dt, realDt) {
    const fighting = this.state === 'fight';

    // ----- state-specific
    if (this.state === 'vs') {
      this._vsT -= dt;
      if (this._vsT <= 0) this.startMatch();
    }
    if (this.state === 'roundEnd') {
      this.resolveT -= dt;
      if (this._celebrateT != null) {
        this._celebrateT -= dt;
        if (this._celebrateT <= 0) {
          this._celebrateT = null;
          this.roundWinner.playVictory();
        }
      }
      if (this.resolveT <= 0) this.resolveRound();
    }
    if (this.state === 'matchEnd') {
      this._endT -= dt;
      if (this._endT <= 0 && !this.ui.els.screens.end.classList.contains('visible')) {
        const winnerChar = this.roundWinner === this.p1 ? this.p1Char : this.p2Char;
        this.ui.showEnd(winnerChar, this.wins[0], this.wins[1]);
        this._endT = 9999;
      }
    }

    // ----- fighters
    if (this.p1 && this.p2 && (fighting || this.state === 'intro' || this.state === 'roundEnd' || this.state === 'matchEnd' || this.state === 'vs')) {
      // intents
      if (fighting) {
        const s = this.input.poll();
        const it = this.p1.intent;
        it.move = s.move; it.jump = s.jump; it.block = s.block;
        it.punch = s.punch; it.kick = s.kick; it.special = s.special;
        this.ai.update(dt);
      } else {
        this.p1.intent.move = 0; this.p1.intent.punch = this.p1.intent.kick = this.p1.intent.special = this.p1.intent.jump = false;
        this.p1.intent.block = false;
        this.p2.intent.move = 0; this.p2.intent.punch = this.p2.intent.kick = this.p2.intent.special = this.p2.intent.jump = false;
        this.p2.intent.block = false;
      }

      this.p1.update(dt, this.p2, { effects: this.effects });
      this.p2.update(dt, this.p1, { effects: this.effects });

      // body push-apart
      if (fighting && this.p1.state !== 'ko' && this.p2.state !== 'ko') {
        const dx = this.p2.pos.x - this.p1.pos.x;
        const minD = 0.52;
        if (Math.abs(dx) < minD && Math.abs(this.p1.pos.y - this.p2.pos.y) < 1) {
          const push = (minD - Math.abs(dx)) * 0.5 * Math.sign(dx || 1);
          this.p1.pos.x -= push;
          this.p2.pos.x += push;
        }
      }

      this._drainEvents(this.p1);
      this._drainEvents(this.p2);

      // referee
      this.referee.update(dt, { midX: (this.p1.pos.x + this.p2.pos.x) / 2 });
      this._drainReferee();

      // timer
      if (fighting) {
        this.fightT -= dt;
        if (this.fightT <= 0) this.onTimeUp();
        this.ui.updateHUD(this.p1, this.p2, this.fightT);
      }
    } else if (this.p1 && this.p2 && this.state === 'select') {
      // showcase idle animation
      this.p1.update(dt, this.p2, { effects: this.effects });
      this.p2.update(dt, this.p1, { effects: this.effects });
      this._drainEvents(this.p1);
      this._drainEvents(this.p2);
      this.referee.update(dt, { midX: 0 });
    }

    // camera
    this._updateCamera(dt);
    if (fighting && this.p1 && this.p2) {
      // Project markers after the camera has settled for this frame.
      this.ui.updateMarker(this.ui.els.markerL, this.p1.pos, 'P1', this.camera);
      this.ui.updateMarker(this.ui.els.markerR, this.p2.pos, 'CPU', this.camera);
    }

    // world life
    this.arena.update(dt);
    this.effects.particles.update(dt);
    this.effects.rings.update(dt);
    this.effects.shake.update(realDt);
    this.effects.flash.update(realDt);
    AUDIO.update(realDt);
    // Consume one-frame actions even on menu/select frames so they cannot
    // leak into the next round or produce a delayed attack.
    this.input.lateClear();
  }

  _updateCamera(dt) {
    const targetPos = TMP.a, targetLook = TMP.b;
    const shake = this.effects.shake;
    const portrait = this.camera.aspect < 0.85;
    const showcase = this.camMode === 'select' || this.camMode === 'versus';

    if (this.inspector) {
      const { id, preset } = this.inspector;
      const actor = id === 'ashan'
        ? this.referee
        : (this.p1?.def?.id === id ? this.p1 : (this.p2?.def?.id === id ? this.p2 : this.showcasePair?.[id]));
      const ax = actor?.pos?.x ?? actor?.group?.position?.x ?? 0;
      const az = actor?.pos?.z ?? actor?.group?.position?.z ?? 0;
      const h = id === 'bhanuka' ? 1.85 : (id === 'ashan' ? 1.72 : 1.50);
      if (preset === 'side') {
        targetPos.set(ax + 2.5, h * 0.58, az);
        targetLook.set(ax, h * 0.52, az);
      } else if (preset === 'face') {
        targetPos.set(ax, h * 0.88, az + 0.95);
        targetLook.set(ax, h * 0.86, az);
      } else {
        targetPos.set(ax, h * 0.62, az + 2.65);
        targetLook.set(ax, h * 0.52, az);
      }
    } else if (this.camMode === 'orbit') {
      this.orbitT += dt * 0.12;
      const r = 6.6;
      targetPos.set(Math.cos(this.orbitT) * r, 2.3 + Math.sin(this.orbitT * 0.7) * 0.3, Math.sin(this.orbitT) * r);
      targetLook.set(0, 1.15, 0);
    } else if (showcase) {
      // Leave the lower part of a phone screen for the select/VS controls.
      // The lower look target lifts both full-body models into the clear area.
      this.orbitT += dt * (this.camMode === 'select' ? 0.2 : 0.05);
      const spread = portrait ? 0.88 : 1.35;
      const dist = this._framingDistance(spread + 0.70, portrait ? 5.2 : 4.7);
      const sway = this.camMode === 'select' ? Math.sin(this.orbitT) * (portrait ? 0.18 : 0.4) : 0;
      targetPos.set(sway, portrait ? 1.35 : 1.45, dist);
      targetLook.set(0, portrait ? 0.65 : 0.50, 0);
    } else if (this.p1 && this.p2) {
      // Frame both fighters using the actual horizontal FOV. Combat cameras
      // are updated every frame (rather than lagging behind a dash), so a fast
      // separation can never leave a fighter temporarily offscreen.
      const f1 = this.p1, f2 = this.p2;
      const rawMid = (f1.pos.x + f2.pos.x) / 2;
      const sep = Math.abs(f1.pos.x - f2.pos.x);
      const px = clamp(rawMid, -3.2, 3.2);
      const margin = portrait ? 0.62 : 0.72;
      const halfWidth = Math.abs(rawMid - px) + sep * 0.5 + margin;
      let dist = this._framingDistance(halfWidth, portrait ? 5.0 : 4.6);

      // Include jumps and knockdowns in the vertical fit as well as the
      // horizontal fit. The approximate model height includes head/hair.
      const h1 = 1.95 * (f1.def.body?.height || 1);
      const h2 = 1.95 * (f2.def.body?.height || 1);
      const top = Math.max(f1.pos.y + h1, f2.pos.y + h2);
      const bottom = Math.min(f1.pos.y, f2.pos.y);
      const centerY = (top + bottom) * 0.5;
      const verticalHalf = (top - bottom) * 0.5;
      const verticalTan = Math.tan((this.camera.fov || 45) * Math.PI / 360);
      dist = Math.max(dist, (verticalHalf + 0.35) / Math.max(0.2, verticalTan) + 0.6);
      dist = Math.max(3.5, dist);

      // A slightly lower look target keeps feet above the touch controls in
      // landscape while retaining headroom for jumping fighters.
      const lookY = clamp(centerY - (portrait ? 0.10 : 0.25), 0.55, 1.45);
      const py = lookY + (portrait ? 0.55 : 0.65) + sep * 0.025 + (this.state === 'intro' ? 0.15 : 0);
      targetPos.set(px, py, dist);
      targetLook.set(px, lookY, 0);
    } else {
      targetPos.set(0, 1.6, 5);
      targetLook.set(0, 1.1, 0);
    }

    if (this._cameraSnap || showcase || this.camMode === 'fight') {
      this.camPos.copy(targetPos);
      this.camLook.copy(targetLook);
      this._cameraSnap = false;
    } else {
      const k = 2.5;
      this.camPos.x = damp(this.camPos.x, targetPos.x, k, dt);
      this.camPos.y = damp(this.camPos.y, targetPos.y, k, dt);
      this.camPos.z = damp(this.camPos.z, targetPos.z, k, dt);
      this.camLook.x = damp(this.camLook.x, targetLook.x, k, dt);
      this.camLook.y = damp(this.camLook.y, targetLook.y, k, dt);
      this.camLook.z = damp(this.camLook.z, targetLook.z, k, dt);
    }

    this.camera.position.set(
      this.camPos.x + shake.x,
      this.camPos.y + shake.y,
      this.camPos.z,
    );
    this.camera.lookAt(this.camLook);
    this.camera.updateMatrixWorld();
  }
}

// --------------------------------------------------------------------- boot
function boot() {
  try {
    const game = new Game();
    window.GAME = game;
    game.toTitle();
    const loading = document.getElementById('screen-loading');
    if (loading) loading.classList.remove('visible');
  } catch (err) {
    console.error(err);
    const el = document.getElementById('screen-loading');
    if (el) {
      el.classList.add('visible');
      el.innerHTML = `<div class="load-title">Unable to start</div><div class="load-sub">${String(err.message || err)}</div>`;
    }
  }
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', boot);
  else boot();
}
