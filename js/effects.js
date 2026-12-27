// ---------------------------------------------------------------------------
// Effects: particle pool (custom shader points), shock rings, screen shake,
// hitstop / slow-motion time manager, DOM damage numbers, screen flash.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { rand, pick, clamp, damp, glowTexture, TMP } from './utils.js';

const PARTICLE_VS = `
attribute float aSize;
attribute float aAlpha;
varying float vAlpha;
varying vec3 vColor;
void main() {
  vColor = color;
  vAlpha = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * (240.0 / max(0.1, -mv.z));
  gl_Position = projectionMatrix * mv;
}`;
const PARTICLE_FS = `
uniform sampler2D uMap;
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec4 tex = texture2D(uMap, gl_PointCoord);
  gl_FragColor = vec4(vColor, vAlpha) * tex;
  if (gl_FragColor.a < 0.01) discard;
}`;

export class ParticleSystem {
  constructor(scene, capacity = 900) {
    this.cap = capacity;
    this.pos = new Float32Array(capacity * 3);
    this.col = new Float32Array(capacity * 3);
    this.size = new Float32Array(capacity);
    this.alpha = new Float32Array(capacity);
    this.vel = new Float32Array(capacity * 3);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.grav = new Float32Array(capacity);
    this.drag = new Float32Array(capacity);
    this.baseSize = new Float32Array(capacity);
    this.cursor = 0;
    this.alive = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 100);

    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: glowTexture() } },
      vertexShader: PARTICLE_VS,
      fragmentShader: PARTICLE_FS,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 20;
    scene.add(this.points);
    this._c = new THREE.Color();
  }

  spawn(o) {
    const count = o.count || 8;
    const colors = o.colors || [0xffcc66];
    const speed = o.speed != null ? o.speed : 2.2;
    const up = o.up != null ? o.up : 1.2;
    const life = o.life || 0.5;
    const size = o.size || 0.55;
    const grav = o.gravity != null ? o.gravity : 5;
    const drag = o.drag != null ? o.drag : 2.2;
    const dir = o.dir; // optional THREE.Vector3 bias
    for (let n = 0; n < count; n++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.cap;
      const i3 = i * 3;
      this.pos[i3] = o.pos.x + rand(-0.04, 0.04);
      this.pos[i3 + 1] = o.pos.y + rand(-0.04, 0.04);
      this.pos[i3 + 2] = o.pos.z + rand(-0.04, 0.04);
      const th = rand(Math.PI * 2), ph = rand(-1, 1);
      const sp = speed * rand(0.35, 1);
      let vx = Math.cos(th) * Math.sqrt(1 - ph * ph) * sp;
      let vz = Math.sin(th) * Math.sqrt(1 - ph * ph) * sp;
      let vy = ph * sp * 0.7 + up;
      if (dir) { vx += dir.x * speed; vy += dir.y * speed; vz += dir.z * speed; }
      this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
      this._c.set(pick(colors));
      this.col[i3] = this._c.r; this.col[i3 + 1] = this._c.g; this.col[i3 + 2] = this._c.b;
      this.maxLife[i] = life * rand(0.6, 1.25);
      this.life[i] = this.maxLife[i];
      this.baseSize[i] = size * rand(0.6, 1.4);
      this.grav[i] = grav;
      this.drag[i] = drag;
      this.alpha[i] = 1;
    }
  }

  update(dt) {
    const { pos, vel, life, maxLife, alpha, size, baseSize, grav, drag, cap } = this;
    for (let i = 0; i < cap; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      const i3 = i * 3;
      if (life[i] <= 0) {
        alpha[i] = 0;
        pos[i3 + 1] = -999;
        continue;
      }
      vel[i3 + 1] -= grav[i] * dt;
      const dr = Math.max(0, 1 - drag[i] * dt);
      vel[i3] *= dr; vel[i3 + 1] *= dr; vel[i3 + 2] *= dr;
      pos[i3] += vel[i3] * dt;
      pos[i3 + 1] += vel[i3 + 1] * dt;
      pos[i3 + 2] += vel[i3 + 2] * dt;
      if (pos[i3 + 1] < 0.02 && vel[i3 + 1] < 0) { pos[i3 + 1] = 0.02; vel[i3 + 1] *= -0.35; }
      const t = life[i] / maxLife[i];
      alpha[i] = t < 0.6 ? t / 0.6 : 1;
      size[i] = baseSize[i] * (0.4 + 0.6 * t);
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.aAlpha.needsUpdate = true;
    this.points.geometry.attributes.aSize.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}

// --------------------------------------------------------------------- rings
export class RingPool {
  constructor(scene, n = 5) {
    this.items = [];
    const geo = new THREE.RingGeometry(0.42, 0.5, 40);
    for (let i = 0; i < n; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      m.renderOrder = 15;
      scene.add(m);
      this.items.push({ mesh: m, t: 0, dur: 0.5, from: 0.5, to: 2.4 });
    }
    this.idx = 0;
  }
  spawn(pos, color = 0xffdd88, to = 2.6, dur = 0.5) {
    const it = this.items[this.idx];
    this.idx = (this.idx + 1) % this.items.length;
    it.mesh.visible = true;
    it.mesh.position.set(pos.x, Math.max(0.04, pos.y * 0.3), pos.z);
    it.mesh.material.color.set(color);
    it.t = 0; it.dur = dur; it.to = to;
  }
  update(dt) {
    for (const it of this.items) {
      if (!it.mesh.visible) continue;
      it.t += dt;
      const k = it.t / it.dur;
      if (k >= 1) { it.mesh.visible = false; continue; }
      const s = 0.4 + (it.to - 0.4) * (1 - Math.pow(1 - k, 2.2));
      it.mesh.scale.set(s, s, s);
      it.mesh.material.opacity = 0.85 * (1 - k);
    }
  }
}

// ----------------------------------------------------------- time + screens
export class TimeManager {
  constructor() {
    this.scale = 1;
    this.freeze = 0;
    this.slowT = 0;
    this.slowScale = 1;
  }
  hitstop(dur) { this.freeze = Math.max(this.freeze, dur); }
  slowmo(scale, dur) { this.slowScale = scale; this.slowT = dur; }
  update(realDt) {
    if (this.freeze > 0) { this.freeze -= realDt; return 0; }
    let target = 1;
    if (this.slowT > 0) { this.slowT -= realDt; target = this.slowScale; }
    this.scale = damp(this.scale, target, 8, realDt);
    return realDt * this.scale;
  }
}

export class Shake {
  constructor() { this.trauma = 0; this.x = 0; this.y = 0; }
  add(v) { this.trauma = clamp(this.trauma + v, 0, 1); }
  update(dt) {
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    const s = this.trauma * this.trauma;
    this.x = (Math.random() * 2 - 1) * 0.22 * s;
    this.y = (Math.random() * 2 - 1) * 0.16 * s;
  }
}

// ------------------------------------------------------------- DOM overlays
export class FloatingText {
  constructor() {
    this.pool = [];
    this.enabled = typeof document !== 'undefined';
    if (this.enabled) {
      const layer = document.getElementById('dmg-layer');
      for (let i = 0; i < 16; i++) {
        const el = document.createElement('div');
        el.className = 'dmg-num';
        el.style.display = 'none';
        layer.appendChild(el);
        this.pool.push(el);
      }
      this.idx = 0;
    }
  }
  show(worldPos, text, cls = '') {
    if (!this.enabled) return;
    const el = this.pool[this.idx];
    this.idx = (this.idx + 1) % this.pool.length;
    const v = TMP.a.copy(worldPos).project(this._cam);
    if (v.z > 1) return;
    const x = (v.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    el.className = 'dmg-num ' + cls;
    el.textContent = text;
    el.style.display = 'block';
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }
  setCamera(cam) { this._cam = cam; }
}

export class Flash {
  constructor() {
    this.enabled = typeof document !== 'undefined';
    this.el = this.enabled ? document.getElementById('flash') : null;
    this.v = 0;
  }
  pulse(color, strength = 0.5) {
    if (!this.enabled) return;
    this.el.style.background = color;
    this.v = Math.max(this.v, strength);
  }
  update(dt) {
    if (!this.enabled) return;
    this.v = Math.max(0, this.v - dt * 2.6);
    this.el.style.opacity = this.v.toFixed(3);
  }
}
