# Y3D Production Studio Progress

Updated: 2026-12-24

## Repository and branch

- Repository: https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO
- Active branch: `studio-dev`
- Main/production branch remains untouched.
- Latest implementation head passing CI: `d9126532df5dd7c534d71c9f1f57efa39dc2b437`.
- Latest verified implementation CI: #293 (success) - https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO/actions/runs/51409061978. `npm install` reported 0 vulnerabilities; typecheck passed; all 14 test files / 122 tests passed; production build passed.
- Documentation-only updates after the tested implementation head passed GitHub Actions #234 (success) - https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO/actions/runs/51402883111; later progress notes record the Vercel preview audit.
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
- [x] Boundary-aware Laplacian smoothing preserves open boundaries and vertices incident to non-manifold edges; smoothing regression test added.
- [x] Tolerance-based vertex merge searches neighboring spatial buckets, including positions across cell boundaries; regression test added.
- [x] Split one selected edge at its midpoint, splitting all incident triangles while sharing the midpoint vertex and interpolating UVs; topology winding and invalid-edge tests added.
- [x] Inset one selected triangle into a three-triangle border and inner face; preserve winding and interpolate UVs with a bounded inset factor.
- [x] Select edge-connected face regions from one or more selected triangle faces; disconnected mesh islands remain separate.
- [x] Extrude adjacent selected triangles as one cohesive region, sharing displaced vertices and adding side walls only along region boundaries; reject degenerate selected faces.
- [x] Offset UVs on selected mesh vertices while preserving geometric positions, topology and normals; allow out-of-range UV values for tiling.
- [x] Generate normalized whole-mesh planar UV coordinates along the X, Y or Z projection plane, centering degenerate plane dimensions at 0.5.
- [x] Keep coincident vertices separate during merge when UV coordinates or authored normals differ; preserve UV and normal attributes during compaction.

### Stage 3
- [x] Procedural modular humanoid character generation.
- [x] Skin, hair and clothing colors; short, long and spiky hair; body proportion controls.
- [x] Character metadata and appearance stored inside scene documents.
- [x] Procedural faces include brows, eyes, nose, mouth and ears, all assigned to the existing Head bone.
- [x] Character builder tests cover face-part bone membership, hair variants and stable IDs during appearance rebuilds.
- [x] Expand hair styles to six options (short, long, spiky, curly, ponytail, bald) and validate all values in v6 project round-trip tests.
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

- [x] Re-run CI on the MP4/WebM exporter head: GitHub Actions #231 passed install, typecheck, 99 tests, and production build.
- [x] Re-run CI on mesh topology hardening commit `72864361ed26b643c807d903f9d6c5d6aedd603d`: GitHub Actions #240 passed install, typecheck, 101 tests, and production build.
- [x] Re-run CI on edge split commit `34e869eb4039acf66ea89d12913be7c4a3b4cfd9`: GitHub Actions #246 passed install, typecheck, 103 tests, and production build.
- [x] Re-run CI on triangle inset commit `964a69c12962bd03ff8aedeee3823a6baf4dc93d`: GitHub Actions #251 passed install, typecheck, 105 tests, and production build.
- [x] Re-run CI on connected-face selection commit `6d442f655ac3ac800b392606d54dfe50e92492a0`: GitHub Actions #258 passed install, typecheck, 107 tests, and production build.
- [x] Re-run CI on region-aware extrusion commit `9d0154839d6ad756a02b08a23123858c9a60533b`: GitHub Actions #264 passed install, typecheck, 110 tests, and production build.
- [x] Re-run CI on UV offset commit `e7d74d0de311d458a1ef8bd5ac35b17c81ef924c`: GitHub Actions #269 passed install, typecheck, 112 tests, and production build.
- [x] Re-run CI on planar UV projection commit `69891de183e186d48f098f49bb2cd155b19aaa68`: GitHub Actions #276 passed install, typecheck, 114 tests, and production build.
- [x] Re-run CI on attribute-aware merge commit `3fc4e09bd0cd879ce6b54db3c17f57758f47ac0d`: GitHub Actions #280 passed install, typecheck, 118 tests, and production build.
- [x] Re-run CI on procedural face-detail commit `7f92fdbaf67e2f20389666f71913c2a7b7e051db`: GitHub Actions #285 passed install, typecheck, 121 tests, and production build.
- [x] Re-run CI on expanded hair-style commit `d9126532df5dd7c534d71c9f1f57efa39dc2b437`: GitHub Actions #293 passed install, typecheck, 122 tests, and production build.
- [ ] Browser verification of GLB import/export and animation export.
- [ ] IndexedDB-specific, quota, reload recovery and cross-session project tests.
- [ ] Browser E2E for editor, mesh tools, character workflow, animation timeline, scene management and audio/SRT editing.
- [ ] Manual desktop and Android layout/accessibility checks.
- [x] Add Remotion composition preview and sequence-aware 3D scene playback driven by timeline scrubbing/playback, with scene transform keyframes, audio tracks and subtitles sharing the composition frame clock. Unit tests cover sequence-to-scene/frame mapping.
- [ ] Verify Remotion 3D playback, audio and subtitles in a real browser; animation selection currently uses the first animation clip in each scene.
- [x] Implement browser-only MP4-first video export through `@remotion/web-renderer@4.0.550`, WebCodecs, and Mediabunny. It preflights H.264/AAC, falls back to VP9/Opus then VP8/Opus WebM, renders the same Remotion scene/audio/subtitle composition, reports progress, supports cancellation, and uses the correct file extension.
- [ ] Verify an actual playable MP4/WebM in supported desktop and Android browsers, including 3D canvas capture and real audio/subtitle synchronization.
- [ ] Continue remaining Stage 2–5 acceptance items listed in ROADMAP.md.

## Next

1. Verify the exporter in a real browser: render a short 3D sequence with an animated object, an audio track, and SRT captions; confirm the downloaded file plays and timing is correct.
2. Test cancellation, unsupported-codec messaging, memory behavior, and output download in desktop Chrome and Android Chrome.
3. Verify project schema v6 migration, scene deletion/clip references, GLB animation export, audio/SRT persistence and project size limits.
4. Continue remaining Stage 1–5 modeling, rigging and environment acceptance tasks that do not require project format v7; Stage 2 priorities are loop/ring selection, bevel, seam-aware UV unwrapping/packing and texture assignment; Stage 3 priorities are expanded expressions, clothing/accessories and non-humanoid templates.
5. Revisit the bundle-size warning and large WebCodecs encoder chunks; retain lazy loading so the editor shell does not load the exporter until the video workspace/export path is used.
6. Consider a preview deployment only after the full relevant checks pass and deployment capacity is available. Production remains approval-gated.

## Known bugs, limitations and blockers

- Vercel previously rejected new deployments after the deployment API daily limit was reached. The READY preview is older than current code; no deployment of current code has been verified.
- The container cannot resolve GitHub, so local clone/npm install/build are unavailable. Use GitHub Actions as the build/test source until a working local environment is available.
- The successful CI build emits a Vite chunk-size warning: the main JavaScript chunk is about 788.63 kB minified (220.60 kB gzip); the AAC encoder chunk is about 1,132.68 kB minified (293.35 kB gzip). These are build warnings, not failures; lazy loading and encoder chunk size still need performance review.
- No browser screenshot or manual device test has been performed.
- IndexedDB fallback and persistence paths have unit coverage for localStorage, but IndexedDB transaction/quota recovery is not yet fully tested.
- Static GLB import does not preserve texture images, multi-material meshes, rigs, skinning or imported animation clips. GLB transform animation export code exists but requires a successful full round-trip test.
- Rigid character bones currently organize part bindings; they do not implement weighted skeletal deformation.
- The terrain generator creates a procedural heightfield; there is no terrain sculpt/paint interface yet.
- Audio files are embedded in the project as data URLs. This is portable but increases .y3d file size; individual imports are limited to 25 MB and project-wide limits need testing.
- The first MP4 export implementation is present and CI-tested, but no browser render has yet been run; actual MP4 output, audio/caption synchronization, browser compatibility, file playback, memory use and Android behavior remain unverified.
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
- Remotion 4.0.550 with @remotion/player, @remotion/three, and @remotion/web-renderer is used for preview and initial browser MP4 export. All Remotion packages are pinned to the same exact version. The Web Renderer uses WebCodecs and Mediabunny; its transitive Mediabunny packages are MPL-2.0. No FFmpeg core was added because the common core is GPL-licensed and the audited LGPL-only candidate lacks a suitable video encoder.
- Client-side Remotion rendering sends telemetry including the render-triggering IP address, page origin/domain, and success/failure; no video content or project metadata is collected. This disclosure is shown beside the Export MP4 control.
- Use `studio-dev` for incomplete changes. Do not merge or production-deploy without explicit approval.
- No paid services, external AI providers or secrets are introduced without approval.


## Latest follow-up (2026-12-24): cohesive multi-face extrusion

- Reworked `extrudeMeshFaces` in `src/lib/mesh.ts` to build a single selected-face region. Selected source vertices receive one shared displaced vertex, using the normalized sum of adjacent selected face normals; UVs are duplicated for the new top vertices when available.
- Extruded top faces reuse those shared vertices. Side walls are emitted only where a selected edge is on the source mesh boundary or is shared with at least one unselected face. Internal edges between selected faces no longer receive duplicate walls.
- Boundary wall winding is taken from the selected face, including when the unselected neighbor appeared first in the source index buffer. Degenerate selected triangles are rejected before geometry mutation.
- Added tests for a two-triangle square: the region has eight total vertices, two top triangles, and four perimeter side walls; the shared diagonal has no side wall. Another test confirms boundary-wall orientation when only the second face is selected, and a third test covers degenerate input.
- GitHub Actions #264 passed on `9d0154839d6ad756a02b08a23123858c9a60533b`: install (117 packages; 0 vulnerabilities), typecheck, 13 test files / 110 tests, and production build. The Vite large-chunk warning remains; main JS is about 793.85 kB (221.78 kB gzip), AAC encoder about 1,132.68 kB (293.35 kB gzip).
- No project format change. Visual inspection of extruded meshes and dense-mesh performance remain unverified.

## Latest follow-up (2026-12-24): expanded character hair styles

- Extended the existing `HairStyle` union and creator options with `curly`, `ponytail` and `bald`; existing `short`, `long` and `spiky` values remain unchanged.
- Added seven generated curl spheres for curly hair, a ponytail cylinder/tie, and a bald option that omits the hair cap. All generated parts remain regular scene objects and hair parts continue binding to the existing Head bone.
- Updated the v6 character appearance validator to accept the new enum values without adding a field or changing document version.
- Added builder tests for each variant, and a project round-trip test for all six hair values through `serializeProject` and `parseProject`.
- GitHub Actions #293 passed on `d9126532df5dd7c534d71c9f1f57efa39dc2b437`: install (117 packages; 0 vulnerabilities), typecheck, 14 test files / 122 tests, and production build.
- Vite retains the existing >500 kB bundle warnings. Main JS is about 798.55 kB (222.95 kB gzip); AAC encoder is about 1,132.68 kB (293.35 kB gzip).
- No schema version change. Character hair silhouettes and proportions still require viewport review; curly and ponytail forms are low-poly procedural approximations, not detailed hair meshes.

## Latest follow-up (2026-12-24): procedural character face details

- Expanded `buildPartSpecs` in `src/lib/character.ts` with left/right eyebrows, nose, mouth and ears as ordinary generated scene parts. These objects use existing scene object kinds and color fields; no new project schema fields were added.
- Added all facial parts to the existing Head bone's `objectIds` so rigid-part posing moves the full head assembly. Fixed the key suffix matching for left/right eyebrow and ear part names.
- Cached the result of `buildPartSpecs` within `buildCharacter` so object generation and bone binding use the same computed part list without rebuilding it twice.
- Added `src/lib/character.test.ts`: checks generated facial parts and Head bone membership, long/spiky hair variants, unique object IDs, and persistence of character/bone/shared part IDs when appearance is regenerated.
- GitHub Actions #285 passed on `7f92fdbaf67e2f20389666f71913c2a7b7e051db`: install (117 packages; 0 vulnerabilities), typecheck, 14 test files / 121 tests, and production build. Vite's large-chunk warning remains.
- No project format change. Actual appearance, proportions, head pose and rigging still require visual verification in the browser.

## Latest follow-up (2026-12-24): attribute-aware vertex merging

- Updated `mergeMeshVertices` to require both position proximity and compatible optional per-vertex attributes before welding. UVs must match within `1e-6`; authored normals must also match within `1e-6`. Coincident vertices with different UV coordinates remain separate as texture seams, and vertices with different normals remain separate as hard edges.
- `compactMesh` now retains UV and normal arrays while remapping referenced vertices. `deleteMeshFaces` passes the original attributes through compaction, so deleting faces no longer drops surviving normals.
- Merge input validates that optional UV and normal arrays have exactly two and three values per vertex respectively.
- Added tests for preserving UV seams, merging matching UV/normal duplicates, preserving differing hard-edge normals, and retaining normals after face deletion.
- GitHub Actions #280 passed on `3fc4e09bd0cd879ce6b54db3c17f57758f47ac0d`: install (117 packages; 0 vulnerabilities), typecheck, 13 test files / 118 tests, and production build.
- Vite retains its existing large-chunk warning; main JS is about 797.08 kB (222.52 kB gzip) and AAC encoder about 1,132.68 kB (293.37 kB gzip). No project format change.

## Latest follow-up (2026-12-24): planar UV projection

- Added `projectMeshUVs(mesh, projectionAxis)` in `src/lib/mesh.ts`. It projects the entire mesh onto YZ (X), XZ (Y), or XY (Z), normalizes each plane dimension independently to 0–1, and centers a zero-range dimension at 0.5. Existing position/index/normal data is preserved and a complete UV array is written.
- `src/components/MeshEditorPanel.tsx` adds a projection-axis selector and “Project whole mesh” action. The UI explains that this is a single planar projection, not seam-aware unwrapping or packing.
- Unit tests cover XY and YZ axis mappings, normalization, degenerate projection dimensions, invalid axis, and non-finite positions.
- Initial CI #275 caught a stale test identifier after renaming the degenerate projection fixture; corrected the fixture reference. GitHub Actions #276 passed on `69891de183e186d48f098f49bb2cd155b19aaa68`: install (117 packages; 0 vulnerabilities), typecheck, 13 test files / 114 tests, and production build.
- Vite continues to warn about large chunks; main JS is about 796.47 kB (222.39 kB gzip), AAC encoder about 1,132.68 kB (293.35 kB gzip). No project format change.
- This is whole-mesh planar mapping only. UV seams, islands, unwrapping/packing, image texture assignment, painting and viewport visual verification remain open.

## Latest follow-up (2026-12-24): selected-vertex UV offset editing

- Added `moveMeshUVs(mesh, vertexIndices, delta)` in `src/lib/mesh.ts`. It requires a complete UV array and finite U/V offsets, moves only valid selected mesh vertices, preserves geometry/topology/normals, and intentionally allows values outside 0–1 for texture tiling.
- `src/components/MeshEditorPanel.tsx` adds U/V numeric controls and a “Move selected UVs” action. It is enabled only when at least one vertex is selected and the mesh has UV data. The existing store mesh update provides undo history.
- Tests cover per-vertex isolation, preservation of geometry/index/normal arrays, missing UVs, invalid offsets and empty selections.
- GitHub Actions #269 passed on `e7d74d0de311d458a1ef8bd5ac35b17c81ef924c`: install (117 packages; 0 vulnerabilities), typecheck, 13 test files / 112 tests, and production build. Vite's large-chunk warning remains; main JS is about 795.14 kB (222.04 kB gzip), AAC encoder about 1,132.68 kB (293.35 kB gzip).
- No project format change. This is UV translation only; UV unwrap/pack, image texture assignment, painting and visual UV verification remain unimplemented.

## Latest follow-up (2026-12-24): connected face selection

- Added `getConnectedMeshFaces(mesh, startFaceIndices)` in `src/lib/mesh.ts`. It builds adjacency from shared undirected triangle edges and returns the full connected face region(s) for valid starting faces. Disconnected islands remain independent; multiple valid seeds can be combined; duplicate/invalid seeds are filtered.
- Added `setSelectedFaces` to the editor store. It validates selected indices against the active editable mesh and clears vertex/edge selections when switching to face selection.
- `src/components/MeshEditorPanel.tsx` now exposes “Select linked faces”, enabled after at least one face is selected.
- Added unit tests for a four-triangle connected region, isolated/disconnected islands, multiple seeds, and empty/invalid seed lists.
- Initial CI #257 caught invalid escaped template-literal syntax in the edge key construction before tests ran. Replaced it with explicit string concatenation. GitHub Actions #258 passed on `6d442f655ac3ac800b392606d54dfe50e92492a0`: install (117 packages; 0 vulnerabilities), typecheck, 13 test files / 107 tests, and production build. Vite retains its large-chunk warning; main JS is about 792.83 kB (221.51 kB gzip), AAC encoder about 1,132.68 kB (293.35 kB gzip).
- No project format change. Browser selection visuals and performance on large meshes remain unverified.

## Latest follow-up (2026-12-24): single-triangle inset

- Added `insetMeshFace(mesh, faceIndex, insetFactor)` in `src/lib/mesh.ts`. It validates the selected triangle and a bounded factor between 0 and 0.5, creates three inner vertices toward the face centroid, triangulates the surrounding border, preserves the original face winding, and interpolates UVs when present.
- `src/components/MeshEditorPanel.tsx` exposes the action only when exactly one triangle is selected; the inset factor is editable and invalid values disable the action.
- Added unit coverage for expected vertex/triangle/UV counts, interpolated inner vertex positions and UVs, winding on every output triangle, and invalid inset amount/face index.
- GitHub Actions #251 passed on `964a69c12962bd03ff8aedeee3823a6baf4dc93d`: install (117 packages; 0 vulnerabilities), typecheck, 13 test files / 105 tests, and production build. Vite retains its existing chunk-size warning.
- No project format change. This implementation intentionally insets one triangle at a time; connected multi-face inset regions and bevel remain open.

## Latest follow-up (2026-12-24): selected-edge splitting

- Added `splitMeshEdge(mesh, edge)` in `src/lib/mesh.ts`. The tool validates endpoints and edge existence, adds one midpoint vertex, interpolates the midpoint UV when present, and splits every incident triangle while preserving original winding. It leaves unaffected triangles unchanged.
- Added two unit tests covering a shared edge between two triangles, midpoint reuse, UV interpolation, triangle winding, invalid endpoints, and valid-but-unconnected edges.
- `src/components/MeshEditorPanel.tsx` now exposes “Split selected edge at midpoint”; it is enabled only when exactly one edge midpoint is selected. The existing `updateMeshData` history action makes the operation undoable and clears stale mesh selections.
- Initial CI #245 failed because the non-existent-edge test used an out-of-range vertex index; that assertion was corrected with a valid unconnected vertex. GitHub Actions #246 passed at `34e869eb4039acf66ea89d12913be7c4a3b4cfd9`: install (117 packages; 0 vulnerabilities), typecheck, 13 test files / 103 tests, production build. Build retains the known Vite chunk-size warning.
- No project schema change. Visual verification in the browser and performance checks on dense meshes remain open.

## Latest follow-up (2026-12-24): mesh topology robustness

- Branch: `studio-dev`; mesh implementation commit `987747d3226c9a4e577abf96cb50132fb34301f4`; regression test commit `ec055116e51b9a225e4803eaa3be89d9ffd500bd`; test-fixture boundary correction commit `72864361ed26b643c807d903f9d6c5d6aedd603d`.
- Fixed `smoothMesh`: it now builds undirected edge-use counts and keeps vertices fixed when incident to a boundary edge or a non-manifold edge. This corrects the previous degree-based approximation, which could move boundary vertices with three or more neighbors. Interior vertices continue using the bounded Laplacian update.
- Fixed `mergeMeshVertices`: spatial hashing now uses floor-based cells and checks all 27 neighboring cells, selecting the closest candidate within the configured Euclidean tolerance. This avoids missing close vertices when they lie on opposite sides of a cell boundary.
- Added two regression tests: an open triangle fan confirms the interior center moves while the perimeter stays fixed; a pair of near-coincident vertices across a `0.0001` cell boundary confirms the merge maps both to one vertex.
- GitHub Actions #239 passed the initial two-file change (13 files / 101 tests), but code review showed its merge fixture landed inside one floor-based cell. The fixture was corrected in a separate commit; GitHub Actions #240 then passed on the final code head `72864361ed26b643c807d903f9d6c5d6aedd603d`: `npm install` (117 packages added; 0 vulnerabilities), `npm run typecheck`, `npm test` (13 files / 101 tests), and `npm run build`. The main JS bundle is about 788.63 kB (220.60 kB gzip), and the AAC encoder chunk is about 1,132.68 kB (293.35 kB gzip); Vite still warns about chunks above 500 kB.
- No project format change was required. Browser mesh interaction and large-mesh performance remain unverified. The Vercel deployment API quota remains exhausted, so no new preview was created for this commit.
- Next: continue Stage 2 topology work with loop/ring selection or edge beveling that fits the triangle representation; keep export browser testing and final physical-device verification owner-gated.

## Last session (2026-12-24)

- Branch: `studio-dev`; baseline code/documentation head was `e7d583155f541e30aea0341a87039830ec32995d`. The initial exporter batch was committed as `2a71a2043a397bc92e360ebe0015a7e361f25ae1` (export service), `9dbd15d6406db0fee9ca1a4c547c221c339d8e1f` (tests), `9dde786bc40791cabe60490ac38175394278b20e` (dependency), `682810015f42d87b1c6bfec0a83669cfae56c7be` (timeline UI), `91ab7ae0a17b71a7347bc1d194b309e58b6700d0` (styles), and `3943c0da9267e19ad47e2acdeb3649cc5b559eab` (typed composition wrapper).
- WebM fallback follow-up commits: `822a10ce6ca31d1ca1dcd27c31c1aa1b17ad4caa` (MP4/WebM capability selection and result type), `b7af70bafa78ce611cdb96abe3358970fa2379e1` (fallback tests), `61c0e54b2add02a25643ed90fb9d5196042f9675` (format-aware timeline controls), `89ab65816aab7c4b84cd5d9d50e6fd669c990dd3` (styles), `d6dfdb41a8700dc10e9a66f029749c2166440a94` (browser-managed dimension handling), `525a6213c09381e0fadf1ab761259247e4ce7269` (dimension test), `34683c635f4897b587252e531cacd76cf75709a8` (format-neutral statuses), and `d5d72a34281e827283d9ae8b5a780e9b0d6f860c` (fallback messaging/result handling).
- Owner approved browser WebCodecs rendering through Remotion Web Renderer and its MPL-2.0 Mediabunny dependencies. `@remotion/web-renderer@4.0.550` was added, aligned with existing Remotion packages.
- Implemented `src/lib/video-export.ts`: validates video settings, checks H.264/AAC MP4 first, then VP9/Opus and VP8/Opus WebM, renders the same 3D composition with audio/subtitle tracks, uses the approved individual Free License key, reports render progress, supports cancellation, verifies a nonempty Blob, and downloads with the selected container's file extension. Ten exporter unit tests cover settings, filename handling and fallback selection. `src/components/VideoTimeline.tsx` adds Export Video/Cancel controls, format-aware progress and error/completion messages, and a client-render telemetry disclosure. `src/styles.css` styles the new controls.
- First CI run #219 at `91ab7ae0a17b71a7347bc1d194b309e58b6700d0` exposed one TypeScript component-props mismatch. Fixed it with a wrapper typed to the renderer's record-based props and preserved the specific `VideoCompositionProps` type inside the wrapper.
- GitHub Actions #220 passed at `3943c0da9267e19ad47e2acdeb3649cc5b559eab`: `npm install` passed (117 packages added; 0 vulnerabilities reported); `npm run typecheck` passed; `npm test` passed (13 files / 95 tests); `npm run build` passed. Vite still warns about chunks above 500 kB. Notable generated chunks: video timeline 389.90 kB (121.98 kB gzip); AAC encoder 1,132.68 kB (293.36 kB gzip); main index 788.26 kB (220.43 kB gzip). The Web Renderer is dynamically imported only when export is requested. No dependency lock file existed in the repo.
- Latest GitHub Actions #231 passed at `d5d72a34281e827283d9ae8b5a780e9b0d6f860c`: `npm install` passed (117 packages added; 0 vulnerabilities reported); `npm run typecheck` passed; `npm test` passed (13 files / 99 tests); `npm run build` passed. Vite still warns about chunks above 500 kB. Notable generated chunks: video timeline 390.77 kB (122.26 kB gzip); AAC encoder 1,132.68 kB (293.36 kB gzip); main index 788.26 kB (220.43 kB gzip).
- Documentation: latest ROADMAP update commit `fd1b9d259267be6c7f93ee6fa533facf2030c028`; latest PROGRESS documentation commit is this update. Both remain on `studio-dev`.
- Local checkout and npm commands remain unavailable because the container cannot resolve `github.com`. GitHub Actions is the verified build/test source. No browser-render test or physical Android test has been performed. Vercel Git integration automatically created preview attempts for intermediate `studio-dev` commits. The most recent inspected preview (`d6dfdb4`) failed because its build used the prior odd-dimension test while the following commit removed that hardcoded constraint; the corrected test is included in the later code head and GitHub CI #231 passed. Vercel currently has no deployment for the tested exporter head `d5d72a3` or the following documentation-only branch updates; the READY previews found point to older intermediate commits and must not be treated as current. One explicit preview-only deployment request from the current branch was blocked by Vercel with `402 payment_required`: the Hobby team's `api-deployments-free-per-day` quota is exhausted (more than 100 deployments; 24-hour retry window). No new deployment was created. Billing/plan settings were not changed; `main` remains untouched.
- Telemetry: Remotion client-side rendering sends the render-triggering IP address, page origin/domain, and render success/failure for license accountability; it does not send video content or project metadata. The Video Timeline discloses this before export.
- Next: verify an actual short MP4 or fallback WebM render in a supported browser, then verify 3D canvas capture, audio/subtitle sync, cancel/error behavior, downloaded-file playback, memory behavior and Android Chrome. Do not mark the browser export done until those checks are evidenced.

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

## Finish-cycle update (2026-12-25)

- Created `DECISIONS.md` with owner-approved v7, weighted skinning, persistent lights/per-clip animation, Remotion/Mediabunny licensing, no-paid-resource, and gated-release decisions.
- Created `docs/FINISH_PLAN.md` with the 34-item Definition of Done, ordered backlog, decision links, current evidence, blockers, and Owner Android test steps.
- Added pinned `@playwright/test` and a Chromium CI job. Browser suite covers desktop object creation/save/reload, narrow-mobile viewport/dock behavior, and Remotion 3D preview canvas/WebGL.
- Added Vite preview script and CI artifact upload for screenshots, traces, and reports.
- Fixed mobile panel default (collapsed at narrow widths), contained the stage toolbar's horizontal scrolling, and removed the collapsed dock from layout so it no longer expands document scroll width.
- GitHub Actions #313 passed on `studio-dev` head `edb257e2b5ad8a30fd680d864b50077ae4bf5014`: 14 test files / 122 unit tests passed, typecheck passed, production build passed, and 3/3 Chromium browser tests passed. `npm install` reported 0 vulnerabilities.
- Browser evidence artifact for run #313: https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO/actions/runs/51749728267. It contains desktop, mobile, and Remotion 3D preview screenshots under `docs/evidence/`.
- Remaining: actual MP4/WebM export and ffprobe verification; audio/subtitle timing; per-clip animation; v7 migration/backup; weighted skinning; remaining modeling/material/character/environment features; persistence/accessibility/tablet/large-mesh checks; bundle warning; final end-to-end and release gates.
- Current build warning: chunks larger than 500 kB and `VideoComposition.tsx` is statically imported by `VideoTimeline.tsx` while also dynamically imported by `video-export.ts`, so it is not split as intended.
- `main` remains untouched at `818a8ae5c398acf53042456ae59faf6f0ad7866c`; `studio-dev` is 315 commits ahead and 0 behind. No merge or production deployment.

## Browser export verification update (2026-12-25)

- Replaced the `Audio` re-export from `remotion` (which resolves to unsupported `Html5Audio` in client rendering) with `Audio` from `@remotion/media@4.0.550`.
- Added clip start/duration controls and audio start-frame controls. Newly imported audio starts at frame 0 by default; sequence duration recalculates when clips/audio move or trim.
- Added a Playwright end-to-end export test using a one-second scene clip, generated narration WAV, and SRT caption. The test exports a real MP4 and stores it under `docs/evidence/`.
- CI #331 passed on code head `b2ba2de1352595b02ca781bc88ed38d0c00da4b8`: 14 test files / 123 tests passed, typecheck and build passed, 4/4 Chromium tests passed, ffprobe checks passed, and ffmpeg decoded the entire file.
- Verified export: H.264/AAC MP4, 1920×1080, 30/1 fps, video duration 1.000 s, audio starts at 0.000 s and duration 1.002667 s, container duration 1.002667 s. MP4 SHA-256 `e30fd175e7aa2bd6d6c796eae2c6b12ce19a9d83c5ecaddf0bd758bae592bd36`.
- Extracted frame inspection confirms the 0–0.5 s caption appears at 0.25 s and is absent at 0.75 s. Artifact: https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO/actions/runs/51752112294.
- Added `docs/THIRD_PARTY_LICENSES.md` documenting Remotion Free License conditions, Mediabunny MPL-2.0 obligations, encoder notices, and excluded GPL FFmpeg core.
- Remaining: WebM fallback, export cancellation/error/memory tests, animation-frame capture, per-clip animation assignment, and all v7/modeling/rigging/environment/quality tasks. External-player playback remains unverified.
- Vite warnings remain: chunks above 500 kB and ineffective dynamic import of `VideoComposition.tsx`.

## Export fallback and resilience update (2026-12-25)

- Added a real WebM fallback browser test that disables MP4 codec support and exports VP9/Opus with narration and a timed SRT caption.
- CI #347 passed on `studio-dev` head `2339266aa3910892ff01d206383af378363e5f70`: 14 test files / 125 unit tests, typecheck, production build, 7/7 Chromium browser tests, MP4 and WebM ffprobe checks, and full ffmpeg decoding.
- MP4 evidence: H.264/AAC, 1920×1080, 30 fps, video 1.000 s, audio starts at 0.000 s and lasts 1.002667 s, container 1.002667 s. SHA-256 `a7ab61b3b3dc89bd9cd8d99f2213abaafdf0c7d782f3e0ab10c4d7f9e243d8d9`.
- WebM evidence: VP9/Opus, 1920×1080, 30 fps, container 1.020 s, audio start -0.007 s within codec priming tolerance. SHA-256 `ebd7071a6795d828556e89ef9f8e7bc0de3f3812a8b0da51b28e32736d7b16fb`. Extracted frame shows caption.
- Added browser cancellation and simulated encoder memory-limit tests; cancellation restores idle controls, and memory failure provides recovery guidance while keeping the viewport usable.
- CI evidence/artifacts: https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO/actions/runs/51753617596.
- Remaining: animated-frame capture, per-clip animation assignment, v7 migration and weighted skinning, persistent lights, remaining modeling/material/character/environment work, persistence/accessibility/tablet/large-mesh checks, bundle warnings, full acceptance project, and owner Android external-player check.
- Vite warnings remain: chunks above 500 kB and ineffective dynamic import of `VideoComposition.tsx`.
