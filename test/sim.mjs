// Headless simulation test: runs full AI-vs-AI matches with the real game
// modules (no renderer / DOM needed) and asserts sane behavior.
import * as THREE from 'three';
import { Fighter } from '../js/fighter.js';
import { Referee } from '../js/referee.js';
import { AIController } from '../js/ai.js';
import { RESOLVED_CLIPS, CHARACTERS, MOVES, MAX_HP, SPECIAL_COST } from '../js/config.js';
import { RIG } from '../js/fighter.js';

let failures = 0;
const ok = (cond, msg) => {
  if (cond) console.log('  ✓ ' + msg);
  else { failures++; console.error('  ✗ FAIL: ' + msg); }
};
const finite = (v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

// ---------------------------------------------------------------- clip check
console.log('\n[1] Clip data integrity');
{
  let bad = [];
  for (const [name, clip] of Object.entries(RESOLVED_CLIPS)) {
    if (!(clip.dur > 0)) bad.push(name + ':dur');
    if (clip.keys.length < 2) bad.push(name + ':keys');
    for (const [t, pose] of clip.keys) {
      if (t < 0 || t > clip.dur + 1e-6) bad.push(`${name}:keyTime ${t}`);
      for (const k in pose) {
        const v = pose[k];
        if (typeof v === 'number') { if (!Number.isFinite(v)) bad.push(`${name}:${k}:NaN`); }
        else if (!Array.isArray(v) || v.length !== 3 || v.some((x) => !Number.isFinite(x))) bad.push(`${name}:${k}:badvec`);
      }
    }
  }
  ok(bad.length === 0, bad.length ? 'clip problems: ' + bad.slice(0, 5).join(', ') : `all ${Object.keys(RESOLVED_CLIPS).length} clips valid`);
}

// ------------------------------------------------------------- rig geometry
console.log('\n[2] Fighter rig ground contact (stance)');
{
  const scene = new THREE.Scene();
  const f = new Fighter(scene, 'nadeeka', {});
  // apply stance pose and measure foot bottoms
  f.samplePose(0.001); f.applyPose();
  f.group.updateWorldMatrix(true, true);
  const fl = f.parts.footMeshL.getWorldPosition(new THREE.Vector3());
  const fr = f.parts.footMeshR.getWorldPosition(new THREE.Vector3());
  const bottomL = fl.y - 0.044, bottomR = fr.y - 0.044;
  ok(Math.abs(bottomL) < 0.09 && Math.abs(bottomR) < 0.09, `stance feet near ground L=${bottomL.toFixed(3)} R=${bottomR.toFixed(3)}`);
  ok(fl.z > 0 && fr.z < 0.2, `stance has front/back foot split (L z=${fl.z.toFixed(2)}, R z=${fr.z.toFixed(2)})`);
}

// ----------------------------------------------------------- full match sim
console.log('\n[3] Full match simulation (AI vs AI, up to 3 rounds)');
{
  const scene = new THREE.Scene();
  const f1 = new Fighter(scene, 'nadeeka', { isPlayer: true });
  const f2 = new Fighter(scene, 'bhanuka', {});
  const ai1 = new AIController(f1, f2, 0.8);
  const ai2 = new AIController(f2, f1, 0.8);
  const ref = new Referee(scene);
  ref.reset();
  const ctx = { effects: { particles: { spawn() {} } }, midX: 0 };

  // round setup
  f1.resetForRound(-2.3, Math.PI / 2);
  f2.resetForRound(2.3, -Math.PI / 2);
  f1.playIntro(); f2.playIntro();
  ref.introSequence();

  const events = { ko: 0, hits: 0, contacts: 0, blocks: 0, specials: 0, counts: 0, raiseHand: false, introDone: false };
  const dt = 1 / 60;
  let t = 0;
  let fightTime = 0;
  const hurtSpheresSeen = new Set();

  ref.update(dt, ctx);
  // run until intro completes
  for (let i = 0; i < 60 * 8 && !events.raiseHand; i++) {
    t += dt;
    ref.update(dt, ctx);
    for (const ev of ref.events) if (ev.type === 'raiseHand') events.raiseHand = true;
    ref.events.length = 0;
  }
  ok(events.raiseHand, 'referee intro sequence reaches raiseHand');

  // fight until KO or 60s — use the real beginFight() transition, not a manual state poke
  f1.beginFight(); f2.beginFight();
  ok(f1.state !== 'intro' && f2.state !== 'intro', `fighters leave intro state on beginFight (${f1.state}, ${f2.state})`);
  let koHappened = false;
  for (let i = 0; i < 60 * 70 && !koHappened; i++) {
    t += dt; fightTime += dt;
    ai1.update(dt); ai2.update(dt);
    f1.update(dt, f2, ctx);
    f2.update(dt, f1, ctx);
    ctx.midX = (f1.pos.x + f2.pos.x) / 2;
    ref.update(dt, ctx);
    for (const ev of f1.events) {
      if (ev.type === 'contact') { events.contacts++; hurtSpheresSeen.add(ev.res); }
      if (ev.type === 'ko') { events.ko++; koHappened = true; }
      if (ev.type === 'specialStart') events.specials++;
    }
    for (const ev of f2.events) {
      if (ev.type === 'contact') { events.contacts++; hurtSpheresSeen.add(ev.res); }
      if (ev.type === 'ko') { events.ko++; koHappened = true; }
      if (ev.type === 'specialStart') events.specials++;
    }
    if (koHappened && ref.mode !== 'ko') ref.koSequence((f1.hp <= 0 ? f1 : f2).pos.x);
    f1.events.length = 0; f2.events.length = 0;
    for (const ev of ref.events) if (ev.type === 'count') events.counts++;
    ref.events.length = 0;
    if (!finite(f1.pos) || !finite(f2.pos) || !finite(ref.pos)) { ok(false, 'NaN position detected'); break; }
  }

  // let the referee finish the KO count
  for (let i = 0; i < 60 * 10 && events.counts < 3; i++) {
    t += dt;
    f1.intent.move = 0; f2.intent.move = 0;
    f1.update(dt, f2, ctx);
    f2.update(dt, f1, ctx);
    ctx.midX = (f1.pos.x + f2.pos.x) / 2;
    ref.update(dt, ctx);
    for (const ev of ref.events) if (ev.type === 'count') events.counts++;
    ref.events.length = 0;
  }

  ok(events.contacts > 5, `attacks landed (${events.contacts} contacts)`);
  ok(hurtSpheresSeen.has('hit'), 'clean hits registered');
  ok(events.ko >= 1, `KO happened within ${fightTime.toFixed(1)}s`);
  ok(events.counts >= 3, `referee counted (${events.counts})`);
  ok(finite(f1.pos) && finite(f2.pos), 'positions finite after match');
  const koFighter = f1.hp <= 0 ? f1 : f2.hp <= 0 ? f2 : null;
  ok(koFighter !== null, `a fighter is at 0 HP (f1=${f1.hp}, f2=${f2.hp})`);
  if (koFighter) ok(koFighter.state === 'ko' || koFighter.state === 'knockdown', `KO victim in ko/knockdown state (${koFighter.state})`);
  ok(f1.hp <= MAX_HP && f2.hp <= MAX_HP && f1.hp >= 0 && f2.hp >= 0, 'HP within bounds');
}

// ------------------------------------------- full best-of-3 match (multi-round)
console.log('\n[3b] Complete best-of-3 match (round resets, match winner)');
{
  const scene = new THREE.Scene();
  const f1 = new Fighter(scene, 'nadeeka', {});
  const f2 = new Fighter(scene, 'bhanuka', {});
  const ai1 = new AIController(f1, f2, 0.8);
  const ai2 = new AIController(f2, f1, 0.8);
  const ref = new Referee(scene);
  ref.reset();
  const ctx = { effects: { particles: { spawn() {} } }, midX: 0 };
  const dt = 1 / 60;
  const ROUND_TIME = 60, ROUNDS_TO_WIN = 2;
  const wins = [0, 0];
  let rounds = 0, kos = 0, timeUps = 0, matchWinner = -1;
  let totalSim = 0;

  const startRound = () => {
    rounds++;
    f1.resetForRound(-2.3, Math.PI / 2);
    f2.resetForRound(2.3, -Math.PI / 2);
    f1.playIntro(); f2.playIntro();
    ref.introSequence();
    // run intro
    for (let i = 0; i < 60 * 8 && ref.mode !== 'idle'; i++) {
      ref.update(dt, ctx); ref.events.length = 0;
    }
    f1.state = 'idle'; f2.state = 'idle';
    f1.play('idle'); f2.play('idle');
  };

  startRound();
  ok(f1.hp === MAX_HP && f2.hp === MAX_HP, 'round 1 starts at full HP');

  let guard = 0;
  while (matchWinner < 0 && guard++ < 10) {
    let fightTime = 0, ko = false;
    for (let i = 0; i < 60 * (ROUND_TIME + 12) && !ko && fightTime < ROUND_TIME; i++) {
      fightTime += dt; totalSim += dt;
      ai1.update(dt); ai2.update(dt);
      f1.update(dt, f2, ctx);
      f2.update(dt, f1, ctx);
      ctx.midX = (f1.pos.x + f2.pos.x) / 2;
      ref.update(dt, ctx);
      for (const ev of f1.events) if (ev.type === 'ko') ko = true;
      for (const ev of f2.events) if (ev.type === 'ko') ko = true;
      f1.events.length = 0; f2.events.length = 0; ref.events.length = 0;
    }
    let roundWinner;
    if (ko) {
      kos++;
      roundWinner = f1.hp <= 0 ? 1 : 0;
      ref.koSequence((roundWinner === 0 ? f1 : f2).pos.x);
      // play out the referee count
      for (let i = 0; i < 60 * 9; i++) {
        f1.update(dt, f2, ctx); f2.update(dt, f1, ctx);
        ref.update(dt, ctx); ref.events.length = 0;
      }
    } else {
      timeUps++;
      roundWinner = f1.hp >= f2.hp ? 0 : 1;
    }
    wins[roundWinner]++;
    if (wins[roundWinner] >= ROUNDS_TO_WIN) { matchWinner = roundWinner; break; }
    startRound();
    ok(f1.hp === MAX_HP && f2.hp === MAX_HP, `round ${rounds} resets HP to full`);
  }

  ok(matchWinner >= 0, `match completed with a winner (wins ${wins[0]}-${wins[1]}, rounds=${rounds}, KOs=${kos}, timeUps=${timeUps})`);
  ok(rounds >= 2 && rounds <= 3, `best-of-3 produced ${rounds} round(s)`);
  ok(totalSim > 30 && totalSim < 60 * 3 * 1.5, `match length sane (${totalSim.toFixed(1)}s of fight time)`);
}

// ------------------------------------------------------- movement & specials
console.log('\n[4] Movement, blocking, jump');
{
  const scene = new THREE.Scene();
  const f = new Fighter(scene, 'bhanuka', {});
  const opp = new Fighter(scene, 'nadeeka', {});
  opp.pos.set(2.3, 0, 0);
  f.resetForRound(-2.3, Math.PI / 2);
  const ctx = { effects: { particles: { spawn() {} } } };
  const dt = 1 / 60;

  const x0 = f.pos.x;
  f.intent.move = 1;
  for (let i = 0; i < 60; i++) f.update(dt, opp, ctx);
  ok(f.pos.x > x0 + 1.2, `walk forward moves (${x0.toFixed(2)} -> ${f.pos.x.toFixed(2)})`);
  ok(f.state === 'walk' || f.state === 'idle', `neutral state while walking (${f.state})`);

  // jump
  f.intent.move = 0; f.intent.jump = true;
  f.update(dt, opp, ctx);
  ok(f.state === 'air', 'jump enters air state');
  let airFrames = 0;
  for (let i = 0; i < 120 && f.state === 'air'; i++) { f.intent.jump = false; f.update(dt, opp, ctx); airFrames++; }
  ok(f.pos.y === 0 && f.state !== 'air', `lands back on ground after ${airFrames} frames`);

  // block reduces damage
  f.resetForRound(-1, Math.PI / 2);
  opp.resetForRound(0.2, -Math.PI / 2);
  f.intent.block = true;
  for (let i = 0; i < 30; i++) f.update(dt, opp, ctx);
  ok(f.state === 'block', `block state entered (${f.state})`);
  const hpBefore = f.hp;
  const mv = { ...MOVES.jab };
  const res = f.applyHit(opp, mv, 1);
  ok(res === 'blocked', `hit blocked (${res})`);
  ok(f.hp >= hpBefore - 2, `chip damage only (${hpBefore} -> ${f.hp})`);
  f.intent.block = false;
  for (let i = 0; i < 40; i++) f.update(dt, opp, ctx);
  const res2 = f.applyHit(opp, mv, 1);
  ok(res2 === 'hit', `unblocked hit lands (${res2})`);
  ok(f.hp < hpBefore, `full damage taken (${f.hp})`);

  // jump kick can hit a grounded opponent (via the real air-state update path)
  const atk = new Fighter(scene, 'bhanuka', {});
  atk.resetForRound(-0.9, Math.PI / 2); // facing +x, toward the defender at x=0
  f.resetForRound(0, -Math.PI / 2);
  atk.state = 'air';
  atk.pos.y = 1.2;
  atk.vy = 0;
  atk.grounded = false;
  atk.intent.kick = true;
  let jumpHit = false;
  for (let i = 0; i < 90 && !jumpHit; i++) {
    atk.intent.kick = i === 0;
    atk.intent.move = 0;
    atk.update(dt, f, ctx);
    if (atk.events.some(e => e.type === 'contact')) jumpHit = true;
    atk.events.length = 0;
    atk.group.updateMatrixWorld(true);
    f.group.updateMatrixWorld(true);
  }
  ok(jumpHit, `jump kick registers a hit via air-state (hitsDone=${atk.hitsDone}, y=${atk.pos.y.toFixed(2)})`);

  // special input is deterministic; random AI matches do not always reach 50 meter
  const specialFighter = new Fighter(scene, 'nadeeka', {});
  specialFighter.resetForRound(-1, Math.PI / 2);
  specialFighter.meter = SPECIAL_COST;
  specialFighter.intent.special = true;
  specialFighter.update(dt, opp, ctx);
  const specialStarted = specialFighter.state === 'special'
    && specialFighter.events.some((e) => e.type === 'specialStart')
    && specialFighter.meter === 0;
  ok(specialStarted, `special starts and spends meter (state=${specialFighter.state}, meter=${specialFighter.meter})`);
}

// ------------------------------------------------------------- face & refs
console.log('\n[5] Faces / referee API smoke test');
{
  const scene = new THREE.Scene();
  const f = new Fighter(scene, 'nadeeka', {});
  for (const expr of ['neutral', 'focus', 'attack', 'hurt', 'block', 'ko', 'dizzy', 'victory', 'defeat', 'tired']) {
    f.setFace(expr);
    f.parts.face.update(0.016);
  }
  ok(true, 'all expressions set without error');
  const ref = new Referee(scene);
  ref.reset();
  ref.introSequence();
  const ctx = { midX: 0 };
  for (let i = 0; i < 60 * 6; i++) ref.update(1 / 60, ctx);
  ok(ref.mode === 'idle', `referee returns to idle after intro (${ref.mode})`);
  ref.koSequence(0);
  for (let i = 0; i < 60 * 8; i++) ref.update(1 / 60, ctx);
  ok(ref.counts >= 3, `referee KO count reached 3 (${ref.counts})`);
}

console.log(`\n${failures === 0 ? 'ALL TESTS PASSED' : failures + ' FAILURE(S)'}\n`);
process.exit(failures === 0 ? 0 : 1);
