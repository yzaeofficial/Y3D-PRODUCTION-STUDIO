# Y3D project format v7

Status: approved schema contract; implementation is in progress.

## Persisted v7 additions

### Scene lights

Each `SceneDocument` has `lights: SceneLight[]`. A light has a stable ID, name, `type` (`point` or `spot`), world position, hex color, intensity, distance, decay, cone angle, penumbra, and `castShadow`. Point lights keep angle/penumbra defaults for a uniform serialized shape.

### Per-clip animation

Each `VideoSceneClip` has `animationId: string | null`. A non-null ID must reference an animation in that clip's scene. A migrated v1–v6 clip selects the first animation in its scene, or `null` when the scene has no animations. Preview and export resolve animation from the clip, not from the editor's globally selected animation.

### Weighted skin binding

Skinned mesh objects may contain `skinBinding`:

- `characterId`: the owning character.
- `boneIds`: ordered stable IDs of bones in the character skeleton.
- `jointIndices`: four integer bone indices per mesh vertex, indexing `boneIds`.
- `jointWeights`: four finite non-negative weights per mesh vertex, normalized to a sum of 1 within tolerance.
- `inverseBindMatrices`: 16 finite numbers per bone, in the same order as `boneIds`.

Binding arrays must match the mesh vertex count exactly. Every bone ID must exist in the referenced character. Invalid bindings reject the project rather than silently dropping weights.

### Bone rest state and constraints

Each `RigBone` stores `pivot`, `restTransform`, and `constraints`. `restTransform` is local to its parent. Constraint types initially supported are `copy-rotation` and `limit-rotation`; each constraint has an influence in [0, 1], and references must resolve within the same character. Existing rigid rigs migrate with a pivot at the mean position of their bound objects, local rest position relative to the parent pivot, zero rotation, unit scale, and no constraints.

### Bone animation tracks

Each `AnimationClip` stores `boneTracks: BoneAnimationTrack[]`. A track references a character and bone in the same scene and uses the existing frame-sorted transform keyframe shape. v1–v6 clips migrate with an empty array.

## Backup-first migration contract

1. `migrateProject(input)` validates the source and returns `{ project, backup }`. `backup` contains the original source version, project ID, creation timestamp, and a serialized copy of the original document. No input object is mutated.
2. `parseProject(input)` remains pure and returns only the migrated project. It does not write storage.
3. Before persistence replaces a v1–v6 project with v7, it writes the backup under a separate `backup:<projectId>:<timestamp>` key in the existing IndexedDB `projects` object store. If IndexedDB is unavailable, use the localStorage fallback.
4. If backup storage fails, abort migration and leave the original project record untouched. Only after backup storage succeeds may the migrated v7 project replace the original record.
5. Backups are never automatically deleted. `listMigrationBackups()` exposes them for recovery/export workflows.
6. Importing an old project file also saves its original text as a backup before replacing the current editor document.

## Validation and compatibility

- Supported source versions are 1 through 7; unknown versions are rejected.
- v1–v6 fixture tests must verify all historical migrations still work and preserve project IDs, scenes, objects, characters, animation, environment, camera, video clips, audio, and subtitles.
- v6-to-v7 tests verify empty lights, valid bone rest defaults, empty bone tracks, per-clip animation defaults, and exact original backup content.
- Invalid light values, dangling animation IDs, invalid bone/character references, malformed skin weights, non-normalized weights, and invalid inverse-bind matrices are rejected.
- v7 serialize/parse round trips preserve all new fields.
- Migration backup failure tests verify the original stored project remains unchanged.

## Compatibility policy

Do not rewrite or delete old project records before the backup is stored. Keep the migration pure and deterministic apart from generated backup timestamps. Any future incompatible schema change requires another explicit version and the same backup-first process.