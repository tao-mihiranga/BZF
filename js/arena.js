// ---------------------------------------------------------------------------
// Arena: dusk temple stage — sky dome, stupa, palms, stone platform, pillars,
// torches, banners, string lights, crowd, dust and embers.
// ---------------------------------------------------------------------------
import * as THREE from 'three';
import { rand, pick, clamp, damp, TAU, makeCanvas, glowTexture } from './utils.js';
import { createAtmosphericSky, createVolumetricShafts, getPBRTextures } from './pbr.js';

function stoneTexture() {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');
  g.fillStyle = '#5c4f48';
  g.fillRect(0, 0, 512, 512);
  const tile = 64;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const v = rand(-14, 14);
      g.fillStyle = `rgb(${92 + v},${79 + v},${72 + v})`;
      g.fillRect(x * tile + 2, y * tile + 2, tile - 4, tile - 4);
      // speckles
      g.fillStyle = 'rgba(0,0,0,0.12)';
      for (let i = 0; i < 12; i++) g.fillRect(x * tile + rand(4, tile - 6), y * tile + rand(4, tile - 6), 2, 2);
    }
  }
  g.strokeStyle = 'rgba(30,22,18,0.55)';
  g.lineWidth = 3;
  for (let i = 0; i <= 8; i++) {
    g.beginPath(); g.moveTo(i * tile, 0); g.lineTo(i * tile, 512); g.stroke();
    g.beginPath(); g.moveTo(0, i * tile); g.lineTo(512, i * tile); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function emblemTexture() {
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,190,90,0.95)';
  g.lineWidth = 7;
  g.beginPath(); g.arc(128, 128, 112, 0, TAU); g.stroke();
  g.lineWidth = 3;
  g.beginPath(); g.arc(128, 128, 96, 0, TAU); g.stroke();
  // lotus petals
  g.fillStyle = 'rgba(255,170,70,0.85)';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.save();
    g.translate(128 + Math.cos(a) * 62, 128 + Math.sin(a) * 62);
    g.rotate(a + Math.PI / 2);
    g.beginPath();
    g.moveTo(0, -16);
    g.quadraticCurveTo(9, -6, 0, 10);
    g.quadraticCurveTo(-9, -6, 0, -16);
    g.fill();
    g.restore();
  }
  g.fillStyle = 'rgba(255,200,110,0.95)';
  g.beginPath(); g.arc(128, 128, 18, 0, TAU); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function skyTexture() {
  const c = makeCanvas(512, 256);
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0.0, '#150c2e');
  grd.addColorStop(0.35, '#33184a');
  grd.addColorStop(0.62, '#7a2f4a');
  grd.addColorStop(0.82, '#e06a3c');
  grd.addColorStop(1.0, '#ffb060');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 256);
  // clouds
  for (let i = 0; i < 26; i++) {
    const y = rand(60, 190);
    g.fillStyle = `rgba(255,${140 + rand(60)},${90 + rand(60)},${rand(0.04, 0.12)})`;
    g.beginPath();
    g.ellipse(rand(0, 512), y, rand(30, 90), rand(4, 10), 0, 0, TAU);
    g.fill();
  }
  // stars in upper sky
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(255,255,255,${rand(0.2, 0.9)})`;
    g.fillRect(rand(0, 512), rand(0, 90), 1.6, 1.6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function flameTexture() {
  const c = makeCanvas(64, 64);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 40, 2, 32, 36, 30);
  grd.addColorStop(0, 'rgba(255,255,230,1)');
  grd.addColorStop(0.25, 'rgba(255,210,110,0.95)');
  grd.addColorStop(0.55, 'rgba(255,120,40,0.7)');
  grd.addColorStop(1, 'rgba(255,60,10,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(32, 2);
  g.quadraticCurveTo(52, 30, 48, 44);
  g.quadraticCurveTo(44, 58, 32, 60);
  g.quadraticCurveTo(20, 58, 16, 44);
  g.quadraticCurveTo(12, 30, 32, 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bannerTexture(colorA, colorB) {
  const c = makeCanvas(128, 256);
  const g = c.getContext('2d');
  g.fillStyle = colorA;
  g.fillRect(0, 0, 128, 256);
  g.fillStyle = colorB;
  g.fillRect(0, 0, 128, 14);
  g.fillRect(0, 242, 128, 14);
  // emblem
  g.fillStyle = colorB;
  g.beginPath(); g.arc(64, 96, 34, 0, TAU); g.fill();
  g.fillStyle = colorA;
  g.beginPath(); g.arc(64, 96, 26, 0, TAU); g.fill();
  g.fillStyle = colorB;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.save();
    g.translate(64 + Math.cos(a) * 16, 96 + Math.sin(a) * 16);
    g.rotate(a + Math.PI / 2);
    g.beginPath(); g.moveTo(0, -8); g.quadraticCurveTo(5, -2, 0, 6); g.quadraticCurveTo(-5, -2, 0, -8); g.fill();
    g.restore();
  }
  // vertical shading
  const grd = g.createLinearGradient(0, 0, 128, 0);
  grd.addColorStop(0, 'rgba(0,0,0,0.25)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  grd.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Arena {
  constructor(scene) {
    this.scene = scene;
    this.t = 0;
    this.cheer = 0;
    this.flames = [];
    this.banners = [];
    this.crowd = [];
    this.torchLights = [];

    this._buildSky();
    this._buildBackdrop();
    this._buildGround();
    this._buildPillarsAndTorches();
    this._buildBanners();
    this._buildStringLights();
    this._buildCrowd();
    this._buildParticles();
  }

  // ------------------------------------------------------------------ sky
  _buildSky() {
    this.sky = createAtmosphericSky(92);
    this.scene.add(this.sky.mesh);

    this.shafts = createVolumetricShafts(this.scene);

    const sun = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: 0xffb060, transparent: true, opacity: 0.72,
      blending: THREE.AdditiveBlending, fog: false, depthWrite: false,
    }));
    sun.position.set(32, 12, -68);
    sun.scale.setScalar(28);
    this.scene.add(sun);
    this.sun = sun;
  }

  // -------------------------------------------------------------- backdrop
  _buildBackdrop() {
    const mSil = new THREE.MeshBasicMaterial({ color: 0x241736, fog: false });
    const mHill = new THREE.MeshBasicMaterial({ color: 0x2e1d42, fog: false });

    // mountain range
    for (let i = 0; i < 7; i++) {
      const h = rand(9, 20);
      const m = new THREE.Mesh(new THREE.ConeGeometry(rand(9, 16), h, 5), i % 2 ? mSil : mHill);
      m.position.set(-60 + i * 19 + rand(-4, 4), h / 2 - 1.5, -52 - rand(0, 10));
      m.rotation.y = rand(0, TAU);
      this.scene.add(m);
    }

    // temple stupa silhouette (left)
    const gold = new THREE.MeshBasicMaterial({ color: 0x8a5a20, fog: false });
    const dark = new THREE.MeshBasicMaterial({ color: 0x1c1226, fog: false });
    const base = new THREE.Mesh(new THREE.BoxGeometry(10, 3, 8), dark);
    base.position.set(-20, 1.5, -30);
    this.scene.add(base);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 18, 12, 0, TAU, 0, Math.PI / 2), gold);
    dome.position.set(-20, 3, -30);
    this.scene.add(dome);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.4, 10), gold);
    spire.position.set(-20, 6.6, -30);
    this.scene.add(spire);
    const harm = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 2.2), gold);
    harm.position.set(-20, 4.6, -30);
    this.scene.add(harm);
    // pagoda roofs (right)
    for (let i = 0; i < 3; i++) {
      const w = 7 - i * 1.8;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(w, 1.6, 4), dark);
      roof.position.set(22, 4.4 + i * 2.2, -34);
      roof.rotation.y = Math.PI / 4;
      this.scene.add(roof);
    }
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 8, 8), dark);
    tower.position.set(22, 4, -34);
    this.scene.add(tower);

    // palm silhouettes
    const palmMat = new THREE.MeshBasicMaterial({ color: 0x142016, fog: false, side: THREE.DoubleSide });
    const palmTrunk = new THREE.MeshBasicMaterial({ color: 0x1a1420, fog: false });
    const palmSpots = [[-11, -20, 1.1], [-7.5, -24, 0.9], [12, -22, 1.2], [16, -19, 0.85], [8.5, -26, 1.0]];
    for (const [x, z, s] of palmSpots) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 5.4, 6), palmTrunk);
      trunk.position.set(x, 2.7 * s, z);
      trunk.rotation.z = 0.12;
      trunk.scale.setScalar(s);
      this.scene.add(trunk);
      const topX = x - Math.sin(0.12) * 5.4 * s;
      const topY = 5.4 * s * Math.cos(0.12);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        const leaf = new THREE.Mesh(new THREE.PlaneGeometry(2.4 * s, 0.55 * s), palmMat);
        leaf.position.set(topX, topY, z);
        leaf.rotation.set(0, a, -0.5, 'YXZ');
        leaf.translateX(1.1 * s);
        this.scene.add(leaf);
      }
    }
  }

  // --------------------------------------------------------------- ground
  _buildGround() {
    // earth
    const earth = new THREE.Mesh(
      new THREE.PlaneGeometry(220, 220),
      new THREE.MeshStandardMaterial({ color: 0x241a26, roughness: 1 })
    );
    earth.rotation.x = -Math.PI / 2;
    earth.position.y = -0.36;
    earth.receiveShadow = true;
    this.scene.add(earth);

    // stone platform with procedural PBR albedo, normal & roughness maps
    const stonePBR = getPBRTextures('stone', 0x5c4f48, { repeat: 3, size: 256 });
    const platMat = stonePBR
      ? new THREE.MeshStandardMaterial({
          map: stonePBR.map,
          normalMap: stonePBR.normalMap,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughnessMap: stonePBR.roughnessMap,
          roughness: 0.9,
          metalness: 0.03,
        })
      : new THREE.MeshStandardMaterial({ map: stoneTexture(), roughness: 0.85, metalness: 0.02 });
    const plat = new THREE.Mesh(
      new THREE.CylinderGeometry(5.3, 5.75, 0.36, 64),
      platMat
    );
    plat.position.y = -0.18;
    plat.receiveShadow = true;
    this.scene.add(plat);

    // rim glow ring
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(5.3, 0.045, 8, 72),
      new THREE.MeshBasicMaterial({ color: 0xff9040, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.01;
    this.scene.add(rim);
    this.rim = rim;

    // center emblem
    const embTex = emblemTexture();
    const emb = new THREE.Mesh(
      new THREE.CircleGeometry(2.35, 48),
      new THREE.MeshStandardMaterial({
        map: embTex, transparent: true, roughness: 0.6,
        emissive: 0xff9030, emissiveMap: embTex, emissiveIntensity: 0.25,
        polygonOffset: true, polygonOffsetFactor: -2,
      })
    );
    emb.rotation.x = -Math.PI / 2;
    emb.position.y = 0.006;
    emb.receiveShadow = true;
    this.scene.add(emb);
  }

  // -------------------------------------------------- pillars & torches
  _buildPillarsAndTorches() {
    const pillarPBR = getPBRTextures('stone', 0x6a5a50, { repeat: 2, size: 128 });
    const stoneMat = pillarPBR
      ? new THREE.MeshStandardMaterial({
          map: pillarPBR.map,
          normalMap: pillarPBR.normalMap,
          normalScale: new THREE.Vector2(0.75, 0.75),
          roughnessMap: pillarPBR.roughnessMap,
          roughness: 0.9,
          metalness: 0.02,
        })
      : new THREE.MeshStandardMaterial({ color: 0x6a5a50, roughness: 0.9 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x7a6a5c, roughness: 0.85, metalness: 0.04 });
    const spots = [[-4.9, -2.3], [4.9, -2.3], [-4.9, 2.3], [4.9, 2.3]];
    const flameTex = flameTexture();
    spots.forEach(([x, z], i) => {
      const pil = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 3.6, 16), stoneMat);
      shaft.position.y = 1.8;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      pil.add(shaft);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.24, 0.8), capMat);
      cap.position.y = 3.7;
      cap.castShadow = true;
      cap.receiveShadow = true;
      pil.add(cap);
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.3, 0.85), capMat);
      base.position.y = 0.15;
      base.castShadow = true;
      base.receiveShadow = true;
      pil.add(base);
      pil.position.set(x, 0, z);
      this.scene.add(pil);

      if (i < 2) {
        // torch bowl + flame + light on the back pillars
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.12, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.6, metalness: 0.4 }));
        bowl.position.set(x, 3.9, z);
        this.scene.add(bowl);
        const flame = new THREE.Sprite(new THREE.SpriteMaterial({
          map: flameTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        flame.position.set(x, 4.25, z);
        flame.scale.set(0.7, 1.0, 1);
        this.scene.add(flame);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTexture(), color: 0xff8030, transparent: true, opacity: 0.5,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }));
        glow.position.set(x, 4.25, z);
        glow.scale.setScalar(2.6);
        this.scene.add(glow);
        const light = new THREE.PointLight(0xff8c3a, 14, 11, 2);
        light.position.set(x, 4.3, z);
        this.scene.add(light);
        this.flames.push({ flame, glow, seed: rand(0, 100), light, base: 14 });
      }
    });
  }

  // --------------------------------------------------------------- banners
  _buildBanners() {
    const defs = [
      { x: -3.4, cA: '#a02030', cB: '#ffb040' },
      { x: -1.2, cA: '#2040a0', cB: '#f0e0c0' },
      { x: 1.2, cA: '#a02030', cB: '#ffb040' },
      { x: 3.4, cA: '#2040a0', cB: '#f0e0c0' },
    ];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a3828, roughness: 0.7 });
    for (const d of defs) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.4, 8), poleMat);
      pole.position.set(d.x, 1.7, -3.9);
      pole.castShadow = true;
      this.scene.add(pole);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 8), poleMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(d.x, 3.3, -3.9);
      this.scene.add(bar);
      const geo = new THREE.PlaneGeometry(0.62, 1.7, 6, 8);
      geo.translate(0, -0.85, 0);
      const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        map: bannerTexture(d.cA, d.cB), side: THREE.DoubleSide, roughness: 0.85,
      }));
      cloth.position.set(d.x, 3.3, -3.9);
      cloth.castShadow = true;
      this.scene.add(cloth);
      this.banners.push({ mesh: cloth, seed: rand(0, 10) });
    }
  }

  // ---------------------------------------------------------- string lights
  _buildStringLights() {
    const N = 46;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const c = new THREE.Color();
    let idx = 0;
    const strands = [[-4.9, 3.7, -2.3, 4.9, 3.7, -2.3], [-4.9, 3.6, 2.3, 4.9, 3.6, 2.3], [-4.9, 3.7, -2.3, -4.9, 3.6, 2.3], [4.9, 3.7, -2.3, 4.9, 3.6, 2.3]];
    for (const [x0, y0, z0, x1, y1, z1] of strands) {
      const n = Math.ceil(N / strands.length);
      for (let i = 0; i < n && idx < N; i++) {
        const t = i / (n - 1);
        const sag = Math.sin(t * Math.PI) * 0.55;
        pos[idx * 3] = x0 + (x1 - x0) * t;
        pos[idx * 3 + 1] = y0 + (y1 - y0) * t - sag;
        pos[idx * 3 + 2] = z0 + (z1 - z0) * t;
        c.set(pick([0xffc060, 0xff9040, 0xffe0a0, 0xff7040]));
        col[idx * 3] = c.r; col[idx * 3 + 1] = c.g; col[idx * 3 + 2] = c.b;
        idx++;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.09, vertexColors: true, map: glowTexture(), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true,
    });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    this.bulbs = pts;
  }

  // ----------------------------------------------------------------- crowd
  _buildCrowd() {
    const COUNT = 66;
    // Sculpted spectator torso silhouette with distinct shoulders, chest, and tapered waist (no pill pegs).
    const torsoProfile = [
      new THREE.Vector2(0.001, -0.26),
      new THREE.Vector2(0.105, -0.25),
      new THREE.Vector2(0.118, -0.10),
      new THREE.Vector2(0.128, 0.04),
      new THREE.Vector2(0.168, 0.14), // broad distinct shoulders
      new THREE.Vector2(0.145, 0.21),
      new THREE.Vector2(0.055, 0.24), // neck base
      new THREE.Vector2(0.001, 0.25),
    ];
    const bodyGeo = new THREE.LatheGeometry(torsoProfile, 12);
    bodyGeo.scale(1.08, 1.0, 0.68);
    bodyGeo.computeVertexNormals();
    const headGeo = new THREE.SphereGeometry(0.088, 12, 10);
    headGeo.scale(0.92, 1.06, 0.96);

    const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0.02, fog: true });
    const headMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.01, fog: true });
    const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, COUNT);
    const heads = new THREE.InstancedMesh(headGeo, headMat, COUNT);
    // Slightly muted dusk palette so foreground fighters pop clearly.
    const palette = [0x58322a, 0x2a3c58, 0x464850, 0x324d38, 0x6a5832, 0x4e3246, 0x623a28, 0x224648, 0x6d6452, 0x3d3252];
    const skinTones = [0xb88058, 0xa8704a, 0x8d5a38, 0x72482e, 0xc28a62];
    const col = new THREE.Color();
    let i = 0;
    const rows = [
      { z: -4.8, y: 0.44, n: 26, x0: -5.5, x1: 5.5 },
      { z: -5.8, y: 0.88, n: 24, x0: -5.9, x1: 5.9 },
      { z: -6.8, y: 1.32, n: 16, x0: -5.3, x1: 5.3 },
    ];
    for (const row of rows) {
      for (let k = 0; k < row.n && i < COUNT; k++, i++) {
        const x = row.x0 + (row.x1 - row.x0) * (k / (row.n - 1)) + rand(-0.14, 0.14);
        const hScale = rand(0.90, 1.12);
        const wScale = rand(0.88, 1.14);
        this.crowd.push({
          x, y: row.y, z: row.z + rand(-0.12, 0.12),
          phase: rand(0, TAU), speed: rand(1.6, 2.6),
          sx: wScale, sy: hScale, yaw: rand(-0.22, 0.22), i,
        });
        col.set(pick(palette));
        bodies.setColorAt(i, col);
        col.set(pick(skinTones));
        heads.setColorAt(i, col);
      }
    }
    bodies.count = i; heads.count = i;
    this.crowdBodies = bodies;
    this.crowdHeads = heads;
    this.scene.add(bodies);
    this.scene.add(heads);
    this._crowdM = new THREE.Matrix4();
    this._crowdQ = new THREE.Quaternion();
    this._crowdV = new THREE.Vector3();
    this._crowdS = new THREE.Vector3(1, 1, 1);
    this._crowdAxisY = new THREE.Vector3(0, 1, 0);
  }

  // --------------------------------------------------------- dust & embers
  _buildParticles() {
    // drifting dust
    const N = 80;
    this.dustN = N;
    this.dustPos = new Float32Array(N * 3);
    this.dustVel = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      this.dustPos[i * 3] = rand(-7, 7);
      this.dustPos[i * 3 + 1] = rand(0.2, 4);
      this.dustPos[i * 3 + 2] = rand(-6, 4);
      this.dustVel[i * 3] = rand(-0.12, 0.12);
      this.dustVel[i * 3 + 1] = rand(-0.03, 0.06);
      this.dustVel[i * 3 + 2] = rand(-0.08, 0.08);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPos, 3));
    this.dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
      size: 0.05, color: 0xffd0a0, transparent: true, opacity: 0.4,
      map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.scene.add(this.dust);

    // rising embers near torches
    const M = 40;
    this.emberN = M;
    this.emberPos = new Float32Array(M * 3);
    this.emberLife = new Float32Array(M);
    for (let i = 0; i < M; i++) this._resetEmber(i, true);
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(this.emberPos, 3));
    this.embers = new THREE.Points(emberGeo, new THREE.PointsMaterial({
      size: 0.06, color: 0xffa050, transparent: true, opacity: 0.9,
      map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.scene.add(this.embers);
  }

  _resetEmber(i, randomY = false) {
    const t = Math.random() < 0.5 ? [-4.9, -2.3] : [4.9, -2.3];
    this.emberPos[i * 3] = t[0] + rand(-0.15, 0.15);
    this.emberPos[i * 3 + 1] = randomY ? rand(3.9, 7) : 3.95;
    this.emberPos[i * 3 + 2] = t[1] + rand(-0.15, 0.15);
    this.emberLife[i] = rand(1.4, 3.2);
  }

  setCheer(v) { this.cheer = Math.max(this.cheer, v); }

  // ---------------------------------------------------------------- update
  update(dt) {
    this.t += dt;
    const t = this.t;
    this.cheer = Math.max(0, this.cheer - dt * 0.7);

    // flames flicker
    for (const f of this.flames) {
      const n = Math.sin(t * 11 + f.seed) * 0.5 + Math.sin(t * 23 + f.seed * 2) * 0.3 + Math.sin(t * 5 + f.seed) * 0.2;
      f.flame.scale.set(0.62 + n * 0.1, 0.95 + n * 0.18, 1);
      f.flame.material.rotation = n * 0.12;
      f.glow.material.opacity = 0.42 + n * 0.12 + this.cheer * 0.2;
      f.light.intensity = f.base * (0.85 + n * 0.3) + this.cheer * 4;
    }

    // banners wave
    for (const b of this.banners) {
      b.mesh.rotation.y = Math.sin(t * 1.4 + b.seed) * 0.16;
      b.mesh.rotation.x = Math.sin(t * 2.1 + b.seed * 2) * 0.06;
      const pos = b.mesh.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const k = -y / 1.7;
        pos.setZ(i, Math.sin(t * 3 + b.seed + y * 2.4) * 0.1 * k);
      }
      pos.needsUpdate = true;
    }

    // crowd bob
    const cheerAmp = 0.05 + this.cheer * 0.32;
    const m = this._crowdM, q = this._crowdQ, v = this._crowdV, s = this._crowdS;
    for (const c of this.crowd) {
      const bounce = Math.abs(Math.sin(t * c.speed + c.phase)) * cheerAmp;
      v.set(c.x, c.y + bounce, c.z);
      q.setFromAxisAngle(this._crowdAxisY, c.yaw || 0);
      s.set(c.sx || 1, c.sy || 1, c.sx || 1);
      m.compose(v, q, s);
      this.crowdBodies.setMatrixAt(c.i, m);
      v.y += 0.34 * (c.sy || 1) + bounce * 0.45;
      s.set(1, 1, 1);
      m.compose(v, q, s);
      this.crowdHeads.setMatrixAt(c.i, m);
    }
    this.crowdBodies.instanceMatrix.needsUpdate = true;
    this.crowdHeads.instanceMatrix.needsUpdate = true;

    // dust drift
    for (let i = 0; i < this.dustN; i++) {
      const i3 = i * 3;
      this.dustPos[i3] += this.dustVel[i3] * dt;
      this.dustPos[i3 + 1] += this.dustVel[i3 + 1] * dt;
      this.dustPos[i3 + 2] += this.dustVel[i3 + 2] * dt;
      if (this.dustPos[i3 + 1] > 4.4 || Math.abs(this.dustPos[i3]) > 8) {
        this.dustPos[i3] = rand(-7, 7);
        this.dustPos[i3 + 1] = 0.2;
        this.dustPos[i3 + 2] = rand(-6, 4);
      }
    }
    this.dust.geometry.attributes.position.needsUpdate = true;

    // embers
    for (let i = 0; i < this.emberN; i++) {
      const i3 = i * 3;
      this.emberLife[i] -= dt;
      this.emberPos[i3 + 1] += dt * rand(0.5, 0.9);
      this.emberPos[i3] += Math.sin(t * 3 + i) * dt * 0.15;
      if (this.emberLife[i] <= 0 || this.emberPos[i3 + 1] > 7.5) this._resetEmber(i);
    }
    this.embers.geometry.attributes.position.needsUpdate = true;

    // rim pulse & atmospheric sky / volumetric shaft animation
    this.rim.material.opacity = 0.4 + Math.sin(t * 2.2) * 0.12 + this.cheer * 0.25;
    if (this.sky?.uniforms?.uTime) this.sky.uniforms.uTime.value = t;
    if (this.shafts?.uniforms?.uTime) this.shafts.uniforms.uTime.value = t;
  }
}
