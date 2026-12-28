// ---------------------------------------------------------------------------
// External GLTF/GLB character model loader & normalizer pipeline.
// Gracefully falls back to the procedural rig when .glb assets or optional
// Three.js loader addons are not yet present in the environment.
// ---------------------------------------------------------------------------
import * as THREE from 'three';

export const MODEL_MANIFEST = {
  bhanuka: {
    id: 'bhanuka',
    url: '/models/bhanuka.glb',
    targetHeight: 7.5,
    forwardOffsetY: 0,
    buildNote: 'Tall, lean muscular V-taper, broad shoulders, narrow waist, heather gray tee, brown harness, cargo pants, combat boots.',
  },
  nadeeka: {
    id: 'nadeeka',
    url: '/models/nadeeka.glb',
    targetHeight: 6.0,
    forwardOffsetY: 0,
    buildNote: 'Short, stocky broad build, round smiling face, glasses, trimmed beard, light blue rolled-sleeve shirt, knee pads, sandals.',
  },
  ashan: {
    id: 'ashan',
    url: '/models/ashan.glb',
    targetHeight: 7.1,
    forwardOffsetY: 0,
    buildNote: 'Average-lean upright referee, white polo with navy trim, silver whistle on black lanyard, charcoal track pants, sneakers.',
  },
};

const _cache = new Map();
let _addonsPromise = null;

async function _loadAddons() {
  if (_addonsPromise) return _addonsPromise;
  _addonsPromise = (async () => {
    try {
      const [{ GLTFLoader }, { DRACOLoader }, SkeletonUtils] = await Promise.all([
        import('three/addons/loaders/GLTFLoader.js'),
        import('three/addons/loaders/DRACOLoader.js'),
        import('three/addons/utils/SkeletonUtils.js'),
      ]);
      const loader = new GLTFLoader();
      try {
        const draco = new DRACOLoader();
        draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
        loader.setDRACOLoader(draco);
      } catch {
        // Draco decoder optional
      }
      return { loader, clone: SkeletonUtils.clone };
    } catch {
      return null;
    }
  })();
  return _addonsPromise;
}

/**
 * Automatically normalizes a loaded GLTF scene:
 *  - Aligns local forward to +Z
 *  - Scales uniformly to targetHeight (preserving aspect ratio)
 *  - Grounds bounding box bottom (min.y) cleanly to y = 0
 *  - Enables castShadow/receiveShadow on all meshes & preserves PBR maps
 */
export function normalizeModel(root, opts = {}) {
  const targetHeight = opts.targetHeight ?? 1.0;
  const forwardOffsetY = opts.forwardOffsetY ?? 0;

  if (forwardOffsetY !== 0) {
    root.rotation.y += forwardOffsetY;
  }

  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);

  if (size.y > 0.0001) {
    const s = targetHeight / size.y;
    root.scale.multiplyScalar(s);
    root.updateMatrixWorld(true);
  }

  // Recompute bounds after scaling and ground min.y to y = 0
  const groundedBox = new THREE.Box3().setFromObject(root);
  root.position.y -= groundedBox.min.y;
  root.updateMatrixWorld(true);

  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
        m.needsUpdate = true;
      }
    }
  });

  return root;
}

/**
 * Wraps embedded GLTF animations with a clean AnimationMixer controller.
 */
export function createClipController(root, animations = []) {
  if (!animations || !animations.length) return null;
  const mixer = new THREE.AnimationMixer(root);
  const actions = new Map();
  for (const clip of animations) {
    actions.set(clip.name.toLowerCase(), mixer.clipAction(clip));
  }
  let current = null;

  return {
    mixer,
    actions,
    play(name, fade = 0.14, loop = true) {
      const key = String(name || '').toLowerCase();
      const next = actions.get(key);
      if (!next || next === current) return !!next;
      next.reset();
      next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      next.clampWhenFinished = !loop;
      next.fadeIn(fade).play();
      if (current) current.fadeOut(fade);
      current = next;
      return true;
    },
    update(dt) {
      mixer.update(dt);
    },
  };
}

/**
 * Loads and caches a character .glb asset from MODEL_MANIFEST.
 * Returns { scene, animations, source: 'glb' } or null when unavailable.
 */
export async function loadCharacterModel(id) {
  const entry = MODEL_MANIFEST[id];
  if (!entry) return null;

  if (_cache.has(id)) {
    const cached = _cache.get(id);
    if (!cached) return null;
    const cloned = cached.cloneFn ? cached.cloneFn(cached.scene) : cached.scene.clone(true);
    return { scene: cloned, animations: cached.animations, source: 'glb', manifest: entry };
  }

  const addons = await _loadAddons();
  if (!addons) {
    console.warn(`[modelLoader] ${id}: GLTFLoader addons not vendored; using clean procedural fallback rig.`);
    _cache.set(id, null);
    return null;
  }

  try {
    const gltf = await new Promise((resolve, reject) => {
      addons.loader.load(entry.url, resolve, undefined, reject);
    });
    const normalized = normalizeModel(gltf.scene, {
      targetHeight: entry.targetHeight,
      forwardOffsetY: entry.forwardOffsetY,
    });
    _cache.set(id, {
      scene: normalized,
      animations: gltf.animations || [],
      cloneFn: addons.clone,
    });
    console.info(`[modelLoader] ${id}: loaded external model from ${entry.url} (targetHeight=${entry.targetHeight}).`);
    return {
      scene: addons.clone(normalized),
      animations: gltf.animations || [],
      source: 'glb',
      manifest: entry,
    };
  } catch (err) {
    console.warn(`[modelLoader] ${id}: ${entry.url} unavailable (${err?.message || 'load failed'}); using clean procedural fallback rig.`);
    _cache.set(id, null);
    return null;
  }
}
