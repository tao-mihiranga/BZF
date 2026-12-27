// Minimal permissive DOM for headless boot testing of js/main.js.
// Installs document/window globals before main.js is imported.

function makeClassList() {
  const set = new Set();
  return {
    add: (...c) => c.forEach((x) => set.add(x)),
    remove: (...c) => c.forEach((x) => set.delete(x)),
    toggle: (c, force) => {
      const on = force === undefined ? !set.has(c) : !!force;
      if (on) set.add(c); else set.delete(c);
      return on;
    },
    contains: (c) => set.has(c),
    _set: set,
  };
}

function makeStyle() {
  const target = {};
  return new Proxy(target, {
    get(t, p) {
      if (p === 'setProperty') return (k, v) => { t[k] = v; };
      if (p === 'removeProperty') return (k) => { delete t[k]; };
      if (p in t) return t[p];
      return '';
    },
    set(t, p, v) { t[p] = v; return true; },
  });
}

function makeCtx2d(canvas) {
  const target = { canvas };
  return new Proxy(target, {
    get(t, p) {
      if (p in t) return t[p];
      if (p === 'measureText') return () => ({ width: 10 });
      if (p === 'createLinearGradient' || p === 'createRadialGradient' || p === 'createConicGradient' || p === 'createPattern') {
        return () => ({ addColorStop() {} });
      }
      if (p === 'getImageData') return () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 });
      if (p === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
      const fn = () => undefined;
      t[p] = fn;
      return fn;
    },
    set(t, p, v) { t[p] = v; return true; },
  });
}

// one shared stand-in parent so el.parentElement.classList etc. never crash
let _sharedParent = null;
function sharedParent() {
  if (!_sharedParent) {
    _sharedParent = {
      classList: makeClassList(),
      style: makeStyle(),
      addEventListener() {},
      appendChild: (c) => c,
    };
  }
  return _sharedParent;
}

export function makeElement(tag = 'div') {
  const listeners = {};
  const el = {
    tagName: String(tag).toUpperCase(),
    children: [],
    style: makeStyle(),
    classList: makeClassList(),
    dataset: {},
    disabled: false,
    value: '',
    innerHTML: '',
    textContent: '',
    offsetWidth: 800,
    offsetHeight: 400,
    clientWidth: 800,
    clientHeight: 400,
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    removeEventListener(type, fn) {
      if (listeners[type]) listeners[type] = listeners[type].filter((f) => f !== fn);
    },
    dispatchEvent(ev) { (listeners[ev.type] || []).forEach((f) => f(ev)); return true; },
    click() {
      (listeners.click || []).forEach((f) => f({ type: 'click', stopPropagation() {}, preventDefault() {}, target: el }));
    },
    appendChild(c) { el.children.push(c); return c; },
    removeChild(c) { el.children = el.children.filter((x) => x !== c); return c; },
    remove() {},
    get parentElement() { return sharedParent(); },
    get parentNode() { return sharedParent(); },
    querySelectorAll: () => [],
    querySelector: () => null,
    setAttribute() {}, getAttribute: () => null, removeAttribute() {},
    focus() {}, blur() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 800, bottom: 400, width: 800, height: 400, x: 0, y: 0 }),
    _listeners: listeners,
  };
  return el;
}

export function makeCanvas() {
  const canvas = makeElement('canvas');
  canvas.width = 300;
  canvas.height = 150;
  canvas.getContext = () => makeCtx2d(canvas);
  canvas.toDataURL = () => 'data:,';
  return canvas;
}

const registry = new Map();

export function installDOM() {
  globalThis.document = {
    readyState: 'complete',
    hidden: false,
    body: makeElement('body'),
    documentElement: makeElement('html'),
    createElement: (tag) => (String(tag).toLowerCase() === 'canvas' ? makeCanvas() : makeElement(tag)),
    createElementNS: (ns, tag) => makeElement(tag),
    getElementById: (id) => {
      if (!registry.has(id)) registry.set(id, makeElement('div'));
      return registry.get(id);
    },
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener() {}, removeEventListener() {},
    _registry: registry,
  };
  globalThis.window = {
    innerWidth: 390,
    innerHeight: 844,
    devicePixelRatio: 2,
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: () => 0,
    cancelAnimationFrame() {},
    AudioContext: undefined,
    webkitAudioContext: undefined,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  };
  try {
    Object.defineProperty(globalThis, 'navigator', {
      value: { maxTouchPoints: 5, userAgent: 'node' },
      configurable: true, writable: true,
    });
  } catch { /* navigator already exists in Node */ }
  globalThis.requestAnimationFrame = () => 0;
  return { document: globalThis.document, window: globalThis.window };
}
