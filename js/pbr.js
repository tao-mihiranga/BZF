// ---------------------------------------------------------------------------
// Procedural PBR textures, noise displacement, subsurface-like skin shaders,
// Rayleigh/Mie atmospheric scattering sky, and volumetric light shafts.
// ---------------------------------------------------------------------------
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Seeded deterministic noise (value + fBM)
// ---------------------------------------------------------------------------
function fract(x) { return x - Math.floor(x); }

export function hash2(x, y, seed = 0) {
  return fract(Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123);
}

export function hash3(x, y, z, seed = 0) {
  return fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 19.19) * 43758.5453123);
}

function lerp(a, b, t) { return a + (b - a) * t; }
function smooth(t) { return t * t * (3 - 2 * t); }

export function noise2(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = smooth(x - ix), fy = smooth(y - iy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}

export function noise3(x, y, z, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz);
  const n000 = hash3(ix, iy, iz, seed);
  const n100 = hash3(ix + 1, iy, iz, seed);
  const n010 = hash3(ix, iy + 1, iz, seed);
  const n110 = hash3(ix + 1, iy + 1, iz, seed);
  const n001 = hash3(ix, iy, iz + 1, seed);
  const n101 = hash3(ix + 1, iy, iz + 1, seed);
  const n011 = hash3(ix, iy + 1, iz + 1, seed);
  const n111 = hash3(ix + 1, iy + 1, iz + 1, seed);
  const nx00 = lerp(n000, n100, fx);
  const nx10 = lerp(n010, n110, fx);
  const nx01 = lerp(n001, n101, fx);
  const nx11 = lerp(n011, n111, fx);
  return lerp(lerp(nx00, nx10, fy), lerp(nx01, nx11, fy), fz);
}

export function fbm2(x, y, octaves = 4, seed = 0) {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise2(x * freq, y * freq, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

export function fbm3(x, y, z, octaves = 3, seed = 0) {
  let sum = 0, amp = 0.5, freq = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise3(x * freq, y * freq, z * freq, seed + i * 31) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.05;
  }
  return sum / norm;
}

// ---------------------------------------------------------------------------
// Noise displacement for micro-detail and wear on procedural BufferGeometry
// ---------------------------------------------------------------------------
export function displaceGeometry(geometry, amount = 0.004, freq = 14, seed = 1, axisMask = [1, 1, 1]) {
  const pos = geometry.attributes.position;
  if (!pos) return geometry;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const norm = geometry.attributes.normal;

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    n.fromBufferAttribute(norm, i);
    const d = (fbm3(v.x * freq, v.y * freq, v.z * freq, 3, seed) - 0.5) * 2 * amount;
    v.x += n.x * d * axisMask[0];
    v.y += n.y * d * axisMask[1];
    v.z += n.z * d * axisMask[2];
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

// ---------------------------------------------------------------------------
// Safe canvas helper (returns null in headless Node environments without DOM)
// ---------------------------------------------------------------------------
function hasCanvas() {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function makeTexCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function hexToRgb(hex) {
  const c = new THREE.Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

function heightToNormalCanvas(heightField, size, strength = 2.0) {
  const c = makeTexCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heightField[y * size + xp] - heightField[y * size + xm]) * strength;
      const dy = (heightField[yp * size + x] - heightField[ym * size + x]) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function makeTexture(canvas, isColor = false, repeat = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (repeat !== 1) tex.repeat.set(repeat, repeat);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// Cached procedural PBR texture sets
// ---------------------------------------------------------------------------
const _texCache = new Map();

/**
 * Generates matched { map, normalMap, roughnessMap } for common surface types.
 * Type: 'skin' | 'jersey' | 'oxford' | 'twill' | 'leather' | 'wrap' | 'hair' | 'metal' | 'stone'
 */
export function getPBRTextures(type, baseColor = 0xffffff, opts = {}) {
  if (!hasCanvas()) return null;
  const repeat = opts.repeat ?? 1;
  const key = `${type}_${baseColor}_${repeat}`;
  if (_texCache.has(key)) return _texCache.get(key);

  const size = opts.size ?? (type === 'stone' ? 256 : 128);
  const [br, bg, bb] = hexToRgb(baseColor);
  const height = new Float32Array(size * size);

  const albedoC = makeTexCanvas(size, size);
  const aCtx = albedoC.getContext('2d');
  const aImg = aCtx.createImageData(size, size);
  const aData = aImg.data;

  const roughC = makeTexCanvas(size, size);
  const rCtx = roughC.getContext('2d');
  const rImg = rCtx.createImageData(size, size);
  const rData = rImg.data;

  let normalStrength = 1.6;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      const idx = y * size + x;
      const p = idx * 4;
      let h = 0.5;
      let shade = 1.0;
      let rVal = 0.68;

      if (type === 'skin') {
        const pores = noise2(x * 0.65, y * 0.65, 11);
        const macro = fbm2(u * 6, v * 6, 3, 23);
        h = 0.45 + pores * 0.25 + macro * 0.30;
        shade = 0.94 + macro * 0.12 - pores * 0.04;
        rVal = 0.46 + (1 - macro) * 0.18 + pores * 0.08;
        normalStrength = 1.1;
      } else if (type === 'jersey' || type === 'pique') {
        const weave = Math.sin(x * 1.4) * 0.5 + 0.5;
        const row = Math.sin(y * 1.1 + (x % 2) * 0.8) * 0.5 + 0.5;
        const speckle = hash2(x, y, 7);
        h = weave * 0.35 + row * 0.35 + speckle * 0.30;
        shade = 0.90 + h * 0.16;
        rVal = 0.78 + speckle * 0.14;
        normalStrength = type === 'pique' ? 1.8 : 1.3;
      } else if (type === 'oxford') {
        const warp = Math.sin(x * 1.8) * 0.5 + 0.5;
        const weft = Math.sin(y * 1.8) * 0.5 + 0.5;
        const fold = fbm2(u * 4, v * 4, 3, 41);
        h = ((x + y) % 2 === 0 ? warp : weft) * 0.5 + fold * 0.5;
        shade = 0.92 + fold * 0.14;
        rVal = 0.74 + fold * 0.14;
        normalStrength = 1.4;
      } else if (type === 'twill') {
        const diag = Math.sin((x + y) * 0.95) * 0.5 + 0.5;
        const wear = fbm2(u * 8, v * 8, 3, 53);
        h = diag * 0.55 + wear * 0.45;
        shade = 0.86 + wear * 0.22 + diag * 0.04;
        rVal = 0.80 + (1 - wear) * 0.12;
        normalStrength = 2.0;
      } else if (type === 'leather') {
        const grain = fbm2(u * 14, v * 14, 3, 71);
        const scratch = Math.pow(noise2(u * 26, v * 4, 83), 4);
        h = grain * 0.78 - scratch * 0.28 + 0.15;
        shade = 0.84 + grain * 0.24 - scratch * 0.12;
        rVal = 0.52 + (1 - grain) * 0.26 + scratch * 0.22;
        normalStrength = 2.4;
      } else if (type === 'wrap') {
        const band = Math.sin(y * 0.55) * 0.5 + 0.5;
        const thread = Math.sin(x * 2.0) * 0.25 + 0.5;
        const dirt = fbm2(u * 6, v * 6, 3, 97);
        h = band * 0.5 + thread * 0.25 + dirt * 0.25;
        shade = 0.86 + dirt * 0.18 + band * 0.06;
        rVal = 0.86 + dirt * 0.10;
        normalStrength = 2.2;
      } else if (type === 'hair') {
        const strand = Math.sin(x * 1.9 + fbm2(u * 3, v * 10, 2, 19) * 3.0) * 0.5 + 0.5;
        h = strand;
        shade = 0.75 + strand * 0.45;
        rVal = 0.42 + (1 - strand) * 0.28;
        normalStrength = 2.6;
      } else if (type === 'metal') {
        const brush = noise2(x * 0.25, y * 2.2, 61);
        h = brush;
        shade = 0.90 + brush * 0.18;
        rVal = 0.22 + brush * 0.22;
        normalStrength = 0.9;
      } else if (type === 'stone') {
        const block = fbm2(u * 8, v * 8, 4, 101);
        const micro = noise2(x * 0.35, y * 0.35, 131);
        const tileX = (x % 64) < 3 ? 0 : 1;
        const tileY = (y % 64) < 3 ? 0 : 1;
        const seam = tileX * tileY;
        h = (block * 0.65 + micro * 0.35) * (0.35 + 0.65 * seam);
        shade = (0.76 + block * 0.34 - (1 - micro) * 0.08) * (0.52 + 0.48 * seam);
        rVal = 0.74 + (1 - block) * 0.22;
        normalStrength = 3.2;
      }

      height[idx] = Math.max(0, Math.min(1, h));
      aData[p] = Math.max(0, Math.min(255, Math.round(br * shade)));
      aData[p + 1] = Math.max(0, Math.min(255, Math.round(bg * shade)));
      aData[p + 2] = Math.max(0, Math.min(255, Math.round(bb * shade)));
      aData[p + 3] = 255;

      const rv = Math.max(0, Math.min(255, Math.round(rVal * 255)));
      rData[p] = rv;
      rData[p + 1] = rv;
      rData[p + 2] = rv;
      rData[p + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  const normalC = heightToNormalCanvas(height, size, normalStrength);

  const result = {
    map: makeTexture(albedoC, true, repeat),
    normalMap: makeTexture(normalC, false, repeat),
    roughnessMap: makeTexture(roughC, false, repeat),
  };
  _texCache.set(key, result);
  return result;
}

// ---------------------------------------------------------------------------
// Material factories
// ---------------------------------------------------------------------------
export function createSkinMaterial(colorHex, opts = {}) {
  const tex = getPBRTextures('skin', colorHex, { repeat: 2 });
  return new THREE.MeshPhysicalMaterial({
    color: tex ? 0xffffff : colorHex,
    map: tex?.map ?? null,
    normalMap: tex?.normalMap ?? null,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: tex?.roughnessMap ?? null,
    roughness: opts.rough ?? 0.52,
    metalness: 0.02,
    // Subsurface scattering approximation via warm grazing sheen
    sheen: 0.55,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color(0xff9a76),
    clearcoat: 0.10,
    clearcoatRoughness: 0.45,
  });
}

export function createPBRMaterial(type, colorHex, opts = {}) {
  const tex = getPBRTextures(type, colorHex, { repeat: opts.repeat ?? 1 });
  return new THREE.MeshStandardMaterial({
    color: tex ? 0xffffff : colorHex,
    map: tex?.map ?? null,
    normalMap: tex?.normalMap ?? null,
    normalScale: new THREE.Vector2(opts.normalScale ?? 0.55, opts.normalScale ?? 0.55),
    roughnessMap: tex?.roughnessMap ?? null,
    roughness: opts.rough ?? 0.72,
    metalness: opts.metal ?? 0.04,
    side: opts.side ?? THREE.FrontSide,
  });
}

// ---------------------------------------------------------------------------
// Atmospheric Scattering Sky Dome (GLSL Rayleigh + Mie dusk scattering)
// ---------------------------------------------------------------------------
export function createAtmosphericSky(radius = 92) {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.42, 0.16, -0.89).normalize() },
    uZenithColor: { value: new THREE.Color(0x0f0824) },
    uMidColor: { value: new THREE.Color(0x3a1c52) },
    uHorizonColor: { value: new THREE.Color(0xe86d3b) },
    uSunColor: { value: new THREE.Color(0xffcc88) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);

        // Rayleigh-inspired vertical gradient
        float tMid = smoothstep(0.0, 0.34, h);
        float tZen = smoothstep(0.24, 0.85, h);
        vec3 sky = mix(uHorizonColor, uMidColor, tMid);
        sky = mix(sky, uZenithColor, tZen);

        // Mie forward scattering around the low dusk sun
        float mu = max(dot(dir, normalize(uSunDir)), 0.0);
        float mie = pow(mu, 8.0) * 0.42 + pow(mu, 64.0) * 0.65;
        float sunDisc = smoothstep(0.9965, 0.9988, mu) * 1.4;
        sky += uSunColor * (mie + sunDisc) * smoothstep(-0.08, 0.12, dir.y);

        // Subtle atmospheric horizon band
        float horizonGlow = exp(-abs(dir.y) * 9.0) * 0.35;
        sky += mix(uHorizonColor, uSunColor, 0.4) * horizonGlow;

        // Soft drifting dusk clouds
        if (dir.y > 0.03) {
          vec2 cuv = dir.xz / (dir.y + 0.18) * 1.2 + vec2(uTime * 0.008, 0.0);
          float cl = noise(cuv) * 0.6 + noise(cuv * 2.3 + 4.1) * 0.4;
          float cMask = smoothstep(0.52, 0.80, cl) * smoothstep(0.03, 0.22, dir.y) * (1.0 - smoothstep(0.45, 0.85, dir.y));
          vec3 cloudCol = mix(vec3(0.42, 0.20, 0.32), uSunColor, pow(mu, 3.0) * 0.85 + 0.15);
          sky = mix(sky, cloudCol, cMask * 0.38);
        }

        // Subtle stars in zenith
        if (dir.y > 0.28) {
          vec2 suv = floor(dir.xz / max(dir.y, 0.28) * 120.0);
          float st = step(0.996, hash(suv));
          float twinkle = 0.65 + 0.35 * sin(uTime * 1.8 + hash(suv + 9.0) * 20.0);
          sky += vec3(st * twinkle * smoothstep(0.28, 0.65, dir.y) * 0.85);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 36, 24), mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// ---------------------------------------------------------------------------
// Subtle volumetric light shafts (additive depth-faded shader cones)
// ---------------------------------------------------------------------------
export function createVolumetricShafts(scene) {
  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(0xffb878) },
    uIntensity: { value: 0.075 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float fres = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float edge = pow(fres, 1.6);
        float vertical = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
        float shimmer = 0.85 + 0.15 * sin(uTime * 0.8 + vUv.y * 6.0);
        float alpha = edge * vertical * shimmer * uIntensity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  const group = new THREE.Group();
  const configs = [
    { pos: [4.2, 6.2, -3.5], rot: [0.35, 0.0, 0.42], rt: 0.8, rb: 3.4, h: 12 },
    { pos: [-1.5, 6.8, -5.0], rot: [0.42, 0.2, 0.32], rt: 1.0, rb: 4.0, h: 13 },
    { pos: [-5.2, 5.8, -2.8], rot: [0.30, -0.15, -0.28], rt: 0.7, rb: 2.8, h: 11 },
  ];
  for (const cfg of configs) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(cfg.rt, cfg.rb, cfg.h, 16, 1, true), mat);
    m.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    m.rotation.set(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
    m.renderOrder = 2;
    group.add(m);
  }
  scene.add(group);
  return { group, uniforms };
}
