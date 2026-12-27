// Mobile input, tap and camera regressions. This runs with the same headless
// Three.js stub as the boot suite, but uses real input/UI event handlers.
import { register } from 'node:module';

register('./boot/loader.mjs', import.meta.url);
const { installDOM } = await import('./boot/dom.mjs');
const { document, window: domWindow } = installDOM();
await import('../js/main.js');
const { Input } = await import('../js/input.js');
const { bindTap } = await import('../js/ui.js');
const THREE = await import('three');

let failures = 0;
const ok = (condition, message) => {
  if (condition) console.log('  ✓ ' + message);
  else { failures++; console.error('  ✗ FAIL: ' + message); }
};

const game = domWindow.GAME;
ok(!!game, 'mobile camera harness booted the real game');
if (!game) process.exit(1);
game.clock = { getDelta: () => 1 / 60 };

function size(w, h) {
  domWindow.innerWidth = w;
  domWindow.innerHeight = h;
  game._resize();
}

function checkFightersVisible(label) {
  game._updateCamera(1 / 60);
  let visible = true;
  for (const fighter of [game.p1, game.p2]) {
    if (!fighter) { visible = false; continue; }
    fighter.group.updateMatrixWorld(true);
    const head = fighter.joints.head.getWorldPosition(new THREE.Vector3());
    head.y += 0.20;
    const foot = fighter.parts.footMeshL.getWorldPosition(new THREE.Vector3());
    for (const point of [head, foot]) {
      const p = point.project(game.camera);
      if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1 || p.z < -1 || p.z > 1) visible = false;
    }
  }
  ok(visible, `${label}: both fighters are inside the viewport`);
}

console.log('\n[A] Portrait and landscape camera framing');
size(390, 844);
game.toSelect();
for (let i = 0; i < 30; i++) game._loop();
ok(Math.abs(game.p1.yaw - 0.12) < 0.001 && Math.abs(game.p2.yaw + 0.12) < 0.001,
  'portrait select fighters remain face-on during idle animation');
checkFightersVisible('portrait select');
game.toVS('nadeeka');
for (let i = 0; i < 30; i++) game._loop();
ok(Math.abs(game.p1.yaw - 0.12) < 0.001 && Math.abs(game.p2.yaw + 0.12) < 0.001,
  'portrait versus fighters remain face-on during idle animation');
checkFightersVisible('portrait versus');
game.startRound();
checkFightersVisible('portrait intro');
game.state = 'fight';
game.p1.pos.set(-4.35, 0, 0);
game.p2.pos.set(4.35, 0, 0);
checkFightersVisible('portrait arena-edge dash (no camera lag)');

size(844, 390);
game.toSelect();
checkFightersVisible('landscape select');
game.toVS('nadeeka');
checkFightersVisible('landscape versus');
game.startRound();
checkFightersVisible('landscape intro');
game.state = 'fight';
game.p1.pos.set(-2.3, 0, 0);
game.p2.pos.set(2.3, 0, 0);
checkFightersVisible('landscape combat');
game.p1.pos.set(-4.35, 0, 0);
game.p2.pos.set(4.35, 0, 0);
checkFightersVisible('landscape arena-edge dash');

console.log('\n[B] Real menu controls');
game.toTitle();
document.getElementById('btn-start').click();
ok(game.state === 'select', 'TAP TO START button enters character select');
game.toVS('nadeeka');
document.getElementById('btn-continue').dispatchEvent({
  type: 'click', detail: 0, stopPropagation() {}, preventDefault() {},
});
ok(game.state === 'intro', 'TAP TO CONTINUE button starts the match');

// A small event target with optional bubbling, used to exercise the real
// handlers without requiring a browser or a synthetic DOM dependency.
class FakeTarget {
  constructor(parent = null) {
    this.parent = parent;
    this.listeners = new Map();
    this.style = {};
    this.dataset = {};
    this.classes = new Set();
    this.classList = {
      add: (...names) => names.forEach((name) => this.classes.add(name)),
      remove: (...names) => names.forEach((name) => this.classes.delete(name)),
      toggle: (name, force) => {
        const on = force === undefined ? !this.classes.has(name) : !!force;
        if (on) this.classes.add(name); else this.classes.delete(name);
        return on;
      },
      contains: (name) => this.classes.has(name),
    };
  }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  setPointerCapture() {}
  dispatchEvent(event) {
    if (!event.target) event.target = this;
    event.currentTarget = this;
    event.preventDefault = () => { event.defaultPrevented = true; };
    event.stopPropagation = () => { event.stopped = true; };
    for (const fn of [...(this.listeners.get(event.type) || [])]) fn(event);
    if (this.parent && !event.stopped && event.bubbles !== false) this.parent.dispatchEvent(event);
    return !event.defaultPrevented;
  }
}

function pointerEvent(type, id, x = 100, y = 100, extra = {}) {
  return { type, pointerId: id, pointerType: 'touch', button: 0, clientX: x, clientY: y, bubbles: true, ...extra };
}
function touchEvent(type, touches) {
  return { type, changedTouches: touches, bubbles: true };
}
function touch(id, x = 100, y = 100) {
  return { identifier: id, clientX: x, clientY: y };
}
function control(act) {
  const el = new FakeTarget();
  el.dataset.act = act;
  return el;
}
function inputHarness(pointer = true) {
  const win = new FakeTarget();
  win.PointerEvent = pointer ? function PointerEvent() {} : undefined;
  globalThis.window = win;
  const zone = new FakeTarget();
  const knob = new FakeTarget();
  const stick = new FakeTarget();
  const buttons = ['punch', 'kick', 'special', 'block'].map(control);
  const input = new Input();
  input.attachTouch(zone, knob, buttons, stick);
  return { win, zone, knob, stick, buttons, input };
}

console.log('\n[C] Pointer multi-touch input');
{
  const { win, zone, stick, buttons, input } = inputHarness(true);
  const punch = buttons.find((b) => b.dataset.act === 'punch');
  const block = buttons.find((b) => b.dataset.act === 'block');
  zone.dispatchEvent(pointerEvent('pointerdown', 1, 100, 100));
  win.dispatchEvent(pointerEvent('pointermove', 1, 140, 100));
  punch.dispatchEvent(pointerEvent('pointerdown', 2));
  block.dispatchEvent(pointerEvent('pointerdown', 3));
  let state = input.poll();
  ok(state.move > 0.7 && state.punch && state.block, 'joystick movement, punch and block work together');
  ok(stick.style.left === '100px' && stick.style.top === '100px' && !zone.style.left,
    'floating joystick is positioned on the visible joystick element');
  input.lateClear();
  state = input.poll();
  ok(!state.punch && state.block && input.joy.active, 'action edges clear without cancelling held input');
  win.dispatchEvent(pointerEvent('pointerup', 2));
  state = input.poll();
  ok(state.block && input.joy.active, 'releasing one finger preserves block and joystick touches');
  win.dispatchEvent(pointerEvent('pointerup', 3));
  state = input.poll();
  ok(!state.block, 'releasing the block finger releases block');
  win.dispatchEvent(pointerEvent('pointerup', 1));
  state = input.poll();
  ok(!input.joy.active && state.move === 0, 'releasing the joystick finger stops movement');

  input.reset();
  zone.dispatchEvent(pointerEvent('pointerdown', 4, 100, 100));
  win.dispatchEvent(pointerEvent('pointermove', 4, 100, 20));
  ok(input.poll().jump, 'upward joystick gesture queues jump');
  input.lateClear();
  win.dispatchEvent(pointerEvent('pointermove', 4, 100, 20));
  ok(!input.poll().jump, 'holding upward does not queue repeated jumps');
  win.dispatchEvent(pointerEvent('pointermove', 4, 100, 100));
  input.poll();
  win.dispatchEvent(pointerEvent('pointermove', 4, 100, 20));
  ok(input.poll().jump, 'a new upward gesture can jump again');
}
{
  const { buttons, input } = inputHarness(true);
  const punch = buttons.find((b) => b.dataset.act === 'punch');
  const block = buttons.find((b) => b.dataset.act === 'block');
  punch.dispatchEvent({ type: 'click', detail: 1, bubbles: true });
  ok(input.poll().punch, 'click-only punch fallback works');
  input.lateClear();
  block.dispatchEvent({ type: 'click', detail: 1, bubbles: true });
  ok(input.poll().block, 'click-only block fallback works');
}

console.log('\n[D] Touch Events fallback');
{
  const { win, zone, buttons, input } = inputHarness(false);
  const punch = buttons.find((b) => b.dataset.act === 'punch');
  const block = buttons.find((b) => b.dataset.act === 'block');
  zone.dispatchEvent(touchEvent('touchstart', [touch(7, 100, 100)]));
  punch.dispatchEvent(touchEvent('touchstart', [touch(8)]));
  block.dispatchEvent(touchEvent('touchstart', [touch(9)]));
  win.dispatchEvent(touchEvent('touchmove', [touch(7, 135, 100), touch(8), touch(9)]));
  let state = input.poll();
  ok(state.move > 0.6 && state.punch && state.block, 'fallback touch supports simultaneous movement and actions');
  win.dispatchEvent(touchEvent('touchend', [touch(8)]));
  state = input.poll();
  ok(input.joy.active && state.block, 'fallback button release does not end the joystick touch');
  win.dispatchEvent(touchEvent('touchend', [touch(7), touch(9)]));
  state = input.poll();
  ok(!input.joy.active && !state.block && state.move === 0, 'fallback releases all touched controls cleanly');
}

console.log('\n[E] Single-fire menu taps');
{
  const win = new FakeTarget();
  win.PointerEvent = function PointerEvent() {};
  globalThis.window = win;
  const parent = new FakeTarget();
  const child = new FakeTarget(parent);
  let childTaps = 0;
  let parentTaps = 0;
  bindTap(child, () => { childTaps++; });
  bindTap(parent, () => { parentTaps++; });
  const tap = (target) => {
    target.dispatchEvent(pointerEvent('pointerdown', 20));
    target.dispatchEvent(pointerEvent('pointerup', 20));
    target.dispatchEvent({ type: 'click', detail: 1, bubbles: true });
  };
  tap(child);
  ok(childTaps === 1 && parentTaps === 0, 'button tap does not also activate its parent screen');
  tap(child);
  ok(childTaps === 2 && parentTaps === 0, 'compatibility click does not duplicate a later tap');
  parent.dispatchEvent({ type: 'click', detail: 1, bubbles: true });
  ok(parentTaps === 0, 'retargeted compatibility click cannot activate the parent screen');
  parent.dispatchEvent({ type: 'click', detail: 0, bubbles: true });
  ok(parentTaps === 1, 'keyboard/programmatic click still activates a control');
}

console.log(`\n${failures === 0 ? 'MOBILE TESTS PASSED' : failures + ' FAILURE(S)'}\n`);
process.exit(failures === 0 ? 0 : 1);
