# Y3D Production Studio — Finish Plan

Updated: 2026-12-25

## Release objective

Finish the Y3D browser production workflow, merge `studio-dev` into `main` through a verified pull request, and deploy the exact merged commit to Vercel production. Do not mark work complete without the evidence required by the owner.

Status vocabulary: **Open**, **In progress**, **Done**. `Owner-pending` is reserved for the physical Android test and is not an engineering blocker.

## Definition of Done

### A. Production pipeline

1. **In progress** — A 3D scene renders in Chromium through Remotion ThreeCanvas. Browser evidence: CI #313 video-preview screenshot shows the scene in the Remotion Player; frame-by-frame animation capture across multiple animated frames remains unverified.
2. **In progress** — Exporter implements H.264/AAC MP4 preflight and WebM fallback; exporter unit tests pass. CI #313 verifies the preview only; no actual exported media file or external playback evidence yet.
3. **Open** — Audio/video synchronization and subtitle timing verified using ffprobe or equivalent for duration, resolution, frame rate, audio track, and subtitle timing. Real-file verification absent.
4. **Open** — Each scene clip selects its own animation. Current implementation chooses the editor active animation when it belongs to the scene, otherwise the first animation; clip-level assignment is not persisted.
5. **In progress** — Export cancellation, progress, and error paths exist with unit tests. Browser cancellation/error and memory-limit fault tests remain absent.
6. **Open** — Exported file plays in a standard external player and the test is recorded.

### B. Character animation

7. **Open** — Weighted skin deformation, skin binding, weight editing/painting, and rest-pose editing.
8. **Open** — Bone pivots, transforms, and parent constraints.
9. **Open** — Skeletal GLB import/export round-trip preserving bones, weights, and animation.
10. **Open** — Timeline zoom and usable track controls.

### C. Modeling and materials

11. **In progress** — Edge loop/ring selection, bevel, and multi-face inset. Existing triangle edge splitting and single-triangle inset are unit-tested; required operations remain incomplete.
12. **In progress** — UV unwrapping and packing. Existing selected-vertex UV offsets and planar projection are unit-tested; unwrap/pack absent.
13. **Open** — Texture import/assignment and multi-material meshes.
14. **Open** — Opacity and emissive material controls.
15. **Open** — Collections and parenting.
16. **Open** — A mesh of at least 200k triangles remains interactive; measured frame time recorded.

### D. Character creator

17. **In progress** — Additional facial expressions, clothing categories, and accessories. Existing procedural humanoid, face parts, six hair options, and basic color/proportion controls are implemented; expanded expressions/clothing/accessories remain.
18. **Open** — Non-humanoid character templates.
19. **In progress** — Character import/export tests. Procedural character serialization and GLB support exist in part; full browser import/export round-trip is not verified.

### E. Environments

20. **Open** — Persistent point/spot lights with color, intensity, and shadow controls.
21. **In progress** — Terrain sculpting and painting. A procedural heightfield generator exists; interactive sculpt/paint tools do not.
22. **Open** — Environment asset library with placement and scattering.
23. **Open** — Camera keyframes, camera preview, and active camera selection.
24. **Open** — Scene transitions and camera cuts.

### F. Foundation and quality

25. **In progress** — IndexedDB transactions, quota handling, and reload recovery tested. `src/lib/persistence.ts` uses read/write transactions and localStorage fallback; quota/recovery/browser tests are missing.
26. **In progress** — Migrations v1 through v7 tested; malformed projects rejected without data loss. Source currently supports v1–v6 only; v7 and backup-safe migration not implemented.
27. **In progress** — Browser GLB import/export round-trips including textures and animation. Static GLB and rigid transform animation code/tests exist; browser round-trip and texture/skinned animation preservation remain unverified.
28. **Open** — Integration tests cover asset creation through video export.
29. **Open** — Keyboard navigation, visible focus indicators, and accessible labels verified across editor.
30. **In progress** — Desktop and narrow-mobile Chromium screenshots are recorded in CI #313; the mobile dock toggle and no-horizontal-overflow checks pass. Tablet viewport coverage and full usability/accessibility review remain.
31. **In progress** — Import/save/storage/render/export errors show clear messages. Several paths exist; full fault-injection and browser verification remain.
32. **Open** — Bundle warnings eliminated or each remaining warning documented with measured reason. Prior CI reports >500 kB chunks, notably the AAC encoder; current bundle needs remeasurement.
33. **Open** — README documents browsers, project format, limitations, build, and test procedures.

### G. Final acceptance

34. **Open** — Record a full Y3D end-to-end run: new project; create/customize character; model/import environment; rig/animate; multiple scenes/cameras; narration/music/SFX/captions; preview; save/close/reopen; export playable MP4/WebM; verify synchronized video/audio/animation/subtitles; store screenshots, exported file, and ffprobe output.

## Ordered backlog

1. **Verify actual media export in Chromium.** Playwright now covers desktop create/save/reload, mobile viewport/dock behavior, and Remotion 3D preview; screenshots are archived under `docs/evidence/` in CI artifact #313. Next add a short real export, save the downloaded file, install/use ffprobe in CI, and verify container, codec, duration, resolution, frame rate, audio stream, and subtitle timing.
2. **Fix per-clip animation selection.** Add clip-level animation IDs to the v7 document model and render each clip with its own selected clip.
3. **Implement v7 schema and safe migration.** Back up original project bytes before migration, migrate v1–v6, validate result, keep backup on failure, and test malformed inputs without overwriting source.
4. **Implement skeletal deformation.** Skin binding, normalized per-vertex weights, editable weights, rest pose, pivots, transforms, constraints, and GLB round-trip.
5. **Complete modeling topology.** Loop/ring selection, bevel, multi-face inset, UV unwrap/pack, texture and multi-material support, opacity/emissive.
6. **Complete hierarchy and character creator.** Collections/parenting, expressions, clothing/accessories, non-humanoid templates, character interchange tests.
7. **Complete environments.** Persistent lights, terrain sculpt/paint, local environment assets/placement/scatter, camera preview/keyframes/active camera, transitions/cuts.
8. **Persistence and compatibility hardening.** IndexedDB quota/recovery tests, project migration matrix v1–v7, malformed input and GLB browser round trips.
9. **Performance, accessibility, responsive and error audits.** Benchmark at least 200k triangles; measure frame time; test keyboard/focus/labels; record desktop/tablet/mobile screenshots; document or eliminate chunk warnings.
10. **End-to-end integration and release documentation.** Record evidence and update README, ROADMAP, PROGRESS, and this plan. Run full CI on exact branch head.
11. **Merge gate.** Audit diff/history for secrets; require green CI on exact head; ensure items A–F are Done and G recorded; create a backup tag on current main; open and merge PR without force-pushing.
12. **Release gate.** Build/test merged main; create preview; run end-to-end test against preview; promote to production; verify exact commit and smoke test; roll back on failure.

## Decisions

- [D-001 — Project format v7](../DECISIONS.md#d-001--project-document-format-v7): owner-approved.
- [D-002 — Weighted skeletal deformation](../DECISIONS.md#d-002--weighted-skeletal-deformation): owner-approved.
- [D-003 — Persistent lights and per-clip animation](../DECISIONS.md#d-003--persistent-scene-lights-and-clip-animation-assignment): owner-approved.
- [D-004 — Remotion and Mediabunny licensing](../DECISIONS.md#d-004--remotion-browser-renderer-and-mediabunny): owner-approved; 3D preview is browser-verified, actual exported media remains unverified.
- [D-005 — No paid services/resources](../DECISIONS.md#d-005--no-paid-services-or-paid-resources): hard limit.
- [D-006 — Conditional merge and production authorization](../DECISIONS.md#d-006--merge-and-production-release-authorization): owner-approved after gates.

## Known blockers and constraints

- The previous progress log records a Vercel Hobby daily deployment quota error (HTTP 402, `api-deployments-free-per-day`) and an exhausted 24-hour window. No billing or plan changes are allowed. Retry later; if preview deployment remains unavailable, use a free, local/CI browser test as an additional engineering check but do not waive the required preview gate.
- The current container still cannot resolve GitHub, so local checkout/npm execution is unavailable. GitHub Actions now runs Chromium through Playwright and archives screenshots/traces; do not claim exported-file playback until the downloaded media is inspected.
- Current source remains project format v6. Owner has approved v7; implement the backup-first migration and test matrix before adding persistent skinning, lights, and per-clip animation fields.
- No secrets were found in the inspected files in this session. Full history/diff secret scanning remains a merge-gate task.
- No production deployment, merge, paid resource, or main-branch modification has been made.

## Owner Android test

Status: **Owner-pending**. This is not an engineering blocker and does not prevent the team from completing desktop/browser work.

1. Open the latest preview URL in Android Chrome on the target phone.
2. Create a new project, add a cube, and save it. Reload the page and confirm the project reopens.
3. Create a character, change its appearance, and confirm the viewport updates.
4. Open Mesh Edit and test vertex/edge/face selection, one supported mesh operation, and undo/redo.
5. Open the animation timeline, add two keyframes, scrub, play, pause, and confirm the viewport pose changes.
6. Create two scenes, switch between them, and confirm their objects/cameras remain distinct.
7. Add an audio file and an SRT caption file; preview the sequence.
8. Export a short video using the available MP4 or WebM option. Keep the app in the foreground until export finishes.
9. Play the downloaded file in a standard Android video player and check picture, sound, and caption timing.
10. Report phone model, Android version, Chrome version, preview URL, any error text, and screenshots or a short screen recording. Do not share account tokens or private project contents.

## Last session

- Date: 2026-12-25.
- Branch: `studio-dev` head `edb257e2b5ad8a30fd680d864b50077ae4bf5014`; `main` remains unchanged at `818a8ae5c398acf53042456ae59faf6f0ad7866c`. GitHub compare reports `studio-dev` 315 commits ahead, 0 behind.
- CI evidence: run #313 passed on the exact branch head above. `npm install` reported 0 vulnerabilities; TypeScript typecheck passed; 14 test files / 122 unit tests passed; production build passed; Chromium Playwright browser suite passed 3/3.
- Browser evidence: CI artifact `y3d-browser-evidence` for run #313 contains `docs/evidence/browser-desktop.png`, `docs/evidence/browser-mobile.png`, and `docs/evidence/browser-video-preview.png`. Run URL: https://github.com/yzaeofficial/Y3D-PRODUCTION-STUDIO/actions/runs/51749728267.
- What changed: created `DECISIONS.md` and this finish plan; added pinned Playwright, Chromium CI setup, desktop create/save/reload test, mobile viewport/dock test, and Remotion 3D preview test; added Vite preview script; corrected mobile default dock behavior and constrained collapsed dock/toolbar layout. Browser tests now verify the preview canvas has WebGL.
- Remaining warning: Vite still reports chunks larger than 500 kB and an ineffective dynamic import for `VideoComposition.tsx` (statically imported by `VideoTimeline.tsx` and dynamically imported by `video-export.ts`). This is DoD item 32 and remains open.
- Next task: add a real short browser video export test, archive the downloaded file, and verify it with ffprobe before proceeding to v7 migration and per-clip animation assignment.
- No merge, production deployment, paid resource, or `main` modification has occurred.