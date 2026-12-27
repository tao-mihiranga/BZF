// ---------------------------------------------------------------------------
// Procedural character faces: canvas textures with expressions, blinking,
// sweat and bruises. Applied to a curved plane that hugs the 3D head.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { clamp, rand } from './utils.js';

export const EXPRESSIONS = {
  neutral: { brow: 0.18, eye: 1.0, mouth: 'flat' },
  focus:   { brow: 0.38, eye: 0.9, mouth: 'flat' },
  attack:  { brow: 0.75, eye: 0.72, mouth: 'snarl' },
  hurt:    { brow: -0.55, eye: 0.12, mouth: 'open' },
  block:   { brow: 0.55, eye: 0.7, mouth: 'teeth' },
  ko:      { brow: 0.1, eye: 0.0, mouth: 'open', xeyes: true },
  dizzy:   { brow: -0.3, eye: 0.08, mouth: 'wavy', spiral: true },
  victory: { brow: -0.25, eye: 0.08, mouth: 'smile', happy: true },
  defeat:  { brow: -0.45, eye: 0.25, mouth: 'wavy' },
  tired:   { brow: -0.28, eye: 0.45, mouth: 'flat' },
  whistle: { brow: 0.12, eye: 0.9, mouth: 'o' },
  shock:   { brow: -0.7, eye: 1.0, mouth: 'o' },
  stern:   { brow: 0.6, eye: 0.8, mouth: 'flat' },
};

function color(value, fallback) {
  if (typeof value === 'number') return '#' + value.toString(16).padStart(6, '0');
  return value || fallback;
}

function roundedRect(ctx, x, y, w, h, r) {
  if (ctx.roundRect) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
  }
}

export function drawFace(ctx, W, H, def, p) {
  const colors = def.colors || {};
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2;
  const skinDark = color(colors.skinDark, '#8a5a3a');
  const hairColor = def.facialHairColor || color(colors.hair, '#241a14');
  const eyeColor = color(colors.eye, '#2b1a12');

  // Soft cheek / jaw shading blends the painted features into the 3D head.
  ctx.save();
  ctx.globalAlpha = 0.20;
  ctx.fillStyle = skinDark;
  const cheekY = def.roundFace ? 154 : 148;
  const cheekX = def.roundFace ? 38 : 34;
  ctx.beginPath(); ctx.ellipse(cx - cheekX, cheekY, def.roundFace ? 27 : 22, 30, 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + cheekX, cheekY, def.roundFace ? 27 : 22, 30, -0.35, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Bruise (damage).
  if (p.bruise > 0.01) {
    ctx.save();
    ctx.globalAlpha = 0.5 * p.bruise;
    ctx.fillStyle = '#a03040';
    ctx.beginPath(); ctx.ellipse(cx + 30, 148, 16, 12, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.35 * p.bruise;
    ctx.beginPath(); ctx.ellipse(cx + 26, 140, 9, 6, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  const eyeY = 102;
  const eyeDX = 27;
  const eyeOpen = clamp(p.eye, 0, 1);
  const browAng = p.brow;

  // ---------------- eyes
  for (const s of [-1, 1]) {
    const ex = cx + s * eyeDX;
    ctx.save();
    ctx.translate(ex, eyeY);
    if (p.xeyes) {
      ctx.strokeStyle = '#201410'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9, -7); ctx.lineTo(9, 7);
      ctx.moveTo(9, -7); ctx.lineTo(-9, 7);
      ctx.stroke();
    } else if (p.happy) {
      ctx.strokeStyle = '#201410'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 4, 10, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    } else if (p.spiral) {
      ctx.strokeStyle = '#201410'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 4.4; a += 0.25) {
        const r = 1.5 + a * 1.9;
        const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.55;
        if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    } else {
      const eh = (def.deepSet ? 13 : 15) * eyeOpen;
      if (eh > 1.2) {
        ctx.fillStyle = '#f6f2ea';
        ctx.beginPath(); ctx.ellipse(0, 0, 11.5, eh, 0, 0, Math.PI * 2); ctx.fill();
        if (eyeOpen > 0.25) {
          const irisR = 6.2;
          ctx.fillStyle = eyeColor;
          ctx.beginPath(); ctx.arc(0, eh * 0.25, irisR, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0d0906';
          ctx.beginPath(); ctx.arc(0, eh * 0.25, irisR * 0.45, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.beginPath(); ctx.arc(-1.8, eh * 0.25 - 2, 1.6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = 'rgba(30,18,12,0.85)'; ctx.lineWidth = def.deepSet ? 3.4 : 2.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.ellipse(0, 0, 11.5, eh, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      } else {
        ctx.strokeStyle = '#201410'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.quadraticCurveTo(0, 2.5, 10, 0); ctx.stroke();
      }
    }
    ctx.restore();

    // ---------------- thick expressive brows
    ctx.save();
    ctx.translate(ex, eyeY - 20);
    ctx.rotate(s * -browAng * 0.55);
    ctx.strokeStyle = def.browColor || hairColor;
    ctx.lineWidth = def.browWidth || 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.stroke();
    ctx.restore();
  }

  // ---------------- beard and stubble sit behind the nose and mouth
  if (def.beard) {
    ctx.save();
    ctx.fillStyle = hairColor;
    ctx.globalAlpha = def.trimmedBeard ? 0.82 : 0.94;
    ctx.beginPath();
    ctx.moveTo(cx - 42, 145);
    ctx.quadraticCurveTo(cx - 48, 190, cx - 25, 207);
    ctx.quadraticCurveTo(cx, 224, cx + 25, 207);
    ctx.quadraticCurveTo(cx + 48, 190, cx + 42, 145);
    ctx.quadraticCurveTo(cx + 25, 165, cx, 165);
    ctx.quadraticCurveTo(cx - 25, 165, cx - 42, 145);
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, 201, 28, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (def.stubble) {
    ctx.save();
    ctx.fillStyle = hairColor;
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI;
      const x = cx + Math.cos(a) * (35 + (i % 3) * 3);
      const y = 158 + Math.sin(a) * 38 + (i % 4) * 2;
      ctx.beginPath(); ctx.arc(x, y, 1.1 + (i % 2) * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // ---------------- straight / rounded nose
  ctx.save();
  ctx.globalAlpha = 0.38;
  ctx.strokeStyle = skinDark; ctx.lineWidth = def.sharpJaw ? 2.2 : 2.8; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, 118); ctx.lineTo(cx - (def.sharpJaw ? 1 : 3), 136);
  ctx.moveTo(cx - 4, 138); ctx.quadraticCurveTo(cx, 142, cx + 5, 137);
  ctx.stroke();
  ctx.restore();

  // ---------------- thick rectangular glasses
  if (def.glasses) {
    ctx.save();
    ctx.fillStyle = 'rgba(185,213,223,0.10)';
    ctx.strokeStyle = def.glassesColor || '#17191d';
    ctx.lineWidth = def.glassesThick ? 6 : 4;
    for (const s of [-1, 1]) {
      const ex = cx + s * eyeDX;
      roundedRect(ctx, ex - 17, eyeY - 14, 34, 28, 3);
      ctx.fill(); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(cx - 10, eyeY - 2); ctx.lineTo(cx + 10, eyeY - 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 44, eyeY - 5); ctx.lineTo(cx - 57, eyeY - 9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 44, eyeY - 5); ctx.lineTo(cx + 57, eyeY - 9); ctx.stroke();
    ctx.restore();
  }

  // ---------------- mouth
  const mY = 176;
  const mouthType = def.friendly && (p.mouth === 'flat' || p.mouth === 'smile')
    ? (def.openSmile ? 'open' : 'bigsmile')
    : p.mouth;
  ctx.save();
  ctx.translate(cx, mY);
  ctx.lineCap = 'round';
  switch (mouthType) {
    case 'flat':
      ctx.strokeStyle = '#3a2018'; ctx.lineWidth = 4;
      ctx.beginPath();
      if (def.serious) {
        ctx.moveTo(-14, 2); ctx.quadraticCurveTo(0, -3, 14, 2);
      } else {
        ctx.moveTo(-14, 0); ctx.lineTo(14, 0);
      }
      ctx.stroke();
      break;
    case 'open': {
      const g = ctx.createLinearGradient(0, -10, 0, 14);
      g.addColorStop(0, '#4a1414'); g.addColorStop(1, '#2a0808');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, 2, 15, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2ead8'; ctx.fillRect(-11, -8.5, 22, 5);
      ctx.fillStyle = '#c05848';
      ctx.beginPath(); ctx.ellipse(0, 8, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'snarl': {
      ctx.fillStyle = '#38100f';
      ctx.beginPath(); ctx.ellipse(0, 0, 16, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2ead8'; ctx.fillRect(-12, -8.5, 24, 5.5);
      ctx.strokeStyle = 'rgba(242,234,216,0.5)'; ctx.lineWidth = 1;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 6, -8.5); ctx.lineTo(i * 6, -3); ctx.stroke(); }
      break;
    }
    case 'teeth': {
      ctx.fillStyle = '#f2ead8';
      roundedRect(ctx, -14, -6, 28, 12, 3); ctx.fill();
      ctx.strokeStyle = '#3a2018'; ctx.lineWidth = 2.4; ctx.strokeRect(-14, -6, 28, 12);
      ctx.lineWidth = 1.2;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 7, -6); ctx.lineTo(i * 7, 6); ctx.stroke(); }
      break;
    }
    case 'grimace':
      ctx.strokeStyle = '#3a2018'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-14, 0);
      for (let i = 0; i < 7; i++) ctx.lineTo(-14 + (i + 0.5) * 4, i % 2 ? -3.4 : 3.4);
      ctx.lineTo(14, 0); ctx.stroke();
      break;
    case 'wavy':
      ctx.strokeStyle = '#3a2018'; ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = -14; x <= 14; x += 2) {
        const y = Math.sin(x * 0.55) * 3.4;
        if (x === -14) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      break;
    case 'smile':
      ctx.strokeStyle = '#3a2018'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.arc(0, -4, 15, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      break;
    case 'bigsmile':
      ctx.fillStyle = '#38100f';
      ctx.beginPath();
      ctx.moveTo(-19, -3); ctx.quadraticCurveTo(0, 25, 19, -3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2ead8';
      ctx.beginPath(); ctx.moveTo(-15, -2); ctx.quadraticCurveTo(0, 8, 15, -2); ctx.lineTo(13, 2); ctx.quadraticCurveTo(0, 10, -13, 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3a2018'; ctx.lineWidth = 1.4;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 7, -1); ctx.lineTo(i * 7, 5); ctx.stroke(); }
      break;
    case 'o':
      ctx.fillStyle = '#2a0808';
      ctx.beginPath(); ctx.ellipse(0, 0, 7, 8.5, 0, 0, Math.PI * 2); ctx.fill();
      break;
  }

  // Neat or full moustache, drawn last so it remains crisp over the mouth.
  if (def.mustache) {
    ctx.fillStyle = hairColor;
    const wide = def.beard ? 9 : 8;
    ctx.beginPath(); ctx.ellipse(-7, -6.5, wide, def.beard ? 4.2 : 3.2, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, -6.5, wide, def.beard ? 4.2 : 3.2, 0.25, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Sweat drops.
  if (p.sweat > 0.01) {
    ctx.save();
    ctx.fillStyle = 'rgba(140,200,255,0.85)';
    const n = Math.ceil(p.sweat * 3);
    for (let i = 0; i < n; i++) {
      const sx = cx - 52 + i * 26 + Math.sin(i * 7) * 4;
      const sy = 66 + ((p.sweatPhase || 0) * 30 + i * 12) % 46;
      ctx.beginPath(); ctx.ellipse(sx, sy, 2.6, 4, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

export function createFace(def) {
  if (typeof document === 'undefined') {
    // Headless (Node simulation) stub.
    return {
      texture: null, expr: 'neutral',
      set() {}, update() {}, setSweat() {}, setBruise() {},
    };
  }
  const W = 256, H = 256;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const state = {
    expr: 'neutral',
    sweat: 0, sweatPhase: 0,
    bruise: 0,
    blinkT: rand(1.5, 3.5),
    blinking: 0,
    eyeMul: 1,
  };
  let cur = { ...EXPRESSIONS.neutral };

  function redraw() {
    const p = {
      brow: cur.brow, eye: cur.eye * state.eyeMul, mouth: cur.mouth,
      xeyes: !!cur.xeyes, happy: !!cur.happy, spiral: !!cur.spiral,
      sweat: state.sweat, sweatPhase: state.sweatPhase, bruise: state.bruise,
    };
    drawFace(ctx, W, H, def, p);
    texture.needsUpdate = true;
  }

  redraw();
  return {
    texture,
    get expr() { return state.expr; },
    set(expr, eyeMul = 1) {
      const e = EXPRESSIONS[expr] || EXPRESSIONS.neutral;
      if (state.expr !== expr) { state.expr = expr; cur = { ...e }; redraw(); }
      state.eyeMul = eyeMul;
    },
    setEyeMul(m) {
      if (m !== state.eyeMul) { state.eyeMul = m; redraw(); }
    },
    setSweat(v) {
      const nv = clamp(v, 0, 1);
      if (Math.abs(nv - state.sweat) > 0.02) { state.sweat = nv; redraw(); }
    },
    setBruise(v) {
      const nv = clamp(v, 0, 1);
      if (Math.abs(nv - state.bruise) > 0.02) { state.bruise = nv; redraw(); }
    },
    update(dt) {
      state.blinkT -= dt;
      if (state.blinking > 0) {
        state.blinking -= dt;
        if (state.blinking <= 0) { state.eyeMul = 1; redraw(); }
      } else if (state.blinkT <= 0) {
        state.blinkT = rand(1.8, 4.2);
        state.blinking = 0.13;
        state.eyeMul = 0.06;
        redraw();
      }
      if (state.sweat > 0.01) {
        state.sweatPhase += dt * 0.7;
        redraw();
      }
    },
  };
}
