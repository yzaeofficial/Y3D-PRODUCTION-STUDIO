import type { ProjectDocument } from "../types/project";
import { parseProject } from "./project";

const DATABASE_NAME = "y3d-production-studio";
const DATABASE_VERSION = 1;
const STORE_NAME = "projects";
const ACTIVE_PROJECT_KEY = "active-project";
const LOCAL_STORAGE_KEY = "y3d.activeProject.v1";

interface StoredProject {
  key: string;
  value: ProjectDocument;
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

export async function saveProject(project: ProjectDocument): Promise<void> {
  if (typeof indexedDB === "undefined") {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(project));
    return;
  }

  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put({
        key: ACTIVE_PROJECT_KEY,
        value: project,
      } satisfies StoredProject);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Project autosave failed."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Project autosave was interrupted."));
    });
  } finally {
    database.close();
  }
}

export async function loadProject(): Promise<ProjectDocument | null> {
  if (typeof indexedDB === "undefined") {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? parseProject(JSON.parse(raw) as unknown) : null;
  }

  const database = await openDatabase();
  try {
    const stored = await new Promise<StoredProject | undefined>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(ACTIVE_PROJECT_KEY);
      request.onsuccess = () => resolve(request.result as StoredProject | undefined);
      request.onerror = () => reject(request.error ?? new Error("Could not read the saved project."));
    });

    return stored ? parseProject(stored.value) : null;
  } finally {
    database.close();
  }
}
