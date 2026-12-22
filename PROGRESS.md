# Y3D Production Studio Progress

Updated: 2026-12-23

## Repository and branch

- Repository: https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO
- Active development branch: `studio-dev`
- Production branch: `main`. Keep incomplete work off `main`; no production deployment or merge was authorized.
- Original documentation commit: `d07efd5e371044a52be92d62e542219a2cd89146`
- Active development contains the restored roadmap and progress tracker. The first app scaffold commit was created with a root tree that omitted those earlier docs; the docs were restored on `studio-dev`.
- Current verified CI commit: `044416a2c3c54f498a391ba9b709a01e971ff1f2`
- GitHub Actions run: [Y3D quality checks #24](https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO/actions/runs/51162856259)

## Done

- [x] Inspected the initial repository and recorded its baseline.
- [x] Created `ROADMAP.md` with Stage 1–6 tasks and acceptance criteria.
- [x] Created and restored this `PROGRESS.md` on the active development branch.
- [x] Scaffolded Vite + React + strict TypeScript.
- [x] Added Three.js, React Three Fiber, Drei, and Zustand.
- [x] Built the initial dark-neutral responsive editor shell with a lazy-loaded 3D viewport.
- [x] Added a working R3F viewport with lighting, grid, axes, orbit/pan/zoom, and transform gizmos.
- [x] Added cube, sphere, cylinder, cone, and plane creation.
- [x] Added viewport and Outliner selection, multi-selection, duplicate, delete, rename, visibility, and numeric transforms.
- [x] Added base color, roughness, and metalness fields.
- [x] Added undo/redo with keyboard shortcuts and bounded document history.
- [x] Added versioned `.y3d` project document format version 2 and version 1 migration.
- [x] Added project serialization, validation, and download/open code.
- [x] Added debounced local autosave and a visible save indicator.
- [x] Added a local project browser, new-project flow, recent-project list, and project naming.
- [x] Added localStorage multi-project fallback and legacy single-project migration tests.
- [x] Added initial static GLB import/export implementation. Imported triangle geometry, transforms, vertex normals/UVs and basic PBR values are stored in the native project document.
- [x] Added warnings for GLB features not yet preserved.
- [x] Added unit tests for project JSON round-trip, v1-to-v2 migration, future version rejection, invalid transforms, invalid mesh indices, document history, and local multi-project persistence.
- [x] Added GitHub Actions quality workflow.
- [x] GitHub Actions run #24 completed successfully on commit `044416a`: `npm install`, `npm run typecheck`, `npm test`, and `npm run build` all passed. The install reported 0 vulnerabilities.

## In progress

- [ ] Stage 1.1: app scaffold and engineering baseline. CI passes; responsive visual review and runtime console checks still need a browser test.
- [ ] Stage 1.2: editor shell. Main panels and small-screen collapse exist; panel resizing, persisted panel layout, keyboard audit, and manual desktop/mobile visual review remain.
- [ ] Stage 1.3: project document. Versioning, migration, validation, and unit round-trip exist; complete browser import/export and invalid-file UI regression tests remain.
- [ ] Stage 1.4: undo/redo. Add and transform history tests pass; delete, rename, material edit, history boundaries, and grouped transform-drag regression tests remain.
- [ ] Stage 1.5: local persistence. Multi-project UI and localStorage fallback tests exist; IndexedDB-specific tests, quota handling, reload recovery, and fresh-context export/import remain.
- [ ] Stage 1.6: scene objects. Primitive creation, selection, duplicate, rename, visibility, and delete exist; empty objects, parenting, collections/folders, lock state, and persisted hierarchy ordering remain.
- [ ] Stage 1.7: transforms/camera. Move/rotate/scale gizmos, numeric fields, orbit/pan/zoom exist; frame-selected, home camera, touch QA, and grouped transform history remain.
- [ ] Stage 1.8: properties/hierarchy. Basic Outliner and Inspector exist; collection operations, drag ordering, lock toggles, and active-scene settings remain.
- [ ] Stage 1.9: static GLB code exists; fixture-based GLB round-trip and browser runtime validation remain. Only .glb binary import is supported. Texture maps, multi-material meshes, skin rigs, and animation data are reported as unsupported.
- [ ] Stage 1.10: browser E2E and verified deployment gates remain.

## Next

1. Add a deterministic GLB fixture and automated import/export round-trip test; exercise it in a browser-capable test environment.
2. Run the full GitHub Actions workflow again after any corrections.
3. Rebuild a Vercel preview when the current deployment API daily limit permits; measure the lazy-loaded chunk split and manually inspect desktop/mobile behavior.
4. Add IndexedDB tests and storage quota/recovery handling.
5. Finish Stage 1 gaps before starting full mesh editing in Stage 2.
6. Continue Stage 2–6 implementation in task-sized commits and record evidence after each gate.

## Known bugs and blockers

- The Vercel project was first connected using a tool flow that generated a deployment from `main` with a production target. That deployment failed due to a missing Vite CSS type declaration. No successful production release occurred; keep production untouched.
- A `studio-dev` preview exists and reached READY on commit `e6e73d70`, but that deployment predates the latest schema, project-browser, and GLB work.
- Vercel currently rejects new deployments because its deployment API daily limit has been reached. This is an external deployment limit, not a code build result.
- The build container cannot resolve `github.com`, so local clone/install/build commands cannot run in this environment. GitHub Actions provides current TypeScript, unit-test, and production-build evidence.
- No browser screenshot or manual mobile-device interaction test has been performed.
- The most recent successful CI run verifies TypeScript/tests/Vite build, not an actual in-browser GLB import/export session or IndexedDB database path.
- Static GLB import currently flattens scene mesh nodes into editable triangle-mesh objects, uses the first material of multi-material meshes, and keeps base PBR values only. Texture images, rigging, skinning, and animations are not preserved in this milestone.
- GLB importer supports `.glb` binary files, not external-resource `.gltf` files.
- The native project stores mesh geometry arrays directly in JSON; very large imported assets may grow project size and should be benchmarked.
- The initial production JavaScript entry chunk was reported as approximately 1.21 MB minified (329.63 kB gzip). The viewport is now lazy-loaded, but the new chunk sizes have not been measured by a fresh deployment.
- Autosave writes the active project locally and the recent-project list is local to the current browser profile/device; there is no cloud sync.

## Decisions

- Native editable files use versioned `.y3d` JSON; GLB is the static 3D asset interchange format.
- Version 1 projects are migrated to version 2 with default roughness and metalness values.
- Keep the editor local-first with IndexedDB as primary storage and a localStorage fallback.
- Keep imported scene geometry embedded in the project for offline portability.
- Use React Three Fiber/Drei for rendering, Zustand for editor state, and explicit document history for undo/redo.
- Build a focused Blender-inspired subset rather than claim to reproduce all Blender functionality.
- Keep texture preservation, full material support, rigging, and animation in their dedicated later-stage work rather than silently discarding such information.
- Use Remotion for composition preview and FFmpeg for final media processing only after measuring browser/Vercel resource constraints.
- Imported audio and core editing must work without paid services; external TTS providers remain optional and require explicit user configuration.
- Use `studio-dev` for incomplete work and preview deployments. Do not merge to `main` or deploy production without explicit approval.
- Do not commit secrets or enable paid provider usage without approval.
