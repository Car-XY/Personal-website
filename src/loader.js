// Fades out the loading screen that src/loader.html put in the page. Does nothing if it is already gone.
export function hideLoader() {
  const loader = document.getElementById('loader');
  if (!loader || loader.classList.contains('is-done')) return;
  loader.classList.add('is-done');
  setTimeout(() => loader.remove(), 400);
}

// For pages without the 3D scene: wait until the font and the given picture can be shown, but never long.
export function hideLoaderWhenDrawn(image, limit = 1500) {
  const font = document.fonts?.load('700 16px "Overpass Variable"'), settled = Promise.allSettled([font, image?.decode?.()]);
  Promise.race([settled, new Promise(resolve => setTimeout(resolve, limit))]).then(hideLoader);
}
