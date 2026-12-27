# Cary Li · caryli.work

Hey, I’m Cary. This is my portfolio, told as a drive down the 401. Scroll, and my car pulls off the shoulder, merges onto the highway and passes signs that say what I do. Built with React and Three.js.

## Two pages

- **The drive** (`/`): scroll-driven. The car starts parked in front of my name, merges onto the 401, and slows down for one sign at a time. At the Formula Racing exit the view switches to what a LiDAR sees, with a box around every cone. It starts in the morning and ends in the late afternoon, with Toronto on the horizon.
- **The full portfolio** (`/portfolio/`): a plain, fast page with no 3D.

Things to try: click a sign to open it, click the car (or press H) to honk, press L for the LiDAR view, and use the strip of road on the right to jump ahead. Reduced motion, data saver, `?view=static`, or a WebGL failure all show a still version with the same signs.

## Run it locally

Use Node.js 20.19+ on the 20.x line, or 22.12 or later.

```sh
npm ci
npm run dev
```

Run `npm test` for the tests. `npm run build` builds both pages into `dist/` (`dist/index.html` and `dist/portfolio/index.html`), and `npm run preview` serves that build.

## Where to make changes

| What | Where |
| --- | --- |
| Facts, projects, teams, awards, links | `src/data.js` |
| Captions, scroll timing, camera and car path | `src/drive-story.js` |
| Sign artwork and wording | `src/signs.js` |
| Road, trees, traffic, bridges, skyline, sky | `src/world/` |
| How the straight road is bent into curves and hills | `src/world/bend.js` |
| The LiDAR view | `src/world/lidar.js` |
| Car, lighting and the render loop | `src/DriveScene.jsx`, `src/car-*.js` |
| Sound | `src/audio.js` (the scene calls `audio.frame` once per drawn frame) |
| Page layout | `src/DriveStory.jsx`, `src/drive.css`, `src/Portfolio.jsx`, `src/portfolio.css` |
| Colours and type | `src/tokens.css` |

Add `?debug` to the URL to expose the scene as `window.__drive`. Set `__drive.paused = true`, change `__drive.progress.current` or `__drive.intro.current`, and call `__drive.step(1 / 60)` to draw exact frames.

The model, decoder, and audio files are served locally. See [ASSETS.md](ASSETS.md) for credits and how to rebuild the model and audio.
