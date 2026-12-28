// ---------------------------------------------------------------------------
// Referee ASHAN: rig, expressions and scripted match duties
// (intro announcements, KO count, raising the winner's hand).
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { buildHumanoid, lerpPoseInto, copyPose, sampleClip } from './fighter.js';
import { RESOLVED_CLIPS } from './config.js';
import { clamp, damp, dampAngle, smooth } from './utils.js';

const _refFootL = new THREE.Vector3();
const _refFootR = new THREE.Vector3();

const REF_DEF = {
  id: 'ashan',
  name: 'ASHAN',
  colors: {
    skin: 0xc98a5e, skinDark: 0xa86b42, hair: 0x2a2018,
    top: 0xf2f0e8, topDark: 0xd8d8d0, pants: 0x292b31, pantsDark: 0x202228,
    accent: 0x17243c, navy: 0x17243c, leather: 0x17171b,
    gloves: 0xc98a5e, metal: 0xc8c8d0, shoes: 0x3f444b, sole: 0x9a9da3,
    eye: 0x241812, feature: 0x6e3524,
  },
  faceDef: {
    glasses: true, beard: true, mustache: true, friendly: true,
    openSmile: true, trimmedBeard: true,
    browWidth: 5.5, browColor: '#2a1e14', facialHairColor: '#2a2018',
  },
  headShape: { x: 0.98, y: 1.04, z: 0.98 },
  body: {
    shoulder: 1.08, bulk: 1.02, hip: 1.0, height: 1.03,
    chest: 1.0, waist: 1.02, belly: 1.05,
    arm: 1.0, forearm: 1.0, leg: 1.0, hand: 1.0,
  },
  hair: 'short',
};

export class Referee {
  constructor(scene) {
    this.def = REF_DEF;
    this.rig = buildHumanoid(REF_DEF, { referee: true });
    this.group = this.rig.group;
    this.joints = this.rig.joints;
    this.parts = this.rig.parts;
    this.body = this.rig.body;
    scene.add(this.group);

    this.pos = this.group.position;
    this.yaw = 0;
    this.mode = 'idle';
    this.modeT = 0;
    this.events = [];
    this.targetX = 0;
    this.targetZ = -2.4;
    this.faceTarget = null; // {x,z} or 'camera'
    this.counts = 0;
    this._pinY = 0;

    this.clipName = 'refIdle';
    this.clipT = 0;
    this.pose = copyPose(RESOLVED_CLIPS.refIdle.keys[0][1]);
    this.snapPose = copyPose(this.pose);
    this.fadeT = 1; this.fadeDur = 0.001;
    this.scratch = {};
  }

  play(name, fade = 0.12) {
    if (this.clipName === name && RESOLVED_CLIPS[name].loop) return;
    this.snapPose = copyPose(this.pose);
    this.fadeT = 0; this.fadeDur = Math.max(0.001, fade);
    this.clipName = name; this.clipT = 0;
  }

  setFace(expr) { this.parts.face.set(expr); }

  reset() {
    this.pos.set(0, 0, -3.4);
    this.yaw = 0;
    this.mode = 'idle';
    this.targetX = 0; this.targetZ = -3.4;
    this.faceTarget = 'camera';
    this._pinY = 0;
    this.play('refIdle');
    this.setFace('stern');
  }

  faceCamera() { this.faceTarget = 'camera'; }

  // ---- scripted duties -----------------------------------------------------
  introSequence() {
    this.mode = 'intro';
    this.modeT = 0;
    this.phase = 0;
    this.targetX = 0; this.targetZ = -1.6;
    this.setFace('stern');
  }

  koSequence(victimX) {
    this.mode = 'ko';
    this.modeT = 0;
    this.phase = 0;
    this.counts = 0;
    this.targetX = clamp(victimX + 0.9, -4, 4);
    this.targetZ = -0.9;
    this.setFace('stern');
  }

  matchEndSequence(winnerX, winnerZ) {
    this.mode = 'matchEnd';
    this.modeT = 0;
    this.phase = 0;
    this._winnerPos = { x: winnerX, z: winnerZ };
    this.targetX = clamp(winnerX + 0.75, -4.2, 4.2);
    this.targetZ = winnerZ - 0.35;
    this.setFace('victory');
  }

  // ---- per-frame -----------------------------------------------------------
  update(dt, ctx) {
    if (dt <= 0) return;
    this.modeT += dt;
    const t = this.modeT;

    switch (this.mode) {
      case 'idle': {
        // drift back to home, gentle sway
        this.targetX = clamp(ctx.midX * 0.35, -1.6, 1.6);
        this.targetZ = -2.6;
        if (this.clipName !== 'refIdle') this.play('refIdle');
        break;
      }

      case 'intro': {
        if (this.phase === 0) {
          // walk in
          this.targetX = 0; this.targetZ = -1.7;
          if (this.clipName !== 'refWalk') this.play('refWalk');
          if (Math.abs(this.pos.x - this.targetX) < 0.15 && Math.abs(this.pos.z - this.targetZ) < 0.2) {
            this.phase = 1; this.modeT = 0;
            this.play('refPoint');
            this.setFace('whistle');
            this.events.push({ type: 'whistle' });
          }
        } else if (this.phase === 1) {
          this.yaw = dampAngle(this.yaw, -0.5, 8, dt); // point toward P1 side
          if (t > 0.75) { this.phase = 2; this.modeT = 0; this.play('refPoint'); this.yaw = 0.5; }
        } else if (this.phase === 2) {
          if (t > 0.75) {
            this.phase = 3; this.modeT = 0;
            this.play('refRaise');
            this.setFace('shock');
            this.events.push({ type: 'raiseHand' });
          }
        } else if (this.phase === 3) {
          this.yaw = dampAngle(this.yaw, 0, 6, dt);
          if (t > 0.8) {
            this.mode = 'idle';
            this.targetZ = -2.6;
            this.setFace('stern');
            this.events.push({ type: 'introDone' });
          }
        }
        break;
      }

      case 'ko': {
        if (this.phase === 0) {
          if (this.clipName !== 'refWalk') this.play('refWalk');
          const dx = this.targetX - this.pos.x;
          if (Math.abs(dx) < 0.2 && Math.abs(this.pos.z - this.targetZ) < 0.25) {
            this.phase = 1; this.modeT = 0;
            this.setFace('stern');
            this.events.push({ type: 'refArrived' });
          }
        } else if (this.phase === 1) {
          // look at the fallen fighter, raise arm to count
          if (this.clipName !== 'refRaise') this.play('refRaise', 0.08);
          if (t > 0.5 + this.counts * 0.62) {
            this.counts++;
            this.events.push({ type: 'count', n: this.counts });
            this.setFace('stern');
            if (this.counts >= 3) {
              this.phase = 2; this.modeT = 0;
              this.play('refShock');
              this.setFace('shock');
              this.events.push({ type: 'koCall' });
            } else {
              this.play('refPoint', 0.06);
            }
          }
        } else if (this.phase === 2) {
          if (t > 1.4) {
            this.mode = 'idle';
            this.setFace('stern');
            this.events.push({ type: 'koDone' });
          }
        }
        break;
      }

      case 'matchEnd': {
        if (this.phase === 0) {
          if (this.clipName !== 'refWalk') this.play('refWalk');
          const dx = this.targetX - this.pos.x;
          if (Math.abs(dx) < 0.18 && Math.abs(this.pos.z - this.targetZ) < 0.22) {
            this.phase = 1; this.modeT = 0;
            this.play('refRaise');
            this.events.push({ type: 'raiseWinner' });
          }
        } else if (this.phase === 1) {
          // face the winner
          if (this._winnerPos) {
            this.yaw = dampAngle(this.yaw, Math.atan2(this._winnerPos.x - this.pos.x, this._winnerPos.z - this.pos.z), 8, dt);
          }
        }
        break;
      }
    }

    // ---------------- movement
    const dx = this.targetX - this.pos.x;
    const dz = this.targetZ - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const walking = this.mode !== 'idle' || dist > 0.25;
    if (dist > 0.05 && (this.mode === 'intro' || this.mode === 'ko' || this.mode === 'matchEnd')) {
      const sp = 2.3;
      this.pos.x += (dx / dist) * Math.min(dist, sp * dt);
      this.pos.z += (dz / dist) * Math.min(dist, sp * dt);
      if (this.clipName !== 'refWalk' && this.mode !== 'idle') this.play('refWalk');
      this.yaw = dampAngle(this.yaw, Math.atan2(dx, dz), 10, dt);
    } else if (this.mode === 'idle' && this.clipName === 'refWalk') {
      this.play('refIdle');
    }

    // facing
    if (this.mode === 'ko' && this.phase >= 1) {
      this.yaw = dampAngle(this.yaw, Math.PI / 2, 6, dt); // toward fallen fighter at +x
    } else if (this.mode === 'matchEnd' && this.phase >= 1) {
      if (this._winnerPos) this.yaw = dampAngle(this.yaw, Math.atan2(this._winnerPos.x - this.pos.x, this._winnerPos.z - this.pos.z), 6, dt);
    } else if (this.faceTarget === 'camera' && this.mode === 'idle') {
      this.yaw = dampAngle(this.yaw, 0, 4, dt);
    }

    this.group.rotation.y = this.yaw;

    // ---------------- animation
    const clip = RESOLVED_CLIPS[this.clipName];
    this.clipT += dt;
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
    const p = this.pose, j = this.joints;
    j.hips.position.set(p.ho[0], 0.95 + p.ho[1], p.ho[2]);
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

    // Relaxed, alert officiating breathing, hip weight shift, and reactive head turns.
    this._secT = (this._secT || 0) + dt;
    const rt = this._secT;
    const rBreath = Math.sin(rt * 2.0);
    j.chest.scale.set(1 + rBreath * 0.012, 1 + rBreath * 0.006, 1 + rBreath * 0.014);
    if (this.mode === 'idle') {
      const shift = Math.sin(rt * 0.7) * 0.018;
      j.hips.position.x += shift;
      j.hips.rotation.z += shift * 0.5;
      j.spine.rotation.z -= shift * 0.3;
      j.head.rotation.y += Math.sin(rt * 0.95) * 0.14;
      j.head.rotation.x += Math.sin(rt * 0.55) * 0.03;
    }

    // Keep Ashan's shoes planted while he walks, counts and raises a hand.
    if (Math.abs(p.bp) < 0.05) {
      this.group.updateWorldMatrix(true, true);
      const fl = this.parts.footMeshL.getWorldPosition(_refFootL);
      const fr = this.parts.footMeshR.getWorldPosition(_refFootR);
      const minY = Math.min(fl.y, fr.y) - 0.044;
      const scaleY = Math.abs(this.group.scale.y) || 1;
      const target = clamp(-minY / scaleY, -0.12, 0.12);
      this._pinY = damp(this._pinY, target, 10, dt);
      this.body.position.y += this._pinY;
    }

    this.parts.face.update(dt);
  }
}
