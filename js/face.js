// ---------------------------------------------------------------------------
// Procedural fighter faces: canvas texture with expressions, blinking,
// sweat and bruises. Applied to a curved plane that hugs the head.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { clamp, lerp, rand } from './utils.js';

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

export function drawFace(ctx, W, H, def, p) {
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2;
  const skinDark = def.colors.skinDark != null ? '#' + def.colors.skinDark.toString(16).padStart(6, '0') : '#8a5a3a';
  const feature = def.colors.feature != null ? '#' + def.colors.feature.toString(16).padStart(6, '0') : '#5a3a2a';

  // soft cheek / jaw shading to blend the face into the head
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = skinDark;
  ctx.beginPath(); ctx.ellipse(cx - 34, 150, 22, 30, 0.35, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 34, 150, 22, 30, -0.35, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // bruise (damage)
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
  const browAng = p.brow; // rad: + angry (inner down), - worried (inner up)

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
      const eh = 15 * eyeOpen;
      if (eh > 1.2) {
        // white
        ctx.fillStyle = '#f6f2ea';
        ctx.beginPath(); ctx.ellipse(0, 0, 11.5, eh, 0, 0, Math.PI * 2); ctx.fill();
        // iris
        if (eyeOpen > 0.25) {
          const irisR = 6.2;
          ctx.fillStyle = '#' + def.colors.eye.toString(16).padStart(6, '0');
          ctx.beginPath(); ctx.arc(0, eh * 0.25, irisR, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0d0906';
          ctx.beginPath(); ctx.arc(0, eh * 0.25, irisR * 0.45, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.beginPath(); ctx.arc(-1.8, eh * 0.25 - 2, 1.6, 0, Math.PI * 2); ctx.fill();
        }
        // upper lid line
        ctx.strokeStyle = 'rgba(30,18,12,0.85)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.ellipse(0, 0, 11.5, eh, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      } else {
        ctx.strokeStyle = '#201410'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-10, 0); ctx.quadraticCurveTo(0, 2.5, 10, 0); ctx.stroke();
      }
      // eyeliner (Nadeeka)
      if (def.liner) {
        ctx.strokeStyle = 'rgba(15,10,10,0.9)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-11, -eh * 0.7); ctx.quadraticCurveTo(0, -eh - 3.5, 11.5, -eh * 0.7); ctx.stroke();
      }
    }
    ctx.restore();

    // ---------------- brows
    ctx.save();
    ctx.translate(ex, eyeY - 20);
    ctx.rotate(s * -browAng * 0.55);
    ctx.strokeStyle = def.browColor || '#1c1310';
    ctx.lineWidth = def.browWidth || 5;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.stroke();
    ctx.restore();
  }

  // bindi (Nadeeka)
  if (def.bindi) {
    ctx.fillStyle = '#c02830';
    ctx.beginPath(); ctx.arc(cx, 74, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,180,60,0.85)';
    ctx.beginPath(); ctx.arc(cx, 74, 1.6, 0, Math.PI * 2); ctx.fill();
  }

  // nose
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = skinDark; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, 118); ctx.lineTo(cx - 3, 136); ctx.moveTo(cx - 4, 138); ctx.quadraticCurveTo(cx, 142, cx + 5, 137); ctx.stroke();
  ctx.restore();

  // ---------------- mouth
  const mY = 176;
  ctx.save();
  ctx.translate(cx, mY);
  ctx.lineCap = 'round';
  switch (p.mouth) {
    case 'flat':
      ctx.strokeStyle = '#3a2018'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.stroke();
      break;
    case 'open': {
      const g = ctx.createLinearGradient(0, -10, 0, 14);
      g.addColorStop(0, '#4a1414'); g.addColorStop(1, '#2a0808');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, 2, 15, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2ead8';
      ctx.fillRect(-11, -8.5, 22, 5);
      ctx.fillStyle = '#c05848';
      ctx.beginPath(); ctx.ellipse(0, 8, 8, 4, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'snarl': {
      ctx.fillStyle = '#38100f';
      ctx.beginPath(); ctx.ellipse(0, 0, 16, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2ead8';
      ctx.fillRect(-12, -8.5, 24, 5.5);
      ctx.strokeStyle = 'rgba(242,234,216,0.5)'; ctx.lineWidth = 1;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 6, -8.5); ctx.lineTo(i * 6, -3); ctx.stroke(); }
      break;
    }
    case 'teeth':
      ctx.fillStyle = '#f2ead8';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-14, -6, 28, 12, 3); else ctx.rect(-14, -6, 28, 12);
      ctx.fill();
      ctx.strokeStyle = '#3a2018'; ctx.lineWidth = 2.4;
      ctx.strokeRect(-14, -6, 28, 12);
      ctx.lineWidth = 1.2;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 7, -6); ctx.lineTo(i * 7, 6); ctx.stroke(); }
      break;
    case 'grimace':
      ctx.strokeStyle = '#3a2018'; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      for (let i = 0; i < 7; i++) ctx.lineTo(-14 + (i + 0.5) * 4, i % 2 ? -3.4 : 3.4);
      ctx.lineTo(14, 0);
      ctx.stroke();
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
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f2ead8';
      ctx.fillRect(-12, -1.5, 24, 4.5);
      break;
    case 'o':
      ctx.fillStyle = '#2a0808';
      ctx.beginPath(); ctx.ellipse(0, 0, 7, 8.5, 0, 0, Math.PI * 2); ctx.fill();
      break;
  }
  // mustache (referee)
  if (def.mustache) {
    ctx.fillStyle = '#241a14';
    ctx.beginPath(); ctx.ellipse(-7, -6.5, 8, 3.6, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, -6.5, 8, 3.6, 0.25, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // sweat drops
  if (p.sweat > 0.01) {
    ctx.save();
    ctx.fillStyle = 'rgba(140,200,255,0.85)';
    const n = Math.ceil(p.sweat * 3);
    for (let i = 0; i < n; i++) {
      const sx = cx - 52 + i * 26 + Math.sin(i * 7) * 4;
      const sy = 66 + ((p.sweatPhase || 0) * 30 + i * 12) % 46;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 2.6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function createFace(def) {
  if (typeof document === 'undefined') {
    // headless (node simulation) stub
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
    cur: null,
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
      // blink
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
