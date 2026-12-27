// ---------------------------------------------------------------------------
// Game configuration: characters, combat data, animation clips
// ---------------------------------------------------------------------------

export const STAGE = { minX: -4.35, maxX: 4.35 };
export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;

export const CHARACTERS = {
  nadeeka: {
    id: 'nadeeka',
    name: 'NADEEKA',
    style: 'ANGAMPORA',
    tagline: 'The Tempest of Kandy',
    desc: "Heir to Sri Lanka's ancient warrior art. Blistering roundhouse kicks, spinning cyclone strikes and unbreakable spirit.",
    colors: {
      skin: 0xc98a5e, skinDark: 0xa86b42, hair: 0x17110d,
      top: 0x8fb9d9, topDark: 0x6f9fc5, wrap: 0xd8c49c, accent: 0x6f9fc5,
      gloves: 0xc98a5e, pants: 0x4b5148, pantsDark: 0x393f39,
      leather: 0x4a3022, boots: 0x6b4430, sole: 0x2b211b,
      pads: 0x3f4445, metal: 0x8c8c88, navy: 0x263449,
      eye: 0x2b1a12, feature: 0x6e3524,
    },
    hair: 'curly',
    headShape: { x: 1.08, y: 0.96, z: 1.02 },
    faceDef: {
      roundFace: true, glasses: true, glassesThick: true,
      beard: true, mustache: true, friendly: true, trimmedBeard: true,
      browWidth: 5, browColor: '#17110d', facialHairColor: '#17110d',
    },
    body: {
      shoulder: 1.10, bulk: 1.18, hip: 1.15, height: 0.90,
      chest: 1.08, waist: 1.18, belly: 1.25,
      arm: 1.12, forearm: 1.18, leg: 1.08, hand: 1.08,
    },
    stats: { power: 3, speed: 5, range: 4 },
    specialType: 'spin',
    specialName: 'GINI ELLE',
    specialSub: 'Flame Cyclone Kick',
    walkSpeed: 2.55,
    icon: '🥋',
  },
  bhanuka: {
    id: 'bhanuka',
    name: 'BHANUKA',
    style: 'KARATE · GOJU-RYU',
    tagline: 'The Iron Drum of Galle',
    desc: 'A disciplined storm of fists. Relentless dragon-rush combos, granite jaw and fight-ending hooks.',
    colors: {
      skin: 0xc58b62, skinDark: 0x9f6848, hair: 0x11100f,
      top: 0x777a7c, topDark: 0x5e6265, wrap: 0xd8c49c, accent: 0xd8c49c,
      gloves: 0x303238, pants: 0xd8d0b8, pantsDark: 0xb9b09a,
      leather: 0x3a281d, boots: 0x6b4430, sole: 0x241c17,
      pads: 0x3f4445, metal: 0x8c8c88, navy: 0x263449,
      eye: 0x1c1410, feature: 0x6e3524,
    },
    hair: 'wavy',
    headShape: { x: 0.92, y: 1.06, z: 0.98 },
    faceDef: {
      sharpJaw: true, serious: true, mustache: true, stubble: true, deepSet: true,
      browWidth: 7, browColor: '#11100f', facialHairColor: '#11100f',
    },
    body: {
      shoulder: 1.22, bulk: 0.90, hip: 0.90, height: 1.08,
      chest: 1.10, waist: 0.82, belly: 0.78,
      arm: 0.95, forearm: 0.92, leg: 1.04, hand: 0.96,
    },
    stats: { power: 5, speed: 3, range: 3 },
    specialType: 'rush',
    specialName: 'MAKARA RUSH',
    specialSub: 'Dragon Fist Barrage',
    walkSpeed: 2.25,
    icon: '🐉',
  },
};

// ---------------------------------------------------------------------------
// Moves. Times in seconds. `joint` is the hurt/hit anchor on the body.
// ---------------------------------------------------------------------------
export const MOVES = {
  jab: {
    anim: 'jab', joint: 'fistL', startup: 0.10, active: 0.12, recover: 0.16,
    dmg: 5, reach: 0.22, stun: 0.30, kb: 1.5, hitstop: 0.05, shake: 0.10,
    meter: 7, sfx: 'punch', heavy: false,
  },
  cross: {
    anim: 'cross', joint: 'fistR', startup: 0.14, active: 0.12, recover: 0.22,
    dmg: 7, reach: 0.22, stun: 0.34, kb: 2.1, hitstop: 0.06, shake: 0.14,
    meter: 9, sfx: 'punch', heavy: false,
  },
  lowkick: {
    anim: 'lowkick', joint: 'footL', startup: 0.16, active: 0.12, recover: 0.26,
    dmg: 7, reach: 0.24, stun: 0.32, kb: 1.7, hitstop: 0.06, shake: 0.12,
    meter: 9, sfx: 'kick', heavy: false,
  },
  kick: {
    anim: 'kick', joint: 'footR', startup: 0.20, active: 0.14, recover: 0.30,
    dmg: 11, reach: 0.26, stun: 0.44, kb: 3.4, hitstop: 0.08, shake: 0.26,
    meter: 13, sfx: 'kick', heavy: true,
  },
  jumpkick: {
    anim: 'jumpkick', joint: 'footR', startup: 0.06, active: 0.34, recover: 0.18,
    dmg: 10, reach: 0.26, stun: 0.40, kb: 3.0, hitstop: 0.08, shake: 0.22,
    meter: 12, sfx: 'kick', heavy: true, air: true,
  },
  // Specials (cost SPECIAL_COST meter)
  spin: {
    anim: 'spin', joint: 'footR', startup: 0.24, active: 0.46, recover: 0.30,
    dmg: 9, reach: 0.46, stun: 0.50, kb: 3.2, hitstop: 0.07, shake: 0.28,
    meter: 0, sfx: 'special', heavy: true, multi: 2,
  },
  rush: {
    anim: 'rush', joint: 'fistR', startup: 0.16, active: 0.50, recover: 0.28,
    dmg: 5, reach: 0.30, stun: 0.28, kb: 1.1, hitstop: 0.05, shake: 0.16,
    meter: 0, sfx: 'special', heavy: false, multi: 3,
    finisher: { dmg: 9, kb: 4.2, stun: 0.6, hitstop: 0.09, shake: 0.3, heavy: true },
  },
};

// ---------------------------------------------------------------------------
// Pose / clip system.
//   A pose is a partial dictionary of joint targets. Missing keys fall back
//   to the clip's base pose. Keys:
//     ho  -> hips offset [x,y,z]        hr -> hips rotation
//     sp  -> spine rotation             ch -> chest rotation
//     hd  -> head rotation
//     shL/shR  -> shoulder L/R          elbL/elbR -> elbow L/R
//     hipL/hipR -> thigh L/R            kneeL/kneeR -> knee L/R
//     ankL/ankR -> ankle L/R
//     bp  -> whole-body pitch (knockdowns)   by -> body height   bz -> body z
// ---------------------------------------------------------------------------

export const STANCE = {
  ho: [0, -0.06, 0], hr: [0, 0, 0], sp: [0.08, 0, 0], ch: [0.06, 0, 0], hd: [0, 0, 0],
  shL: [-0.62, 0, 0.28], elbL: [-1.25, 0, 0],
  shR: [-0.45, 0, -0.22], elbR: [-1.35, 0, 0],
  hipL: [-0.42, 0, 0.05], kneeL: [0.72, 0, 0], ankL: [-0.3, 0, 0],
  hipR: [0.2, 0, -0.05], kneeR: [0.2, 0, 0], ankR: [0.25, 0, 0],
  bp: 0, by: 0, bz: 0,
};

export const REF_STANCE = {
  ho: [0, -0.02, 0], hr: [0, 0, 0], sp: [0.03, 0, 0], ch: [0.02, 0, 0], hd: [0, 0, 0],
  shL: [-0.12, 0, 0.14], elbL: [-0.30, 0, 0],
  shR: [-0.12, 0, -0.14], elbR: [-0.30, 0, 0],
  hipL: [-0.06, 0, 0.04], kneeL: [0.10, 0, 0], ankL: [-0.04, 0, 0],
  hipR: [0.06, 0, -0.04], kneeR: [0.10, 0, 0], ankR: [-0.04, 0, 0],
  bp: 0, by: 0, bz: 0,
};

// dur = seconds; keys = [time, partialPose]
export const CLIPS = {
  // -------------------------------------------------------------- fighters
  idle: {
    dur: 2.6, loop: true, base: STANCE, keys: [
      [0.00, { ho: [0, -0.048, 0], sp: [0.085, 0, 0], ch: [0.065, 0, 0], shL: [-0.66, 0, 0.28], shR: [-0.49, 0, -0.22], elbL: [-1.3, 0, 0], elbR: [-1.4, 0, 0], hd: [0.01, 0, 0] }],
      [0.65, { ho: [0, -0.040, 0], sp: [0.10, 0, 0], ch: [0.08, 0, 0], shL: [-0.60, 0, 0.27], shR: [-0.43, 0, -0.21], elbL: [-1.22, 0, 0], elbR: [-1.32, 0, 0], hd: [0.05, 0.06, 0] }],
      [1.30, { ho: [0, -0.048, 0], sp: [0.08, 0, 0], ch: [0.06, 0, 0], shL: [-0.66, 0, 0.28], shR: [-0.49, 0, -0.22], elbL: [-1.3, 0, 0], elbR: [-1.4, 0, 0], hd: [0.0, -0.05, 0] }],
      [1.95, { ho: [0, -0.042, 0], sp: [0.095, 0, 0], ch: [0.07, 0, 0], shL: [-0.62, 0, 0.28], shR: [-0.45, 0, -0.22], elbL: [-1.26, 0, 0], elbR: [-1.36, 0, 0], hd: [0.04, 0, 0] }],
      [2.60, { ho: [0, -0.048, 0], sp: [0.085, 0, 0], ch: [0.065, 0, 0], shL: [-0.66, 0, 0.28], shR: [-0.49, 0, -0.22], elbL: [-1.3, 0, 0], elbR: [-1.4, 0, 0], hd: [0.01, 0, 0] }],
    ],
  },
  walk: {
    dur: 0.55, loop: true, base: STANCE, keys: [
      [0.00, { hipL: [-0.58, 0, 0.05], kneeL: [0.78, 0, 0], ankL: [-0.28, 0, 0], hipR: [0.42, 0, -0.05], kneeR: [0.22, 0, 0], ankR: [0.12, 0, 0], ho: [0, -0.055, 0], sp: [0.1, 0, 0] }],
      [0.14, { hipL: [-0.14, 0, 0.05], kneeL: [0.22, 0, 0], ankL: [-0.05, 0, 0], hipR: [0.04, 0, -0.05], kneeR: [0.55, 0, 0], ankR: [0.18, 0, 0], ho: [0, -0.04, 0] }],
      [0.275, { hipL: [0.42, 0, 0.05], kneeL: [0.22, 0, 0], ankL: [0.12, 0, 0], hipR: [-0.58, 0, -0.05], kneeR: [0.78, 0, 0], ankR: [-0.28, 0, 0], ho: [0, -0.055, 0], sp: [0.1, 0, 0] }],
      [0.41, { hipL: [0.04, 0, 0.05], kneeL: [0.55, 0, 0], ankL: [0.18, 0, 0], hipR: [-0.14, 0, -0.05], kneeR: [0.22, 0, 0], ankR: [-0.05, 0, 0], ho: [0, -0.04, 0] }],
      [0.55, { hipL: [-0.58, 0, 0.05], kneeL: [0.78, 0, 0], ankL: [-0.28, 0, 0], hipR: [0.42, 0, -0.05], kneeR: [0.22, 0, 0], ankR: [0.12, 0, 0], ho: [0, -0.055, 0], sp: [0.1, 0, 0] }],
    ],
  },
  jab: {
    dur: 0.40, loop: false, base: STANCE, keys: [
      [0.00, {}],
      [0.09, { shL: [-0.72, 0, 0.32], elbL: [-1.35, 0, 0], ch: [0.06, -0.1, 0] }],
      [0.16, { shL: [-1.52, 0, 0.02], elbL: [-0.05, 0, 0], ch: [0.07, -0.42, 0], sp: [0.1, -0.1, 0], hd: [0, 0.18, 0], ho: [0, -0.05, 0.035] }],
      [0.30, { shL: [-1.45, 0, 0.06], elbL: [-0.14, 0, 0], ch: [0.06, -0.38, 0], hd: [0, 0.15, 0] }],
      [0.40, {}],
    ],
  },
  cross: {
    dur: 0.50, loop: false, base: STANCE, keys: [
      [0.00, {}],
      [0.12, { ch: [0.06, 0.22, 0], shR: [-0.3, 0, -0.32], elbR: [-1.55, 0, 0], hd: [0, -0.1, 0] }],
      [0.21, { shR: [-1.5, 0, -0.06], elbR: [-0.05, 0, 0], ch: [0.07, 0.5, 0], sp: [0.1, 0.12, 0], hd: [0, -0.15, 0], ho: [0, -0.055, 0.075], hipL: [-0.52, 0, 0.05], kneeL: [0.62, 0, 0], hipR: [0.3, 0, -0.05], kneeR: [0.5, 0, 0] }],
      [0.36, { shR: [-1.42, 0, -0.1], elbR: [-0.16, 0, 0], ch: [0.06, 0.42, 0], ho: [0, -0.05, 0.05] }],
      [0.50, {}],
    ],
  },
  lowkick: {
    dur: 0.52, loop: false, base: STANCE, keys: [
      [0.00, {}],
      [0.12, { ho: [0, -0.13, 0], hipL: [-0.35, 0, 0.04], kneeL: [1.15, 0, 0], ch: [0.12, 0.3, 0] }],
      [0.21, { hipL: [-1.28, 0, 0.06], kneeL: [0.08, 0, 0], ankL: [-0.22, 0, 0], ch: [0.14, 0.55, 0], sp: [0.06, 0.2, 0], ho: [0, -0.2, 0.02], shL: [-0.4, 0, 0.55], shR: [-0.75, 0, -0.45], elbL: [-0.8, 0, 0], elbR: [-1.1, 0, 0], hipR: [0.35, 0, -0.05], kneeR: [0.3, 0, 0] }],
      [0.36, { hipL: [-1.15, 0, 0.05], kneeL: [0.18, 0, 0], ch: [0.12, 0.45, 0], ho: [0, -0.18, 0.02] }],
      [0.52, {}],
    ],
  },
  kick: {
    dur: 0.62, loop: false, base: STANCE, keys: [
      [0.00, {}],
      [0.14, { hipR: [0.1, 0, -0.1], kneeR: [0.7, 0, 0], ho: [0, -0.06, 0] }],
      [0.22, { hipR: [-1.18, 0, -0.2], kneeR: [2.0, 0, 0], ankR: [0.6, 0, 0], ch: [-0.12, 0.28, 0], sp: [0.04, 0.1, 0], shL: [-0.95, 0, 0.62], shR: [0.35, 0, -0.72], elbL: [-0.9, 0, 0], elbR: [-0.6, 0, 0], ho: [0, -0.085, 0], kneeL: [0.42, 0, 0], hipL: [-0.35, 0, 0.05] }],
      [0.33, { hipR: [-1.32, 0, 0.1], kneeR: [0.12, 0, 0], ankR: [-0.25, 0, 0], ch: [-0.2, -0.3, 0], sp: [0.05, -0.05, 0], shL: [-0.3, 0, 0.85], shR: [0.55, 0, -1.0], elbL: [-0.7, 0, 0], elbR: [-0.4, 0, 0], ho: [0, -0.07, 0.02], kneeL: [0.35, 0, 0], hipL: [-0.3, 0, 0.05] }],
      [0.47, { hipR: [-1.2, 0, 0.08], kneeR: [0.25, 0, 0], ch: [-0.16, -0.2, 0], shL: [-0.4, 0, 0.7], shR: [0.4, 0, -0.85], ho: [0, -0.075, 0.02] }],
      [0.62, {}],
    ],
  },
  jumpkick: {
    dur: 0.58, loop: false, base: STANCE, keys: [
      [0.00, { hipR: [-0.9, 0, 0], kneeR: [1.4, 0, 0], ankR: [0.4, 0, 0], ch: [-0.2, 0, 0], shL: [-0.5, 0, 0.6], shR: [-0.5, 0, -0.6] }],
      [0.10, { hipR: [-1.4, 0, 0.05], kneeR: [0.1, 0, 0], ankR: [-0.3, 0, 0], ch: [-0.32, 0, 0], sp: [-0.05, 0, 0], ho: [0, -0.02, 0.06], shL: [-0.8, 0, 0.7], shR: [-0.2, 0, -0.9] }],
      [0.42, { hipR: [-1.3, 0, 0.05], kneeR: [0.2, 0, 0], ch: [-0.28, 0, 0], ho: [0, -0.03, 0.05] }],
      [0.58, { ho: [0, -0.16, 0], kneeL: [0.75, 0, 0], kneeR: [0.75, 0, 0], hipL: [-0.45, 0, 0.05], hipR: [0.1, 0, -0.05], ch: [0.1, 0, 0] }],
    ],
  },
  block: {
    dur: 1.1, loop: true, base: STANCE, keys: [
      [0.00, { shL: [-1.18, 0, 0.14], elbL: [-1.52, 0, 0], shR: [-1.18, 0, -0.14], elbR: [-1.52, 0, 0], ho: [0, -0.105, -0.02], ch: [0.13, 0, 0], sp: [0.15, 0, 0], hd: [0.2, 0, 0], kneeL: [0.6, 0, 0], kneeR: [0.5, 0, 0] }],
      [0.55, { shL: [-1.14, 0, 0.14], elbL: [-1.5, 0, 0], shR: [-1.14, 0, -0.14], elbR: [-1.5, 0, 0], ho: [0, -0.1, -0.02], ch: [0.12, 0, 0], hd: [0.18, 0, 0] }],
      [1.10, { shL: [-1.18, 0, 0.14], elbL: [-1.52, 0, 0], shR: [-1.18, 0, -0.14], elbR: [-1.52, 0, 0], ho: [0, -0.105, -0.02], ch: [0.13, 0, 0], sp: [0.15, 0, 0], hd: [0.2, 0, 0], kneeL: [0.6, 0, 0], kneeR: [0.5, 0, 0] }],
    ],
  },
  hit: {
    dur: 0.32, loop: false, base: STANCE, keys: [
      [0.00, { hd: [-0.42, 0, 0.15], ch: [-0.24, 0, 0.12], sp: [-0.05, 0, 0], shL: [-0.3, 0, 0.5], shR: [-0.2, 0, -0.5], elbL: [-0.6, 0, 0], elbR: [-0.7, 0, 0], ho: [0, -0.07, -0.06], hipL: [-0.52, 0, 0.05], kneeL: [0.62, 0, 0], hipR: [0.25, 0, -0.05], kneeR: [0.55, 0, 0] }],
      [0.32, {}],
    ],
  },
  hitHeavy: {
    dur: 0.55, loop: false, base: STANCE, keys: [
      [0.00, { hd: [-0.55, 0, 0.2], ch: [-0.44, 0, 0.18], sp: [-0.1, 0, 0], shL: [-0.6, 0, 1.0], shR: [-0.6, 0, -1.0], elbL: [-0.4, 0, 0], elbR: [-0.4, 0, 0], ho: [0, -0.1, -0.15], hipL: [-0.62, 0, 0.05], kneeL: [0.72, 0, 0], hipR: [0.2, 0, -0.05], kneeR: [0.5, 0, 0] }],
      [0.20, { hd: [-0.5, 0, 0.18], ch: [-0.4, 0, 0.15], shL: [-0.55, 0, 0.9], shR: [-0.55, 0, -0.9], ho: [0, -0.09, -0.13] }],
      [0.55, {}],
    ],
  },
  knockdown: {
    dur: 1.5, loop: false, base: STANCE, keys: [
      [0.00, { hd: [-0.55, 0, 0.2], ch: [-0.44, 0, 0.18], sp: [-0.1, 0, 0], shL: [-0.6, 0, 1.0], shR: [-0.6, 0, -1.0], elbL: [-0.4, 0, 0], elbR: [-0.4, 0, 0], ho: [0, -0.1, -0.15], hipL: [-0.62, 0, 0.05], kneeL: [0.72, 0, 0], hipR: [0.2, 0, -0.05], kneeR: [0.5, 0, 0] }],
      [0.25, { ho: [0, -0.3, 0], bp: -0.4, by: 0.06, bz: -0.12, hipL: [-0.4, 0, 0.1], kneeL: [0.85, 0, 0], hipR: [0.1, 0, -0.1], kneeR: [0.75, 0, 0], shL: [-0.8, 0, 0.9], shR: [-0.8, 0, -0.9], hd: [-0.3, 0, 0], ch: [-0.2, 0, 0] }],
      [0.50, { bp: -1.5, by: 0.17, bz: -0.32, ho: [0, -0.05, 0], hipL: [-0.25, 0, 0.1], kneeL: [0.4, 0, 0], hipR: [-0.15, 0, -0.1], kneeR: [0.35, 0, 0], ankL: [0.2, 0, 0], ankR: [0.2, 0, 0], shL: [-1.2, 0, 0.8], shR: [-1.2, 0, -0.8], elbL: [-0.3, 0, 0], elbR: [-0.3, 0, 0], hd: [-0.2, 0, 0], ch: [0, 0, 0], sp: [0, 0, 0] }],
      [0.62, { bp: -1.38, by: 0.25, bz: -0.34, ho: [0, -0.05, 0], hipL: [-0.3, 0, 0.1], kneeL: [0.45, 0, 0], hipR: [-0.2, 0, -0.1], kneeR: [0.4, 0, 0], shL: [-1.25, 0, 0.8], shR: [-1.25, 0, -0.8], hd: [-0.2, 0, 0] }],
      [0.80, { bp: -1.56, by: 0.14, bz: -0.35, ho: [0, -0.05, 0], hipL: [-0.2, 0, 0.1], kneeL: [0.35, 0, 0], hipR: [-0.12, 0, -0.1], kneeR: [0.3, 0, 0], shL: [-1.15, 0, 0.75], shR: [-1.15, 0, -0.75], hd: [-0.15, 0, 0] }],
      [1.50, { bp: -1.56, by: 0.14, bz: -0.35, ho: [0, -0.05, 0], hipL: [-0.2, 0, 0.1], kneeL: [0.35, 0, 0], hipR: [-0.12, 0, -0.1], kneeR: [0.3, 0, 0], shL: [-1.15, 0, 0.75], shR: [-1.15, 0, -0.75], hd: [-0.15, 0, 0] }],
    ],
  },
  getup: {
    dur: 0.8, loop: false, base: STANCE, keys: [
      [0.00, { bp: -1.56, by: 0.14, bz: -0.35, ho: [0, -0.05, 0], hipL: [-0.2, 0, 0.1], kneeL: [0.35, 0, 0], hipR: [-0.12, 0, -0.1], kneeR: [0.3, 0, 0], shL: [-1.15, 0, 0.75], shR: [-1.15, 0, -0.75], hd: [-0.15, 0, 0] }],
      [0.35, { bp: -0.85, by: 0.1, bz: -0.15, ho: [0, -0.38, 0], hipL: [-1.05, 0, 0.1], kneeL: [1.65, 0, 0], hipR: [-0.5, 0, -0.1], kneeR: [1.25, 0, 0], shL: [-0.5, 0, 0.4], shR: [-0.5, 0, -0.4], hd: [0.2, 0, 0] }],
      [0.80, {}],
    ],
  },
  ko: {
    dur: 1.2, loop: false, base: STANCE, keys: [
      [0.00, { hd: [-0.55, 0, 0.2], ch: [-0.44, 0, 0.18], shL: [-0.6, 0, 1.0], shR: [-0.6, 0, -1.0], elbL: [-0.4, 0, 0], elbR: [-0.4, 0, 0], ho: [0, -0.1, -0.15], hipL: [-0.62, 0, 0.05], kneeL: [0.72, 0, 0], hipR: [0.2, 0, -0.05], kneeR: [0.5, 0, 0] }],
      [0.45, { bp: -1.5, by: 0.16, bz: -0.3, ho: [0, -0.05, 0], hipL: [-0.2, 0, 0.12], kneeL: [0.35, 0, 0], hipR: [-0.12, 0, -0.12], kneeR: [0.3, 0, 0], shL: [-1.35, 0, 1.0], shR: [-1.35, 0, -1.0], elbL: [-0.2, 0, 0], elbR: [-0.2, 0, 0], hd: [-0.15, 0, 0], ankL: [0.2, 0, 0], ankR: [0.2, 0, 0] }],
      [0.60, { bp: -1.4, by: 0.22, bz: -0.32 }],
      [0.75, { bp: -1.56, by: 0.13, bz: -0.34, ho: [0, -0.05, 0], hipL: [-0.2, 0, 0.12], kneeL: [0.35, 0, 0], hipR: [-0.12, 0, -0.12], kneeR: [0.3, 0, 0], shL: [-1.35, 0, 1.0], shR: [-1.35, 0, -1.0], elbL: [-0.2, 0, 0], elbR: [-0.2, 0, 0], hd: [-0.15, 0, 0] }],
      [1.20, { bp: -1.56, by: 0.13, bz: -0.34, ho: [0, -0.05, 0], hipL: [-0.2, 0, 0.12], kneeL: [0.35, 0, 0], hipR: [-0.12, 0, -0.12], kneeR: [0.3, 0, 0], shL: [-1.35, 0, 1.0], shR: [-1.35, 0, -1.0], elbL: [-0.2, 0, 0], elbR: [-0.2, 0, 0], hd: [-0.15, 0, 0] }],
    ],
  },
  victory: {
    dur: 1.6, loop: true, base: STANCE, keys: [
      [0.00, { shL: [-2.6, 0, 0.45], shR: [-2.6, 0, -0.45], elbL: [-0.25, 0, 0], elbR: [-0.25, 0, 0], hd: [-0.14, 0, 0], ch: [-0.08, 0, 0], sp: [-0.04, 0, 0], ho: [0, -0.03, 0] }],
      [0.40, { shL: [-2.9, 0, 0.4], shR: [-2.9, 0, -0.4], elbL: [-0.6, 0, 0], elbR: [-0.6, 0, 0], hd: [-0.1, 0, 0], ho: [0, -0.045, 0] }],
      [0.80, { shL: [-2.6, 0, 0.45], shR: [-2.6, 0, -0.45], elbL: [-0.25, 0, 0], elbR: [-0.25, 0, 0], hd: [-0.14, 0, 0], ho: [0, -0.03, 0] }],
      [1.20, { shL: [-2.9, 0, 0.4], shR: [-2.9, 0, -0.4], elbL: [-0.6, 0, 0], elbR: [-0.6, 0, 0], hd: [-0.1, 0, 0], ho: [0, -0.045, 0] }],
      [1.60, { shL: [-2.6, 0, 0.45], shR: [-2.6, 0, -0.45], elbL: [-0.25, 0, 0], elbR: [-0.25, 0, 0], hd: [-0.14, 0, 0], ch: [-0.08, 0, 0], sp: [-0.04, 0, 0], ho: [0, -0.03, 0] }],
    ],
  },
  defeat: {
    dur: 1.0, loop: false, base: STANCE, keys: [
      [0.00, {}],
      [0.50, { ho: [0, -0.42, 0], hipL: [-1.1, 0, 0.15], kneeL: [1.9, 0, 0], hipR: [-0.4, 0, -0.15], kneeR: [1.5, 0, 0], ankL: [0.6, 0, 0], ankR: [0.6, 0, 0], hd: [0.45, 0, 0], shL: [-0.15, 0, 0.2], shR: [-0.15, 0, -0.2], elbL: [-0.2, 0, 0], elbR: [-0.2, 0, 0], sp: [0.2, 0, 0], ch: [0.1, 0, 0] }],
      [1.00, { ho: [0, -0.42, 0], hipL: [-1.1, 0, 0.15], kneeL: [1.9, 0, 0], hipR: [-0.4, 0, -0.15], kneeR: [1.5, 0, 0], ankL: [0.6, 0, 0], ankR: [0.6, 0, 0], hd: [0.45, 0, 0], shL: [-0.15, 0, 0.2], shR: [-0.15, 0, -0.2], elbL: [-0.2, 0, 0], elbR: [-0.2, 0, 0], sp: [0.2, 0, 0], ch: [0.1, 0, 0] }],
    ],
  },
  intro: {
    dur: 1.2, loop: true, base: STANCE, keys: [
      [0.00, { shR: [-2.5, 0, -0.15], elbR: [-0.3, 0, 0], hd: [-0.1, 0, 0], ch: [-0.06, 0, 0], shL: [-0.62, 0, 0.28], elbL: [-1.25, 0, 0] }],
      [0.5, { shR: [-2.7, 0, -0.12], elbR: [-0.45, 0, 0], hd: [-0.06, 0, 0] }],
      [1.0, { shR: [-2.5, 0, -0.15], elbR: [-0.3, 0, 0], hd: [-0.1, 0, 0] }],
      [1.2, { shR: [-2.5, 0, -0.15], elbR: [-0.3, 0, 0], hd: [-0.1, 0, 0], ch: [-0.06, 0, 0], shL: [-0.62, 0, 0.28], elbL: [-1.25, 0, 0] }],
    ],
  },
  spin: {
    dur: 1.0, loop: false, base: STANCE, keys: [
      [0.00, {}],
      [0.14, { ho: [0, -0.14, 0], ch: [0.16, 0, 0], sp: [0.14, 0, 0], shL: [-0.8, 0, 0.6], shR: [-0.8, 0, -0.6], elbL: [-1.1, 0, 0], elbR: [-1.1, 0, 0], hipL: [-0.5, 0, 0.05], kneeL: [0.7, 0, 0], hd: [0.1, 0, 0] }],
      [0.24, { ho: [0, 0.06, 0], hipR: [-1.25, 0, -0.1], kneeR: [1.7, 0, 0], ankR: [0.5, 0, 0], ch: [-0.12, 0, 0], shL: [-1.1, 0, 0.8], shR: [-1.1, 0, -0.8], hd: [0, 0, 0] }],
      [0.36, { ho: [0, 0.06, 0], hipR: [-1.15, 0, 0.2], kneeR: [0.25, 0, 0], ankR: [-0.2, 0, 0], hipL: [-0.15, 0, 0.1], kneeL: [0.3, 0, 0], ch: [0, 0, 0], shL: [-1.2, 0, 0.9], shR: [-1.2, 0, -0.9], elbL: [-0.3, 0, 0], elbR: [-0.3, 0, 0] }],
      [0.72, { ho: [0, 0.05, 0], hipR: [-1.1, 0, 0.2], kneeR: [0.3, 0, 0], hipL: [-0.15, 0, 0.1], kneeL: [0.3, 0, 0], shL: [-1.1, 0, 0.85], shR: [-1.1, 0, -0.85] }],
      [1.00, {}],
    ],
  },
  rush: {
    dur: 0.95, loop: false, base: STANCE, keys: [
      [0.00, {}],
      [0.08, { ho: [0, -0.13, 0.06], ch: [0.12, 0.3, 0], sp: [0.12, 0.1, 0], shL: [-0.5, 0, 0.3], shR: [-0.3, 0, -0.35], elbR: [-1.5, 0, 0], hd: [0.05, -0.1, 0] }],
      [0.16, { shL: [-1.5, 0, 0.02], elbL: [-0.05, 0, 0], ch: [0.07, -0.42, 0], ho: [0, -0.08, 0.12], hd: [0, 0.12, 0] }],
      [0.30, { shL: [-0.9, 0, 0.2], elbL: [-0.9, 0, 0], shR: [-1.5, 0, -0.05], elbR: [-0.05, 0, 0], ch: [0.07, 0.5, 0], sp: [0.1, 0.12, 0], ho: [0, -0.07, 0.2], hd: [0, -0.12, 0] }],
      [0.46, { shR: [-1.2, 0, -0.95], elbR: [-1.25, 0, 0], ch: [0.1, 0.95, 0], sp: [0.12, 0.25, 0], ho: [0, -0.08, 0.28], hd: [0, -0.2, 0], hipL: [-0.55, 0, 0.05], kneeL: [0.65, 0, 0] }],
      [0.62, { shR: [-1.2, 0, -0.95], elbR: [-1.25, 0, 0], ch: [0.1, 0.9, 0], ho: [0, -0.08, 0.26] }],
      [0.95, {}],
    ],
  },

  // -------------------------------------------------------------- referee
  refIdle: {
    dur: 2.4, loop: true, base: REF_STANCE, keys: [
      [0.00, { hd: [0.02, 0, 0], shL: [-0.14, 0, 0.15], shR: [-0.14, 0, -0.15], elbL: [-0.32, 0, 0], elbR: [-0.32, 0, 0], ho: [0, -0.02, 0] }],
      [0.60, { hd: [0.05, 0.1, 0], shL: [-0.18, 0, 0.15], shR: [-0.18, 0, -0.15], ho: [0, -0.015, 0] }],
      [1.20, { hd: [0.0, -0.08, 0], shL: [-0.12, 0, 0.14], shR: [-0.12, 0, -0.14], ho: [0, -0.022, 0] }],
      [1.80, { hd: [0.05, 0, 0], shL: [-0.16, 0, 0.15], shR: [-0.16, 0, -0.15], ho: [0, -0.015, 0] }],
      [2.40, { hd: [0.02, 0, 0], shL: [-0.14, 0, 0.15], shR: [-0.14, 0, -0.15], elbL: [-0.32, 0, 0], elbR: [-0.32, 0, 0], ho: [0, -0.02, 0] }],
    ],
  },
  refWalk: {
    dur: 0.6, loop: true, base: REF_STANCE, keys: [
      [0.00, { hipL: [-0.4, 0, 0.04], kneeL: [0.35, 0, 0], ankL: [-0.1, 0, 0], hipR: [0.3, 0, -0.04], kneeR: [0.12, 0, 0], ho: [0, -0.025, 0] }],
      [0.15, { hipL: [0, 0, 0.04], kneeL: [0.12, 0, 0], hipR: [0, 0, -0.04], kneeR: [0.25, 0, 0], ho: [0, -0.015, 0] }],
      [0.30, { hipL: [0.3, 0, 0.04], kneeL: [0.12, 0, 0], ankL: [0.05, 0, 0], hipR: [-0.4, 0, -0.04], kneeR: [0.35, 0, 0], ho: [0, -0.025, 0] }],
      [0.45, { hipL: [0, 0, 0.04], kneeL: [0.25, 0, 0], hipR: [0, 0, -0.04], kneeR: [0.12, 0, 0], ho: [0, -0.015, 0] }],
      [0.60, { hipL: [-0.4, 0, 0.04], kneeL: [0.35, 0, 0], ankL: [-0.1, 0, 0], hipR: [0.3, 0, -0.04], kneeR: [0.12, 0, 0], ho: [0, -0.025, 0] }],
    ],
  },
  refPoint: {
    dur: 0.5, loop: false, base: REF_STANCE, keys: [
      [0.00, { shR: [-1.5, 0, 0], elbR: [-0.02, 0, 0], hd: [0, -0.2, 0], shL: [-0.3, 0, 0.2], elbL: [-0.5, 0, 0], ho: [0, -0.03, 0.02] }],
      [0.50, { shR: [-1.5, 0, 0], elbR: [-0.02, 0, 0], hd: [0, -0.2, 0], shL: [-0.3, 0, 0.2], elbL: [-0.5, 0, 0], ho: [0, -0.03, 0.02] }],
    ],
  },
  refRaise: {
    dur: 0.45, loop: false, base: REF_STANCE, keys: [
      [0.00, { shR: [-2.95, 0, 0], elbR: [-0.02, 0, 0], hd: [-0.18, 0, 0], shL: [-0.2, 0, 0.18], elbL: [-0.4, 0, 0], ho: [0, -0.025, 0] }],
      [0.45, { shR: [-2.95, 0, 0], elbR: [-0.02, 0, 0], hd: [-0.18, 0, 0], shL: [-0.2, 0, 0.18], elbL: [-0.4, 0, 0], ho: [0, -0.025, 0] }],
    ],
  },
  refCheer: {
    dur: 0.9, loop: true, base: REF_STANCE, keys: [
      [0.00, { shL: [-2.7, 0, 0.5], shR: [-2.7, 0, -0.5], elbL: [-0.2, 0, 0], elbR: [-0.2, 0, 0], hd: [-0.15, 0, 0], ho: [0, -0.01, 0] }],
      [0.225, { shL: [-2.4, 0, 0.5], shR: [-2.4, 0, -0.5], elbL: [-0.5, 0, 0], elbR: [-0.5, 0, 0], hd: [-0.05, 0, 0], ho: [0, -0.035, 0] }],
      [0.45, { shL: [-2.7, 0, 0.5], shR: [-2.7, 0, -0.5], elbL: [-0.2, 0, 0], elbR: [-0.2, 0, 0], hd: [-0.15, 0, 0], ho: [0, -0.01, 0] }],
      [0.675, { shL: [-2.4, 0, 0.5], shR: [-2.4, 0, -0.5], elbL: [-0.5, 0, 0], elbR: [-0.5, 0, 0], hd: [-0.05, 0, 0], ho: [0, -0.035, 0] }],
      [0.90, { shL: [-2.7, 0, 0.5], shR: [-2.7, 0, -0.5], elbL: [-0.2, 0, 0], elbR: [-0.2, 0, 0], hd: [-0.15, 0, 0], ho: [0, -0.01, 0] }],
    ],
  },
  refShock: {
    dur: 0.7, loop: false, base: REF_STANCE, keys: [
      [0.00, { shL: [-1.9, 0, 0.5], shR: [-1.9, 0, -0.5], elbL: [-2.35, 0, 0], elbR: [-2.35, 0, 0], hd: [-0.18, 0, 0], ho: [0, -0.09, 0], sp: [-0.06, 0, 0], ch: [-0.1, 0, 0] }],
      [0.70, { shL: [-1.9, 0, 0.5], shR: [-1.9, 0, -0.5], elbL: [-2.35, 0, 0], elbR: [-2.35, 0, 0], hd: [-0.18, 0, 0], ho: [0, -0.09, 0], sp: [-0.06, 0, 0], ch: [-0.1, 0, 0] }],
    ],
  },
};

// Pre-resolve partial poses into full poses so sampling is cheap.
export const _resolved = {};
function resolveClip(name, clip) {
  const base = clip.base;
  const full = [];
  for (const [t, partial] of clip.keys) {
    const p = {};
    for (const k in base) {
      const bv = base[k];
      const pv = partial[k];
      p[k] = pv === undefined ? (typeof bv === 'number' ? bv : bv.slice()) : pv;
    }
    full.push([t, p]);
  }
  return { dur: clip.dur, loop: !!clip.loop, keys: full };
}
for (const name in CLIPS) _resolved[name] = resolveClip(name, CLIPS[name]);
export const RESOLVED_CLIPS = _resolved;
