# Y3D Production Studio Progress

Updated: 2026-12-23

## Repository and branch

- Repository: https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO
- Active development branch: `studio-dev`
- Production branch: `main` (do not merge or deploy to production without explicit approval)
- Initial commit: `6af15461ee2f505b416f3130e6361a203bb94a0b`
- Roadmap source: original docs commit `d07efd5e371044a52be92d62e542219a2cd89146`
- Scaffold commit: `4016e36efd699ab5624fa519fd05f3084eeee7c1`
- CSS type declaration fix: `e6e73d70ded4684ac17d3d0801359754a3476571`
- Build-gate update: `98921382b5214b556ed5dc8977e414f8261d0ade`
- CI workflow: `284ad66156efcd132455bbf35737fe6fa7d5c7ce`

## Done

- [x] Inspected the repository and confirmed its initial state.
- [x] Authored the Stage 1–6 roadmap with task-level acceptance criteria.
- [x] Created the initial Vite + React + TypeScript application scaffold.
- [x] Added Three.js, React Three Fiber, Drei, and Zustand.
- [x] Implemented the initial responsive editor shell, 3D viewport, primitive objects, viewport/Outliner selection, numeric transforms, and inspector fields.
- [x] Added version 1 `.y3d` document creation, serialization, and validation.
- [x] Added IndexedDB persistence with a localStorage fallback when IndexedDB is unavailable.
- [x] Added debounced autosave and visible save state.
- [x] Added document undo/redo and keyboard shortcuts.
- [x] Added `.y3d` file open/export flows.
- [x] Added starter unit tests for project parsing/serialization and document history.
- [x] Added a GitHub Actions quality workflow.
- [x] Added the missing Vite client declaration needed for CSS imports.
- [x] Verified one Vercel preview build on `studio-dev` reached READY. It built commit `e6e73d70ded4684ac17d3d0801359754a3476571`, ran TypeScript and Vite production bundling, and transformed 575 modules.

## In progress

- [ ] Stage 1.1: full quality gate. The READY preview predates the latest `package.json` change that adds `npm test` to the Vercel build command; unit tests have not yet been evidenced as executed in a remote build.
- [ ] Stage 1.2: editor shell. Desktop and responsive styles exist, but no screenshot-based browser review has been completed, and panel state persistence/resizing is not implemented.
- [ ] Stage 1.3: project format. Version validation and JSON round-trip tests exist; project migration support, full assets/material metadata, and malformed-file interaction testing remain.
- [ ] Stage 1.4: history. Basic snapshot undo/redo exists and has tests in source; remote test execution is still pending. Continuous gizmo drag grouping and history boundaries need further tests.
- [ ] Stage 1.5: autosave. IndexedDB debounced save and reload restoration are implemented in source; browser quota/error behavior and fresh-context export/import need integration tests.
- [ ] Stage 1.6: scene objects. Primitive creation, rename, duplicate, delete, single/multi-select are in source; collections, parenting, lock states, and empty objects remain.
- [ ] Stage 1.7: transform/camera. Transform gizmos, numeric inputs, orbit/pan/zoom and shortcuts are in source; frame-selected, home-camera, and touch-device checks remain.
- [ ] Stage 1.8: hierarchy/properties. Basic Outliner and Inspector exist; collections, drag ordering, persistent panel state, and lock toggles remain.
- [ ] Stage 1.9: GLTF/GLB import/export is not implemented.
- [ ] Stage 1.10: browser E2E and verified deployment checks are not implemented.

## Next

1. Trigger a preview build from the latest `studio-dev` commit so the new build command runs TypeScript checks, Vitest, and Vite bundling.
2. Fix any test/build failures and record exact build evidence.
3. Split the large Three.js viewport bundle with lazy loading and verify the next bundle report.
4. Add GLTF/GLB import/export and a sample round-trip test.
5. Complete Stage 1 usability gaps (project naming/new project, panel state, hierarchy, camera framing, and tested autosave recovery).
6. Complete browser E2E checks before checking off Stage 1 acceptance criteria.

## Known bugs and blockers

- The first scaffold commit was created with a new root Git tree and unintentionally removed the already committed roadmap/progress files from the branch history after the docs commit. Those documents are being restored to the active development branch from their original commit.
- A Vercel deployment accidentally targeted the `main` production branch when the Git project was first connected. That deployment is in ERROR state from the missing Vite CSS declaration. No successful production build or production release occurred. Keep working on `studio-dev`.
- The currently READY preview is for commit `e6e73d7`; it predates the later package build-script and CI workflow commits. It does not prove the current branch's new test gate passes.
- Vercel reported a 1.21 MB minified JavaScript entry chunk (329.63 kB gzip), above its 500 kB warning threshold.
- The build container cannot resolve `github.com`, so local clone/install/build commands cannot run here. Remote Vercel build logs and GitHub Actions are the available build/test evidence sources.
- No browser screenshot or manual mobile-device interaction test has been performed.
- Current autosave only stores the active project record. There is no recent-project picker or multiple-project manager yet.
- GLTF/GLB import/export, mesh editing, character generation, rigging, animation authoring, environment tools, Remotion composition, FFmpeg export, and TTS adapters are not implemented.

## Decisions

- Use `.y3d` versioned JSON as the native editable project format; GLB is the 3D asset interchange format.
- Keep editor projects local-first with IndexedDB autosave; do not introduce sign-in or a backend database without a clear requirement.
- Use React Three Fiber/Drei for the 3D viewport, Zustand for editor state, and explicit document history for undo/redo.
- Build a useful Blender-inspired subset with clear limitations rather than attempting a complete Blender clone.
- Use Remotion for the composition model/preview where feasible and FFmpeg for media processing, while measuring browser/Vercel runtime limits before choosing the final export topology.
- Imported audio must work without paid services. TTS providers remain optional and may only be connected through explicit user configuration.
- Use `studio-dev` for incomplete work and Vercel preview deployments. Do not deploy to production or merge to `main` without explicit approval.
- Keep secrets out of Git. Do not add paid dependencies or paid provider usage without approval.
