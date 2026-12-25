import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
const Viewport = lazy(() => import("./components/Viewport"));
const VideoTimeline = lazy(() => import("./components/VideoTimeline"));
import Outliner from "./components/Outliner";
import Inspector from "./components/Inspector";
import MeshEditorPanel from "./components/MeshEditorPanel";
import AssetLibrary from "./components/AssetLibrary";
import CharacterCreator from "./components/CharacterCreator";
import RigPanel from "./components/RigPanel";
import SceneManager from "./components/SceneManager";
import EnvironmentPanel from "./components/EnvironmentPanel";
import TerrainPanel from "./components/TerrainPanel";
import AnimationTimeline from "./components/AnimationTimeline";
import { listRecentProjects, loadProject, loadProjectById, saveProject } from "./lib/persistence";
import { createDefaultProject, parseProject, serializeProject } from "./lib/project";
import { exportSceneToGlb, importGlbFile } from "./lib/gltf";
import { useEditorStore } from "./store/editor-store";
import type { PrimitiveKind, TransformMode } from "./types/project";
import type { RecentProject } from "./lib/persistence";

const tools: { id: TransformMode | "select"; label: string; icon: string; key: string }[] = [
  { id: "select", label: "Select", icon: "cursor", key: "Q" },
  { id: "translate", label: "Move", icon: "move", key: "G" },
  { id: "rotate", label: "Rotate", icon: "rotate", key: "R" },
  { id: "scale", label: "Scale", icon: "scale", key: "S" },
];

const primitives: { kind: PrimitiveKind; label: string; glyph: string }[] = [
  { kind: "box", label: "Cube", glyph: "◇" },
  { kind: "sphere", label: "Sphere", glyph: "○" },
  { kind: "cylinder", label: "Cylinder", glyph: "▤" },
  { kind: "cone", label: "Cone", glyph: "△" },
  { kind: "plane", label: "Plane", glyph: "□" },
];

function downloadFile(contents: string, filename: string, mimeType: string) {
  const url = URL.createObjectURL(new Blob([contents], { type: mimeType }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function ToolGlyph({ name }: { name: string }) {
  const paths: Record<string, string> = {
    cursor: "M5 3l14 9-7 1-3 7z",
    move: "M12 2v20M2 12h20M12 2l-3 3m3-3 3 3M12 22l-3-3m3 3 3-3M2 12l3-3m-3 3 3 3m16-3-3-3m3 3-3 3",
    rotate: "M20 7v5h-5M20 12a8 8 0 1 1-2.34-5.66L20 9",
    scale: "M4 9V4h5M20 15v5h-5M4 4l6 6m10 10-6-6",
  };
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name] ?? paths.cursor} />
    </svg>
  );
}

export default function App() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const glbInputRef = useRef<HTMLInputElement>(null);
  const project = useEditorStore((state) => state.project);
  const hydrated = useEditorStore((state) => state.hydrated);
  const saveState = useEditorStore((state) => state.saveState);
  const activeTool = useEditorStore((state) => state.activeTool);
  const setActiveTool = useEditorStore((state) => state.setActiveTool);
  const addObject = useEditorStore((state) => state.addObject);
  const deleteSelection = useEditorStore((state) => state.deleteSelection);
  const duplicateSelection = useEditorStore((state) => state.duplicateSelection);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const replaceProject = useEditorStore((state) => state.replaceProject);
  const addImportedObjects = useEditorStore((state) => state.addImportedObjects);
  const updateProjectName = useEditorStore((state) => state.updateProjectName);
  const setSaveState = useEditorStore((state) => state.setSaveState);
  const setHydrated = useEditorStore((state) => state.setHydrated);
  const [importError, setImportError] = useState("");
  const [rightPanelOpen, setRightPanelOpen] = useState(() =>
    typeof window === "undefined" || window.innerWidth > 760,
  );
  const [videoTimelineOpen, setVideoTimelineOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [projectBrowserOpen, setProjectBrowserOpen] = useState(false);
  const [recentProjects, setRecentProjects] = useState<RecentProject[]>([]);
  const [recentProjectsError, setRecentProjectsError] = useState("");
  const [projectNameDraft, setProjectNameDraft] = useState(project.name);

  useEffect(() => {
    let active = true;
    loadProject()
      .then((saved) => {
        if (active && saved) replaceProject(saved);
      })
      .catch((error: unknown) => {
        if (active) {
          setSaveState("error");
          setImportError(error instanceof Error ? error.message : "Could not restore the saved project.");
        }
      })
      .finally(() => {
        if (active) setHydrated();
      });
    return () => {
      active = false;
    };
  }, [replaceProject, setHydrated, setSaveState]);

  useEffect(() => setProjectNameDraft(project.name), [project.name]);

  const refreshRecentProjects = useCallback(async () => {
    try {
      setRecentProjects(await listRecentProjects());
      setRecentProjectsError("");
    } catch (error) {
      setRecentProjectsError(error instanceof Error ? error.message : "Could not load recent projects.");
    }
  }, []);

  useEffect(() => {
    if (hydrated && saveState === "saved") void refreshRecentProjects();
  }, [hydrated, project, saveState, refreshRecentProjects]);

  const createNewProject = () => {
    replaceProject(createDefaultProject("Untitled Project"));
    setProjectBrowserOpen(false);
    setImportError("");
  };

  const openRecentProject = async (id: string) => {
    try {
      const recent = await loadProjectById(id);
      if (!recent) throw new Error("This project is no longer available in local storage.");
      replaceProject(recent);
      setProjectBrowserOpen(false);
      setImportError("");
    } catch (error) {
      setRecentProjectsError(error instanceof Error ? error.message : "Could not open this project.");
    }
  };

  useEffect(() => {
    if (!hydrated) return;
    setSaveState("saving");
    const timer = window.setTimeout(() => {
      saveProject(project)
        .then(() => setSaveState("saved"))
        .catch(() => setSaveState("error"));
    }, 650);
    return () => window.clearTimeout(timer);
  }, [project, hydrated, setSaveState]);

  const saveNow = useCallback(async () => {
    setSaveState("saving");
    try {
      await saveProject(useEditorStore.getState().project);
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }, [setSaveState]);

  const exportProject = useCallback(() => {
    const document = useEditorStore.getState().project;
    downloadFile(
      serializeProject(document),
      `${document.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "y3d-project"}.y3d`,
      "application/json",
    );
  }, []);

  const importProject = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseProject(JSON.parse(text) as unknown);
      replaceProject(parsed);
      setImportError("");
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Could not open this project file.");
    } finally {
      event.target.value = "";
    }
  };


  const importGlb = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const result = await importGlbFile(file);
      addImportedObjects(result.objects, result.animations);
      setImportError(
        result.warnings.length > 0
          ? `Imported ${result.objects.length} mesh object(s) and ${result.animations.length} animation clip(s). ${result.warnings.join(" ")}`
          : `Imported ${result.objects.length} mesh object(s) and ${result.animations.length} animation clip(s) from ${file.name}.`,
      );
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Could not import this GLB file.");
    } finally {
      event.target.value = "";
    }
  };

  const exportGlb = async () => {
    try {
      const currentProject = useEditorStore.getState().project;
      const scene = currentProject.scenes.find(
        (candidate) => candidate.id === currentProject.activeSceneId,
      );
      if (!scene) throw new Error("There is no active scene to export.");
      const binary = await exportSceneToGlb(scene.objects, scene.animations);
      const blob = new Blob([binary], { type: "model/gltf-binary" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${currentProject.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "y3d-scene"}.glb`;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setImportError(`Exported ${scene.objects.filter((object) => object.visible).length} visible object(s) and ${scene.animations.length} animation clip(s) to GLB.`);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Could not export this scene to GLB.");
    }
  };

  useEffect(() => {
    const handleShortcut = (event: globalThis.KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) return;

      const modifier = event.ctrlKey || event.metaKey;
      if (modifier && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (modifier && event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      } else if (event.key === "Delete" || event.key === "Backspace") {
        deleteSelection();
      } else if (!modifier) {
        const key = event.key.toLowerCase();
        if (key === "q") setActiveTool("select");
        if (key === "g") setActiveTool("translate");
        if (key === "r") setActiveTool("rotate");
        if (key === "s") setActiveTool("scale");
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [deleteSelection, redo, setActiveTool, undo]);

  const saveLabel =
    saveState === "saving" ? "Saving…" : saveState === "error" ? "Save error" : "Saved locally";

  return (
    <main className="studio">
      <header className="topbar">
        <div className="brand-cluster">
          <div className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 30 30" fill="none">
              <path d="M15 2.8 26.1 9v12L15 27.2 3.9 21V9L15 2.8Z" stroke="currentColor" strokeWidth="1.6" />
              <path d="m4.5 9.3 10.5 6 10.5-6M15 15.3v11" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </div>
          <div className="brand-name">Y3D <span>STUDIO</span></div>
          <div className="topbar-divider" />
          <div className="project-title">
            <span className="project-kicker">PROJECT</span>
            <input
              className="project-name-input"
              aria-label="Project name"
              value={projectNameDraft}
              onChange={(event) => setProjectNameDraft(event.target.value)}
              onBlur={() => {
                const nextName = projectNameDraft.trim() || "Untitled Project";
                setProjectNameDraft(nextName);
                if (nextName !== project.name) updateProjectName(nextName);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
              }}
            />
          </div>
        </div>

        <div className="topbar-actions">
          <button
            className="topbar-button project-manager-button"
            type="button"
            onClick={() => {
              setProjectBrowserOpen(true);
              void refreshRecentProjects();
            }}
            title="Open recent projects or create a new project"
          >Projects</button>
          <div className={`save-indicator ${saveState}`}>
            <span className="save-dot" />
            {saveLabel}
          </div>
          <button className="topbar-button" type="button" onClick={undo} title="Undo (Ctrl+Z)">↶ <span>Undo</span></button>
          <button className="topbar-button" type="button" onClick={redo} title="Redo (Ctrl+Shift+Z)">↷ <span>Redo</span></button>
          <button className="topbar-button" type="button" onClick={() => void saveNow()} title="Save locally">Save</button>
          <button className="export-button" type="button" onClick={exportProject}>Export project <span>↗</span></button>
          <button className="mobile-panel-toggle" type="button" onClick={() => setRightPanelOpen((open) => !open)} aria-label="Toggle properties panel">☷</button>
        </div>
      </header>

      {projectBrowserOpen && (
        <div className="modal-scrim" onMouseDown={() => setProjectBrowserOpen(false)}>
          <section
            className="project-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="project-dialog-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="dialog-heading">
              <div>
                <span className="project-kicker">LOCAL WORKSPACE</span>
                <h2 id="project-dialog-title">Your projects</h2>
              </div>
              <button type="button" className="dialog-close" onClick={() => setProjectBrowserOpen(false)} aria-label="Close project browser">×</button>
            </div>
            <button type="button" className="new-project-button" onClick={createNewProject}>
              <span>＋</span>
              <span><strong>New project</strong><small>Start with an empty 3D scene</small></span>
            </button>
            <div className="recent-list-heading">RECENT PROJECTS <span>{recentProjects.length}</span></div>
            {recentProjectsError && <p className="dialog-error" role="alert">{recentProjectsError}</p>}
            <div className="recent-project-list">
              {recentProjects.map((recent) => (
                <button
                  className={`recent-project ${recent.id === project.id ? "current" : ""}`}
                  type="button"
                  key={recent.id}
                  onClick={() => void openRecentProject(recent.id)}
                >
                  <span className="recent-project-icon">◈</span>
                  <span className="recent-project-info">
                    <strong>{recent.name}</strong>
                    <small>Edited {new Date(recent.updatedAt).toLocaleString()}</small>
                  </span>
                  {recent.id === project.id && <span className="current-project-label">OPEN</span>}
                </button>
              ))}
              {recentProjects.length === 0 && !recentProjectsError && (
                <p className="dialog-empty">Your saved projects will appear here.</p>
              )}
            </div>
            <p className="dialog-footnote">Projects are stored locally in this browser. Export a .y3d backup to move them to another device.</p>
          </section>
        </div>
      )}

      <div className="workspace">
        <aside className="left-rail" aria-label="Creation tools">
          <div className="rail-group">
            <div className="rail-label">TOOLS</div>
            {tools.map((tool) => (
              <button
                className={`rail-tool ${activeTool === tool.id ? "active" : ""}`}
                key={tool.id}
                type="button"
                aria-label={tool.label}
                title={`${tool.label} (${tool.key})`}
                onClick={() => setActiveTool(tool.id)}
              >
                <ToolGlyph name={tool.icon} />
                <span>{tool.key}</span>
              </button>
            ))}
          </div>

          <div className="rail-separator" />
          <div className="rail-group add-group">
            <div className="rail-label">ADD</div>
            <button
              className={`rail-tool add-trigger ${addMenuOpen ? "active" : ""}`}
              type="button"
              aria-expanded={addMenuOpen}
              onClick={() => setAddMenuOpen((open) => !open)}
              title="Add primitive object"
            >
              <span className="add-plus">+</span>
              <span>ADD</span>
            </button>
            {addMenuOpen && (
              <div className="add-menu">
                <div className="menu-title">ADD PRIMITIVE</div>
                {primitives.map((primitive) => (
                  <button
                    type="button"
                    key={primitive.kind}
                    onClick={() => {
                      addObject(primitive.kind);
                      setAddMenuOpen(false);
                    }}
                  >
                    <span>{primitive.glyph}</span>{primitive.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        <section className="main-stage">
          <div className="stage-toolbar">
            <div className="stage-breadcrumb"><span>WORKSPACE</span><b>/</b><strong>SCENE EDITOR</strong></div>
            <div className="stage-controls">
              <span className="tool-state">{tools.find((tool) => tool.id === activeTool)?.label ?? "Select"} tool</span>
              <button
                type="button"
                className="small-action"
                onClick={duplicateSelection}
                title="Duplicate selection"
              >Duplicate</button>
              <button
                type="button"
                className="small-action danger-action"
                onClick={deleteSelection}
                title="Delete selection"
              >Delete</button>
              <button type="button" className="small-action" onClick={() => glbInputRef.current?.click()}>Import GLB</button>
              <button type="button" className="small-action" onClick={() => void exportGlb()}>Export GLB</button>
              <button
                type="button"
                className={`small-action ${videoTimelineOpen ? "active" : ""}`}
                aria-expanded={videoTimelineOpen}
                onClick={() => setVideoTimelineOpen((open) => !open)}
              >{videoTimelineOpen ? "Hide video" : "Video timeline"}</button>
              <input
                ref={glbInputRef}
                type="file"
                accept=".glb,model/gltf-binary"
                hidden
                onChange={(event) => void importGlb(event)}
              />
              <button type="button" className="small-action" onClick={() => fileInputRef.current?.click()}>Open project</button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".y3d,.json,application/json"
                hidden
                onChange={(event) => void importProject(event)}
              />
            </div>
          </div>

          <div className="viewport-frame">
            <Suspense fallback={<div className="canvas-fallback">Loading 3D viewport…</div>}>
              <Viewport />
            </Suspense>
            {importError && (
              <div className="error-toast" role="alert">
                <span>{importError}</span>
                <button type="button" onClick={() => setImportError("")} aria-label="Dismiss error">×</button>
              </div>
            )}
          </div>

          <AnimationTimeline />
          {videoTimelineOpen && (
            <Suspense fallback={<div className="timeline-empty">Loading video production tools…</div>}>
              <VideoTimeline />
            </Suspense>
          )}

          <footer className="statusbar">
            <span><i className="status-square" /> {hydrated ? "PROJECT READY" : "RESTORING PROJECT…"}</span>
            <span>LOCAL PROJECT</span>
            <span>Y3D DOCUMENT V6</span>
            <span className="status-spacer" />
            <span>WEBGL VIEWPORT</span>
          </footer>
        </section>

        <aside className={`right-dock ${rightPanelOpen ? "open" : "closed"}`}>
          <SceneManager />
          <Outliner />
          <Inspector />
          <MeshEditorPanel />
          <AssetLibrary />
          <CharacterCreator />
          <RigPanel />
          <EnvironmentPanel />
          <TerrainPanel />
          <div className="dock-footer">
            <span>OBJECTS UPDATE IN REAL TIME</span>
            <span className="dock-footer-mark">Y3D / 01</span>
          </div>
        </aside>
      </div>
    </main>
  );
}
