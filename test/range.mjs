import * as THREE from 'three';
import { Fighter } from '../js/fighter.js';
import { MOVES } from '../js/config.js';
const scene = new THREE.Scene();
const dt = 1/60;
const ctx = { effects: { particles: { spawn() {} } } };

// For each move, find the max distance at which it connects.
for (const key of ['jab','cross','punch2','kick','lowkick','special','spin','rush']) {
  const m = MOVES[key];
  if (!m || m.air) continue;
  let maxDist = 0;
  for (let d = 0.3; d <= 2.2; d += 0.1) {
    const atk = new Fighter(scene, 'bhanuka', {});
    const def = new Fighter(scene, 'nadeeka', {});
    atk.resetForRound(0, Math.PI/2);
    def.resetForRound(d, -Math.PI/2);
    atk.state='attack'; atk.move={...m}; atk.moveKey=key; atk.moveT=0; atk.hitDone=false; atk.hitsDone=0;
    atk.play(m.anim, 0.01, 1);
    let hit=false;
    for (let i=0;i<90 && !hit;i++){
      atk.update(dt, def, ctx);
      if (atk.events.some(e=>e.type==='contact')) hit=true;
      atk.events.length=0; def.events.length=0;
      atk.group.updateMatrixWorld(true); def.group.updateMatrixWorld(true);
    }
    if (hit) maxDist = d;
  }
  console.log(`${key.padEnd(9)} reach=${m.reach}  max connecting distance = ${maxDist.toFixed(2)}`);
}
