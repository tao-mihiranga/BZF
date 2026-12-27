// Character-specific geometry and appearance checks.
import { installDOM } from './boot/dom.mjs';

installDOM();
const THREE = await import('three');
const { buildHumanoid } = await import('../js/humanoid.js');
const { CHARACTERS } = await import('../js/config.js');
const { Referee } = await import('../js/referee.js');

let failures = 0;
const ok = (condition, message) => {
  if (condition) console.log('  ✓ ' + message);
  else { failures++; console.error('  ✗ FAIL: ' + message); }
};

function measure(rig) {
  rig.group.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(rig.group);
  let meshes = 0;
  rig.group.traverse((o) => { if (o.isMesh) meshes++; });
  return {
    height: bounds.max.y - bounds.min.y,
    finite: [bounds.min.x, bounds.min.y, bounds.min.z, bounds.max.x, bounds.max.y, bounds.max.z].every(Number.isFinite),
    meshes,
  };
}

console.log('\n[A] Fighter proportions and rigs');
const measured = {};
for (const id of ['bhanuka', 'nadeeka']) {
  const def = CHARACTERS[id];
  const rig = buildHumanoid(def);
  measured[id] = measure(rig);
  ok(measured[id].finite, `${id} has finite geometry bounds`);
  ok(measured[id].meshes >= 70, `${id} includes detailed outfit/gear meshes (${measured[id].meshes})`);
  for (const joint of ['hips', 'chest', 'head', 'shL', 'shR', 'hipL', 'hipR', 'footL', 'footR']) {
    ok(!!rig.joints[joint], `${id} retains ${joint} animation joint`);
  }
  ok(!!rig.parts.footMeshL && !!rig.parts.footMeshR && !!rig.parts.face, `${id} retains foot-contact and face parts`);
  ok(rig.parts.torsoMesh?.geometry.type === 'LatheGeometry' && rig.parts.pelvisMesh?.geometry.type === 'LatheGeometry',
    `${id} uses shaped lathed torso/pelvis geometry instead of plain capsules`);
  ok(!!rig.parts.fistMeshL && !!rig.parts.fistMeshR, `${id} retains detailed hand meshes`);
}
ok(measured.bhanuka.height > measured.nadeeka.height * 1.15, 'Bhanuka is visibly taller than Nadeeka');
ok(CHARACTERS.bhanuka.hair === 'wavy' && CHARACTERS.bhanuka.faceDef.sharpJaw
  && CHARACTERS.bhanuka.faceDef.stubble && CHARACTERS.bhanuka.faceDef.serious,
  'Bhanuka uses swept-back hair, a chiseled jaw, stubble, and a serious expression');
ok(CHARACTERS.nadeeka.hair === 'curly' && CHARACTERS.nadeeka.faceDef.roundFace
  && CHARACTERS.nadeeka.faceDef.glasses && CHARACTERS.nadeeka.faceDef.beard,
  'Nadeeka uses curly hair, a round face, rectangular glasses, and a full beard');
ok(CHARACTERS.bhanuka.colors.top === 0x777a7c && CHARACTERS.bhanuka.colors.pants === 0xd8d0b8,
  'Bhanuka has the gray tee and beige cargo-pant palette');
ok(CHARACTERS.nadeeka.colors.top === 0x8fb9d9 && CHARACTERS.nadeeka.colors.pants === 0x4b5148,
  'Nadeeka has the blue shirt and dark olive cargo-pant palette');
ok(CHARACTERS.nadeeka.body.belly > CHARACTERS.nadeeka.body.waist
  && CHARACTERS.nadeeka.body.forearm > 1 && CHARACTERS.nadeeka.body.height < 1,
  'Nadeeka retains a stocky build with a fuller midsection and thick forearms');

console.log('\n[B] Ashan proportions and referee details');
{
  const scene = new THREE.Scene();
  const referee = new Referee(scene);
  const info = measure(referee);
  ok(info.finite && info.meshes >= 60, `Ashan has finite detailed geometry (${info.meshes} meshes)`);
  ok(info.height > measured.nadeeka.height && info.height < measured.bhanuka.height,
    'Ashan is between Nadeeka and Bhanuka in height');
  ok(referee.parts.face && referee.parts.footMeshL && referee.parts.footMeshR,
    'Ashan retains face and foot-contact parts');
  ok(referee.def.faceDef.glasses && referee.def.faceDef.beard && referee.def.faceDef.openSmile
    && referee.def.colors.top === 0xf2f0e8 && referee.def.colors.navy === 0x17243c,
    'Ashan retains glasses, beard, smile, white polo, and navy trim');
  ok(referee.rig.parts.torsoMesh?.geometry.type === 'LatheGeometry'
    && referee.rig.parts.fistMeshL && referee.rig.parts.fistMeshR,
    'Ashan uses the refined body and hand geometry');
}

console.log(`\n${failures === 0 ? 'CHARACTER TESTS PASSED' : failures + ' FAILURE(S)'}\n`);
process.exit(failures === 0 ? 0 : 1);
