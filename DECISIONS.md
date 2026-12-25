# Y3D Production Studio Decisions

## D-001 — Project document format v7
- **Status:** Owner-approved (2026-12-25).
- **Decision:** Move the .y3d project format from v6 to v7 when implementing weighted skinning data, persistent point/spot lights, and per-scene animation assignment.
- **Reason:** These are persistent document capabilities and should not be stored as transient UI state.
- **Constraints:** Implement an explicit v6-to-v7 migration; retain immutable backup data before migration; test v1–v7 loading and malformed input rejection; never overwrite source data on a failed migration.
- **Implementation:** Pending.

## D-002 — Weighted skeletal deformation
- **Status:** Owner-approved (2026-12-25).
- **Decision:** Implement skin binding, vertex weights/weight editing, and rest-pose editing using v7 document structures.
- **Reason:** The existing six-bone rig only poses rigid object groups and cannot deform a continuous character mesh.
- **Implementation:** Pending.

## D-003 — Persistent scene lights and clip animation assignment
- **Status:** Owner-approved (2026-12-25).
- **Decision:** Add persistent point and spot light entities and store animation selection on each scene video clip in v7.
- **Reason:** Lights must survive save/load, and each clip must render its own selected animation rather than infer the active clip globally.
- **Implementation:** Pending.

## D-004 — Remotion browser renderer and Mediabunny
- **Status:** Owner-approved; packages already present.
- **Decision:** Use Remotion under the individual Free License and Mediabunny under MPL-2.0 for browser-side WebCodecs export.
- **Reason:** The audited LGPL-only FFmpeg WASM option lacked the required inter-frame video encoder/muxing capability; the common @ffmpeg/core package is GPL-licensed and excluded.
- **Constraints:** Preserve Remotion Free License restrictions; preserve MPL notices and publish modifications to MPL-covered source files under MPL when distributed; disclose Remotion render telemetry; no paid rendering service.
- **Implementation:** @remotion/web-renderer@4.0.550 and @remotion/media@4.0.550 are pinned alongside the other Remotion 4.0.550 packages. The composition uses `Audio` from `@remotion/media` because `Html5Audio` from `remotion` is unsupported by client-side rendering. CI #331 verified a browser-generated H.264/AAC MP4, audio stream, duration, frame rate, full ffmpeg decode, and burned-in subtitle timing. See [third-party license record](docs/THIRD_PARTY_LICENSES.md) and [finish evidence](docs/FINISH_PLAN.md).

## D-005 — No paid services or paid resources
- **Status:** Owner-mandated hard limit.
- **Decision:** Use free tiers and free/permissively licensed assets only; no paid APIs, paid assets, paid voice/generation, paid plan upgrades, or billing changes.
- **Reason:** Explicit project budget constraint.
- **Implementation:** Applies to all future work.

## D-006 — Merge and production release authorization
- **Status:** Owner-approved conditionally.
- **Decision:** Merge studio-dev into main only after the Merge Gate passes; deploy to Vercel production only after the Release Gate passes.
- **Reason:** Release should be evidence-backed and rollback-capable.
- **Constraints:** Never force-push/rewrite/delete main; create a backup tag before merge; preview and smoke-test before production; roll back if production verification fails.
- **Implementation:** Pending.

## D-007 — Project format v7 and backup-first migration

- **Status:** Owner-approved; implementation in progress.
- **Decision:** Advance the `.y3d` document format from v6 to v7. Persist scene point/spot lights, per-scene-clip animation assignment, mesh skin bindings (four influences per vertex plus inverse bind matrices), bone rest transforms/pivots/constraints, and bone animation tracks.
- **Migration defaults:** v1–v6 projects migrate sequentially to v7. Existing scenes receive an empty light list; existing clips select the first animation in their scene or `null`; existing bones receive rest transforms derived from their bound-part centers, zero rotation, unit scale, and empty constraints; existing animation clips receive empty bone tracks; existing meshes remain unskinned unless they contain valid binding data.
- **Backup-first rule:** `migrateProject()` returns the migrated project and an immutable JSON backup of the original input. Persistence stores that backup under a separate `backup:` key in the existing IndexedDB `projects` object store (or localStorage fallback) before overwriting the original project record. If backup storage fails, migration aborts and the original record remains unchanged. No destructive cleanup of backups.
- **Compatibility:** `parseProject()` remains a pure parser/migrator. The v7 parser rejects malformed references, invalid skin-weight arrays, invalid bone/scene links, and unsupported versions. v1–v6 fixtures must pass migration tests; v7 round-trip tests must pass.
- **Reason:** v7 is required for the approved rigging, lighting, and per-clip animation features. A separate backup key avoids an IndexedDB schema upgrade and makes migration rollback data independent of the active project record.
- **Implementation record:** See [v7 schema and migration contract](docs/V7_SCHEMA.md).
