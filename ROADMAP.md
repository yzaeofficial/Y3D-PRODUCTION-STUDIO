# Y3D Production Studio Roadmap

## Product definition

Y3D is a browser-based, Blender-inspired 3D production workspace. It is a lightweight, extensible production tool rather than a clone of every Blender subsystem. It must support general-purpose 3D scenes and reusable assets; Roblox-style characters and short-form storytelling are important use cases, not product limits.

**Primary workflow:** create/import assets → model and customize characters → rig and animate → compose scenes → add narration/audio/captions → export a video.

## Architecture baseline

- React + TypeScript + Vite for the application shell.
- Three.js through React Three Fiber and Drei for interactive 3D.
- Zustand for editor/application state; document history must be explicit and serializable.
- A versioned, validated `.y3d` project document. GLTF/GLB is the interchange format for 3D assets, not the project format.
- IndexedDB for local project persistence and autosave; browser downloads for project/asset export.
- Remotion for composition preview where it fits the browser runtime; FFmpeg/FFmpeg.wasm for media processing and MP4 export. Any server-side renderer must respect Vercel function limits.
- No required paid service, API key, or external account. Provider integrations remain optional and must work without credentials.
- Deploy previews only after relevant checks pass. Never deploy to production without explicit approval.

## Definition of done

A roadmap item is complete only when:
1. Its acceptance criteria are implemented in the app.
2. Relevant automated tests pass.
3. The production build passes.
4. The behavior has been exercised in a browser or through a documented test harness where possible.
5. The matching checkbox in this file is checked and `PROGRESS.md` records evidence and limitations.

Do not mark a feature complete because a button or panel merely exists. Known limitations must be recorded. Avoid destructive project migrations; version upgrades must have tested migrations or a clear rejection message.

---

## Stage 1 — Editor foundation

### 1.1 Application scaffold and engineering baseline
- [ ] Create Vite + React + strict TypeScript application.
- [ ] Add React Three Fiber, Drei, Three.js, Zustand, schema validation, and a test runner.
- [ ] Add formatting/lint/type-check/build/test scripts and a useful README.
- [ ] Establish a clean responsive dark-neutral editor design system, keyboard focus states, and accessible control labels.

**Acceptance criteria**
- `npm run build`, `npm run typecheck`, and `npm test` pass in CI or a reproducible local environment.
- No runtime console errors on the initial app load.
- The application renders at desktop and narrow mobile widths without horizontal page overflow.

### 1.2 Editor shell and workspace layout
- [ ] Build top application bar and action menus.
- [ ] Build central 3D viewport.
- [ ] Build Outliner, Properties, asset area, and timeline dock.
- [ ] Add responsive panel collapse/restore behavior for small screens.

**Acceptance criteria**
- Each panel has a clear purpose and functional controls.
- The viewport retains usable space when side panels are resized/collapsed.
- Panel visibility is reflected in application state and restored after reload.

### 1.3 Versioned project document
- [ ] Define the versioned `.y3d` document schema.
- [ ] Store scene objects, transforms, material references, asset metadata, editor settings, and stable IDs.
- [ ] Validate project files before loading and provide actionable errors for malformed/unsupported versions.
- [ ] Add migration hooks for future schema versions.

**Acceptance criteria**
- A project can be serialized, downloaded, loaded again, and compared without losing supported data.
- Invalid files are rejected without replacing the currently open project.
- Unknown future schema versions produce a clear compatibility error.

### 1.4 Undo/redo and document commands
- [ ] Implement command-based or snapshot-based history for document edits.
- [ ] Add undo/redo controls and keyboard shortcuts.
- [ ] Group continuous transform edits so dragging does not create hundreds of history entries.

**Acceptance criteria**
- Add, delete, transform, rename, and material changes can be undone and redone.
- Undo/redo availability is accurate at history boundaries.
- History does not mutate prior snapshots.

### 1.5 Autosave and local project management
- [ ] Persist projects in IndexedDB.
- [ ] Autosave after document edits with debouncing and a visible save state.
- [ ] Add new/open/recent project flows and explicit export/import.
- [ ] Handle storage quota and failed writes without silently losing the current session.

**Acceptance criteria**
- Reloading the app restores the last saved local project.
- Save status distinguishes saving, saved, and error.
- Exported project can be opened in a fresh browser context.
- Storage failures are surfaced and do not falsely show “Saved”.

### 1.6 Scene objects and selection
- [ ] Add cube, sphere, cylinder, cone, plane, and empty objects.
- [ ] Select objects in the viewport and Outliner.
- [ ] Support multi-selection and clear selection.
- [ ] Add rename, duplicate, delete, and parent/collection operations.

**Acceptance criteria**
- Viewport and Outliner selection remain synchronized.
- Object actions update the document, history, and autosave.
- Stable object IDs are preserved through save/load.

### 1.7 Transform and camera tools
- [ ] Add move, rotate, and scale gizmos.
- [ ] Add numeric transform inputs and reset controls.
- [ ] Add orbit, pan, zoom, frame-selected, and home-camera controls.
- [ ] Support keyboard shortcuts with visible shortcut hints.

**Acceptance criteria**
- Gizmos and numeric fields update the same transform state.
- Undo/redo covers gizmo and numeric edits.
- Camera navigation does not accidentally transform the selected object.
- Touch users can orbit, pan, and zoom without relying on hover.

### 1.8 Properties and scene hierarchy
- [ ] Show editable name, type, transform, visibility, and renderability.
- [ ] Implement collections/folders with expand/collapse and drag ordering.
- [ ] Add visibility and lock toggles.

**Acceptance criteria**
- Properties always describe the active selection.
- Collection visibility affects rendered descendants.
- Reordering/renaming hierarchy entries persists across reload.

### 1.9 GLTF/GLB interchange
- [x] Add a static binary GLB importer for triangle meshes, transforms, vertex normals, UVs, and basic PBR material values.
- [x] Add GLB export for visible primitives and imported triangle meshes.
- [x] Report unsupported textures, multi-material meshes, and embedded rig/animation data.
- [ ] Add automated fixture tests and browser-level GLB import/export round-trip verification.
- [ ] Add full material/texture round-trip and animated rig import in Stage 4.

**Acceptance criteria**
- Static triangle mesh geometry, transforms, normals, UVs, base color, roughness, and metalness are represented in the Y3D scene document.
- Import errors are visible and do not replace the current project; unsupported content is reported rather than silently claimed as preserved.
- Exported GLB can be reopened in Y3D and its supported geometry/material fields are retained.
- Rigging, animation, texture maps, and multi-material preservation remain explicit limitations until their later implementation tasks pass.

### 1.10 Stage 1 verification
- [ ] Add unit tests for document schema, history, and persistence.
- [ ] Add interaction tests for object creation, selection, transforms, and project round-trip.
- [ ] Add a browser smoke test for the main editor workflow.
- [ ] Verify a preview deployment after build/test gates pass.

**Acceptance criteria**
- All applicable Stage 1 checks pass.
- Evidence and remaining limitations are recorded in `PROGRESS.md`.

---

## Stage 2 — Modeling and materials

### 2.1 Editable mesh representation
- [ ] Define mesh edit state separate from rendered Three.js objects.
- [ ] Support object mode and mesh edit mode.
- [ ] Add vertex, edge, and face selection with clear visual feedback.

**Acceptance criteria**
- Selection changes are deterministic and do not mutate geometry by themselves.
- Mode changes preserve the underlying mesh.

### 2.2 Core mesh operations
- [ ] Move selected vertices.
- [ ] Extrude selected faces.
- [ ] Delete selected vertices/faces with valid topology cleanup.
- [ ] Duplicate and merge vertices within a configurable tolerance.
- [ ] Add subdivision/smoothing for supported geometry.

**Acceptance criteria**
- Operations update geometry and normals correctly.
- Degenerate or invalid operations are rejected safely.
- Undo/redo and project save/load preserve edited meshes.

### 2.3 Materials and texture inputs
- [ ] Add material creation and assignment.
- [ ] Expose base color, roughness, metalness, opacity, and emissive settings.
- [ ] Support imported image textures and embedded/project asset references.
- [ ] Preview changes in the viewport.

**Acceptance criteria**
- Material edits are undoable and autosaved.
- Texture references remain valid after project export/import.
- Missing textures show a recoverable warning.

### 2.4 Asset library
- [ ] Build a searchable local asset library.
- [ ] Save selected objects/materials as reusable assets.
- [ ] Add asset thumbnails and metadata.
- [ ] Place an asset into the active scene.

**Acceptance criteria**
- Reused assets are independently editable unless the user explicitly chooses linked behavior.
- Asset metadata survives project save/load.
- Search and placement work without a remote account.

### 2.5 Modeling verification
- [ ] Add tests for mesh operations, material persistence, and asset placement.
- [ ] Verify GLB export after mesh edits.
- [ ] Verify large-scene interaction remains responsive within documented limits.

**Acceptance criteria**
- No corrupt mesh results in the tested operation set.
- Test/build gates pass and limitations are recorded.

---

## Stage 3 — Character creator

### 3.1 Procedural character model
- [ ] Build a modular, parametric humanoid base from editable geometry.
- [ ] Separate body, head, hair, and clothing components.
- [ ] Keep generated meshes compatible with the Stage 4 rigging workflow.

**Acceptance criteria**
- A character is composed of scene objects with stable IDs.
- Character parameters regenerate the model without resetting unrelated scene data.
- Generated parts can be selected and inspected in the Outliner.

### 3.2 Appearance customization
- [ ] Add skin tone and body proportion controls.
- [ ] Add head/face shape controls and eye/face detail options.
- [ ] Add selectable hair styles and hair colors.
- [ ] Add clothing categories, color/material controls, and simple variants.

**Acceptance criteria**
- Changes are visible immediately and are undoable.
- Customization persists across save/load and GLB export to the supported extent.
- Controls have labels and numeric/color values, not decorative-only sliders.

### 3.3 Character presets and reuse
- [ ] Save, rename, duplicate, and load character presets.
- [ ] Add presets to scenes as new independent characters.
- [ ] Add a clear reset-to-base action.

**Acceptance criteria**
- A preset recreates the saved appearance and proportions.
- A newly placed character can be customized without changing the saved preset or other instances.

### 3.4 Character verification
- [ ] Test parameter boundaries, persistence, preset isolation, and GLB export.
- [ ] Verify characters can enter the rigging workflow.

**Acceptance criteria**
- All tested presets load without missing parts.
- No character editor control is counted complete unless it changes the model.

---

## Stage 4 — Rigging and animation

### 4.1 Humanoid rig
- [ ] Define a versioned humanoid skeleton/bone map.
- [ ] Generate a usable skeleton for supported procedural characters.
- [ ] Add skin binding/weights appropriate to the supported character mesh.
- [ ] Import supported skeletons and animations from GLTF.

**Acceptance criteria**
- Rig hierarchy is inspectable.
- Posing a bone updates the bound character mesh.
- Unsupported rigs fail with a clear error.

### 4.2 Pose and animation authoring
- [ ] Add bone selection and basic transform controls.
- [ ] Create, edit, and delete keyframes.
- [ ] Store keyframes with time, target, property, and interpolation.
- [ ] Add linear and eased interpolation.

**Acceptance criteria**
- Scrubbing to a frame applies the expected pose.
- Keyframes can be modified and undo/redo restores prior values.
- Animation data survives project save/load.

### 4.3 Timeline and playback
- [ ] Add time ruler, playhead, zoom, and playback controls.
- [ ] Add animation tracks and keyframe markers.
- [ ] Support play, pause, stop, loop, and frame stepping.
- [ ] Save/load reusable animation clips.

**Acceptance criteria**
- Playback is frame-time based and does not drift with UI re-renders.
- Timeline edits and playback remain synchronized.
- Clips can be applied to a compatible character.

### 4.4 Animation verification
- [ ] Add tests for interpolation, timeline evaluation, clip persistence, and playback boundaries.
- [ ] Verify imported GLTF animation playback.

**Acceptance criteria**
- Deterministic animation tests pass at fixed timestamps.
- Limitations for unsupported rigs/interpolation are documented.

---

## Stage 5 — Environment and scene production

### 5.1 Scene management
- [ ] Support multiple named scenes in one project.
- [ ] Add create, duplicate, rename, delete, and switch scene operations.
- [ ] Keep assets reusable between scenes.

**Acceptance criteria**
- Scene switching preserves each scene's content and camera settings.
- Unsaved scene edits are autosaved through the project document.

### 5.2 Environment tools
- [ ] Add editable terrain with bounded height editing.
- [ ] Add environment presets, sky/background settings, and ground materials.
- [ ] Add reusable building, vegetation, rock, and prop primitives/assets.
- [ ] Support object placement and simple duplication/scatter controls.

**Acceptance criteria**
- Terrain and placed assets are editable scene content, saved in the project, and exported where supported.
- Scatter operations have bounds and can be undone.

### 5.3 Lighting and cameras
- [ ] Add point, spot, and directional lights.
- [ ] Expose intensity, color, and shadow settings supported by the renderer.
- [ ] Add scene cameras with focal length/FOV and transform controls.
- [ ] Add active camera selection and camera preview.

**Acceptance criteria**
- Lighting changes update the viewport.
- Camera framing can be saved per scene.
- Exported GLB preserves supported lights/camera data where the format permits.

### 5.4 Scene sequencing
- [ ] Add scene order and duration metadata for video production.
- [ ] Add per-scene camera and animation selection.
- [ ] Preview scenes in sequence.

**Acceptance criteria**
- Sequence order and durations persist.
- Preview advances through the selected scene sequence predictably.

### 5.5 Environment verification
- [ ] Test scene switching, terrain persistence, lights, cameras, and sequencing.
- [ ] Verify performance with a documented reference scene.

**Acceptance criteria**
- All Stage 5 core behaviors pass in the reference scene.
- Performance limitations are measured and recorded.

---

## Stage 6 — Video production and export

### 6.1 Video sequence and composition model
- [ ] Define versioned tracks, clips, time ranges, layers, and transitions.
- [ ] Add scene/video clip placement and trim controls.
- [ ] Add a Remotion-backed composition preview for supported overlays and sequence elements.

**Acceptance criteria**
- A saved sequence reopens with the same clip order and timing.
- Preview time and editor playhead stay synchronized.
- Unsupported features are reported rather than silently omitted.

### 6.2 Narration and audio
- [ ] Add narration text/script blocks linked to scenes or characters.
- [ ] Support imported audio files for narration, music, and sound effects.
- [ ] Add track volume, mute/solo, trim, and basic fades.
- [ ] Provide a pluggable TTS adapter boundary; do not require paid credentials or silently send user text to a provider.
- [ ] Add browser speech preview only as an optional convenience, not as an export-quality audio substitute.

**Acceptance criteria**
- Uploaded audio can be placed, previewed, trimmed, and mixed.
- User text/audio remains local unless the user explicitly configures an external provider.
- Missing TTS credentials disable only provider generation and do not block imported narration.

### 6.3 Captions and titles
- [ ] Add title and caption clips with start/end timing.
- [ ] Add text, font, size, alignment, color, and placement controls.
- [ ] Support caption import/export using a documented subtitle format.

**Acceptance criteria**
- Captions render in the preview at the intended time.
- Caption timing and styling persist after save/load.
- Exported captions match the sequence timing.

### 6.4 Rendering and media export
- [x] Implement the initial browser render pipeline with Remotion Web Renderer, WebCodecs, and Mediabunny; preserve the Remotion composition as the render source.
- [x] Add H.264 MP4 export with the project's configured resolution and frame rate, plus AAC audio when audio tracks are present.
- [x] Add browser capability preflight, progress reporting, cancellation, completion feedback, and recoverable errors.
- [x] Add a browser-checked WebM fallback (VP9/Opus, then VP8/Opus) when MP4/H.264/AAC encoding is unavailable.

The exporter is client-side only. It checks MP4 first, then WebM codec combinations, before rendering; it does not require FFmpeg, a rendering server, or an external API. The selected container and matching filename extension are used for the downloaded file.

**Acceptance criteria**
- A short reference project renders to a playable video with picture, audio, and captions aligned.
- Export is tested in supported desktop browsers and degrades clearly on unsupported devices.
- Memory/time constraints are measured; large renders fail gracefully without losing the project.
- No claim of render completion is made before a playable output file is verified.

### 6.5 Optional voice/provider integrations
- [ ] Define provider interfaces and user-owned configuration storage.
- [ ] Add provider integration only where it can be used without hard-coded secrets.
- [ ] Document required credentials and costs before enabling an external provider.

**Acceptance criteria**
- Core video production works using imported voice/audio without any paid API.
- Provider failures do not corrupt scripts, clips, or audio already in the project.

### 6.6 End-to-end production verification
- [ ] Build a sample project with a character, animated scene, narration audio, music, and captions.
- [ ] Save, reload, and render the sample.
- [ ] Verify final video playback and timeline synchronization.
- [ ] Record the tested browser/device matrix and known limitations.

**Acceptance criteria**
- The complete supported workflow passes from asset creation to verified output video.
- Every Stage 1–6 roadmap checkbox is either complete with evidence or explicitly remains unchecked with a blocker in `PROGRESS.md`.

---

## Cross-stage quality gates

- [ ] Automated unit/integration tests for document, history, persistence, mesh, animation, sequence, and export logic.
- [ ] Browser smoke/E2E tests for the primary editor and production workflows.
- [ ] Keyboard accessibility, visible focus, semantic labels, and non-hover alternatives.
- [ ] Responsive layout checked at desktop, tablet, and narrow mobile widths.
- [ ] Error boundaries and recoverable import/save/export errors.
- [ ] No secrets committed; no paid integrations enabled without explicit approval.
- [ ] No production deployment without explicit approval.
- [ ] Final README covers setup, scripts, architecture, project format, browser support, and known limitations.


---

## Implementation snapshot (2026-12-24)

This section supplements the task-level acceptance criteria above. “Implemented” means code and a corresponding test or integration are present; it does not imply browser/device verification. Keep each acceptance checkbox open until its required evidence exists.

### Stage 1: Editor foundation
- Implemented: Vite/React/TypeScript app shell, R3F viewport, primitives, selection, transforms, Outliner/Inspector, undo/redo, versioned .y3d documents, autosave, multi-project browser, local storage fallback, GLB static import/export.
- Still open: IndexedDB/quota and recovery tests, browser E2E, full keyboard/accessibility audit, panel resizing/layout persistence, desktop/mobile visual verification, broader hierarchy operations.

### Stage 2: Modeling and materials
- Implemented: primitive-to-mesh conversion, vertex/edge/face selection, vertex moves/deletion, selected-edge midpoint splitting across all incident triangles with a shared midpoint and interpolated UVs, single-triangle inset with a three-triangle border and inner face, edge-connected face-region selection, region-aware triangle extrusion with shared displaced vertices and boundary-only side walls, triangle deletion/subdivision, tolerance-based vertex merging with a 27-cell neighbor search that preserves UV seams and hard-normal boundaries, boundary-aware Laplacian smoothing, selected-vertex UV offset editing and whole-mesh planar UV projection, basic PBR material fields, and local object/material asset persistence. Regression tests cover edge winding/UVs, inset winding/UVs, connected/disconnected face regions, shared-region extrusion boundaries and degenerate-face rejection, UV seam/hard-normal preservation during merging, normal preservation during face compaction, spatial bucket-boundary merging and open-surface boundary preservation.
- Still open: loop/ring selection, bevel and multi-face inset regions, multi-material and texture maps, UV unwrapping/packing, collections/parenting, large-mesh performance and GLB fixture browser verification.

### Stage 3: Character creator
- Implemented: procedural modular humanoid with brows, eyes, nose, mouth, ears and hair parts assigned to the Head bone, skin/hair/clothing colors, body proportion controls, six hair styles (short, long, spiky, curly, ponytail and bald), reusable character presets, per-character scene records, undoable generation/customization/deletion.
- Still open: broader facial-expression and clothing/accessory library, non-humanoid templates, full character import/export tests, appearance/accessibility polish and viewport visual verification.

### Stage 4: Rigging and animation
- Implemented: six-bone rigid-part hierarchy, selectable bone groups with undoable rigid-part pose controls, multi-part keyframe creation/removal, keyframe interpolation editing, frame stepping/loop playback, transform animation export, and GLB rigid-transform animation import with resampling into editable keyframes.
- Still open: weighted skeletal deformation/skin weights, parent constraints and rest-pose/pivot authoring, tangents/root motion, GLB skeletal animation round-trip, timeline zoom, and browser visual verification.

### Stage 5: Scene and environment production
- Implemented: multiple scenes, scene duplication with remapped object/character/rig/animation IDs, scene rename/delete/switch, per-scene background/ambient/sun/fog, studio/sunset/overcast/night environment presets, camera FOV and save-camera controls, deterministic terrain heightfield generator. Sequence preview applies each scene camera target and uses the active animation selection when it belongs to that scene.
- Still open: persistent point/spot light entities, terrain sculpt/paint/erosion tools, environment asset library, per-scene clip animation assignment, camera keyframe tracks, scene transition/camera-cut tools, broader performance verification.

### Stage 6: Video production
- Implemented: versioned scene-sequence clips, audio-file embedding into .y3d documents (25 MB per audio file), audio volume controls/native playback preview, SRT import/export, editable frame-based subtitle cues, and a Remotion Player composition that renders scene clips with transform keyframes through @remotion/three ThreeCanvas. Player scrubbing/playback drives the same frame clock as scene selection, audio, and subtitles. The browser exporter uses `@remotion/web-renderer` with WebCodecs/Mediabunny, selects H.264/AAC MP4 first and falls back to VP9/Opus then VP8/Opus WebM when supported, and has codec preflight, progress, cancellation, and completion/error states; ten exporter unit tests are included.
- Still open: browser/device verification of the Remotion 3D composition and MP4/WebM output, selection of a distinct animation per scene clip (currently the editor's active animation is used when it belongs to that scene, otherwise the first animation), audio timing verification with real files, visual caption review, memory behavior, and final file playback verification.

### Verification and deployment
- Do not mark the project complete until the CI run for the latest branch head passes and every roadmap acceptance item has evidence.
- Do not merge to main or deploy production without explicit approval.


## Current verified stage status (2026-12-24)

| Stage | Status | Evidence and open acceptance work |
| --- | --- | --- |
| 1. Editor foundation | Partial | Core shell, viewport, Zustand history, project schema and local persistence exist in `src/App.tsx`, `src/components/Viewport.tsx`, `src/store/editor-store.ts`, `src/lib/project.ts`, and `src/lib/persistence.ts`. Responsive/accessibility, quota recovery, and browser round-trip checks remain unverified. |
| 2. Modeling and materials | Partial | `src/lib/mesh.ts` includes midpoint edge splitting, single-triangle inset, edge-connected face-region selection, cohesive multi-face extrusion, selected-vertex UV offsets, and normalized whole-mesh planar UV projection, with topology/UV/connectivity tests; it also includes boundary-aware smoothing and tolerance-based merging that preserves UV seams and hard normals. `src/components/MeshEditorPanel.tsx` exposes face selection, edge split, inset, extrusion and UV controls. Loop/ring selection, bevel, multi-face inset, texture maps, UV unwrap/pack, and full verification remain open. |
| 3. Character creator | Partial | `src/lib/character.ts` builds facial parts (eyes, eyebrows, nose, mouth and ears) under the existing Head bone, with character appearance and proportion controls in `src/components/CharacterCreator.tsx`; builder and v6 serialization tests cover face groups, six hair variants and identity preservation. Non-humanoid templates, broader clothing options and browser/rig visual verification remain open. |
| 4. Rigging and animation | Partial | `src/components/RigPanel.tsx` supports rigid-part bone posing; `src/components/AnimationTimeline.tsx` supports frame stepping, looping, and interpolation edits; `src/lib/gltf.ts` imports rigid transform animations. Weighted deformation and full rig authoring remain open. |
| 5. Scenes and environments | Partial | `src/lib/environment-presets.ts` and `src/components/EnvironmentPanel.tsx` add tested environment presets; scene manager and terrain generator remain in place. Persistent light types and terrain sculpting remain open. |
| 6. Video production | Partial | `src/components/VideoComposition.tsx` renders animated 3D scene clips with transform keyframes, camera targets, audio and subtitles; `src/lib/video-sequence.ts` resolves clip and animation frames; `src/lib/video-export.ts` provides MP4-first WebCodecs/Mediabunny rendering with VP9/VP8 WebM fallback, codec preflight, progress, and cancellation. Automated tests and CI pass; real browser output, audio sync, and device compatibility remain unverified. |

Stage status is evidence-based and does not mean the stages meet their complete acceptance criteria.


## Dependency and license decisions (2026-12-23)

- Approved by the owner: Remotion under its individual Free License, subject to its proprietary license terms. `remotion` and `@remotion/player` are pinned to `4.0.550`; `@remotion/three` is pinned to `4.0.550` and is MIT-licensed. Remotion is not OSI open source. Its Free License eligibility and restrictions must be respected; do not offer user-supplied Remotion-code rendering as a service or sell/relicense a Remotion derivative.
- FFmpeg decision: the commonly used `@ffmpeg/core@0.12.10` npm package declares `GPL-2.0-or-later`, so it does not meet the approved LGPL-only condition and must not be added.
- An LGPL-only WebAssembly FFmpeg distribution (wasmpeg) is LGPL-2.1-or-later, but its published LGPL preset has no inter-frame video encoder; its high-level `encode()` path is for still/multi-image output and its FFmpeg-compatible `exec()` path is decode/filter-only, not a file muxer. It is not sufficient for sequence MP4 export. No FFmpeg/WASM package has been added.
- Approved and implemented: `@remotion/web-renderer@4.0.550` renders in-browser with WebCodecs and Mediabunny; the package version is aligned with the existing Remotion 4.0.550 packages. It uses Remotion's proprietary license already approved by the owner. Its transitive Mediabunny packages use MPL-2.0 (file-level copyleft obligations apply if covered source files are modified and distributed). The app declares individual Free License eligibility per render. Remotion client-side rendering sends operational telemetry including the render-triggering IP address, page origin/domain, and success/failure status; it does not send video content or project metadata. The Video Timeline discloses this before export.


## Implementation snapshot (2026-12-24, latest CI run #231)

- Editor foundation: video workspace is lazy-loaded; status bar now correctly identifies project format v6.
- Modeling: Laplacian smoothing with bounded strength/iterations, configurable merge tolerance, and searchable local asset library added with unit tests.
- Rigging: rigid-part bone pose controls; bone-bound object groups can be selected and keyframed together; keyframe add/remove/interpolation changes are undoable. Weighted skin deformation remains absent.
- GLB interchange: transform animation tracks are sampled into editable 24 FPS keyframes for supported rigid mesh nodes; skinned meshes remain static and are reported.
- Environments: four tested presets (studio, sunset, overcast, night).
- Video: Remotion Player preview renders actual scene clips, selected scene camera target, active animation where available, audio and subtitle cues on one frame clock. The browser exporter prefers H.264/AAC MP4 and checks VP9/Opus then VP8/Opus WebM when MP4 cannot be encoded. It uses the same 3D composition, audio tracks, and subtitle cues as the preview, with progress, cancellation, and format-correct downloads.
- Verification: GitHub Actions #231 passed `npm install` (117 packages added, 0 vulnerabilities), `npm run typecheck`, `npm test` (13 files / 99 tests), and `npm run build` on code head `d5d72a34281e827283d9ae8b5a780e9b0d6f860c`. The build still warns about chunks above 500 kB; the lazy video workspace is about 390.77 kB (122.26 kB gzip), with the AAC encoder in a separate on-demand chunk. Browser export and final media playback have not yet been verified.

---

## Finish-cycle status update (2026-12-25)

- Browser verification infrastructure is now implemented in `.github/workflows/ci.yml`, `playwright.config.ts`, and `e2e/editor.spec.ts`.
- Verified by GitHub Actions #313 on `studio-dev` head `edb257e2b5ad8a30fd680d864b50077ae4bf5014`: 14 unit-test files / 122 tests, typecheck, production build, and 3 Chromium browser tests all passed.
- Browser tests currently cover desktop object creation/save/reload, mobile viewport and properties-dock behavior, and Remotion ThreeCanvas preview rendering. Evidence screenshots are archived in the run #313 artifact.
- This does not yet verify actual MP4/WebM output, audio/subtitle synchronization, external media playback, or the full final acceptance project.
- The project document remains v6. The owner has approved v7 and related data structures; migration must be backup-first and tested before persistent v7 features are added.
- Remaining high-priority work is actual browser video export verification, per-clip animation assignment, v7 migration and skinning, modeling/material completion, environment/light/camera tools, persistence and accessibility, performance, and final end-to-end/release gates.
- Mobile default now collapses the properties dock and avoids horizontal page overflow. Tablet layout remains unverified.
- Vite still warns about chunks above 500 kB and an ineffective dynamic import of `VideoComposition.tsx`; see `docs/FINISH_PLAN.md` item 32.
- Owner Android test remains Owner-pending and is not an engineering blocker. Exact steps are in `docs/FINISH_PLAN.md`.

---

## Production export verification update (2026-12-25)

- Actual Chromium MP4 export is now verified by CI #331. It produced H.264/AAC at 1920×1080, 30 fps, duration 1.002667 s, with an audio stream starting at 0.000 s. ffprobe assertions and full ffmpeg decode passed.
- The test imports a generated narration WAV and SRT cue. Extracted frame inspection confirms subtitle visible at 0.25 s and absent at 0.75 s.
- Added scene clip start/duration editing, audio start-frame editing (new tracks default to frame 0), and duration recalculation.
- Browser evidence and the MP4 are archived in run #331: https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO/actions/runs/51752112294.
- License obligations are recorded in `docs/THIRD_PARTY_LICENSES.md`; Remotion and Mediabunny versions are pinned to the approved stack.
- Next: test WebM fallback and export failure/cancellation/memory behavior; then implement per-clip animation selection and v7 migration.

---

## Export fallback and resilience update (2026-12-25)

- CI #347 verifies real MP4 H.264/AAC and WebM VP9/Opus browser exports, including narration and timed captions. MP4 and WebM passed ffprobe assertions and full ffmpeg decode.
- WebM fallback is tested by forcing MP4 codecs unavailable in Chromium and verifying the actual downloaded `.webm` file.
- Browser resilience tests verify active export cancellation and simulated encoder memory failure feedback without losing the editor viewport.
- 14 unit-test files / 125 tests, typecheck, production build, and 7/7 Chromium browser tests passed.
- Evidence: https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO/actions/runs/51753617596.
- Next: per-clip animation assignment and backup-first v6-to-v7 migration, followed by weighted skeletal deformation, persistent lights, and remaining production features.
