// Shared pose interpolation and clip sampling used by fighters and the referee.
import { clamp, smooth } from './utils.js';

export function lerpPoseInto(out, a, b, t) {
  for (const k in a) {
    const av = a[k], bv = b[k];
    if (typeof av === 'number') {
      out[k] = av + (bv - av) * t;
    } else {
      let o = out[k];
      if (!o) o = out[k] = [0, 0, 0];
      o[0] = av[0] + (bv[0] - av[0]) * t;
      o[1] = av[1] + (bv[1] - av[1]) * t;
      o[2] = av[2] + (bv[2] - av[2]) * t;
    }
  }
  return out;
}

export function copyPose(src) {
  const out = {};
  for (const k in src) {
    out[k] = typeof src[k] === 'number' ? src[k] : src[k].slice();
  }
  return out;
}

// Sample a resolved clip at time t into `out`.
export function sampleClip(clip, t, out) {
  const keys = clip.keys;
  let tt = t;
  if (clip.loop) tt = t % clip.dur;
  else tt = Math.min(t, clip.dur - 1e-4);
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= tt) i++;
  const k0 = keys[i], k1 = keys[i + 1];
  const span = Math.max(1e-5, k1[0] - k0[0]);
  const f = smooth(clamp((tt - k0[0]) / span, 0, 1));
  return lerpPoseInto(out, k0[1], k1[1], f);
}
