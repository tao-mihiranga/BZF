// ---------------------------------------------------------------------------
// AIController: produces the same `intent` object a human player would,
// driven by distance bands, reactions and a difficulty knob.
// ---------------------------------------------------------------------------
import { clamp, rand } from './utils.js';

export class AIController {
  constructor(fighter, opponent, difficulty = 0.5) {
    this.f = fighter;
    this.o = opponent;
    this.diff = clamp(difficulty, 0, 1);
    this.thinkT = 0;
    this.plan = 'idle';
    this.planT = 0;
    this.blockHold = 0;
    this.comboQueue = [];
  }

  update(dt) {
    const f = this.f, o = this.o;
    const intent = f.intent;
    intent.punch = intent.kick = intent.special = intent.jump = false;

    if (this.blockHold > 0) {
      this.blockHold -= dt;
      intent.block = true;
      intent.move = 0;
      return;
    }
    intent.block = false;

    // can only act from neutral states
    const canAct = f.state === 'idle' || f.state === 'walk' || f.state === 'block' || f.state === 'blockstun';
    const dx = o.pos.x - f.pos.x;
    const d = Math.abs(dx);
    const dir = dx >= 0 ? 1 : -1;

    if (f.state === 'air') {
      // air attack when above/near the opponent
      if (d < 1.7 && Math.random() < 0.04 + this.diff * 0.05) intent.kick = true;
      intent.move = dir * 0.6;
      return;
    }
    if (!canAct) { intent.move = 0; return; }

    this.thinkT -= dt;
    this.planT -= dt;

    // reactive blocking: one roll per incoming attack (not per frame)
    if (o.state === 'attack' && this._prevOppState !== 'attack') {
      this._blockThisAttack = Math.random() < 0.2 + this.diff * 0.3;
    }
    if (o.state === 'special' && this._prevOppState !== 'special') {
      this._blockThisSpecial = Math.random() < 0.18 + this.diff * 0.22;
    }
    this._prevOppState = o.state;
    if (o.state === 'attack' && d < 1.9 && o.moveT < o.move.startup && this._blockThisAttack) {
      this.blockHold = rand(0.28, 0.55);
      intent.block = true;
      return;
    }
    if (o.state === 'special' && d < 2.2 && this._blockThisSpecial) {
      this.blockHold = rand(0.3, 0.6);
      intent.block = true;
      return;
    }

    if (this.thinkT <= 0) {
      this.thinkT = rand(0.1, 0.24) * (1.15 - this.diff * 0.4);
      const aggro = 0.45 + this.diff * 0.5 + (f.hp < 30 ? 0.15 : 0);

      if (this.planT <= 0 || this.plan === 'idle') {
        // pick a new plan
        if (d > 2.3) {
          this.plan = Math.random() < 0.68 ? 'chase' : (f.meter >= 50 && Math.random() < 0.55 ? 'special' : 'wait');
        } else if (d > 1.3) {
          const r = Math.random();
          this.plan = r < aggro * 0.62 ? 'strike' : r < 0.82 ? 'chase' : 'wait';
        } else {
          const r = Math.random();
          this.plan = r < aggro * 0.62 ? 'strike'
            : r < aggro * 0.62 + 0.15 ? 'retreat'
            : (f.meter >= 50 && Math.random() < 0.3 ? 'special' : 'wait');
        }
        this.planT = rand(0.3, 0.9);
      }

      // occasionally hop
      if (Math.random() < 0.03 + this.diff * 0.03 && d > 1.4 && d < 3) intent.jump = true;
    }

    switch (this.plan) {
      case 'chase':
        intent.move = dir;
        if (d < 1.35) this.plan = 'strike';
        break;
      case 'retreat':
        intent.move = -dir;
        if (d > 1.6 || this.planT <= 0) this.plan = 'idle';
        break;
      case 'wait':
        intent.move = 0;
        if (this.planT <= 0) this.plan = 'idle';
        break;
      case 'strike':
        intent.move = 0;
        if (d > 1.9) { this.plan = 'chase'; break; }
        if (this.comboQueue.length === 0) {
          const r = Math.random();
          if (d < 1.15) this.comboQueue = r < 0.55 ? ['punch', 'punch'] : r < 0.8 ? ['kick'] : ['punch', 'kick'];
          else this.comboQueue = r < 0.5 ? ['kick'] : r < 0.75 ? ['lowkick'] : ['punch', 'kick'];
        }
        const next = this.comboQueue.shift();
        if (next === 'punch') intent.punch = true;
        else if (next === 'kick') intent.kick = true;
        else intent.kick = true; // lowkick chosen randomly inside fighter
        this.plan = 'idle';
        this.planT = rand(0.15, 0.5) * (1.2 - this.diff * 0.4);
        break;
      case 'special':
        intent.move = 0;
        if (f.meter >= 50) {
          intent.special = true;
          this.plan = 'idle';
          this.planT = rand(0.6, 1.2);
        } else this.plan = 'chase';
        break;
      default:
        intent.move = 0;
    }

    // don't stand inside the opponent
    if (d < 0.55 && Math.random() < 0.5) intent.move = -dir * 0.7;
  }
}
