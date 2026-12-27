// ---------------------------------------------------------------------------
// Fighter: procedural humanoid rig, pose/clip animator, combat state machine.
// Also exports buildHumanoid() used by the referee.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import {
  CHARACTERS, MOVES, RESOLVED_CLIPS, STANCE, MAX_HP, MAX_METER, SPECIAL_COST, STAGE,
} from './config.js';
import { createFace } from './face.js';
import {
  clamp, lerp, damp, dampAngle, rand, smooth, easeOut, easeIn, TAU, TMP,
} from './utils.js';

export const RIG = {
  hipY: 0.95,
  shoulderX: 0.205,
  hipX: 0.095,
  upperArm: 0.26, forearm: 0.24, thigh: 0.41, shin: 0.36,
};

// ------------------------------------------------------------ pose sampling
const _poseScratch = {};
export function lerpPoseInto(out, a, b, t) {
  for (const k in a) {
    const av = a[k], bv = b[k];
    if (typeof av === 'number') {
      out[k] = av + (bv - av) * t;
    } else {
      let o = out[k];
      if (!o) o = out[k] = [0, 0, 0];
      o[0] = av[0] + (bv[0] - av[0]) * t;
      o[1] = av[1] + (bv[1] - av[1]) * t;
      o[2] = av[2] + (bv[2] - av[2]) * t;
    }
  }
  return out;
}
export function copyPose(src) {
  const out = {};
  for (const k in src) {
    out[k] = typeof src[k] === 'number' ? src[k] : src[k].slice();
  }
  return out;
}
// sample a resolved clip at time t into `out`
export function sampleClip(clip, t, out) {
  const keys = clip.keys;
  let tt = t;
  if (clip.loop) tt = t % clip.dur;
  else tt = Math.min(t, clip.dur - 1e-4);
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= tt) i++;
  const k0 = keys[i], k1 = keys[i + 1];
  const span = Math.max(1e-5, k1[0] - k0[0]);
  const f = smooth(clamp((tt - k0[0]) / span, 0, 1));
  return lerpPoseInto(out, k0[1], k1[1], f);
}

// ---------------------------------------------------------------- materials
function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color, roughness: opts.rough ?? 0.62, metalness: opts.metal ?? 0.04,
    emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.emissiveIntensity ?? 1,
  });
}

function limbMesh(r, len, material, originTop = true) {
  const g = new THREE.CapsuleGeometry(r, len, 6, 12);
  if (originTop) g.translate(0, -(len / 2 + r), 0);
  const m = new THREE.Mesh(g, material);
  m.castShadow = true;
  return m;
}

// ------------------------------------------------------------- rig builder
export function buildHumanoid(def, opts = {}) {
  const C = def.colors;
  const B = def.body || { shoulder: 1, bulk: 1, hip: 1, height: 1 };
  const isRef = !!opts.referee;
  const g = {}; // joints
  const parts = {}; // animatable extras

  const skin = mat(C.skin, { rough: 0.55 });
  const skinDark = mat(C.skinDark || C.skin, { rough: 0.6 });
  const hair = mat(C.hair, { rough: 0.5 });
  const top = mat(C.top, { rough: 0.78 });
  const pants = mat(C.pants, { rough: 0.8 });
  const accent = mat(C.accent, { rough: 0.5 });
  const metal = mat(C.metal || 0xffc860, { rough: 0.32, metal: 0.85 });
  const gloves = mat(C.gloves, { rough: 0.7 });

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  // ---- hips / pelvis
  const hips = new THREE.Group();
  hips.position.y = RIG.hipY;
  body.add(hips);
  g.hips = hips;

  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.148 * B.bulk, 0.08, 6, 14), isRef ? pants : pants);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // belt / waistband
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.152 * B.bulk, 0.022, 10, 24), isRef ? mat(0x14161c, { rough: 0.5 }) : (C.beltMat ? mat(C.beltMat) : metal));
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.055;
  belt.castShadow = true;
  hips.add(belt);

  // ---- spine & chest
  const spine = new THREE.Group();
  spine.position.y = 0.08;
  hips.add(spine);
  g.spine = spine;

  const chestG = new THREE.Group();
  chestG.position.y = 0.14;
  spine.add(chestG);
  g.chest = chestG;

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.158 * B.bulk, 0.18, 6, 16), isRef ? top : skin);
  chest.position.y = 0.12;
  chest.castShadow = true;
  chestG.add(chest);
  parts.chestMesh = chest;

  // outfit layer on the chest
  if (isRef) {
    // referee: white shirt + black trousers + bow tie + whistle
    const shirt = new THREE.Mesh(new THREE.CapsuleGeometry(0.166 * B.bulk, 0.16, 6, 16), top);
    shirt.position.y = 0.125;
    shirt.castShadow = true;
    chestG.add(shirt);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.03), mat(0xb02030, { rough: 0.5 }));
    tie.position.set(0, 0.27, 0.155);
    chestG.add(tie);
    const tieKnot = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.03), mat(0xb02030, { rough: 0.5 }));
    tieKnot.position.set(0, 0.235, 0.155);
    chestG.add(tieKnot);
    // whistle on cord
    const cord = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.006, 6, 20), mat(0x222226, { rough: 0.6 }));
    cord.position.set(0, 0.22, 0.02);
    cord.rotation.x = 0.35;
    chestG.add(cord);
    const whistle = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.03, 4, 8), metal);
    whistle.position.set(0, 0.16, 0.075);
    whistle.rotation.z = Math.PI / 2;
    chestG.add(whistle);
    // shirt buttons
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), mat(0x222222));
    btn.position.set(0, 0.15, 0.163);
    chestG.add(btn);
  } else if (def.id === 'nadeeka') {
    // angampora chest wrap + gold trim
    const wrap = new THREE.Mesh(new THREE.CapsuleGeometry(0.166 * B.bulk, 0.13, 6, 16), top);
    wrap.position.y = 0.155;
    wrap.castShadow = true;
    chestG.add(wrap);
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.163 * B.bulk, 0.014, 8, 24), metal);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.06;
    chestG.add(trim);
    // waist wrap skirt
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.155 * B.hip, 0.215 * B.hip, 0.30, 20, 1, true), pants);
    skirt.position.y = -0.14;
    skirt.castShadow = true;
    hips.add(skirt);
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.215 * B.hip, 0.012, 8, 26), metal);
    hem.rotation.x = Math.PI / 2;
    hem.position.y = -0.29;
    hips.add(hem);
  } else if (def.id === 'bhanuka') {
    // karate gi: jacket + lapels + belt + tails
    const gi = new THREE.Mesh(new THREE.CapsuleGeometry(0.166 * B.bulk, 0.17, 6, 16), top);
    gi.position.y = 0.125;
    gi.castShadow = true;
    chestG.add(gi);
    for (const s of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.24, 0.018), accent);
      lapel.position.set(s * 0.052, 0.16, 0.152 * B.bulk);
      lapel.rotation.z = s * -0.32;
      lapel.rotation.x = -0.1;
      lapel.castShadow = true;
      chestG.add(lapel);
    }
    const knot = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.06, 0.05), mat(0x101014, { rough: 0.55 }));
    knot.position.set(0, 0.045, 0.16 * B.bulk);
    hips.add(knot);
    for (const s of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.012), mat(0x101014, { rough: 0.55 }));
      tail.position.set(s * 0.05, -0.08, 0.16 * B.hip);
      tail.rotation.z = s * 0.1;
      hips.add(tail);
      parts['beltTail' + (s < 0 ? 'L' : 'R')] = tail;
    }
  }

  // ---- neck & head
  const neck = new THREE.Group();
  neck.position.y = 0.28;
  chestG.add(neck);
  g.neck = neck;
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.07, 10), skin);
  neckMesh.position.y = 0.01;
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  const headG = new THREE.Group();
  headG.position.y = 0.055;
  neck.add(headG);
  g.head = headG;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 24, 18), skin);
  head.position.y = 0.075;
  head.scale.set(0.94, 1.02, 0.98);
  head.castShadow = true;
  headG.add(head);
  parts.headMesh = head;

  // jaw / cheek volume
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.095, 18, 14), skin);
  jaw.position.set(0, 0.035, 0.028);
  jaw.scale.set(0.88, 0.8, 0.9);
  jaw.castShadow = true;
  headG.add(jaw);

  // ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), skin);
    ear.position.set(s * 0.104, 0.07, 0);
    headG.add(ear);
  }

  // hair styles
  if (isRef) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.121, 20, 14), hair);
    cap.position.set(0, 0.088, -0.018);
    cap.scale.set(0.98, 0.9, 0.98);
    cap.castShadow = true;
    headG.add(cap);
  } else if (def.hair === 'bun') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.121, 20, 14), hair);
    cap.position.set(0, 0.088, -0.02);
    cap.scale.set(0.98, 0.92, 0.98);
    cap.castShadow = true;
    headG.add(cap);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), hair);
    bun.position.set(0, 0.185, -0.075);
    bun.castShadow = true;
    headG.add(bun);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.116, 0.012, 8, 24), metal);
    band.position.y = 0.105;
    band.rotation.x = -0.12;
    headG.add(band);
    // earrings
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.005, 6, 12), metal);
      ring.position.set(s * 0.105, 0.045, 0);
      headG.add(ring);
    }
  } else if (def.hair === 'spikes') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.121, 20, 14), hair);
    cap.position.set(0, 0.088, -0.018);
    cap.scale.set(0.98, 0.9, 0.98);
    cap.castShadow = true;
    headG.add(cap);
    for (let i = 0; i < 7; i++) {
      const a = (i / 6 - 0.5) * 1.5;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.1, 6), hair);
      spike.position.set(Math.sin(a) * 0.075, 0.19, Math.cos(a) * 0.075 - 0.02);
      spike.rotation.set(Math.cos(a) * 0.5 - 0.2, 0, -Math.sin(a) * 0.5);
      spike.castShadow = true;
      headG.add(spike);
    }
    if (def.headband) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.117, 0.014, 8, 24), accent);
      band.position.y = 0.105;
      band.rotation.x = 0.06;
      headG.add(band);
      for (const s of [-1, 1]) {
        const tail = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.15, 0.008), accent);
        tail.position.set(s * 0.03, 0.06, -0.115);
        tail.rotation.x = 0.25;
        tail.rotation.z = s * 0.15;
        headG.add(tail);
        parts['hbTail' + (s < 0 ? 'L' : 'R')] = tail;
      }
    }
  }

  // ---- face
  const face = createFace(def.faceDef || def);
  const faceGeo = new THREE.CylinderGeometry(0.118, 0.118, 0.21, 20, 1, true, -0.68, 1.36);
  const faceMat = new THREE.MeshBasicMaterial({
    map: face.texture, transparent: true, side: THREE.FrontSide,
    depthWrite: false,
  });
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.y = 0.072;
  faceMesh.renderOrder = 5;
  headG.add(faceMesh);
  parts.face = face;
  parts.faceMesh = faceMesh;

  // ---- arms
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'R' : 'L'; // character right = -X
    const sh = new THREE.Group();
    sh.position.set(s * RIG.shoulderX * B.shoulder, 0.20, 0);
    chestG.add(sh);
    g['sh' + side] = sh;

    const isGi = !isRef && def.id === 'bhanuka';
    const upper = limbMesh(0.052 * B.bulk, 0.16, isGi ? top : (isRef ? top : skin));
    sh.add(upper);
    if (!isRef && def.id === 'nadeeka') {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.056 * B.bulk, 0.011, 6, 14), metal);
      band.rotation.x = Math.PI / 2;
      band.position.y = -0.08;
      sh.add(band);
    }

    const el = new THREE.Group();
    el.position.y = -RIG.upperArm;
    sh.add(el);
    g['elb' + side] = el;

    const fore = limbMesh(0.046 * B.bulk, 0.14, isGi ? gloves : (isRef ? skin : skin));
    el.add(fore);
    if (isRef) {
      // short sleeve cuff
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.055, 0.05, 10), top);
      cuff.position.y = -0.02;
      el.add(cuff);
    } else if (def.id === 'nadeeka') {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 14), gloves);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.y = -0.05;
      el.add(wrap);
    }

    const fist = new THREE.Group();
    fist.position.y = -RIG.forearm;
    el.add(fist);
    g['fist' + side] = fist;
    const fistMesh = new THREE.Mesh(new THREE.SphereGeometry(0.056 * (isGi ? 1 : B.bulk), 12, 10), isGi ? gloves : (isRef ? skin : gloves));
    fistMesh.castShadow = true;
    fist.add(fistMesh);
  }

  // ---- legs
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'R' : 'L';
    const hip = new THREE.Group();
    hip.position.set(s * RIG.hipX * B.hip, -0.02, 0);
    hips.add(hip);
    g['hip' + side] = hip;

    const isPants = isRef || def.id === 'bhanuka';
    const thigh = limbMesh(0.078 * B.bulk, 0.25, isPants ? pants : skin);
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -RIG.thigh;
    hip.add(knee);
    g['knee' + side] = knee;

    const shin = limbMesh(0.056 * B.bulk, 0.24, isPants ? pants : skin);
    knee.add(shin);

    if (!isRef && def.id === 'nadeeka') {
      const anklet = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 6, 14), metal);
      anklet.rotation.x = Math.PI / 2;
      anklet.position.y = -0.2;
      knee.add(anklet);
    }

    const ank = new THREE.Group();
    ank.position.y = -RIG.shin;
    knee.add(ank);
    g['ank' + side] = ank;

    const foot = new THREE.Group();
    ank.add(foot);
    g['foot' + side] = foot;
    const footMesh = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), isRef ? mat(0x181818, { rough: 0.4 }) : skin);
    footMesh.scale.set(1.0, 0.62, 1.65);
    footMesh.position.set(0, -0.088, 0.038);
    footMesh.castShadow = true;
    foot.add(footMesh);
    parts['footMesh' + side] = footMesh;
  }

  group.scale.setScalar(B.height || 1);
  group.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  return { group, body, joints: g, parts, face };
}

// ------------------------------------------------------------------- Fighter
export class Fighter {
  constructor(scene, charId, opts = {}) {
    this.def = CHARACTERS[charId];
    this.charId = charId;
    this.isPlayer = !!opts.isPlayer;
    this.rig = buildHumanoid(this.def, opts);
    this.group = this.rig.group;
    this.joints = this.rig.joints;
    this.parts = this.rig.parts;
    this.body = this.rig.body;
    scene.add(this.group);

    this.pos = this.group.position;
    this.vel = new THREE.Vector3();
    this.vy = 0;
    this.yaw = opts.yaw ?? 0;
    this.faceDir = opts.faceDir ?? 1;

    this.hp = MAX_HP;
    this.meter = 0;
    this.state = 'idle';
    this.stateT = 0;
    this.move = null;
    this.moveT = 0;
    this.hitDone = false;
    this.lastHitT = -9;
    this.special = null;
    this.spinYaw = 0;
    this.driftX = 0;
    this.comboCount = 0;
    this.comboT = 0;
    this.lastPunch = null;
    this.events = [];
    this.intent = { move: 0, jump: false, block: false, punch: false, kick: false, special: false };
    this.walkPhase = 0;
    this.stepT = 0;
    this.faceTimer = 0;
    this.bruise = 0;
    this.invuln = false;
    this.grounded = true;
    this._pinY = 0;

    // animation state
    this.clipName = 'idle';
    this.clipT = 0;
    this.clipRate = 1;
    this.pose = copyPose(STANCE);
    this.snapPose = copyPose(STANCE);
    this.fadeT = 1;
    this.fadeDur = 0.001;
    this.scratch = {};

    this.play('idle');
    this.setFace('focus');
  }

  // ------------------------------------------------------------ animation
  play(name, fade = 0.09, rate = 1) {
    if (this.clipName === name && RESOLVED_CLIPS[name].loop) return;
    this.snapPose = copyPose(this.pose);
    this.fadeT = 0;
    this.fadeDur = Math.max(0.001, fade);
    this.clipName = name;
    this.clipT = 0;
    this.clipRate = rate;
  }

  setFace(expr, hold = 0) {
    this.parts.face.set(expr);
    this.faceHold = hold;
  }

  samplePose(dt) {
    const clip = RESOLVED_CLIPS[this.clipName];
    this.clipT += dt * this.clipRate;
    sampleClip(clip, this.clipT, this.scratch);
    if (this.fadeT < this.fadeDur) {
      this.fadeT += dt;
      const f = smooth(clamp(this.fadeT / this.fadeDur, 0, 1));
      lerpPoseInto(this.pose, this.snapPose, this.scratch, f);
    } else {
      for (const k in this.scratch) {
        const sv = this.scratch[k];
        if (typeof sv === 'number') this.pose[k] = sv;
        else { const pv = this.pose[k]; pv[0] = sv[0]; pv[1] = sv[1]; pv[2] = sv[2]; }
      }
    }
  }

  applyPose() {
    const p = this.pose, j = this.joints;
    j.hips.position.set(p.ho[0], RIG.hipY + p.ho[1], p.ho[2]);
    j.hips.rotation.set(p.hr[0], p.hr[1], p.hr[2]);
    j.spine.rotation.set(p.sp[0], p.sp[1], p.sp[2]);
    j.chest.rotation.set(p.ch[0], p.ch[1], p.ch[2]);
    j.head.rotation.set(p.hd[0], p.hd[1], p.hd[2]);
    j.shL.rotation.set(p.shL[0], p.shL[1], p.shL[2]);
    j.shR.rotation.set(p.shR[0], p.shR[1], p.shR[2]);
    j.elbL.rotation.set(p.elbL[0], p.elbL[1], p.elbL[2]);
    j.elbR.rotation.set(p.elbR[0], p.elbR[1], p.elbR[2]);
    j.hipL.rotation.set(p.hipL[0], p.hipL[1], p.hipL[2]);
    j.hipR.rotation.set(p.hipR[0], p.hipR[1], p.hipR[2]);
    j.kneeL.rotation.set(p.kneeL[0], p.kneeL[1], p.kneeL[2]);
    j.kneeR.rotation.set(p.kneeR[0], p.kneeR[1], p.kneeR[2]);
    j.ankL.rotation.set(p.ankL[0], p.ankL[1], p.ankL[2]);
    j.ankR.rotation.set(p.ankR[0], p.ankR[1], p.ankR[2]);
    this.body.rotation.x = p.bp;
    this.body.position.y = p.by;
    this.body.position.z = p.bz;
    // special spin
    this.body.rotation.y = this.spinYaw;
  }

  // keep feet from sinking into the floor while grounded & upright
  updateFootPin(dt) {
    if (!this.grounded || Math.abs(this.pose.bp) > 0.05) { this._pinY = damp(this._pinY, 0, 8, dt); return; }
    this.group.updateWorldMatrix(true, true);
    const fl = this.parts.footMeshL.getWorldPosition(TMP.a);
    const fr = this.parts.footMeshR.getWorldPosition(TMP.b);
    const minY = Math.min(fl.y, fr.y) - 0.044;
    const target = clamp(-minY, 0, 0.1);
    this._pinY = damp(this._pinY, target, 10, dt);
  }

  // -------------------------------------------------------------- combat
  startMove(moveKey) {
    const move = MOVES[moveKey];
    this.moveKey = moveKey;
    this.move = move;
    this.moveT = 0;
    this.hitDone = false;
    this.hitsDone = 0;
    this.state = move.air ? 'air' : 'attack';
    if (move.air) this.airAttack = true;
    this.play(move.anim, 0.05, 1);
    const dir = this.faceDir;
    this.driftX = moveKey === 'jab' ? 0.35 : moveKey === 'cross' ? 0.8 : moveKey === 'lowkick' ? 0.5 : moveKey === 'kick' ? 1.0 : 0;
    this.driftX *= dir;
    this.setFace('attack', 0.4);
    this.events.push({ type: 'swing', move: moveKey, f: this });
  }

  startSpecial() {
    if (this.meter < SPECIAL_COST) return false;
    this.meter -= SPECIAL_COST;
    this.state = 'special';
    this.stateT = 0;
    this.special = { type: this.def.specialType, t: 0, hits: 0, lastHit: -9 };
    this.play(this.def.specialType === 'spin' ? 'spin' : 'rush', 0.06, 1);
    this.setFace('attack', 0.8);
    this.events.push({ type: 'specialStart', f: this });
    return true;
  }

  gainMeter(v) { this.meter = clamp(this.meter + v, 0, MAX_METER); }

  getHurtSpheres(out) {
    out.length = 0;
    if (this.state === 'ko' || this.state === 'knockdown' || this.state === 'getup') return out;
    this.joints.head.getWorldPosition(TMP.c); TMP.c.y += 0.075;
    out.push({ p: TMP.c.clone(), r: 0.17 });
    this.joints.chest.getWorldPosition(TMP.c); TMP.c.y += 0.12;
    out.push({ p: TMP.c.clone(), r: 0.27 });
    this.joints.hips.getWorldPosition(TMP.c);
    out.push({ p: TMP.c.clone(), r: 0.25 });
    // low hurtbox: legs, so low kicks / sweeps can actually connect
    this.joints.hips.getWorldPosition(TMP.c); TMP.c.y -= 0.5;
    out.push({ p: TMP.c.clone(), r: 0.26 });
    return out;
  }

  // returns 'hit' | 'blocked' | 'miss'
  applyHit(attacker, move, dmgMul = 1) {
    if (this.state === 'ko' || this.state === 'knockdown' || this.state === 'getup') return 'miss';
    const dir = Math.sign(this.pos.x - attacker.pos.x) || 1;
    const toAtt = TMP.d.set(attacker.pos.x - this.pos.x, 0, attacker.pos.z - this.pos.z).normalize();
    // model forward is +Z rotated by yaw about Y: fwd = (sin(yaw), 0, cos(yaw))
    const facing = Math.sin(this.yaw) * toAtt.x + Math.cos(this.yaw) * toAtt.z;
    const blocking = (this.state === 'block' || this.state === 'blockstun') && facing > 0.1;
    const dmg = move.dmg * dmgMul;

    if (blocking) {
      const chip = Math.max(1, Math.round(dmg * 0.12));
      this.hp = Math.max(1, this.hp - chip);
      this.gainMeter(4);
      attacker.gainMeter(2);
      this.state = 'blockstun';
      this.stateT = 0;
      this.vel.x = dir * move.kb * 0.4;
      this.setFace('block', 0.3);
      this.events.push({ type: 'blocked', victim: this, attacker, dmg: chip, move });
      return 'blocked';
    }

    this.hp = Math.max(0, this.hp - Math.round(dmg));
    this.gainMeter(dmg * 0.55);
    attacker.gainMeter(move.meter ? move.meter * 0.6 : 6);
    this.bruise = clamp(this.bruise + (move.heavy ? 0.45 : 0.22), 0, 1);
    this.parts.face.setBruise(this.bruise);
    this.vel.x = dir * move.kb;
    this.comboCount = 0;

    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateT = 0;
      this.play('ko', 0.08, 1);
      this.setFace('ko');
      this.events.push({ type: 'ko', victim: this, attacker, move });
      return 'hit';
    }
    if (move.heavy) {
      this.state = 'knockdown';
      this.stateT = 0;
      this.play('knockdown', 0.06, 1);
      this.setFace('hurt', 0.7);
    } else {
      this.state = 'hitstun';
      this.stateT = 0;
      this.stunDur = move.stun;
      this.play('hit', 0.04, 1);
      this.setFace('hurt', 0.45);
    }
    this.events.push({ type: 'hit', victim: this, attacker, dmg: Math.round(dmg), move });
    return 'hit';
  }

  resetForRound(x, yaw) {
    this.pos.set(x, 0, 0);
    this.vel.set(0, 0, 0);
    this.vy = 0;
    this.yaw = yaw;
    this.faceDir = Math.sign(Math.cos(yaw)) || 1;
    this.hp = MAX_HP;
    this.meter = 0;
    this.state = 'idle';
    this.stateT = 0;
    this.special = null;
    this.spinYaw = 0;
    this.bruise = 0;
    this.parts.face.setBruise(0);
    this.parts.face.setSweat(0);
    this.comboCount = 0;
    this.invuln = false;
    this.play('idle', 0.1);
    this.setFace('focus');
  }

  // ---------------------------------------------------------------- update
  update(dt, opp, ctx) {
    if (dt <= 0) { this.samplePose(0); this.applyPose(); return; }
    this.stateT += dt;
    this.faceTimer -= dt;
    if (this.faceTimer <= 0 && this.faceHold > 0) this.faceHold = 0;

    const intent = this.intent;
    const wasGrounded = this.grounded;

    // ---------------- state logic
    switch (this.state) {
      case 'idle':
      case 'walk': {
        // face opponent
        const dx = opp.pos.x - this.pos.x;
        this.faceDir = dx >= 0 ? 1 : -1;
        const targetYaw = this.faceDir > 0 ? Math.PI / 2 : -Math.PI / 2;
        this.yaw = dampAngle(this.yaw, targetYaw, 14, dt);

        if (intent.special) { if (this.startSpecial()) break; }
        if (intent.punch) {
          this.lastPunch = this.lastPunch === 'jab' ? 'cross' : 'jab';
          this.startMove(this.lastPunch);
          break;
        }
        if (intent.kick) {
          this.startMove(Math.random() < 0.68 ? 'kick' : 'lowkick');
          break;
        }
        if (intent.jump) {
          this.vy = 4.4;
          this.grounded = false;
          this.state = 'air';
          this.play('jumpkick', 0.08, 0.6); // airborne pose (folded)
          this.clipT = 0.0;
          this.setFace('attack', 0.3);
          this.events.push({ type: 'jump', f: this });
          break;
        }
        if (intent.block) {
          this.state = 'block';
          this.play('block', 0.07, 1);
          this.setFace('block');
          break;
        }
        if (Math.abs(intent.move) > 0.15) {
          this.state = 'walk';
          this.pos.x += intent.move * this.def.walkSpeed * dt;
          this.walkPhase += dt * 7.5;
          this.clipRate = Math.abs(intent.move) * 1.15;
          if (this.clipName !== 'walk') this.play('walk', 0.12, this.clipRate);
          else this.clipRate = Math.abs(intent.move) * 1.15;
          this.stepT -= dt;
          if (this.stepT <= 0) { this.stepT = 0.28; this.events.push({ type: 'step', f: this }); }
        } else {
          this.state = 'idle';
          if (this.clipName !== 'idle') this.play('idle', 0.14, 1);
          this.clipRate = 1;
          if (this.hp < 30) this.setFace('tired');
          else if (this.faceHold <= 0) this.setFace('focus');
        }
        break;
      }

      case 'air': {
        this.vy -= 12.5 * dt;
        this.pos.y += this.vy * dt;
        this.pos.x += intent.move * this.def.walkSpeed * 0.8 * dt;
        if (intent.kick && !this.airAttack) {
          this.airAttack = true;
          this.move = MOVES.jumpkick;
          this.moveKey = 'jumpkick';
          this.moveT = 0;
          this.hitDone = false;
          this.hitsDone = 0;
          this.play('jumpkick', 0.04, 1.25);
          this.setFace('attack', 0.4);
          this.events.push({ type: 'swing', move: 'jumpkick', f: this });
        }
        if (this.move) {
          this.moveT += dt;
          const m = this.move;
          if (this.moveT >= m.startup && this.moveT <= m.startup + m.active && !this.hitDone) {
            this.tryHit(opp, m);
          }
        }
        if (this.pos.y <= 0) {
          this.pos.y = 0;
          this.grounded = true;
          this.airAttack = false;
          this.move = null;
          this.events.push({ type: 'land', f: this });
          if (this.state === 'air') {
            this.state = 'idle';
            this.play('idle', 0.12, 1);
          } else {
            this.state = 'idle';
            this.play('idle', 0.1, 1);
          }
        }
        break;
      }

      case 'attack': {
        this.moveT += dt;
        const m = this.move;
        // drift
        if (this.moveT < m.startup + m.active && this.driftX) {
          this.pos.x += this.driftX * dt;
        }
        // active hit window
        if (this.moveT >= m.startup && this.moveT <= m.startup + m.active && !this.hitDone) {
          this.tryHit(opp, m);
        }
        if (this.moveT >= m.startup + m.active + m.recover) {
          this.state = 'idle';
          this.move = null;
          this.play('idle', 0.12, 1);
          if (this.faceHold <= 0) this.setFace('focus');
        }
        break;
      }

      case 'special': {
        const sp = this.special;
        sp.t += dt;
        const type = sp.type;
        if (type === 'spin') {
          const m = MOVES.spin;
          const actS = m.startup, actE = m.startup + m.active;
          if (sp.t < actS) {
            // charging
          } else if (sp.t < actE) {
            const f = (sp.t - actS) / (actE - actS);
            this.spinYaw = f * TAU * 2;
            this.pos.x += this.faceDir * 1.35 * dt;
            if (Math.random() < 0.8) {
              this.joints.footR.getWorldPosition(TMP.e);
              ctx.effects.particles.spawn({ pos: TMP.e, count: 4, colors: [0xff9040, 0xffc060, 0xff5820], speed: 1.4, up: 0.6, life: 0.45, size: 0.6, gravity: -1.5, drag: 2 });
            }
            if (sp.t - sp.lastHit > 0.24) this.tryHit(opp, m, 1, sp);
          } else {
            this.spinYaw = 0;
            if (sp.t >= m.startup + m.active + m.recover) this.endSpecial();
          }
        } else {
          // rush
          const m = MOVES.rush;
          const actS = m.startup, actE = m.startup + m.active;
          if (sp.t < actE) {
            this.pos.x += this.faceDir * 1.7 * dt;
            const windows = [[0.16, 0.26], [0.30, 0.40], [0.46, 0.60]];
            for (let i = 0; i < windows.length; i++) {
              if (sp.t >= windows[i][0] && sp.t <= windows[i][1] && sp.hits === i) {
                const fin = i === 2 ? m.finisher : null;
                const synth = fin ? { ...m, ...fin, dmg: fin.dmg, heavy: true } : m;
                if (this.tryHit(opp, synth, 1, sp)) sp.hits = i + 1;
                else if (sp.t > windows[i][1]) sp.hits = i + 1;
              }
            }
          } else if (sp.t >= actE + m.recover) this.endSpecial();
        }
        break;
      }

      case 'block': {
        const dx = opp.pos.x - this.pos.x;
        this.faceDir = dx >= 0 ? 1 : -1;
        this.yaw = dampAngle(this.yaw, this.faceDir > 0 ? Math.PI / 2 : -Math.PI / 2, 14, dt);
        if (!intent.block) {
          this.state = 'idle';
          this.play('idle', 0.1, 1);
          if (this.faceHold <= 0) this.setFace('focus');
        }
        break;
      }

      case 'blockstun': {
        if (this.stateT > 0.2) {
          this.state = intent.block ? 'block' : 'idle';
          if (this.state === 'idle') this.play('idle', 0.1, 1);
          else this.play('block', 0.08, 1);
        }
        break;
      }

      case 'hitstun': {
        if (this.stateT >= this.stunDur) {
          this.state = 'idle';
          this.play('idle', 0.12, 1);
          if (this.faceHold <= 0) this.setFace('focus');
        }
        break;
      }

      case 'knockdown': {
        this.vel.x = damp(this.vel.x, 0, 3.2, dt);
        this.pos.x += this.vel.x * dt;
        if (this.stateT >= 1.45) {
          this.state = 'getup';
          this.stateT = 0;
          this.invuln = true;
          this.play('getup', 0.08, 1.15);
          this.setFace('hurt', 0.5);
        }
        break;
      }

      case 'getup': {
        if (this.stateT >= 0.85) {
          this.state = 'idle';
          this.invuln = false;
          this.play('idle', 0.12, 1);
          if (this.faceHold <= 0) this.setFace('focus');
        }
        break;
      }

      case 'ko': {
        this.vel.x = damp(this.vel.x, 0, 4, dt);
        this.pos.x += this.vel.x * dt;
        break;
      }

      case 'victory': break;
      case 'defeat': break;
      case 'intro': break;
    }

    // ---------------- shared physics
    if (this.state !== 'air' && this.state !== 'knockdown' && this.state !== 'ko') {
      this.vel.x = damp(this.vel.x, 0, 10, dt);
      this.pos.x += this.vel.x * dt;
    }
    this.pos.x = clamp(this.pos.x, STAGE.minX, STAGE.maxX);
    this.group.rotation.y = this.yaw;

    // ---------------- animation
    this.samplePose(dt);
    this.applyPose();
    this.updateFootPin(dt);
    this.body.position.y += this._pinY;

    // victory hopping
    if (this.state === 'victory') {
      this.pos.y = Math.abs(Math.sin(this.stateT * 4.2)) * 0.07;
    }

    // face housekeeping
    this.parts.face.update(dt);
    this.bruise = Math.max(0, this.bruise - dt * 0.05);
    this.parts.face.setBruise(this.bruise);
    const sweatTarget = clamp((1 - this.hp / MAX_HP) * 0.75 + (this.stateT < 1 && this.state === 'hitstun' ? 0.3 : 0), 0, 1);
    this.parts.face.setSweat(this.state === 'ko' ? 0 : sweatTarget);
    if (this.faceHold > 0) this.faceHold -= dt;

    // combo bookkeeping
    this.comboT -= dt;
    if (this.comboT <= 0) this.comboCount = 0;
  }

  tryHit(opp, m, dmgMul = 1, sp = null) {
    this.joints[m.joint].getWorldPosition(TMP.a);
    const hurts = opp.getHurtSpheres(this._hurtCache || (this._hurtCache = []));
    let hitSphere = null;
    for (const h of hurts) {
      if (TMP.a.distanceTo(h.p) <= m.reach + h.r) { hitSphere = h; break; }
    }
    if (!hitSphere) return false;
    const res = opp.applyHit(this, m, dmgMul);
    if (res === 'miss') return false;
    this.lastHitT = 0;
    if (sp) sp.lastHit = sp.t;
    this.hitsDone++;
    if (!m.multi || this.hitsDone >= m.multi) this.hitDone = true;
    const contact = TMP.b.copy(TMP.a).lerp(hitSphere.p, 0.4);
    this.events.push({ type: 'contact', pos: contact.clone(), res, move: m, attacker: this, victim: opp });
    return true;
  }

  endSpecial() {
    this.special = null;
    this.spinYaw = 0;
    this.state = 'idle';
    this.play('idle', 0.14, 1);
    this.setFace('focus');
  }

  // called when the referee raises his hand: fighters leave the intro pose
  beginFight() {
    if (this.state === 'intro') {
      this.state = 'idle';
      this.stateT = 0;
      this.play('idle', 0.15, 1);
      this.setFace('focus');
    }
  }

  playVictory() { this.state = 'victory'; this.stateT = 0; this.play('victory', 0.15, 1); this.setFace('victory'); }
  playDefeat() { this.state = 'defeat'; this.stateT = 0; this.play('defeat', 0.2, 1); this.setFace('defeat'); }
  playIntro() { this.state = 'intro'; this.stateT = 0; this.play('intro', 0.15, 1); this.setFace('stern'); }
}
