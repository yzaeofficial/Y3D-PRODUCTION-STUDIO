import { useCallback, useEffect, useState } from "react";
import { useEditorStore } from "../store/editor-store";
import {
  deleteLibraryAsset,
  listLibraryAssets,
  saveLibraryAsset,
} from "../lib/persistence";
import type { LibraryAsset, SceneObject } from "../types/project";
import { filterLibraryAssets } from "../lib/assets";

function createAssetId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `asset-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function cloneObjectForScene(object: SceneObject, name: string): SceneObject {
  return {
    ...structuredClone(object),
    id: createAssetId(),
    name,
    transform: {
      ...object.transform,
      position: [
        object.transform.position[0] + 1.5,
        object.transform.position[1],
        object.transform.position[2] + 1.5,
      ] as [number, number, number],
    },
  };
}

export default function AssetLibrary() {
  const scene = useEditorStore((state) =>
    state.project.scenes.find((candidate) => candidate.id === state.project.activeSceneId),
  );
  const selectedId = useEditorStore((state) => state.selectedId);
  const activeCharacterId = useEditorStore((state) => state.activeCharacterId);
  const updateObject = useEditorStore((state) => state.updateObject);
  const addImportedObjects = useEditorStore((state) => state.addImportedObjects);
  const createCharacter = useEditorStore((state) => state.createCharacter);
  const object = scene?.objects.find((candidate) => candidate.id === selectedId);
  const character = scene?.characters.find((candidate) => candidate.id === activeCharacterId) ?? scene?.characters[0];
  const [assets, setAssets] = useState<LibraryAsset[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const filteredAssets = filterLibraryAssets(assets, searchQuery);

  const refresh = useCallback(async () => {
    try {
      setAssets(await listLibraryAssets());
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load the local asset library.");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const saveObject = async () => {
    if (!object) return;
    setBusy(true);
    try {
      await saveLibraryAsset({
        format: "Y3D_ASSET",
        version: 1,
        id: createAssetId(),
        name: object.name,
        createdAt: new Date().toISOString(),
        kind: "object",
        object: structuredClone(object),
      });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this object.");
    } finally {
      setBusy(false);
    }
  };

  const saveMaterial = async () => {
    if (!object) return;
    setBusy(true);
    try {
      await saveLibraryAsset({
        format: "Y3D_ASSET",
        version: 1,
        id: createAssetId(),
        name: `${object.name} Material`,
        createdAt: new Date().toISOString(),
        kind: "material",
        material: {
          color: object.color,
          roughness: object.roughness,
          metalness: object.metalness,
        },
      });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this material.");
    } finally {
      setBusy(false);
    }
  };

  const saveCharacter = async () => {
    if (!character) return;
    setBusy(true);
    try {
      await saveLibraryAsset({
        format: "Y3D_ASSET",
        version: 1,
        id: createAssetId(),
        name: character.name,
        createdAt: new Date().toISOString(),
        kind: "character",
        appearance: structuredClone(character.appearance),
      });
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this character preset.");
    } finally {
      setBusy(false);
    }
  };

  const placeCharacter = (asset: Extract<LibraryAsset, { kind: "character" }>) => {
    createCharacter(asset.name, asset.appearance);
  };

  const placeAsset = (asset: Extract<LibraryAsset, { kind: "object" }>) => {
    addImportedObjects([cloneObjectForScene(asset.object, asset.name)]);
  };

  const applyMaterial = (asset: Extract<LibraryAsset, { kind: "material" }>) => {
    if (!object) return;
    updateObject(object.id, asset.material);
  };

  const removeAsset = async (asset: LibraryAsset) => {
    setBusy(true);
    try {
      await deleteLibraryAsset(asset.id);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete this asset.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel-section asset-library-panel">
      <div className="panel-heading">
        <span>ASSET LIBRARY</span>
        <span className="panel-count">{assets.length}</span>
      </div>
      <div className="asset-save-actions">
        <button type="button" disabled={!object || busy} onClick={() => void saveObject()}>
          Save object
        </button>
        <button type="button" disabled={!object || busy} onClick={() => void saveMaterial()}>
          Save material
        </button>
        <button type="button" disabled={!character || busy} onClick={() => void saveCharacter()}>
          Save character
        </button>
      </div>
      {error && <p className="asset-library-error" role="alert">{error}</p>}
      <label className="asset-library-search">
        <span>SEARCH LIBRARY</span>
        <input
          type="search"
          aria-label="Search local assets"
          placeholder="Name, type, or primitive…"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
        />
      </label>
      <div className="asset-library-list">
        {filteredAssets.map((asset) => (
          <div className="asset-library-item" key={asset.id}>
            {asset.kind === "object" ? (
              <span className="asset-preview asset-object-preview">◇</span>
            ) : asset.kind === "material" ? (
              <span
                className="asset-preview asset-material-preview"
                style={{ background: asset.material.color }}
                aria-label={`Material color ${asset.material.color}`}
              />
            ) : (
              <span className="asset-preview asset-character-preview" aria-hidden="true">♙</span>
            )}
            <div className="asset-library-info">
              <strong>{asset.name}</strong>
              <small>{asset.kind === "object" ? `${asset.object.kind.toUpperCase()} OBJECT` : asset.kind === "material" ? "PBR MATERIAL" : "CHARACTER PRESET"}</small>
            </div>
            {asset.kind === "object" ? (
              <button
                type="button"
                className="asset-action"
                disabled={busy}
                onClick={() => placeAsset(asset)}
                aria-label={`Add ${asset.name} to scene`}
                title="Add to scene"
              >Add</button>
            ) : asset.kind === "material" ? (
              <button
                type="button"
                className="asset-action"
                disabled={!object || busy}
                onClick={() => applyMaterial(asset)}
                aria-label={`Apply ${asset.name} to selected object`}
                title="Apply material"
              >Use</button>
            ) : (
              <button
                type="button"
                className="asset-action"
                disabled={busy}
                onClick={() => placeCharacter(asset)}
                aria-label={`Add character ${asset.name} to scene`}
                title="Add character to scene"
              >Add</button>
            )}
            <button
              type="button"
              className="asset-remove"
              disabled={busy}
              onClick={() => void removeAsset(asset)}
              aria-label={`Delete ${asset.name}`}
              title="Delete asset"
            >×</button>
          </div>
        ))}
        {assets.length === 0 && (
          <p className="asset-library-empty">Saved objects and materials will appear here. Select an object to save it.</p>
        )}
        {assets.length > 0 && filteredAssets.length === 0 && (
          <p className="asset-library-empty">No saved assets match this search.</p>
        )}
      </div>
    </section>
  );
}
