# Asset sources

- Audi R8 geometry: [Mayawaaan/AudiR8](https://github.com/Mayawaaan/AudiR8), `public/Audi.glb`. Adapted with navy paint, material adjustments, mesh simplification and Draco compression. The distributed Car-XY model removes front/rear rings, four wheel logos and the side badge; its original number plates are replaced with blank rectangles and neutral Car-XY overlays. The upstream repository does not include a license declaration or identify the original model creator. Confirm the model's redistribution license before making the site public or reusing the asset elsewhere.
- Horn: [user-supplied car horn recording](https://www.youtube.com/watch?v=iFPBhBRMyfw&t=2s), trimmed to the audible 01.02–02.80 passage with short click-free edge fades. Replayed locally by the horn buttons or H key.
- Anchor and Kera thumbnails: screenshots/Devpost artwork supplied by Cary, resized and encoded as WebP without changing the depicted content.
- Bridge simulator pictures (`public/images/projects/bridge-sim.webp`, `bridge-test.webp`): from Cary’s own public repository, `car-xy/civ102-goats-bridge-sim`, resized, cropped and encoded as WebP.
- Tracked hand (`public/images/hand-landmarks.svg`): an original drawing made by `scripts/hand-landmarks.mjs`, showing the 21 joints that hand-tracking models usually find.
- U of T Formula Racing thumbnail: Cary’s supplied LiDAR cone-detection screenshot, cropped to remove viewer controls and encoded as WebP.
- Cone labelling screenshot (`public/images/teams/utfr-labelling.webp`): supplied by Cary, cropped to the app itself and encoded as WebP.
- Draco decoder: bundled with Three.js, Apache 2.0; see `public/draco/LICENSE.txt`.
- Engine recording: [user-supplied Audi R8 recording](https://www.youtube.com/watch?v=Ah05hcKbTiQ), 00:22–00:34, as a seamless 11.88-second mono PCM loop. Decode the source to PCM16 at 44.1 kHz as `tmp/new-r8-source.wav`, run `python scripts/prepare-cruise-loop.py`, then downmix with `ffmpeg -i engine-cruise.wav -ac 1`. Confirm the recording's reuse permission before public redistribution.
- Wind, passing traffic, rumble strip, indicator relay and LiDAR sweep, geese: synthesized in the browser (`src/audio.js`), no recordings.
- Highway, trees, traffic, footbridges, Humber Bay Arch Bridge, lake, towers, landmarks, geese, cones, tyre stacks, excavator and skyline: original procedural Three.js geometry and canvas textures (`src/world/`). No downloaded models.
- The route follows real landmarks along the eastbound Gardiner Expressway in order (Humber Bay Arch Bridge, High Park, Exhibition Place wind turbine, Rogers Centre, CN Tower, Toronto Islands), at shortened distances. It is not a survey of the road.
- 3D name letters: outlines of Overpass Black (SIL Open Font License), stored in `src/world/name-letters.json`.
- Road signs: original canvas drawings in the style of Ontario highway signs (`src/signs.js`).
- `public/images/drive-poster.webp`: a frame of the opening scene, used by the still version.
- `public/images/arrival.webp` and `public/images/share.jpg`: frames of the closing and opening scenes, for the portfolio page and link previews.
- Font: Overpass (SIL Open Font License), served from this site through `@fontsource-variable/overpass`.
- Facts: Cary's candidate profile of Dec 17, 2026. Résumé PDF: supplied by Cary.
