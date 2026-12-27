// Node ESM resolve hook: maps the browser import-map specifiers to local files
// so js/main.js (and the postprocessing addons) can be imported in Node.
export async function resolve(specifier, context, nextResolve) {
  if (specifier === 'three') {
    return { url: new URL('./three-stub.mjs', import.meta.url).href, shortCircuit: true };
  }
  if (specifier.startsWith('three/addons/')) {
    const rel = specifier.slice('three/addons/'.length);
    return { url: new URL(`../../vendor/three/addons/${rel}`, import.meta.url).href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
