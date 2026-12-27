// three.js stub for headless boot testing.
// Re-exports the real vendored three build, but replaces WebGLRenderer with a
// permissive no-op stub so Game can be constructed without a GPU / browser.
export * from '../../vendor/three/three.module.js';

function makeRenderer(canvas) {
  const base = {
    domElement: canvas || null,
    shadowMap: { enabled: false, type: 0 },
    capabilities: { isWebGL2: true, maxTextureSize: 4096, maxTextures: 16, precision: 'highp' },
    info: { render: { calls: 0, triangles: 0 }, memory: { geometries: 0, textures: 0 } },
    outputColorSpace: 'srgb',
    toneMapping: 0,
    toneMappingExposure: 1,
    autoClear: true,
    getPixelRatio: () => 1,
    getSize: (v) => (v && typeof v.set === 'function' ? v.set(800, 600) : { width: 800, height: 600 }),
    getDrawingBufferSize: (v) => (v && typeof v.set === 'function' ? v.set(800, 600) : { width: 800, height: 600 }),
    getContext: () => null,
    getRenderTarget: () => null,
    getClearColor: (v) => v,
    getClearAlpha: () => 1,
    setPixelRatio() {}, setSize() {}, setAnimationLoop() {}, setRenderTarget() {},
    render() {}, clear() {}, clearColor() {}, clearDepth() {}, dispose() {},
    compile() {}, compileAsync: async () => {}, resetState() {},
  };
  return new Proxy(base, {
    get(t, p) {
      if (p in t) return t[p];
      const fn = () => undefined;
      t[p] = fn;
      return fn;
    },
    set(t, p, v) { t[p] = v; return true; },
  });
}

export class WebGLRenderer {
  constructor(opts = {}) {
    return makeRenderer(opts.canvas);
  }
}
