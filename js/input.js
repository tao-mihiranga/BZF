// ---------------------------------------------------------------------------
// Input: unifies keyboard + touch (virtual joystick & action buttons).
//   state.move   -1..1  (left/right, character relative)
//   state.jump   edge-triggered
//   state.block  held
//   state.punch / kick / special  edge-triggered
// ---------------------------------------------------------------------------
import { clamp } from './utils.js';

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'jump', KeyW: 'jump',
  ArrowDown: 'block', KeyS: 'block', Space: 'block',
  KeyJ: 'punch', KeyZ: 'punch',
  KeyK: 'kick', KeyX: 'kick',
  KeyL: 'special', KeyC: 'special',
};

export class Input {
  constructor() {
    this.state = { move: 0, jump: false, block: false, punch: false, kick: false, special: false };
    this.keys = {};
    this.joy = { active: false, id: -1, ox: 0, oy: 0, dx: 0, dy: 0 };
    this.onAny = null; // callback for "press anything"
    this._held = { block: false };
    this._edge = { jump: false, punch: false, kick: false, special: false };
    this._kbEdge = { jump: false, punch: false, kick: false, special: false };
  }

  attachKeyboard() {
    window.addEventListener('keydown', (e) => {
      const a = KEYMAP[e.code];
      if (a) {
        if (this.onAny) this.onAny();
        if (!e.repeat) {
          if (a === 'jump' || a === 'punch' || a === 'kick' || a === 'special') this._kbEdge[a] = true;
          this.keys[a] = true;
        }
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => {
      const a = KEYMAP[e.code];
      if (a) { this.keys[a] = false; e.preventDefault(); }
    });
    window.addEventListener('blur', () => { this.keys = {}; this._held.block = false; });
  }

  attachTouch(joyZone, knob, buttons) {
    const R = 52;
    const joyEl = joyZone;

    const setKnob = (dx, dy) => {
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    };

    const onStart = (e) => {
      if (this.joy.active) return;
      const t = e.changedTouches[0];
      this.joy.active = true;
      this.joy.id = t.identifier;
      this.joy.ox = t.clientX; this.joy.oy = t.clientY;
      this.joy.dx = 0; this.joy.dy = 0;
      joyEl.style.left = `${t.clientX}px`;
      joyEl.style.top = `${t.clientY}px`;
      joyEl.classList.add('on');
      setKnob(0, 0);
      if (this.onAny) this.onAny();
      e.preventDefault();
    };
    const onMove = (e) => {
      if (!this.joy.active) return;
      for (const t of e.changedTouches) {
        if (t.identifier !== this.joy.id) continue;
        let dx = t.clientX - this.joy.ox;
        let dy = t.clientY - this.joy.oy;
        const d = Math.hypot(dx, dy);
        if (d > R) { dx = dx / d * R; dy = dy / d * R; }
        this.joy.dx = dx; this.joy.dy = dy;
        setKnob(dx, dy);
        if (dy < -R * 0.72 && !this._edge.jump) this._edge.jump = true;
      }
      e.preventDefault();
    };
    const onEnd = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier !== this.joy.id) continue;
        this.joy.active = false; this.joy.id = -1;
        this.joy.dx = 0; this.joy.dy = 0;
        joyEl.classList.remove('on');
        setKnob(0, 0);
      }
      e.preventDefault();
    };

    joyEl.addEventListener('touchstart', onStart, { passive: false });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd, { passive: false });
    window.addEventListener('touchcancel', onEnd, { passive: false });

    // buttons
    for (const btn of buttons) {
      const act = btn.dataset.act;
      const start = (e) => {
        if (this.onAny) this.onAny();
        btn.classList.add('pressed');
        if (act === 'block') this._held.block = true;
        else if (this._edge[act] !== undefined) this._edge[act] = true;
        e.preventDefault();
        e.stopPropagation();
      };
      const end = (e) => {
        btn.classList.remove('pressed');
        if (act === 'block') this._held.block = false;
        e.preventDefault();
      };
      btn.addEventListener('touchstart', start, { passive: false });
      btn.addEventListener('touchend', end, { passive: false });
      btn.addEventListener('touchcancel', end, { passive: false });
      // mouse fallback (desktop)
      btn.addEventListener('mousedown', start);
      btn.addEventListener('mouseup', end);
      btn.addEventListener('mouseleave', end);
    }
  }

  // called once per frame BEFORE fighter updates
  poll() {
    let move = 0;
    if (this.keys.left) move -= 1;
    if (this.keys.right) move += 1;
    if (this.joy.active) move = clamp(this.joy.dx / 52, -1, 1);
    this.state.move = move;
    this.state.jump = this._kbEdge.jump || this._edge.jump;
    this.state.punch = this._kbEdge.punch;
    this.state.kick = this._kbEdge.kick;
    this.state.special = this._kbEdge.special;
    this.state.block = !!(this.keys.block || this._held.block || this.joy.dy > 52 * 0.8);
    return this.state;
  }

  // called after fighters consumed edges
  lateClear() {
    this._edge.jump = this._edge.punch = this._edge.kick = this._edge.special = false;
    this._kbEdge.jump = this._kbEdge.punch = this._kbEdge.kick = this._kbEdge.special = false;
  }
}
