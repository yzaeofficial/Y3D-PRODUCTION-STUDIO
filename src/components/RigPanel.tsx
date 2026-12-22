import { useEditorStore } from "../store/editor-store";

export default function RigPanel() {
  const scene = useEditorStore((state) =>
    state.project.scenes.find((candidate) => candidate.id === state.project.activeSceneId),
  );
  const activeCharacterId = useEditorStore((state) => state.activeCharacterId);
  const selectCharacter = useEditorStore((state) => state.selectCharacter);
  const selectObject = useEditorStore((state) => state.selectObject);
  const characters = scene?.characters ?? [];
  const character = characters.find((candidate) => candidate.id === activeCharacterId) ?? characters[0];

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
                onChange={(event) => selectCharacter(event.target.value)}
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
            {character.bones.map((bone, index) => (
              <button
                className="rig-bone-row"
                type="button"
                key={bone.id}
                style={{ paddingLeft: bone.parentId ? 24 : 10 }}
                onClick={() => {
                  selectCharacter(character.id);
                  const objectId = bone.objectIds[0];
                  if (objectId) selectObject(objectId);
                }}
                title={`Select parts bound to ${bone.name}`}
              >
                <span className={bone.parentId ? "rig-bone-joint child" : "rig-bone-joint"} />
                <span>{bone.name}</span>
                <small>{bone.objectIds.length} parts</small>
              </button>
            ))}
          </div>
          <p className="rig-footnote">
            This first rig uses rigid object-part bindings. Each bone selects its attached scene objects. Weighted mesh deformation is not included.
          </p>
        </>
      )}
    </section>
  );
}
