// ---------------------------------------------------------------------------
// Fighter: combat state machine and pose/clip animator.
// The detailed procedural humanoid builder lives in humanoid.js and is shared
// with the referee.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import {
  CHARACTERS, MOVES, RESOLVED_CLIPS, STANCE, MAX_HP, MAX_METER, SPECIAL_COST, STAGE,
} from './config.js';
import {
  clamp, lerp, damp, dampAngle, rand, smooth, easeOut, easeIn, TAU, TMP,
} from './utils.js';
import { RIG, buildHumanoid } from './humanoid.js';
import { lerpPoseInto, copyPose, sampleClip } from './pose.js';

export { RIG, buildHumanoid, lerpPoseInto, copyPose, sampleClip };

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
    this.showcase = !!opts.showcase;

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
    const scaleY = Math.abs(this.group.scale.y) || 1;
    // Correct both sinking and floating footwear, including the shorter
    // Nadeeka model whose whole rig is scaled down.
    const target = this.pos.y > 0.001 ? 0 : clamp(-minY / scaleY, -0.12, 0.12);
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
    this.showcase = false;
    this.pos.set(x, 0, 0);
    this.vel.set(0, 0, 0);
    this.vy = 0;
    this.grounded = true;
    this.airAttack = false;
    this.move = null;
    this.moveT = 0;
    this.hitDone = false;
    this._pinY = 0;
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
        // Showcase fighters face the camera; combat fighters face opponent.
        if (!this.showcase) {
          const dx = opp.pos.x - this.pos.x;
          this.faceDir = dx >= 0 ? 1 : -1;
          const targetYaw = this.faceDir > 0 ? Math.PI / 2 : -Math.PI / 2;
          this.yaw = dampAngle(this.yaw, targetYaw, 14, dt);
        }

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
    this._applySecondaryMotion(dt);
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

  // Character-specific breathing, idle bounce/rigidity, weight transfer, and muscle flex.
  _applySecondaryMotion(dt) {
    this._secT = (this._secT || 0) + dt;
    const t = this._secT;
    const j = this.joints;
    const isNadeeka = this.def.id === 'nadeeka';
    const isBhanuka = this.def.id === 'bhanuka';
    const tired = this.hp < 35 ? 1.45 : 1.0;

    // Breathing rhythm: Nadeeka is heavier/slower with fuller bounce; Bhanuka is tighter/sharper.
    const breathFreq = (isNadeeka ? 2.1 : 2.8) * tired;
    const breath = Math.sin(t * breathFreq);
    const chestScale = 1 + breath * (isNadeeka ? 0.018 : 0.014) * tired;
    j.chest.scale.set(chestScale, 1 + breath * 0.008, 1 + breath * 0.018);

    if (this.state === 'idle') {
      if (isNadeeka) {
        // Heavier, bouncy idle with deliberate side-to-side weight transfer.
        const bounce = Math.abs(Math.sin(t * 2.6)) * 0.018;
        const sway = Math.sin(t * 1.3) * 0.025;
        j.hips.position.y -= bounce;
        j.hips.position.x += sway * 0.4;
        j.hips.rotation.z += sway * 0.6;
        j.spine.rotation.z -= sway * 0.35;
        j.shL.rotation.z += Math.sin(t * 2.6) * 0.03;
        j.shR.rotation.z -= Math.sin(t * 2.6) * 0.03;
      } else if (isBhanuka) {
        // Sharp, rigid combat idle with subtle controlled guard breathing.
        const pulse = Math.sin(t * 3.1) * 0.008;
        j.chest.rotation.x += pulse;
        j.shL.rotation.x += pulse * 1.6;
        j.shR.rotation.x -= pulse * 1.1;
        j.hips.position.y += Math.sin(t * 1.55) * 0.005;
      }
    }

    // Subtle muscle flex during active strikes and blocks.
    const flexTarget = (this.state === 'attack' || this.state === 'block') ? 1.055 : 1.0;
    this._flex = damp(this._flex || 1.0, flexTarget, 14, dt);
    j.shL.scale.setScalar(this._flex);
    j.shR.scale.setScalar(this._flex);
  }
}
