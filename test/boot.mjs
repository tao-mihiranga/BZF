// Headless boot test: constructs the REAL Game class (js/main.js) with a stubbed
// WebGLRenderer and permissive DOM, then drives a complete match through the
// real state machine: title -> select -> vs -> intro -> fight -> KO -> rounds
// -> match end. Catches wiring bugs that module-level sims cannot see.
import { register } from 'node:module';

register('./boot/loader.mjs', import.meta.url);
const { installDOM } = await import('./boot/dom.mjs');
const { document, window } = installDOM();

let failures = 0;
const ok = (cond, msg) => {
  if (cond) console.log('  ✓ ' + msg);
  else { failures++; console.error('  ✗ FAIL: ' + msg); }
};

let game = null;
try {
  await import('../js/main.js'); // auto-boots because readyState !== 'loading'
  game = window.GAME;
} catch (err) {
  console.error('boot import failed:', err);
}

ok(!!game, 'Game constructed and window.GAME set');
if (!game) {
  console.log(`\n${failures} FAILURE(S)`);
  process.exit(1);
}

// deterministic fixed timestep instead of the real clock
game.clock = { getDelta: () => 1 / 60 };
const frame = (n = 1) => {
  for (let i = 0; i < n; i++) game._loop();
};

console.log('\n[A] Boot & title');
ok(game.state === 'title', `starts on title screen (${game.state})`);
frame(30);
ok(game.state === 'title', 'title screen stable over 30 frames');

console.log('\n[B] Character select -> VS -> match');
try {
  game.toSelect();
  ok(game.state === 'select', `toSelect works (${game.state})`);
  frame(30);
  ok(!!game.p1 && !!game.p2, 'showcase fighters built');
  game.toVS('nadeeka');
  ok(game.state === 'vs', `toVS works (${game.state})`);
  ok(game.p1Char === 'nadeeka' && game.p2Char === 'bhanuka', `roster set (${game.p1Char} vs ${game.p2Char})`);
  frame(30);
  game.startMatch();
  ok(game.state === 'intro', `match starts in intro (${game.state})`);
} catch (err) {
  ok(false, 'select/VS/match flow threw: ' + err.message);
  console.error(err);
}

console.log('\n[C] Referee intro -> FIGHT (real beginFight wiring)');
let sawFight = false;
try {
  for (let i = 0; i < 60 * 10 && !sawFight; i++) {
    frame();
    if (game.state === 'fight') sawFight = true;
  }
} catch (err) {
  ok(false, 'intro frames threw: ' + err.message);
  console.error(err);
}
ok(sawFight, `referee raiseHand started the fight (state=${game.state})`);
ok(game.p1.state !== 'intro' && game.p2.state !== 'intro', `fighters left intro pose (${game.p1.state}, ${game.p2.state})`);

console.log('\n[D] Full round: AI beats idle player -> KO -> next round');
let koSeen = false, roundAdvanced = false;
const startRound = game.round;
try {
  for (let i = 0; i < 60 * 100; i++) {
    frame();
    if (game.state === 'roundEnd' || game.state === 'matchEnd') koSeen = true;
    if (game.round > startRound || game.state === 'matchEnd') { roundAdvanced = true; break; }
    if (game.state === 'matchEnd') break;
  }
} catch (err) {
  ok(false, 'fight frames threw: ' + err.message);
  console.error(err);
}
ok(koSeen, `KO / round end reached (state=${game.state}, p1 hp=${game.p1.hp}, p2 hp=${game.p2.hp})`);
ok(roundAdvanced || game.state === 'matchEnd', `round progressed (round ${startRound} -> ${game.round}, state=${game.state})`);

console.log('\n[E] Play out the match to a winner');
let matchEnded = false;
try {
  for (let i = 0; i < 60 * 60 * 6 && !matchEnded; i++) {
    frame();
    if (game.state === 'matchEnd') matchEnded = true;
  }
  frame(60 * 5); // let the end screen timer elapse
} catch (err) {
  ok(false, 'match-end frames threw: ' + err.message);
  console.error(err);
}
ok(matchEnded, `match ended with a winner (state=${game.state}, wins=${game.wins})`);
ok(game.wins[0] >= 2 || game.wins[1] >= 2, `someone reached 2 round wins (${game.wins})`);
const endVisible = document.getElementById('screen-end').classList.contains('visible');
ok(endVisible, 'end screen shown after match');

console.log('\n[F] Pause / resume / mute / rematch');
try {
  game.startMatch();
  for (let i = 0; i < 60 * 10; i++) frame();
  game.pause();
  ok(game.paused === true, 'pause works');
  const hpBefore = game.p1.hp;
  frame(30);
  ok(game.p1.hp === hpBefore, 'game frozen while paused');
  game.resume();
  ok(game.paused === false, 'resume works');
  game.toggleMute();
  ok(game.muted === true, 'mute toggles');
  game.toggleMute();
  ok(game.muted === false, 'mute toggles back');
  game.toTitle();
  ok(game.state === 'title', 'return to title works');
} catch (err) {
  ok(false, 'pause/mute flow threw: ' + err.message);
  console.error(err);
}

console.log('\n[G] Player input path (move / punch / kick / block / jump / special)');
try {
  game.startMatch();
  for (let i = 0; i < 60 * 10 && game.state !== 'fight'; i++) frame();
  ok(game.state === 'fight', `fight started for input test (${game.state})`);

  const inp = game.input;
  const p1 = game.p1, p2 = game.p2;
  // stand close so strikes connect
  p1.pos.x = p2.pos.x - 0.8;
  p1.yaw = Math.PI / 2;

  let minHp = p2.hp;
  for (let i = 0; i < 60 * 12; i++) {
    if (i % 15 === 0) inp._kbEdge.punch = true;
    if (i % 45 === 0) inp._kbEdge.kick = true;
    frame();
    minHp = Math.min(minHp, p2.hp);
  }
  ok(minHp < 100, `player punches/kicks damaged the AI (p2 hp ${p2.hp}, min ${minHp})`);

  // from here on, freeze the AI so state checks are deterministic
  game.ai.update = () => {};
  p2.intent.move = 0; p2.intent.punch = false; p2.intent.kick = false;
  p2.intent.special = false; p2.intent.jump = false; p2.intent.block = false;
  p2.pos.x = 4;
  const waitIdle = () => {
    for (let i = 0; i < 60 * 10; i++) {
      frame();
      if (p1.state === 'idle' || p1.state === 'walk') return true;
    }
    return false;
  };

  // block
  ok(waitIdle(), `player recoverable before block test (${p1.state})`);
  inp.keys.block = true;
  let sawBlock = false;
  for (let i = 0; i < 180 && !sawBlock; i++) { frame(); if (p1.state === 'block') sawBlock = true; }
  inp.keys.block = false;
  ok(sawBlock, `block button enters block state (${p1.state})`);

  // jump
  waitIdle();
  inp._kbEdge.jump = true;
  let sawAir = false;
  for (let i = 0; i < 10 && !sawAir; i++) { frame(); if (p1.state === 'air') sawAir = true; }
  ok(sawAir, `jump button enters air state (${p1.state})`);
  for (let i = 0; i < 120 && p1.state === 'air'; i++) frame();

  // special (needs meter)
  waitIdle();
  p1.meter = 100;
  inp._kbEdge.special = true;
  let sawSpecial = false;
  for (let i = 0; i < 10 && !sawSpecial; i++) { frame(); if (p1.state === 'special') sawSpecial = true; }
  ok(sawSpecial, `special button enters special state (${p1.state}, meter=${p1.meter.toFixed(0)})`);
} catch (err) {
  ok(false, 'player input flow threw: ' + err.message);
  console.error(err);
}

console.log(`\n${failures === 0 ? 'BOOT TESTS PASSED' : failures + ' FAILURE(S)'}\n`);
process.exit(failures === 0 ? 0 : 1);
