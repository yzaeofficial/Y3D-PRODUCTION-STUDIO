# Y3D Production Studio Progress

Updated: 2026-12-23

## Repository and branch

- Repository: https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO
- Active branch: `studio-dev`
- Main/production branch remains untouched.
- Implementation head before this documentation update: `7fec1b3cd8096ffe3165eef06e9ddc13869484ac`
- Latest verified GitHub Actions run for that implementation head: #169 (success) - https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO/actions/runs/51334072930
- The original empty-repository inspection, initial ROADMAP, and PROGRESS setup were completed.
- No production deployment has been made.

## Done (implemented)

### Stage 1
- [x] Vite + React + TypeScript application shell and responsive editor layout.
- [x] Three.js / React Three Fiber viewport, grid, axes, lights, orbit/pan/zoom and transform gizmos.
- [x] Primitive creation, object selection, multiselect, duplicate, delete, rename, visibility and numeric transforms.
- [x] Inspector, Outliner, grid toggle, home view and frame-selected controls.
- [x] Zustand undo/redo with bounded document history.
- [x] Versioned .y3d serialization, parsing and schema migration.
- [x] Debounced local autosave, recent-project browser, new/open project and project naming.
- [x] IndexedDB primary persistence with localStorage fallback and legacy migration code.
- [x] Static GLB triangle mesh import/export implementation and unsupported-content reporting.

### Stage 2
- [x] Primitive geometry conversion into editable mesh data.
- [x] Vertex, edge midpoint and triangle face selection.
- [x] Vertex translation, vertex deletion, triangle face extrusion/deletion, subdivision and coincident-vertex merge.
- [x] Basic material fields: base color, roughness and metalness.
- [x] Local persistent reusable object and material asset library.

### Stage 3
- [x] Procedural modular humanoid character generation.
- [x] Skin, hair and clothing colors; short, long and spiky hair; body proportion controls.
- [x] Character metadata and appearance stored inside scene documents.
- [x] Undoable create/customize/rename/delete actions and reusable character presets.

### Stage 4
- [x] Six-bone rigid-part hierarchy generated for procedural characters.
- [x] Versioned animation clips and object transform keyframes.
- [x] Linear and eased transform interpolation with unit tests.
- [x] Animation timeline with clip creation, playback, frame scrubbing and keyframe add/remove.
- [x] Viewport animation preview and GLB animation export implementation.

### Stage 5
- [x] Multi-scene create, duplicate, rename, switch and delete actions.
- [x] Scene duplication remaps object, character, bone, animation, track and keyframe IDs.
- [x] Per-scene background, ambient/sun intensity, fog and camera settings.
- [x] Save-current-camera action.
- [x] Deterministic procedural terrain heightfield mesh with normals and UVs.

### Stage 6
- [x] Versioned video sequence document containing scene clips, audio tracks and subtitle cues.
- [x] Add/remove scene clips and audio tracks with undoable history.
- [x] Import audio as embedded data URLs with per-file size guard, native playback preview and volume adjustment.
- [x] SRT subtitle import/export and frame-based subtitle cue editing.

## In progress

- [ ] Re-run and pass CI on the current branch head after schema-v6 and scene/video timeline additions.
- [ ] Browser verification of GLB import/export and animation export.
- [ ] IndexedDB-specific, quota, reload recovery and cross-session project tests.
- [ ] Browser E2E for editor, mesh tools, character workflow, animation timeline, scene management and audio/SRT editing.
- [ ] Manual desktop and Android layout/accessibility checks.
- [x] Add Remotion composition preview and sequence-aware 3D scene playback driven by timeline scrubbing/playback, with scene transform keyframes, audio tracks and subtitles sharing the composition frame clock. Unit tests cover sequence-to-scene/frame mapping.
- [ ] Verify Remotion 3D playback, audio and subtitles in a real browser; animation selection currently uses the first animation clip in each scene.
- [ ] Implement real MP4 rendering. The default `@ffmpeg/core` package is GPL-2.0-or-later, not LGPL-only; the audited LGPL-only wasmpeg build lacks video encoders. Do not add a GPL core.
- [ ] Continue remaining Stage 2–5 acceptance items listed in ROADMAP.md.

## Next

1. Inspect the latest CI result for the current head and fix any TypeScript, unit-test or Vite build failures.
2. Verify project schema v6 migration, including old project, object/material/character asset wrappers and video timeline validation.
3. Add tests for scene deletion/clip references, animation GLB export, audio/SRT import persistence and project size limits.
4. Implement sequence-aware viewport playback and Remotion composition preview.
5. Add a real browser MP4 path: capture/render the scene sequence, mix embedded audio, render subtitles, encode via FFmpeg, and test browser support, cancellation and memory limits.
6. Revisit remaining Stage 1–5 modeling/rig/environment acceptance tasks and gather desktop/mobile screenshots.
7. After a green quality gate, create a new preview only when Vercel deployment quota is available. Production remains approval-gated.

## Known bugs, limitations and blockers

- Vercel previously rejected new deployments after the deployment API daily limit was reached. The READY preview is older than current code; no deployment of current code has been verified.
- The container cannot resolve GitHub, so local clone/npm install/build are unavailable. Use GitHub Actions as the build/test source until a working local environment is available.
- The successful CI build emits a Vite chunk-size warning: the main JavaScript chunk is about 1.70 MB minified (about 480 kB gzip). This is not a build failure, but needs code-splitting/performance work before release.
- No browser screenshot or manual device test has been performed.
- IndexedDB fallback and persistence paths have unit coverage for localStorage, but IndexedDB transaction/quota recovery is not yet fully tested.
- Static GLB import does not preserve texture images, multi-material meshes, rigs, skinning or imported animation clips. GLB transform animation export code exists but requires a successful full round-trip test.
- Rigid character bones currently organize part bindings; they do not implement weighted skeletal deformation.
- The terrain generator creates a procedural heightfield; there is no terrain sculpt/paint interface yet.
- Audio files are embedded in the project as data URLs. This is portable but increases .y3d file size; individual imports are limited to 25 MB and project-wide limits need testing.
- Scene clips/audio/subtitles are editable but are not yet composed into a rendered video. MP4 output is not implemented.
- Remotion is integrated for browser composition preview under the approved individual Free License. FFmpeg/WASM is not integrated because the standard package core is GPL-licensed and the audited LGPL-only build lacks video encoders.
- No paid AI narration provider has been connected. External provider use requires explicit approval and credentials.

## Decisions

- Native .y3d project format is versioned; current schema is intended to be version 6.
- Version 1–5 project documents migrate forward, with default PBR values, character records, rig/animation structures, scene environment/camera settings and an empty video timeline added as needed.
- Project storage is local-first: IndexedDB primary, localStorage fallback.
- GLB is the 3D interchange format; .y3d is the editable native project.
- Scene clips reference scene IDs; scene duplication re-maps all contained identifiers and sequence deletion removes dangling references.
- Audio assets are embedded in the .y3d JSON for portability, guarded to 25 MB per file.
- Use R3F for viewport, Zustand for editor state and bounded document history.
- Rigid-part animation is a first implementation, not a replacement for a complete weighted skeletal animation system.
- Remotion 4.0.550 with @remotion/player and @remotion/three is used for deterministic scene composition preview. The LGPL-only FFmpeg core candidate currently lacks video encoding; no encoder is selected for MP4.
- Use `studio-dev` for incomplete changes. Do not merge or production-deploy without explicit approval.
- No paid services, external AI providers or secrets are introduced without approval.


## Last session

- Branch: `studio-dev`; starting head `61ea4326dbc91a7051719675034cb6e0ff9cfac9`; code-fix head `73dfef331624c4ca31ddc07a614cb3032b255411`; session documentation commits `acb4779ce0c5ab3af720d9aea35281af66324059` (ROADMAP) and `58b86b8e873f42367977ba89ddf8319df0578c51` (PROGRESS).
- Repository synchronization: inspected the remote `studio-dev` branch head. A local checkout/pull could not be completed because the container cannot resolve `github.com` (git clone failed with DNS resolution error). GitHub Actions checked out the exact remote SHA.
- Changed files: `src/store/editor-store.ts` (added missing video timeline type imports), `src/components/RigPanel.tsx` (removed unused map index), and `src/lib/terrain.test.ts` (made optional expected length explicit). Three small commits were pushed to `studio-dev`; `main` was not modified.
- Baseline commands from GitHub Actions run #151 at `61ea4326dbc91a7051719675034cb6e0ff9cfac9`: `npm install` passed (106 packages, 0 vulnerabilities); `npm run typecheck` failed; `npm test` and `npm run build` were skipped.
- Follow-up commands from GitHub Actions run #154 at `73dfef331624c4ca31ddc07a614cb3032b255411`: `npm install` passed (106 packages, 0 vulnerabilities); `npm run typecheck` failed only on missing `remotion`, `@remotion/player`, and `src/lib/video-export.ts`; `npm test` and `npm run build` were skipped.
- Local verification: attempted `git clone --branch studio-dev --single-branch https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO.git /tmp/y3d-studio`; failed because this environment could not resolve `github.com`. No local npm commands or browser tests were possible.
- License review: Remotion uses a proprietary/source-available license, not an OSI-approved open-source license. Individuals are eligible for its Free License, but the terms include restrictions on redistribution/derivative licensing and rendering services. FFmpeg upstream is LGPL 2.1+ by default with optional GPL components; no exact WASM build has been selected or audited. No new dependencies were added.
- Still unverified: test suite, production build, browser behavior, scene-sequence playback, animated MP4 output, audio/subtitle synchronization, desktop/mobile layouts, and all physical Android checks.
- Next: clear the Remotion license approval gate or choose a different preview implementation; then restore a green typecheck, run tests/build, and continue with sequence-aware 3D playback. Before adding FFmpeg, audit the exact WASM package/build and enabled codecs/filters.
- Decisions waiting for owner: approve use of Remotion under its proprietary Free License and restrictions, and approve an LGPL-only FFmpeg WASM build after its exact package/build configuration is audited; or decline either dependency and authorize an alternative. No paid service or production deployment has been initiated.


## Last session

- Branch: `studio-dev`; starting head `36d9b182e0906791681287c26dafe9448581a3ba`; implementation head tested by CI `7fec1b3cd8096ffe3165eef06e9ddc13869484ac`.
- Owner approval received for Remotion under its individual Free License and an LGPL-only FFmpeg build, subject to auditing the exact core. No paid service was approved or added.
- Changed files: `package.json` (pinned `remotion`, `@remotion/player`, and `@remotion/three` to 4.0.550); `src/lib/video-sequence.ts` and its tests (sequence frame-to-scene and animation frame resolution); `src/components/VideoComposition.tsx` (real R3F scene composition with deterministic transform-keyframe rendering, audio and subtitles); `src/components/VideoTimeline.tsx` (play/pause/scrub sequence preview, removed non-existent still-frame MP4 export path); `src/styles.css`; `src/lib/project.test.ts` (current schema assertion v6); `src/lib/subtitles.ts` (fixed end timestamp parsing when SRT timing contains whitespace after arrow); `src/lib/persistence.ts` (character asset validation now supplies required v6 scene environment/camera); removed obsolete `src/lib/video-export.test.ts` because no exporter module existed.
- Exact CI commands on GitHub Actions run #169 at `7fec1b3cd8096ffe3165eef06e9ddc13869484ac`: `npm install` passed (109 packages installed; 0 vulnerabilities reported); `npm run typecheck` passed; `npm test` passed (9 files, 72 tests); `npm run build` passed (typecheck, tests, Vite production build). Build warning: main bundle 1,704.55 kB minified / 479.85 kB gzip, above the 500 kB warning threshold.
- Fixes uncovered by the first full test run: current-format test expected v5 instead of v6; SRT parser passed an empty timestamp token when the right side had leading whitespace; character library asset validation omitted the required v6 scene environment and camera. All are fixed and covered by the passing suite.
- License review: `remotion` and `@remotion/player` are governed by Remotion's proprietary Free License for eligible individuals; owner approved use. `@remotion/three` 4.0.550 is MIT. The common `@ffmpeg/core@0.12.10` declares GPL-2.0-or-later and is excluded. The LGPL-only wasmpeg build currently documents no video encoders for H.264/HEVC/VP8/VP9/AV1, so it cannot meet MP4 export requirements. No FFmpeg package added.
- Still unverified: actual browser rendering of the ThreeCanvas composition; real audio/subtitle synchronization; browser performance and memory; export file generation; Android/desktop workflows; screenshots. The CI build does not substitute for browser testing.
- Next: test the Remotion scene composition in a browser and correct any runtime issues; add per-clip animation selection if needed without changing project schema v6; then continue rigging, lighting, and environment acceptance tasks. Investigate browser-native WebCodecs + MP4 muxing only after approval for that architecture change.
- Decisions waiting for owner: approval to replace the planned FFmpeg MP4 path with browser-native WebCodecs plus a compatible MP4 muxer if no LGPL-only FFmpeg build can encode MP4; otherwise MP4 export remains blocked. Android physical test and visual approval remain owner-only gates.


## Last session

- Branch: `studio-dev`; tested code head `f57f7bd53f6ea0d47019ac1496406df86f0012e9`; CI run #211 succeeded at that exact SHA. Session documentation commits: ROADMAP `b8fa6f41e84be99f4318c5a09cfd577466f3523b`, PROGRESS `dab135eb274da971f613af005f94c3706cc92b4d`. Latest branch head before this note: `dab135eb274da971f613af005f94c3706cc92b4d`. `main` remains untouched.
- Changed files: `src/lib/rig.ts` and tests; `src/components/RigPanel.tsx`; `src/store/editor-store.ts` and tests (rig pose, multi-part keyframes, interpolation editing); `src/components/AnimationTimeline.tsx`; `src/lib/mesh.ts` and tests; `src/components/MeshEditorPanel.tsx`; `src/lib/assets.ts` and tests; `src/components/AssetLibrary.tsx`; `src/lib/environment-presets.ts` and tests; `src/components/EnvironmentPanel.tsx`; `src/lib/gltf.ts` and tests; `src/App.tsx`; `src/components/VideoComposition.tsx`; `src/components/VideoTimeline.tsx`; `src/styles.css`.
- Exact GitHub Actions commands at run #211: `npm install` passed; `npm run typecheck` passed; `npm test` passed (12 files, 89 tests); `npm run build` passed. Bundle output: `index` 788.23 kB minified / 220.43 kB gzip; lazy `VideoTimeline` 385.32 kB / 120.49 kB gzip; R3F chunk 546.73 kB / 145.28 kB gzip. Vite still reports chunks above 500 kB.
- Local checkout/pull and local commands remain unavailable because the execution container cannot resolve `github.com`; GitHub Actions checked out the exact remote branch commit.
- License audit: Remotion Free License remains owner-approved; `@remotion/three` is MIT. Standard `@ffmpeg/core` is GPL-2.0-or-later and excluded. Published `@wasmpeg/core` is LGPL-2.1-or-later, but its LGPL build has no inter-frame video encoder and its high-level encode path is not a video file muxer.
- Still unverified: browser runtime of R3F inside Remotion Player, real audio/subtitle synchronization, GLB animation sampling in a real browser, desktop/Android behavior, screenshots, and MP4 export.
- Next: owner decision on browser-side MP4 rendering via Remotion `@remotion/web-renderer` (WebCodecs + Mediabunny) instead of FFmpeg. The package's transitive Mediabunny components are MPL-2.0; no package was added. After that gate, continue the next non-blocked work.
- Decisions waiting for owner: approve the WebCodecs/Mediabunny rendering path and MPL-2.0 dependencies, or require FFmpeg-only and accept that an LGPL-only published WASM build currently cannot produce inter-frame MP4. Later, a project format v7 approval will be needed for persistent lights, skin weights, and per-scene animation assignments. Android physical test and visual approval remain owner-only gates.
