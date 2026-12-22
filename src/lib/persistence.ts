import type { ProjectDocument } from "../types/project";
import { parseProject } from "./project";

const DATABASE_NAME = "y3d-production-studio";
const DATABASE_VERSION = 1;
const STORE_NAME = "projects";
const ACTIVE_PROJECT_KEY = "active-project";
const PROJECT_KEY_PREFIX = "project:";
const LEGACY_LOCAL_STORAGE_KEY = "y3d.activeProject.v1";

interface StoredProject {
  key: string;
  value: ProjectDocument | string;
}

export interface RecentProject {
  id: string;
  name: string;
  updatedAt: string;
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
