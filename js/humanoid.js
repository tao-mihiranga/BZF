// ---------------------------------------------------------------------------
// Detailed procedural humanoids for the fighters and referee.
// The skeleton is deliberately kept compatible with fighter.js: all clothing,
// hair, facial features and equipment are attached to the animated joints.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { createFace } from './face.js';
import { createSkinMaterial, createPBRMaterial, displaceGeometry } from './pbr.js';

export const RIG = {
  hipY: 0.95,
  shoulderX: 0.205,
  hipX: 0.095,
  upperArm: 0.26,
  forearm: 0.24,
  thigh: 0.41,
  shin: 0.36,
};

const TAU = Math.PI * 2;

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.rough ?? 0.62,
    metalness: opts.metal ?? 0.04,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 1,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    depthWrite: opts.depthWrite ?? true,
  });
}

function addMesh(parent, geometry, material, position = [0, 0, 0], scale = [1, 1, 1], rotation = [0, 0, 0]) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(position[0], position[1], position[2]);
  m.scale.set(scale[0], scale[1], scale[2]);
  m.rotation.set(rotation[0], rotation[1], rotation[2]);
  m.castShadow = !material.transparent;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function box(parent, w, h, d, material, position, rotation = [0, 0, 0]) {
  return addMesh(parent, new THREE.BoxGeometry(w, h, d), material, position, [1, 1, 1], rotation);
}

function sphere(parent, r, material, position, scale = [1, 1, 1], segments = 12) {
  return addMesh(parent, new THREE.SphereGeometry(r, segments, Math.max(8, segments - 2)), material, position, scale);
}

function cylinder(parent, rt, rb, h, material, position, segments = 14, rotation = [0, 0, 0]) {
  return addMesh(parent, new THREE.CylinderGeometry(rt, rb, h, segments), material, position, [1, 1, 1], rotation);
}

function lathe(parent, profile, material, position = [0, 0, 0], scale = [1, 1, 1], segments = 16) {
  const points = profile.map(([radius, y]) => new THREE.Vector2(Math.max(0.001, radius), y));
  const geometry = new THREE.LatheGeometry(points, segments);
  geometry.computeVertexNormals();
  return addMesh(parent, geometry, material, position, scale);
}

function torus(parent, r, tube, material, position, rotation = [Math.PI / 2, 0, 0], arc = TAU) {
  return addMesh(parent, new THREE.TorusGeometry(r, tube, 8, 20, arc), material, position, [1, 1, 1], rotation);
}

function limb(parent, r, len, material) {
  // A rounded, tapered lathe reads as muscle/cloth rather than a uniform
  // capsule. The joint remains at the origin and the far end stays at the
  // same distance as the old capsule, preserving the animation rig.
  const profile = [
    [0.001, -len / 2 - r],
    [r * 0.55, -len / 2 - r * 0.82],
    [r * 0.92, -len / 2 - r * 0.45],
    [r, -len / 2],
    [r * 0.88, -len * 0.18],
    [r * 0.78, len * 0.22],
    [r * 0.88, len / 2],
    [r * 0.92, len / 2 + r * 0.45],
    [r * 0.55, len / 2 + r * 0.82],
    [0.001, len / 2 + r],
  ];
  const geo = new THREE.LatheGeometry(profile.map(([radius, y]) => new THREE.Vector2(radius, y)), 12);
  geo.translate(0, -(len / 2 + r), 0);
  geo.computeVertexNormals();
  return addMesh(parent, geo, material);
}

function rodBetween(parent, a, b, radius, material) {
  const start = new THREE.Vector3(a[0], a[1], a[2]);
  const end = new THREE.Vector3(b[0], b[1], b[2]);
  const delta = end.clone().sub(start);
  const length = Math.max(0.001, delta.length());
  const m = addMesh(parent, new THREE.CylinderGeometry(radius, radius, length, 8), material);
  m.position.copy(start).add(end).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  return m;
}

function addHairCap(headG, hairMat, shape) {
  const capGeo = new THREE.SphereGeometry(0.121, 24, 16, 0, TAU, 0, Math.PI * 0.38);
  displaceGeometry(capGeo, 0.004, 24, 3);
  const cap = addMesh(
    headG,
    capGeo,
    hairMat,
    [0, 0.082, -0.012],
    [shape.x, shape.y, shape.z],
  );
  cap.castShadow = true;
  return cap;
}

function addHair(headG, def, hairMat, shape) {
  addHairCap(headG, hairMat, shape);
  // Back/side volume stays behind the curved face plane.
  const backGeo = new THREE.SphereGeometry(0.105, 16, 12);
  displaceGeometry(backGeo, 0.0035, 22, 7);
  addMesh(headG, backGeo, hairMat, [0, 0.09, -0.055], [shape.x, shape.y, shape.z * 0.75]);
  const style = def.hair || 'short';

  if (style === 'curly') {
    // Short curls at the sides, with a fuller, rounded mass on top.
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      const x = Math.sin(a) * 0.088;
      const z = Math.cos(a) * 0.074 - 0.025;
      const y = 0.155 + (i % 3) * 0.014;
      if (z > 0.025 && y < 0.185) continue; // keep the forehead readable
      const r = 0.022 + (i % 4) * 0.003;
      sphere(headG, r, hairMat, [x, y, z], [1, 0.85, 1], 10);
    }
    for (const s of [-1, 1]) {
      sphere(headG, 0.025, hairMat, [s * 0.103, 0.125, -0.025], [0.65, 1, 0.8], 10);
    }
  } else if (style === 'wavy') {
    // Thick waves combed back from the forehead.
    for (let i = 0; i < 8; i++) {
      const x = (i / 7 - 0.5) * 0.135;
      const wave = sphere(
        headG, 0.035, hairMat,
        [x, 0.176 - Math.abs(x) * 0.18, -0.025 - (i % 2) * 0.026],
        [0.72, 0.42, 1.35], 10,
      );
      wave.rotation.set(0.25, 0, (i - 3.5) * 0.07);
    }
    sphere(headG, 0.085, hairMat, [0, 0.105, -0.072], [1.05, 0.75, 0.65], 12);
  } else {
    // Ashan's short, side-combed hair.
    for (let i = 0; i < 5; i++) {
      const x = (i / 4 - 0.5) * 0.13;
      const lock = sphere(headG, 0.038, hairMat, [x, 0.172, -0.005], [0.95, 0.32, 1.15], 10);
      lock.rotation.z = (i - 2) * 0.09;
    }
  }
}

function addGlasses(headG, def, frameMat) {
  if (!def.glasses) return;
  const thick = def.glassesThick ? 0.008 : 0.005;
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0xc2dce8, transparent: true, opacity: 0.16,
    roughness: 0.08, metalness: 0.1, clearcoat: 1.0, clearcoatRoughness: 0.05,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const lensW = 0.060;
  const lensH = 0.036;
  for (const s of [-1, 1]) {
    const x = s * 0.047;
    const y = 0.112;
    const z = 0.119;
    const parts = [
      box(headG, lensW + thick, thick, 0.009, frameMat, [x, y + lensH / 2, z]),
      box(headG, lensW + thick, thick, 0.009, frameMat, [x, y - lensH / 2, z]),
      box(headG, thick, lensH, 0.009, frameMat, [x - lensW / 2, y, z]),
      box(headG, thick, lensH, 0.009, frameMat, [x + lensW / 2, y, z]),
    ];
    const lens = addMesh(headG, new THREE.PlaneGeometry(lensW - thick, lensH - thick), lensMat, [x, y, z + 0.001]);
    lens.renderOrder = 8;
    for (const p of parts) p.renderOrder = 8;
    rodBetween(headG, [s * 0.108, y, 0.105], [s * 0.112, y - 0.005, -0.025], thick * 0.55, frameMat);
  }
  box(headG, 0.026, thick, 0.009, frameMat, [0, 0.116, 0.121]);
}

function addHeadset(headG) {
  const black = mat(0x121317, { rough: 0.42, metal: 0.15 });
  // Wireless ear hook and a slim boom microphone on his right ear.
  torus(headG, 0.033, 0.004, black, [-0.111, 0.07, 0], [0, Math.PI / 2, 0], Math.PI * 1.55);
  rodBetween(headG, [-0.111, 0.052, 0.018], [-0.072, 0.025, 0.116], 0.004, black);
  sphere(headG, 0.010, black, [-0.072, 0.025, 0.121], [1, 0.75, 0.65], 10);
}

function addBeltAndPouches(hips, def, leather, metal, pants) {
  const isRef = def.id === 'ashan';
  const hip = def.body?.hip || 1;
  const beltMat = isRef ? pants : leather;
  // Match the elliptical pelvis cross-section (1.08 x 0.84) so the belt hugs the waist flush.
  const belt = torus(hips, 0.150 * hip, isRef ? 0.014 : 0.019, beltMat, [0, 0.055, 0]);
  belt.scale.set(1.08, 0.84, 1);
  if (isRef) return;

  box(hips, 0.045, 0.035, 0.018, metal, [0, 0.055, 0.128 * hip]);
  const pouchPositions = [
    [-0.105, -0.005, 0.114], [0.105, -0.005, 0.114], [0.162, 0.015, 0.012],
  ];
  for (const [x, y, z] of pouchPositions) {
    box(hips, 0.058, 0.072, 0.042, leather, [x * hip, y, z * hip]);
    box(hips, 0.061, 0.020, 0.045, leather, [x * hip, y + 0.028, z * hip + 0.002]);
    box(hips, 0.012, 0.018, 0.047, metal, [x * hip, y + 0.012, z * hip + 0.003]);
  }
}

function addOutfitDetails(chestG, spine, def, mats, chestR, waistR, bellyR) {
  const { top, topDark, leather, metal, navy } = mats;
  const isRef = def.id === 'ashan';
  const isNadeeka = def.id === 'nadeeka';
  const isBhanuka = def.id === 'bhanuka';
  // Match the chest lathe's elliptical Z scale (0.78) so outfit details sit flush against the torso.
  const frontZ = chestR * 0.78 + 0.008;

  if (isNadeeka) {
    // Loose blue button-up shirt, open collar, placket and chest pocket.
    box(chestG, 0.018, 0.29, 0.012, topDark, [0, 0.13, frontZ]);
    for (let i = 0; i < 4; i++) {
      sphere(chestG, 0.008, metal, [0, 0.035 + i * 0.065, frontZ + 0.009], [1, 1, 0.45], 8);
    }
    for (const s of [-1, 1]) {
      box(chestG, 0.072, 0.045, 0.018, topDark, [s * 0.047, 0.278, chestR * 0.82], [0, 0, s * 0.38]);
    }
    box(chestG, 0.066, 0.078, 0.012, topDark, [0.078, 0.155, frontZ]);
    box(chestG, 0.070, 0.022, 0.014, top, [0.078, 0.190, frontZ + 0.003]);
    const hemR = bellyR * 1.02;
    const hem = cylinder(spine, hemR, hemR * 1.03, 0.065, top, [0, -0.075, 0], 20);
    hem.scale.set(1.08, 1, 0.86);
    const hemRim = torus(spine, hemR, 0.008, topDark, [0, -0.105, 0]);
    hemRim.scale.set(1.08, 0.86, 1);
  } else if (isBhanuka) {
    // Fitted gray tee with a dark-brown tactical harness seated flush against the elliptical torso.
    const waistRim = torus(spine, waistR * 1.04, 0.009, topDark, [0, -0.075, 0]);
    waistRim.scale.set(1.08, 0.86, 1);
    const strapZ = chestR * 0.73;
    for (const s of [-1, 1]) {
      const x = s * chestR * 0.56;
      box(chestG, 0.035, 0.30, 0.016, leather, [x, 0.14, strapZ], [0, 0, s * 0.07]);
      box(chestG, 0.035, 0.30, 0.016, leather, [x, 0.14, -strapZ], [0, 0, s * -0.07]);
      box(chestG, 0.035, 0.022, strapZ * 2.02, leather, [x, 0.30, 0]);
      box(chestG, 0.044, 0.032, 0.020, metal, [x, 0.075, strapZ + 0.010]);
    }
    box(chestG, chestR * 1.18, 0.024, 0.016, leather, [0, 0.075, strapZ + 0.008]);
  } else if (isRef) {
    // White polo with navy collar/sleeve trim, chest crest and whistle lanyard.
    for (const s of [-1, 1]) {
      box(chestG, 0.075, 0.045, 0.018, navy, [s * 0.047, 0.278, chestR * 0.82], [0, 0, s * 0.38]);
    }
    box(chestG, 0.018, 0.16, 0.012, navy, [0, 0.18, frontZ]);
    for (let i = 0; i < 2; i++) sphere(chestG, 0.007, metal, [0, 0.15 + i * 0.065, frontZ + 0.009], [1, 1, 0.45], 8);
    // Small left-chest crest.
    cylinder(chestG, 0.026, 0.026, 0.008, navy, [0.078, 0.18, frontZ + 0.004], 8, [Math.PI / 2, 0, 0]);
    sphere(chestG, 0.009, metal, [0.078, 0.18, frontZ + 0.011], [1, 1, 0.35], 8);
    // Black lanyard and silver whistle.
    rodBetween(chestG, [-0.052, 0.275, 0.10], [-0.018, 0.105, frontZ + 0.012], 0.005, leather);
    rodBetween(chestG, [0.052, 0.275, 0.10], [0.018, 0.105, frontZ + 0.012], 0.005, leather);
    const whistle = box(chestG, 0.042, 0.025, 0.022, metal, [0, 0.095, frontZ + 0.018]);
    whistle.rotation.z = 0.12;
    torus(chestG, 0.010, 0.003, leather, [0.026, 0.095, frontZ + 0.018], [0, 0, 0]);
  }
}

function addArmDetails(sh, el, fist, def, side, mats, B) {
  const { skin, top, topDark, navy, wrap, glove, leather } = mats;
  const isRef = def.id === 'ashan';
  const isNadeeka = def.id === 'nadeeka';
  const isBhanuka = def.id === 'bhanuka';
  const upperR = 0.052 * B.bulk * (B.arm || 1);
  const foreR = 0.046 * B.bulk * (B.forearm || 1);

  // Short sleeves; Nadeeka's are rolled all the way to the elbows.
  const sleeveR = upperR * 1.12;
  const sleeveLen = isNadeeka ? 0.14 : 0.045;
  limb(sh, sleeveR, sleeveLen, top);
  const sleeveBottom = sleeveLen + sleeveR * 2;
  const cuffMat = isRef ? navy : (isNadeeka ? topDark : topDark);
  torus(sh, sleeveR, isNadeeka ? 0.012 : 0.008, cuffMat, [0, -sleeveBottom + 0.012, 0]);
  if (isNadeeka) torus(sh, sleeveR * 0.98, 0.009, topDark, [0, -sleeveBottom + 0.032, 0]);

  // Beige forearm/wrist wraps on both fighters.
  if (!isRef) {
    const wrapLen = isBhanuka ? 0.15 : 0.10;
    const wrapY = isBhanuka ? -0.15 : -0.18;
    cylinder(el, foreR * 1.08, foreR * 1.08, wrapLen, wrap, [0, wrapY, 0], 12);
    for (let i = 0; i < 3; i++) {
      torus(el, foreR * 1.10, 0.005, wrap, [0, wrapY - wrapLen / 2 + 0.018 + i * (wrapLen - 0.036) / 2, 0]);
    }
  }

  // Individual fingers and a thumb keep hands from reading as plain spheres.
  // Bhanuka keeps exposed fingers through his fingerless gloves; Nadeeka's
  // beige wraps sit over the palm while his fingers remain visible.
  const handScale = B.hand || 1;
  for (let i = 0; i < 4; i++) {
    sphere(
      fist, 0.010 * B.bulk * handScale, skin,
      [(i - 1.5) * 0.017 * handScale, -0.022, 0.047 * handScale],
      [0.72, 0.78, 1.25], 8,
    );
  }
  const thumbSide = side === 'L' ? 1 : -1;
  sphere(
    fist, 0.012 * B.bulk * handScale, skin,
    [thumbSide * 0.044 * B.bulk * handScale, -0.002, 0.025 * handScale],
    [0.80, 1.10, 1.20], 8,
  );
  if (isBhanuka) {
    torus(fist, 0.050 * B.bulk * handScale, 0.009, glove, [0, 0.025, 0]);
    box(fist, 0.065 * handScale, 0.018, 0.012, leather, [0, 0.012, 0.052 * handScale]);
  } else if (isNadeeka) {
    torus(fist, 0.052 * B.bulk * handScale, 0.006, wrap, [0, 0.018, 0]);
    torus(fist, 0.050 * B.bulk * handScale, 0.005, wrap, [0, -0.012, 0]);
    box(fist, 0.052 * handScale, 0.012, 0.010, wrap, [0, 0.005, 0.052 * handScale]);
  }
}

function addLegDetails(hip, knee, foot, def, side, mats, B, thighR, shinR) {
  const { pants, pantsDark, leather, pad, boot, sole, wrap, metal } = mats;
  const isRef = def.id === 'ashan';
  const isNadeeka = def.id === 'nadeeka';
  const isBhanuka = def.id === 'bhanuka';
  const s = side === 'L' ? 1 : -1;

  // Cargo pockets on both fighters' outer thighs.
  if (!isRef) {
    const pocketX = s * (thighR + 0.012);
    box(hip, 0.055, 0.11, 0.025, pantsDark, [pocketX, -0.16, 0.015], [0, 0, s * 0.08]);
    box(hip, 0.058, 0.025, 0.028, pantsDark, [pocketX, -0.105, 0.018], [0, 0, s * 0.08]);
  } else if (side === 'L') {
    // Small white track-pant emblem on Ashan's left thigh.
    box(hip, 0.035, 0.045, 0.008, mat(0xe8e8e2, { rough: 0.7 }), [thighR + 0.006, -0.16, 0.042]);
  }

  if (isNadeeka) {
    // Heavy dark-gray knee pads with subtle worn noise displacement and dark-brown shin wraps.
    const padGeo = new THREE.SphereGeometry(0.065 * B.bulk, 14, 12);
    displaceGeometry(padGeo, 0.0028, 30, 13);
    addMesh(knee, padGeo, pad, [0, -0.025, 0.055], [1, 0.75, 0.35]);
    torus(knee, 0.064 * B.bulk, 0.008, pad, [0, -0.02, 0]);
    cylinder(knee, shinR * 1.10, shinR * 1.10, 0.15, leather, [0, -0.20, 0], 12);
    for (let i = 0; i < 3; i++) torus(knee, shinR * 1.12, 0.005, leather, [0, -0.14 - i * 0.055, 0]);
  }
  if (isBhanuka) {
    // Boot shaft beneath the cargo pant leg.
    cylinder(knee, shinR * 1.08, shinR * 1.18, 0.16, boot, [0, -0.27, 0], 12);
    torus(knee, shinR * 1.15, 0.007, leather, [0, -0.20, 0]);
  }

  // Footwear and sole. footMesh remains the ground-contact reference used by
  // the fighter's foot-pinning system.
  const footMat = isRef ? mats.shoe : (isBhanuka ? boot : mats.skin);
  const footMesh = sphere(foot, 0.07, footMat, [0, -0.088, 0.038], [1, 0.62, 1.65], 12);
  box(foot, 0.135, 0.018, 0.20, isRef ? sole : leather, [0, -0.124, 0.045]);

  if (isBhanuka) {
    cylinder(foot, 0.065, 0.073, 0.11, boot, [0, -0.050, 0], 12);
    for (let i = 0; i < 3; i++) {
      box(foot, 0.072, 0.006, 0.009, wrap, [0, -0.065 - i * 0.022, 0.108]);
    }
  } else if (isNadeeka) {
    // Brown strapped sandals with visible toes.
    box(foot, 0.13, 0.012, 0.025, leather, [0, -0.072, 0.020]);
    box(foot, 0.13, 0.012, 0.025, leather, [0, -0.072, 0.075]);
    box(foot, 0.025, 0.012, 0.12, leather, [0, -0.072, 0.055]);
    for (let i = 0; i < 5; i++) {
      sphere(foot, 0.012 - i * 0.0007, mats.skin,
        [(i - 2) * 0.022, -0.105, 0.145 - Math.abs(i - 2) * 0.004],
        [1, 0.65, 1.20], 8);
    }
  } else if (isRef) {
    for (let i = 0; i < 3; i++) {
      box(foot, 0.072, 0.006, 0.009, metal, [0, -0.065 - i * 0.022, 0.108]);
    }
  }
  return footMesh;
}

function addHolster(hip, def, mats, B, thighR) {
  if (def.id === 'ashan') return;
  const { leather, metal } = mats;
  // Character right is -X in this rig.
  const x = -thighR - 0.035;
  box(hip, 0.065, 0.18, 0.055, leather, [x, -0.18, 0.015], [0, 0, -0.08]);
  box(hip, 0.070, 0.045, 0.060, leather, [x, -0.095, 0.015], [0, 0, -0.08]);
  box(hip, 0.012, 0.055, 0.060, metal, [x - 0.036, -0.18, 0.015], [0, 0, -0.08]);
  for (const y of [-0.11, -0.27]) torus(hip, thighR * 1.10, 0.008, leather, [0, y, 0]);
}

export function buildHumanoid(def, opts = {}) {
  const C = def.colors;
  const B = Object.assign({
    shoulder: 1, bulk: 1, hip: 1, height: 1,
    chest: 1, waist: 1, belly: 1, arm: 1, forearm: 1, leg: 1, hand: 1,
  }, def.body || {});
  const isRef = !!opts.referee || def.id === 'ashan';
  const g = {};
  const parts = {};

  const topType = def.id === 'nadeeka' ? 'oxford' : (def.id === 'ashan' ? 'pique' : 'jersey');
  const pantsType = def.id === 'ashan' ? 'jersey' : 'twill';
  const mats = {
    skin: createSkinMaterial(C.skin, { rough: 0.52 }),
    skinDark: createSkinMaterial(C.skinDark || C.skin, { rough: 0.56 }),
    hair: createPBRMaterial('hair', C.hair, { rough: 0.48, repeat: 2, normalScale: 0.6 }),
    top: createPBRMaterial(topType, C.top, { rough: 0.78, repeat: 2, normalScale: 0.45 }),
    topDark: createPBRMaterial(topType, C.topDark || C.top, { rough: 0.80, repeat: 2, normalScale: 0.45 }),
    pants: createPBRMaterial(pantsType, C.pants, { rough: 0.82, repeat: 2, normalScale: 0.55 }),
    pantsDark: createPBRMaterial(pantsType, C.pantsDark || C.pants, { rough: 0.84, repeat: 2, normalScale: 0.55 }),
    accent: mat(C.accent, { rough: 0.50 }),
    leather: createPBRMaterial('leather', C.leather || 0x3a281d, { rough: 0.62, repeat: 2, normalScale: 0.65 }),
    wrap: createPBRMaterial('wrap', C.wrap || 0xd8c49c, { rough: 0.86, repeat: 2, normalScale: 0.7 }),
    glove: createPBRMaterial('leather', C.gloves || 0x303238, { rough: 0.68, repeat: 2, normalScale: 0.55 }),
    metal: createPBRMaterial('metal', C.metal || 0x9a9a9a, { rough: 0.28, metal: 0.86, normalScale: 0.35 }),
    navy: createPBRMaterial('pique', C.navy || 0x17243c, { rough: 0.72, repeat: 2, normalScale: 0.4 }),
    pad: createPBRMaterial('leather', C.pads || 0x3f4445, { rough: 0.74, repeat: 2, normalScale: 0.6 }),
    boot: createPBRMaterial('leather', C.boots || C.leather || 0x6b4430, { rough: 0.62, repeat: 2, normalScale: 0.7 }),
    sole: createPBRMaterial('leather', C.sole || 0x25282d, { rough: 0.82, repeat: 2, normalScale: 0.5 }),
    shoe: createPBRMaterial('leather', C.shoes || 0x3f444b, { rough: 0.58, repeat: 2, normalScale: 0.45 }),
  };

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  // ---- pelvis, waist and torso
  const hips = new THREE.Group();
  hips.position.y = RIG.hipY;
  body.add(hips);
  g.hips = hips;

  const pelvis = lathe(hips, [
    [0.001, -0.15],
    [0.095 * B.hip, -0.15],
    [0.148 * B.hip, -0.09],
    [0.154 * B.hip, 0.02],
    [0.132 * B.hip, 0.11],
    [0.001, 0.14],
  ], mats.pants, [0, 0, 0], [1.08, 1, 0.84], 22);
  pelvis.castShadow = true;
  parts.pelvisMesh = pelvis;
  addBeltAndPouches(hips, def, mats.leather, mats.metal, mats.pants);

  const spine = new THREE.Group();
  spine.position.y = 0.08;
  hips.add(spine);
  g.spine = spine;

  const chestG = new THREE.Group();
  chestG.position.y = 0.14;
  spine.add(chestG);
  g.chest = chestG;

  const chestR = 0.158 * B.bulk * B.chest;
  const waistR = 0.135 * B.bulk * B.waist;
  const bellyR = 0.150 * B.bulk * B.belly;
  // Elliptical torso cross-section reads like a real human ribcage/back instead of a round barrel.
  const chest = lathe(chestG, [
    [0.001, -0.23],
    [bellyR * 0.80, -0.23],
    [bellyR, -0.14],
    [waistR * 0.94, -0.04],
    [chestR * 0.94, 0.07],
    [chestR * 1.08, 0.16],
    [chestR * 0.88, 0.23],
    [0.001, 0.25],
  ], mats.top, [0, 0.12, 0], [1.14, 1, 0.78], 24);
  parts.chestMesh = chest;
  parts.torsoMesh = chest;

  // Subtle pectoral shaping for muscular chest silhouette (stronger on Bhanuka).
  const pecScale = def.id === 'bhanuka' ? 1.12 : (def.id === 'nadeeka' ? 0.98 : 0.90);
  for (const s of [-1, 1]) {
    sphere(
      chestG, 0.072 * B.bulk * B.chest * pecScale, mats.top,
      [s * chestR * 0.44, 0.185, chestR * 0.56],
      [1.15, 0.78, 0.58], 14,
    );
    // Trapezius slope connecting neck base cleanly to shoulder line.
    sphere(
      chestG, 0.068 * B.bulk, mats.top,
      [s * chestR * 0.58, 0.255, -0.015],
      [1.22, 0.52, 0.76], 12,
    );
  }

  // A separate abdominal profile gives Nadeeka's fuller midsection a soft
  // transition into the waist instead of a straight cylinder.
  lathe(spine, [
    [0.001, -0.11],
    [bellyR * 0.82, -0.11],
    [bellyR, -0.02],
    [waistR * 0.98, 0.10],
    [0.001, 0.13],
  ], mats.top, [0, 0.02, 0], [1.08, 1, 0.86], 20);
  addOutfitDetails(chestG, spine, def, mats, chestR, waistR, bellyR);

  // ---- neck and head
  const neck = new THREE.Group();
  neck.position.y = 0.28;
  chestG.add(neck);
  g.neck = neck;
  cylinder(neck, 0.047 * B.bulk, 0.052 * B.bulk, 0.075, mats.skin, [0, 0.01, 0], 12);
  if (def.id === 'bhanuka') {
    // Small round mark/tattoo on the left side of the neck.
    sphere(neck, 0.010, mats.skinDark, [0.052, 0.015, 0.035], [0.35, 0.8, 0.35], 10);
  }

  const headG = new THREE.Group();
  headG.position.y = 0.055;
  neck.add(headG);
  g.head = headG;

  const shape = Object.assign({ x: 0.96, y: 1.02, z: 0.98 }, def.headShape || {});
  const head = sphere(headG, 0.115, mats.skin, [0, 0.075, 0], [shape.x, shape.y, shape.z], 24);
  parts.headMesh = head;

  const faceDef = def.faceDef || {};
  const sharpJaw = !!faceDef.sharpJaw;
  const roundFace = !!faceDef.roundFace;
  const jaw = sphere(
    headG, 0.095, mats.skin, [0, 0.035, 0.028],
    sharpJaw ? [0.82, 0.68, 0.88] : (roundFace ? [1.02, 0.82, 0.96] : [0.90, 0.78, 0.92]),
    18,
  );
  jaw.castShadow = true;
  if (sharpJaw) sphere(headG, 0.035, mats.skin, [0, -0.005, 0.085], [0.70, 0.42, 0.45], 12);

  // Cheekbones / prominent cheeks.
  for (const s of [-1, 1]) {
    sphere(
      headG, sharpJaw ? 0.025 : 0.030, mats.skin,
      [s * 0.066, sharpJaw ? 0.085 : 0.055, 0.078],
      sharpJaw ? [0.70, 0.45, 0.45] : [1.0, 0.80, 0.60], 10,
    );
    sphere(headG, 0.026, mats.skin, [s * 0.104, 0.07, 0], [0.75, 1, 0.65], 10);
    sphere(headG, 0.013, mats.skinDark, [s * 0.108, 0.07, 0.012], [0.45, 0.75, 0.35], 8);
  }

  // A sculpted 3D nose bridge & brow ridge give the face true depth in profile and 3/4 views.
  const bridge = box(headG, 0.015, 0.036, 0.018, mats.skin, [0, 0.088, 0.110], [0.16, 0, 0]);
  bridge.castShadow = true;
  sphere(headG, 0.017, mats.skin, [0, 0.072, 0.114], [0.70, 0.85, 0.72], 10);
  for (const s of [-1, 1]) sphere(headG, 0.004, mats.skinDark, [s * 0.009, 0.058, 0.122], [1, 0.6, 0.5], 8);

  // Brow ridge and 3D eyes (sclera + iris) positioned in recessed sockets.
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.25, metalness: 0.0 });
  const irisMat = new THREE.MeshStandardMaterial({ color: C.eye || 0x1c1410, roughness: 0.15, metalness: 0.08 });
  for (const s of [-1, 1]) {
    sphere(headG, 0.022, mats.skin, [s * 0.036, 0.126, 0.104], [1.35, 0.42, 0.55], 10);
    const eyeSclera = sphere(headG, 0.014, scleraMat, [s * 0.036, 0.108, 0.104], [1.05, 0.82, 0.75], 10);
    eyeSclera.castShadow = false;
    const eyeIris = sphere(headG, 0.007, irisMat, [s * 0.036, 0.108, 0.113], [1, 1, 0.5], 8);
    eyeIris.castShadow = false;
  }

  // Beard volume and moustache; the canvas face supplies the fine detail.
  if (faceDef.beard) {
    const beardMat = mats.hair.clone();
    beardMat.transparent = true;
    beardMat.opacity = 0.88;
    beardMat.depthWrite = false;
    const beard = addMesh(
      headG,
      new THREE.SphereGeometry(0.120, 20, 10, 0, TAU, Math.PI * 0.52, Math.PI * 0.34),
      beardMat,
      [0, 0.035, 0.012],
      [shape.x * 1.01, shape.y, shape.z * 1.01],
    );
    beard.renderOrder = 4;
    // Sideburns connect the beard volume to the hair instead of leaving a
    // floating dark patch around the chin.
    for (const s of [-1, 1]) {
      sphere(headG, 0.017, mats.hair, [s * 0.103, 0.052, 0.025], [0.48, 1.25, 0.55], 8);
    }
  }
  if (faceDef.mustache) {
    for (const s of [-1, 1]) {
      const mo = sphere(headG, faceDef.sharpJaw ? 0.014 : 0.018, mats.hair, [s * 0.022, 0.047, 0.113], [1.1, 0.35, 0.35], 10);
      mo.rotation.z = s * 0.20;
    }
  }

  addHair(headG, def, mats.hair, shape);

  // ---- curved expression texture
  const mergedFaceDef = {
    ...def,
    ...faceDef,
    colors: { ...C, ...(faceDef.colors || {}) },
  };
  const face = createFace(mergedFaceDef);
  const faceGeo = new THREE.CylinderGeometry(0.118, 0.118, 0.21, 20, 1, true, -0.68, 1.36);
  const faceMat = new THREE.MeshBasicMaterial({
    map: face.texture, transparent: true, side: THREE.FrontSide,
    depthWrite: false, alphaTest: 0.01,
  });
  const faceMesh = addMesh(headG, faceGeo, faceMat, [0, 0.072, 0], [shape.x, shape.y, shape.z]);
  faceMesh.renderOrder = 5;
  parts.face = face;
  parts.faceMesh = faceMesh;

  const frameMat = mat(faceDef.glassesColor || 0x17191d, { rough: 0.35, metal: 0.20 });
  addGlasses(headG, faceDef, frameMat);
  if (isRef) addHeadset(headG);

  // ---- arms
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'R' : 'L'; // character right = -X
    const sh = new THREE.Group();
    sh.position.set(s * RIG.shoulderX * B.shoulder, 0.20, 0);
    chestG.add(sh);
    g['sh' + side] = sh;

    const upperR = 0.052 * B.bulk * B.arm;
    // Rounded deltoid cap connects the shoulder smoothly into the chest/trap silhouette.
    sphere(sh, upperR * 1.24, mats.top, [0, -0.01, 0], [1.06, 1.0, 0.96], 14);
    limb(sh, upperR, 0.16, mats.skin);
    // Subtle bicep/tricep contour.
    sphere(sh, upperR * 0.96, mats.skin, [0, -0.115, 0.012], [0.92, 1.38, 0.94], 12);

    const el = new THREE.Group();
    el.position.y = -RIG.upperArm;
    sh.add(el);
    g['elb' + side] = el;
    const foreR = 0.046 * B.bulk * B.forearm;
    // Smooth elbow joint cap prevents gaps when the arm bends tightly.
    sphere(el, foreR * 0.98, mats.skin, [0, 0, 0], [1, 0.96, 0.96], 12);
    limb(el, foreR, 0.14, mats.skin);
    sphere(el, foreR * 0.96, mats.skin, [0, -0.085, 0.008], [0.92, 1.28, 0.92], 12);

    const fist = new THREE.Group();
    fist.position.y = -RIG.forearm;
    el.add(fist);
    g['fist' + side] = fist;
    const fistMat = def.id === 'bhanuka' ? mats.glove : mats.skin;
    const fistMesh = sphere(fist, 0.052 * B.bulk * B.hand, fistMat, [0, 0, 0], [1, 0.90, 1.05], 12);
    fistMesh.castShadow = true;
    parts['fistMesh' + side] = fistMesh;
    addArmDetails(sh, el, fist, def, side, mats, B);
  }

  // ---- legs and equipment
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'R' : 'L';
    const hip = new THREE.Group();
    hip.position.set(s * RIG.hipX * B.hip, -0.02, 0);
    hips.add(hip);
    g['hip' + side] = hip;

    const thighR = 0.078 * B.bulk * B.leg;
    // Quad/glute hip cap blends the thigh into the pelvis.
    sphere(hip, thighR * 1.04, mats.pants, [0, -0.02, 0], [1.0, 0.92, 1.02], 14);
    limb(hip, thighR, 0.25, mats.pants);

    const knee = new THREE.Group();
    knee.position.y = -RIG.thigh;
    hip.add(knee);
    g['knee' + side] = knee;
    const shinR = 0.056 * B.bulk * B.leg;
    // Smooth knee joint cap prevents gaps on deep stances and high kicks.
    sphere(knee, shinR * 1.04, mats.pants, [0, 0, 0.005], [1, 0.95, 0.98], 12);
    limb(knee, shinR, 0.24, mats.pants);
    // Calf muscle fullness behind the shin.
    sphere(knee, shinR * 0.96, mats.pants, [0, -0.14, -0.014], [0.92, 1.35, 0.96], 12);

    const ank = new THREE.Group();
    ank.position.y = -RIG.shin;
    knee.add(ank);
    g['ank' + side] = ank;
    const foot = new THREE.Group();
    ank.add(foot);
    g['foot' + side] = foot;

    const footMesh = addLegDetails(hip, knee, foot, def, side, mats, B, thighR, shinR);
    parts['footMesh' + side] = footMesh;
    if (side === 'R') addHolster(hip, def, mats, B, thighR);
  }

  group.scale.setScalar(B.height || 1);
  group.traverse((o) => {
    if (o.isMesh && !o.material.transparent) o.castShadow = true;
  });

  return { group, body, joints: g, parts, face };
}
