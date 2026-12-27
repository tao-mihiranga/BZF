// ---------------------------------------------------------------------------
// Input: unifies keyboard, pointer and touch (virtual joystick & buttons).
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
  ArrowDown: 'block', KeyS: 'block', KeyI: 'block', Space: 'block',
  KeyJ: 'punch', KeyZ: 'punch',
  KeyK: 'kick', KeyX: 'kick',
  KeyL: 'special', KeyC: 'special',
};

const EDGE_ACTIONS = new Set(['jump', 'punch', 'kick', 'special']);

function prevent(e) {
  if (e && e.cancelable !== false && e.preventDefault) e.preventDefault();
}
function stop(e) {
  if (e && e.stopPropagation) e.stopPropagation();
}

export class Input {
  constructor() {
    this.state = { move: 0, jump: false, block: false, punch: false, kick: false, special: false };
    this.keys = {};
    this.joy = { active: false, id: -1, ox: 0, oy: 0, dx: 0, dy: 0 };
    this.onAny = null; // callback for "press anything"
    this._held = { block: false };
    this._edge = { jump: false, punch: false, kick: false, special: false };
    this._kbEdge = { jump: false, punch: false, kick: false, special: false };
    this._buttonPointers = new Map();
    this._actionButtons = [];
    this._resetTouch = null;
    this._joyJumpHeld = false;
  }

  attachKeyboard() {
    window.addEventListener('keydown', (e) => {
      const a = KEYMAP[e.code];
      if (a) {
        if (this.onAny) this.onAny();
        if (!e.repeat) {
          if (EDGE_ACTIONS.has(a)) this._kbEdge[a] = true;
          this.keys[a] = true;
        }
        prevent(e);
      }
    });
    window.addEventListener('keyup', (e) => {
      const a = KEYMAP[e.code];
      if (a) { this.keys[a] = false; prevent(e); }
    });
    window.addEventListener('blur', () => this.reset());
  }

  attachTouch(joyZone, knob, buttons = [], joystick = null) {
    if (!joyZone || !knob) return;
    const R = 52;
    const stick = joystick || (typeof document !== 'undefined' && document.getElementById('joystick')) || knob.parentElement;
    const supportsPointer = typeof window !== 'undefined' && typeof window.PointerEvent === 'function';
    this._actionButtons = buttons;

    const setKnob = (dx, dy) => {
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    };
    const showStick = (x, y) => {
      if (!stick) return;
      stick.style.left = `${x}px`;
      stick.style.top = `${y}px`;
      stick.classList.add('on');
    };
    const begin = (id, x, y) => {
      if (this.joy.active) return false;
      this.joy.active = true;
      this.joy.id = id;
      this.joy.ox = x; this.joy.oy = y;
      this.joy.dx = 0; this.joy.dy = 0;
      this._joyJumpHeld = false;
      showStick(x, y);
      setKnob(0, 0);
      if (this.onAny) this.onAny();
      return true;
    };
    const move = (id, x, y) => {
      if (!this.joy.active || id !== this.joy.id) return false;
      let dx = x - this.joy.ox;
      let dy = y - this.joy.oy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx = dx / d * R; dy = dy / d * R; }
      this.joy.dx = dx; this.joy.dy = dy;
      setKnob(dx, dy);
      // Jump once per upward gesture. Without this latch, holding the stick
      // up would queue another jump on every animation frame.
      const up = dy < -R * 0.72;
      if (up && !this._joyJumpHeld) this._edge.jump = true;
      this._joyJumpHeld = up;
      return true;
    };
    const end = (id) => {
      if (id !== this.joy.id) return false;
      this.joy.active = false; this.joy.id = -1;
      this.joy.dx = 0; this.joy.dy = 0;
      this._joyJumpHeld = false;
      if (stick) stick.classList.remove('on');
      setKnob(0, 0);
      return true;
    };
    this._resetTouch = () => {
      this.joy.active = false; this.joy.id = -1;
      this.joy.dx = 0; this.joy.dy = 0;
      this._joyJumpHeld = false;
      if (stick) stick.classList.remove('on');
      setKnob(0, 0);
    };

    if (supportsPointer) {
      joyZone.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        const started = begin(e.pointerId, e.clientX, e.clientY);
        if (started && joyZone.setPointerCapture) {
          try { joyZone.setPointerCapture(e.pointerId); } catch { /* optional in test DOMs */ }
        }
        // The whole joystick zone is a game surface, not a scroll area.
        prevent(e); stop(e);
      });
      window.addEventListener('pointermove', (e) => {
        if (move(e.pointerId, e.clientX, e.clientY)) prevent(e);
      }, { passive: false });
      const endPointer = (e) => {
        if (end(e.pointerId)) { prevent(e); stop(e); }
      };
      window.addEventListener('pointerup', endPointer);
      window.addEventListener('pointercancel', endPointer);
    } else {
      // Touch Events fallback for older mobile browsers and test harnesses.
      joyZone.addEventListener('touchstart', (e) => {
        const t = e.changedTouches && e.changedTouches[0];
        if (!t) return;
        begin(t.identifier, t.clientX, t.clientY);
        prevent(e); stop(e);
      }, { passive: false });
      window.addEventListener('touchmove', (e) => {
        let moved = false;
        for (const t of e.changedTouches || []) {
          if (move(t.identifier, t.clientX, t.clientY)) moved = true;
        }
        if (moved) prevent(e);
      }, { passive: false });
      const endTouch = (e) => {
        let ended = false;
        for (const t of e.changedTouches || []) {
          if (end(t.identifier)) ended = true;
        }
        if (ended) { prevent(e); stop(e); }
      };
      window.addEventListener('touchend', endTouch, { passive: false });
      window.addEventListener('touchcancel', endTouch, { passive: false });
    }

    // Keep a set of pointer IDs per button. This makes simultaneous punches,
    // kicks and blocks independent, and prevents one finger releasing another.
    const lastButtonInput = new Map();
    const syncBlock = () => {
      let held = false;
      for (const [btn, ids] of this._buttonPointers) {
        if (btn.dataset.act === 'block' && ids.size) held = true;
      }
      this._held.block = held;
    };
    const startButton = (btn, id, e) => {
      if (e && e.pointerType === 'mouse' && e.button !== undefined && e.button !== 0) return false;
      let ids = this._buttonPointers.get(btn);
      if (!ids) { ids = new Set(); this._buttonPointers.set(btn, ids); }
      if (ids.has(id)) return false;
      ids.add(id);
      lastButtonInput.set(btn, Date.now());
      btn.classList.add('pressed');
      if (this.onAny) this.onAny();
      const act = btn.dataset.act;
      if (act === 'block') syncBlock();
      else if (EDGE_ACTIONS.has(act)) this._edge[act] = true;
      prevent(e); stop(e);
      return true;
    };
    const finishButton = (btn, id, e) => {
      const ids = this._buttonPointers.get(btn);
      if (!ids || !ids.has(id)) return false;
      ids.delete(id);
      lastButtonInput.set(btn, Date.now());
      if (!ids.size) {
        this._buttonPointers.delete(btn);
        btn.classList.remove('pressed');
      }
      if (btn.dataset.act === 'block') syncBlock();
      if (e) { prevent(e); stop(e); }
      return true;
    };

    let lastTouchAt = -Infinity;
    for (const btn of buttons) {
      const act = btn.dataset.act;
      if (supportsPointer) {
        const idFor = (e) => `pointer:${e.pointerId}`;
        btn.addEventListener('pointerdown', (e) => startButton(btn, idFor(e), e));
        btn.addEventListener('pointerup', (e) => finishButton(btn, idFor(e), e));
        btn.addEventListener('pointercancel', (e) => finishButton(btn, idFor(e), e));
        btn.addEventListener('pointerleave', (e) => {
          // A pressed circular button shrinks slightly; do not let that visual
          // change release a touch hold under the user's finger.
          if (e.pointerType === 'mouse') finishButton(btn, idFor(e), e);
        });
      } else {
        btn.addEventListener('touchstart', (e) => {
          lastTouchAt = Date.now();
          for (const t of e.changedTouches || []) startButton(btn, `touch:${t.identifier}`, e);
        }, { passive: false });
        btn.addEventListener('touchend', (e) => {
          for (const t of e.changedTouches || []) finishButton(btn, `touch:${t.identifier}`, e);
        }, { passive: false });
        btn.addEventListener('touchcancel', (e) => {
          for (const t of e.changedTouches || []) finishButton(btn, `touch:${t.identifier}`, e);
        }, { passive: false });
        btn.addEventListener('mousedown', (e) => {
          // Some older phones emit compatibility mouse events after touchstart.
          if (Date.now() - lastTouchAt < 500) return;
          startButton(btn, 'mouse', e);
        });
        btn.addEventListener('mouseup', (e) => finishButton(btn, 'mouse', e));
        btn.addEventListener('mouseleave', (e) => finishButton(btn, 'mouse', e));
      }

      // Assistive technology, keyboard activation, and older browsers can
      // produce a click without a pointer/touch sequence. Suppress only the
      // compatibility click belonging to an input sequence we already handled.
      btn.addEventListener('click', (e) => {
        const recent = Date.now() - (lastButtonInput.get(btn) ?? -Infinity) < 500;
        if (recent) { prevent(e); stop(e); return; }
        lastButtonInput.set(btn, Date.now());
        if (act === 'block') {
          this._held.block = !this._held.block;
          btn.classList.toggle('pressed', this._held.block);
        } else if (EDGE_ACTIONS.has(act)) {
          this._edge[act] = true;
        }
        if (this.onAny) this.onAny();
        prevent(e); stop(e);
      });
    }

    // A release outside a button still has to end its hold. These window
    // listeners are idempotent because the button listener runs first.
    if (supportsPointer) {
      const finishOutside = (e) => {
        const id = `pointer:${e.pointerId}`;
        for (const btn of buttons) finishButton(btn, id, e);
      };
      window.addEventListener('pointerup', finishOutside);
      window.addEventListener('pointercancel', finishOutside);
    } else {
      const finishOutsideTouch = (e) => {
        for (const btn of buttons) {
          for (const t of e.changedTouches || []) finishButton(btn, `touch:${t.identifier}`, e);
        }
      };
      window.addEventListener('touchend', finishOutsideTouch, { passive: false });
      window.addEventListener('touchcancel', finishOutsideTouch, { passive: false });
      window.addEventListener('mouseup', (e) => {
        for (const btn of buttons) finishButton(btn, 'mouse', e);
      });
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
    this.state.punch = this._kbEdge.punch || this._edge.punch;
    this.state.kick = this._kbEdge.kick || this._edge.kick;
    this.state.special = this._kbEdge.special || this._edge.special;
    this.state.block = !!(this.keys.block || this._held.block || (this.joy.active && this.joy.dy > 52 * 0.8));
    return this.state;
  }

  // called after fighters consumed edges
  lateClear() {
    this._edge.jump = this._edge.punch = this._edge.kick = this._edge.special = false;
    this._kbEdge.jump = this._kbEdge.punch = this._kbEdge.kick = this._kbEdge.special = false;
  }

  reset() {
    this.keys = {};
    this._held.block = false;
    this.lateClear();
    this._buttonPointers.clear();
    for (const btn of this._actionButtons) btn.classList.remove('pressed');
    if (this._resetTouch) this._resetTouch();
    this.state.move = 0;
    this.state.jump = this.state.punch = this.state.kick = this.state.special = false;
    this.state.block = false;
  }
}
