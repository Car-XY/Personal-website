// When to skip the 3D drive and show the still version.
export function prefersStaticVisuals({ reducedMotion = false, saveData = false, search = '' } = {}) {
  return reducedMotion || saveData || new URLSearchParams(search).get('view') === 'static';
}
