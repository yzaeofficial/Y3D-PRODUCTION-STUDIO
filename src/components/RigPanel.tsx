import { useEffect, useState } from "react";
import { useEditorStore } from "../store/editor-store";

export default function RigPanel() {
  const scene = useEditorStore((state) =>
    state.project.scenes.find((candidate) => candidate.id === state.project.activeSceneId),
  );
  const activeCharacterId = useEditorStore((state) => state.activeCharacterId);
  const selectCharacter = useEditorStore((state) => state.selectCharacter);
  const selectObject = useEditorStore((state) => state.selectObject);
  const poseBone = useEditorStore((state) => state.poseBone);
  const characters = scene?.characters ?? [];
  const character = characters.find((candidate) => candidate.id === activeCharacterId) ?? characters[0];
  const [selectedBoneId, setSelectedBoneId] = useState<string | null>(null);
  const [rotationDegrees, setRotationDegrees] = useState<[number, number, number]>([0, 0, 0]);
  const selectedBone = character?.bones.find((bone) => bone.id === selectedBoneId);

  useEffect(() => {
    setSelectedBoneId(character?.bones[0]?.id ?? null);
    setRotationDegrees([0, 0, 0]);
  }, [character?.id]);

  const selectBone = (boneId: string) => {
    if (!character || !scene) return;
    const bone = character.bones.find((entry) => entry.id === boneId);
    if (!bone) return;
    selectCharacter(character.id);
    setSelectedBoneId(bone.id);
    setRotationDegrees([0, 0, 0]);
    const objectIds = bone.objectIds.filter((id) =>
      scene.objects.some((object) => object.id === id),
    );
    if (objectIds[0]) {
      selectObject(objectIds[0]);
      objectIds.slice(1).forEach((id) => selectObject(id, true));
    }
  };

  const applyPose = () => {
    if (!character || !selectedBone) return;
    const radians = rotationDegrees.map((value) => value * Math.PI / 180) as [number, number, number];
    poseBone(character.id, selectedBone.id, radians);
    setRotationDegrees([0, 0, 0]);
  };

  const validRotation = rotationDegrees.every(Number.isFinite);
  const hasRotation = rotationDegrees.some((value) => value !== 0);

  return (
    <section className="panel-section rig-panel">
      <div className="panel-heading">
        <span>RIG HIERARCHY</span>
        <span className="property-type">STAGE 4</span>
      </div>
      {!character ? (
        <p className="rig-empty">Create a character to generate a basic rigid-part rig.</p>
      ) : (
        <>
          {characters.length > 1 && (
            <label className="rig-character-select">
              <span>CHARACTER</span>
              <select
                aria-label="Rig character"
                value={character.id}
                onChange={(event) => {
                  selectCharacter(event.target.value);
                  setSelectedBoneId(null);
                }}
              >
                {characters.map((entry) => (
                  <option value={entry.id} key={entry.id}>{entry.name}</option>
                ))}
              </select>
            </label>
          )}
          <div className="rig-summary">
            <span className="rig-status-dot" />
            <strong>RIG GENERATED</strong>
            <span>{character.bones.length} bones</span>
          </div>
          <div className="rig-bone-list">
            {character.bones.map((bone) => (
              <button
                className={`rig-bone-row ${bone.id === selectedBoneId ? "active" : ""}`}
                type="button"
                key={bone.id}
                style={{ paddingLeft: bone.parentId ? 24 : 10 }}
                onClick={() => selectBone(bone.id)}
                title={`Select parts bound to ${bone.name}`}
                aria-pressed={bone.id === selectedBoneId}
              >
                <span className={bone.parentId ? "rig-bone-joint child" : "rig-bone-joint"} />
                <span>{bone.name}</span>
                <small>{bone.objectIds.length} parts</small>
              </button>
            ))}
          </div>

          <div className="rig-pose-editor">
            <div className="rig-pose-heading">POSE SELECTED BONE</div>
            <p>{selectedBone?.name ?? "Select a bone"} · rotation delta in degrees</p>
            <div className="rig-pose-fields">
              {(["X", "Y", "Z"] as const).map((axis, index) => (
                <label key={axis}>
                  <span>{axis}</span>
                  <input
                    type="number"
                    step="5"
                    value={rotationDegrees[index]}
                    aria-label={`${axis} bone rotation in degrees`}
                    onChange={(event) => setRotationDegrees((current) =>
                      current.map((value, axisIndex) =>
                        axisIndex === index ? Number(event.target.value) : value,
                      ) as [number, number, number],
                    )}
                  />
                </label>
              ))}
            </div>
            <button
              type="button"
              className="rig-pose-apply"
              disabled={!selectedBone || selectedBone.objectIds.length === 0 || !validRotation || !hasRotation}
              onClick={applyPose}
            >Apply pose</button>
          </div>
          <p className="rig-footnote">
            Posing rotates the bone's bound rigid parts around their current center. Select the bone's parts together, then add a keyframe to animate them. Weighted skin deformation is not included.
          </p>
        </>
      )}
    </section>
  );
}
