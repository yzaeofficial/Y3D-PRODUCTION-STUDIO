import type { CharacterLibraryAsset, LibraryAsset, ProjectDocument } from "../types/project";
import { DEFAULT_SCENE_CAMERA, DEFAULT_SCENE_ENVIRONMENT, DEFAULT_VIDEO_TIMELINE, parseProject } from "./project";

const DATABASE_NAME = "y3d-production-studio";
const DATABASE_VERSION = 1;
const STORE_NAME = "projects";
const ACTIVE_PROJECT_KEY = "active-project";
const PROJECT_KEY_PREFIX = "project:";
const ASSET_KEY_PREFIX = "asset:";
const LEGACY_LOCAL_STORAGE_KEY = "y3d.activeProject.v1";

interface StoredProject {
  key: string;
  value: ProjectDocument | string | LibraryAsset;
}

export interface RecentProject {
  id: string;
  name: string;
  updatedAt: string;
}

function assetKey(id: string): string {
  return `${ASSET_KEY_PREFIX}${id}`;
}

function projectKey(id: string): string {
  return `${PROJECT_KEY_PREFIX}${id}`;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is unavailable in this browser."));
      return;
    }

    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local project storage."));
  });
}

function readAllLocalProjects(): ProjectDocument[] {
  const projects: ProjectDocument[] = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key?.startsWith(PROJECT_KEY_PREFIX)) continue;
    try {
      const raw = localStorage.getItem(key);
      if (raw) projects.push(parseProject(JSON.parse(raw) as unknown));
    } catch {
      // Corrupt records are omitted from the recent-project list; the active record remains untouched.
    }
  }
  return projects;
}

export async function saveProject(project: ProjectDocument): Promise<void> {
  if (typeof indexedDB === "undefined") {
    localStorage.setItem(projectKey(project.id), JSON.stringify(project));
    localStorage.setItem(ACTIVE_PROJECT_KEY, project.id);
    return;
  }

  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      store.put({ key: projectKey(project.id), value: project } satisfies StoredProject);
      store.put({ key: ACTIVE_PROJECT_KEY, value: project.id } satisfies StoredProject);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Project autosave failed."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Project autosave was interrupted."));
    });
  } finally {
    database.close();
  }
}

export async function loadProjectById(id: string): Promise<ProjectDocument | null> {
  if (typeof indexedDB === "undefined") {
    const raw = localStorage.getItem(projectKey(id));
    return raw ? parseProject(JSON.parse(raw) as unknown) : null;
  }

  const database = await openDatabase();
  try {
    const stored = await new Promise<StoredProject | undefined>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(projectKey(id));
      request.onsuccess = () => resolve(request.result as StoredProject | undefined);
      request.onerror = () => reject(request.error ?? new Error("Could not read the selected project."));
    });
    return stored ? parseProject(stored.value) : null;
  } finally {
    database.close();
  }
}

export async function loadProject(): Promise<ProjectDocument | null> {
  if (typeof indexedDB === "undefined") {
    const activeId = localStorage.getItem(ACTIVE_PROJECT_KEY);
    if (activeId) {
      const current = await loadProjectById(activeId);
      if (current) return current;
    }

    const legacy = localStorage.getItem(LEGACY_LOCAL_STORAGE_KEY);
    if (!legacy) return null;
    const migrated = parseProject(JSON.parse(legacy) as unknown);
    await saveProject(migrated);
    localStorage.removeItem(LEGACY_LOCAL_STORAGE_KEY);
    return migrated;
  }

  const database = await openDatabase();
  let active: StoredProject | undefined;
  try {
    active = await new Promise<StoredProject | undefined>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(ACTIVE_PROJECT_KEY);
      request.onsuccess = () => resolve(request.result as StoredProject | undefined);
      request.onerror = () => reject(request.error ?? new Error("Could not read the active project."));
    });
  } finally {
    database.close();
  }

  if (!active) return null;

  // Migrate the original single-project record written by Y3D v0.1.
  if (typeof active.value !== "string") {
    const migrated = parseProject(active.value);
    await saveProject(migrated);
    return migrated;
  }

  return loadProjectById(active.value);
}

export async function listRecentProjects(): Promise<RecentProject[]> {
  let projects: ProjectDocument[];

  if (typeof indexedDB === "undefined") {
    projects = readAllLocalProjects();
  } else {
    const database = await openDatabase();
    try {
      projects = await new Promise<ProjectDocument[]>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, "readonly");
        const request = transaction.objectStore(STORE_NAME).getAll();
        request.onsuccess = () => {
          const records = request.result as StoredProject[];
          resolve(
            records
              .filter((record) => record.key.startsWith(PROJECT_KEY_PREFIX))
              .map((record) => parseProject(record.value)),
          );
        };
        request.onerror = () => reject(request.error ?? new Error("Could not list local projects."));
      });
    } finally {
      database.close();
    }
  }

  return projects
    .map(({ id, name, updatedAt }) => ({ id, name, updatedAt }))
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

function validateLibraryAsset(value: unknown): LibraryAsset {
  if (
    typeof value !== "object" ||
    value === null ||
    !("format" in value) ||
    value.format !== "Y3D_ASSET" ||
    !("version" in value) ||
    value.version !== 1 ||
    !("id" in value) ||
    typeof value.id !== "string" ||
    !("name" in value) ||
    typeof value.name !== "string" ||
    !("createdAt" in value) ||
    typeof value.createdAt !== "string" ||
    !("kind" in value)
  ) {
    throw new Error("This local asset record is invalid.");
  }

  if (value.kind === "object" && "object" in value) {
    const asset = value as LibraryAsset;
    if (asset.kind !== "object") throw new Error("This local object asset is invalid.");
    parseProject({
      format: "Y3D",
      version: 6,
      id: "asset-validation",
      name: "Asset validation",
      createdAt: asset.createdAt,
      updatedAt: asset.createdAt,
      activeSceneId: "asset-scene",
      scenes: [{
        id: "asset-scene",
        name: "Asset",
        objects: [asset.object],
        characters: [],
        animations: [],
        environment: {
          backgroundColor: "#11151b",
          ambientIntensity: 0.72,
          sunIntensity: 2.1,
          fogEnabled: false,
          fogColor: "#11151b",
          fogNear: 18,
          fogFar: 80,
        },
        camera: { position: [7, 6, 8], target: [0, 0, 0], fov: 42 },
      }],
      settings: { gridVisible: true },
      video: structuredClone(DEFAULT_VIDEO_TIMELINE),
    });
    return asset;
  }

  if (value.kind === "character" && "appearance" in value) {
    const asset = value as CharacterLibraryAsset;
    parseProject({
      format: "Y3D",
      version: 6,
      id: "character-asset-validation",
      name: "Character asset validation",
      createdAt: asset.createdAt,
      updatedAt: asset.createdAt,
      activeSceneId: "character-asset-scene",
      scenes: [{
        id: "character-asset-scene",
        name: "Character asset",
        objects: [],
        animations: [],
        characters: [{
          id: "character-asset",
          name: asset.name,
          objectIds: [],
          appearance: asset.appearance,
          bones: [],
        }],
        environment: structuredClone(DEFAULT_SCENE_ENVIRONMENT),
        camera: structuredClone(DEFAULT_SCENE_CAMERA),
      }],
      settings: { gridVisible: true },
      video: structuredClone(DEFAULT_VIDEO_TIMELINE),
    });
    return asset;
  }

  if (value.kind === "material" && "material" in value) {
    const asset = value as LibraryAsset;
    if (
      asset.kind !== "material" ||
      !/^#[\da-fA-F]{6}$/.test(asset.material.color) ||
      !Number.isFinite(asset.material.roughness) ||
      asset.material.roughness < 0 ||
      asset.material.roughness > 1 ||
      !Number.isFinite(asset.material.metalness) ||
      asset.material.metalness < 0 ||
      asset.material.metalness > 1
    ) {
      throw new Error("This local material asset is invalid.");
    }
    return asset;
  }

  throw new Error("This local asset type is not supported.");
}

export async function saveLibraryAsset(asset: LibraryAsset): Promise<void> {
  const validated = validateLibraryAsset(asset);

  if (typeof indexedDB === "undefined") {
    localStorage.setItem(assetKey(validated.id), JSON.stringify(validated));
    return;
  }

  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put({
        key: assetKey(validated.id),
        value: validated,
      } satisfies StoredProject);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not save the asset."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Asset saving was interrupted."));
    });
  } finally {
    database.close();
  }
}

export async function listLibraryAssets(): Promise<LibraryAsset[]> {
  let values: unknown[];

  if (typeof indexedDB === "undefined") {
    values = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (!key?.startsWith(ASSET_KEY_PREFIX)) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      try {
        values.push(JSON.parse(raw) as unknown);
      } catch {
        // Corrupt local asset records are ignored and can be replaced by saving the asset again.
      }
    }
  } else {
    const database = await openDatabase();
    try {
      values = await new Promise<unknown[]>((resolve, reject) => {
        const transaction = database.transaction(STORE_NAME, "readonly");
        const request = transaction.objectStore(STORE_NAME).getAll();
        request.onsuccess = () => {
          const records = request.result as StoredProject[];
          resolve(
            records
              .filter((record) => record.key.startsWith(ASSET_KEY_PREFIX))
              .map((record) => record.value),
          );
        };
        request.onerror = () => reject(request.error ?? new Error("Could not list local assets."));
      });
    } finally {
      database.close();
    }
  }

  return values
    .map((value) => {
      try {
        return validateLibraryAsset(value);
      } catch {
        return null;
      }
    })
    .filter((asset): asset is LibraryAsset => asset !== null)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export async function deleteLibraryAsset(id: string): Promise<void> {
  if (typeof indexedDB === "undefined") {
    localStorage.removeItem(assetKey(id));
    return;
  }

  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(assetKey(id));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not delete the local asset."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Asset deletion was interrupted."));
    });
  } finally {
    database.close();
  }
}
