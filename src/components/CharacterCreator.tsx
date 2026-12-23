import { useEffect, useState } from "react";
import { useEditorStore } from "../store/editor-store";
import type { CharacterAppearance, HairStyle } from "../types/project";

const hairOptions: { value: HairStyle; label: string }[] = [
  { value: "short", label: "Short" },
  { value: "long", label: "Long" },
  { value: "spiky", label: "Spiky" },
  { value: "curly", label: "Curly" },
  { value: "ponytail", label: "Ponytail" },
  { value: "bald", label: "Bald" },
];

const proportionControls: {
  key: keyof Pick<CharacterAppearance, "height" | "bodyWidth" | "headSize" | "armLength" | "legLength">;
  label: string;
  min: number;
  max: number;
  step: number;
}[] = [
  { key: "height", label: "Height", min: 0.65, max: 1.4, step: 0.01 },
  { key: "bodyWidth", label: "Body width", min: 0.65, max: 1.45, step: 0.01 },
  { key: "headSize", label: "Head size", min: 0.65, max: 1.45, step: 0.01 },
  { key: "armLength", label: "Arm length", min: 0.65, max: 1.45, step: 0.01 },
  { key: "legLength", label: "Leg length", min: 0.65, max: 1.45, step: 0.01 },
];

function ColorControl({
  label,
  value,
  onChange,
  onCommit,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onCommit: () => void;
}) {
  return (
    <label className="character-color-control">
      <span>{label}</span>
      <input
        type="color"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onCommit}
      />
      <code>{value.toUpperCase()}</code>
    </label>
  );
}

export default function CharacterCreator() {
  const scene = useEditorStore((state) =>
    state.project.scenes.find((candidate) => candidate.id === state.project.activeSceneId),
  );
  const activeCharacterId = useEditorStore((state) => state.activeCharacterId);
  const createCharacter = useEditorStore((state) => state.createCharacter);
  const selectCharacter = useEditorStore((state) => state.selectCharacter);
  const updateCharacter = useEditorStore((state) => state.updateCharacter);
  const renameCharacter = useEditorStore((state) => state.renameCharacter);
  const deleteCharacter = useEditorStore((state) => state.deleteCharacter);
  const characters = scene?.characters ?? [];
  const selectedCharacter = characters.find((character) => character.id === activeCharacterId) ?? characters[0];
  const [draft, setDraft] = useState<CharacterAppearance | null>(selectedCharacter?.appearance ?? null);
  const [name, setName] = useState(selectedCharacter?.name ?? "");

  useEffect(() => {
    setDraft(selectedCharacter?.appearance ?? null);
    setName(selectedCharacter?.name ?? "");
  }, [selectedCharacter?.id, selectedCharacter?.appearance, selectedCharacter?.name]);

  const commit = () => {
    if (selectedCharacter && draft) updateCharacter(selectedCharacter.id, draft);
  };

  const setColor = (key: "skinColor" | "hairColor" | "clothingColor", value: string) => {
    setDraft((current) => current ? { ...current, [key]: value } : current);
  };

  const updateProportion = (
    key: "height" | "bodyWidth" | "headSize" | "armLength" | "legLength",
    value: number,
  ) => {
    setDraft((current) => current ? { ...current, [key]: value } : current);
  };

  return (
    <section className="panel-section character-creator-panel">
      <div className="panel-heading">
        <span>CHARACTER CREATOR</span>
        <span className="property-type">STAGE 3</span>
      </div>
      <div className="character-actions">
        <button type="button" onClick={() => createCharacter()}>＋ New character</button>
        {selectedCharacter && (
          <button
            type="button"
            className="character-delete-button"
            onClick={() => deleteCharacter(selectedCharacter.id)}
          >Delete</button>
        )}
      </div>
      {!selectedCharacter || !draft ? (
        <p className="character-empty">Create a character to edit body proportions, skin, hair, and clothing.</p>
      ) : (
        <div className="character-editor">
          <label className="character-name-field">
            <span>CHARACTER NAME</span>
            <input
              value={name}
              aria-label="Character name"
              onChange={(event) => setName(event.target.value)}
              onBlur={() => {
                const next = name.trim() || selectedCharacter.name;
                setName(next);
                renameCharacter(selectedCharacter.id, next);
              }}
              onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
            />
          </label>

          {characters.length > 1 && (
            <label className="character-select-field">
              <span>SCENE CHARACTERS</span>
              <select
                value={selectedCharacter.id}
                onChange={(event) => selectCharacter(event.target.value)}
              >
                {characters.map((character) => (
                  <option value={character.id} key={character.id}>{character.name}</option>
                ))}
              </select>
            </label>
          )}

          <div className="character-group-label">APPEARANCE</div>
          <ColorControl
            label="Skin tone"
            value={draft.skinColor}
            onChange={(value) => setColor("skinColor", value)}
            onCommit={commit}
          />
          <ColorControl
            label="Hair color"
            value={draft.hairColor}
            onChange={(value) => setColor("hairColor", value)}
            onCommit={commit}
          />
          <ColorControl
            label="Clothing color"
            value={draft.clothingColor}
            onChange={(value) => setColor("clothingColor", value)}
            onCommit={commit}
          />

          <label className="character-hair-select">
            <span>HAIR STYLE</span>
            <select
              value={draft.hairStyle}
              onChange={(event) => {
                const next = { ...draft, hairStyle: event.target.value as HairStyle };
                setDraft(next);
                updateCharacter(selectedCharacter.id, next);
              }}
            >
              {hairOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>

          <div className="character-group-label">BODY PROPORTIONS</div>
          {proportionControls.map((control) => (
            <label className="character-range-control" key={control.key}>
              <span>{control.label}</span>
              <input
                type="range"
                min={control.min}
                max={control.max}
                step={control.step}
                value={draft[control.key]}
                onChange={(event) => updateProportion(control.key, Number(event.target.value))}
                onPointerUp={commit}
                onKeyUp={commit}
              />
              <code>{draft[control.key].toFixed(2)}</code>
            </label>
          ))}
          <p className="character-hint">Appearance changes are stored with the scene and can be undone.</p>
        </div>
      )}
    </section>
  );
}
