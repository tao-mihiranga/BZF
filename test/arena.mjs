// Headless arena + effects smoke test with minimal DOM stubs.
// Catches three.js API misuse and runtime errors without a browser.

// ---- universal permissive proxy for canvas 2d contexts ------------------------
const anyFn = new Proxy(function () {}, {
  get: (t, p) => {
    if (p === Symbol.toPrimitive) return () => 0;
    return anyFn;
  },
  apply: () => anyFn,
  set: () => true,
});

function makeCanvas() {
  return { width: 0, height: 0, style: {}, getContext: () => anyFn, addEventListener() {} };
}
function makeEl() {
  return {
    style: { setProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener() {}, appendChild() {}, querySelectorAll: () => [],
    dataset: {}, set innerHTML(v) {}, get innerHTML() { return ''; },
    set textContent(v) {}, get textContent() { return ''; },
    offsetWidth: 0,
  };
}

globalThis.document = {
  createElement: (tag) => (tag === 'canvas' ? makeCanvas() : makeEl()),
  getElementById: () => null,
  addEventListener() {},
  hidden: false,
};
globalThis.window = {
  innerWidth: 800, innerHeight: 400, devicePixelRatio: 1,
  addEventListener() {}, AudioContext: undefined,
};

let failures = 0;
const ok = (cond, msg) => {
  if (cond) console.log('  ✓ ' + msg);
  else { failures++; console.error('  ✗ FAIL: ' + msg); }
};

const { Arena } = await import('../js/arena.js');
const { ParticleSystem, RingPool, TimeManager, Shake } = await import('../js/effects.js');
const THREE = await import('three');

console.log('\n[A] Arena construction + 5s simulation');
{
  const scene = new THREE.Scene();
  const arena = new Arena(scene);
  ok(scene.children.length > 20, `arena populated (${scene.children.length} top-level objects)`);
  let threw = null;
  try {
    for (let i = 0; i < 300; i++) arena.update(1 / 60);
  } catch (e) { threw = e; }
  ok(!threw, 'arena.update 300 frames without error' + (threw ? ': ' + threw.message : ''));
  arena.setCheer(1);
  for (let i = 0; i < 120; i++) arena.update(1 / 60);
  ok(true, 'arena cheer + banner wave update OK');
}

console.log('\n[B] Particles / rings / time / shake');
{
  const scene = new THREE.Scene();
  const ps = new ParticleSystem(scene, 200);
  ps.spawn({ pos: new THREE.Vector3(0, 1, 0), count: 50, colors: [0xffcc66], speed: 3 });
  for (let i = 0; i < 120; i++) ps.update(1 / 60);
  const arr = ps.points.geometry.attributes.position.array;
  ok([...arr].every(Number.isFinite), 'particle positions finite after 2s');
  const rp = new RingPool(scene, 3);
  rp.spawn(new THREE.Vector3(0, 0, 0), 0xffcc88, 2.5, 0.5);
  for (let i = 0; i < 60; i++) rp.update(1 / 60);
  ok(true, 'ring pool update OK');
  const tm = new TimeManager();
  tm.hitstop(0.05);
  const d0 = tm.update(1 / 60);
  ok(d0 === 0, 'hitstop freezes time');
  for (let i = 0; i < 5; i++) tm.update(1 / 60); // let freeze expire
  tm.slowmo(0.25, 0.5);
  let slowed = false;
  for (let i = 0; i < 30; i++) {
    const d = tm.update(1 / 60);
    if (d > 0 && d < 1 / 60 * 0.95) { slowed = true; break; }
  }
  ok(slowed, 'slow-mo scales time down');
  const sh = new Shake();
  sh.add(0.8);
  sh.update(1 / 60);
  ok(Number.isFinite(sh.x) && Number.isFinite(sh.y), 'shake offsets finite');
}

console.log(`\n${failures === 0 ? 'ARENA TESTS PASSED' : failures + ' FAILURE(S)'}\n`);
process.exit(failures === 0 ? 0 : 1);
