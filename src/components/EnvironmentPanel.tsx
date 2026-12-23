import { useEditorStore } from "../store/editor-store";
import { ENVIRONMENT_PRESETS, findEnvironmentPreset } from "../lib/environment-presets";

export default function EnvironmentPanel() {
  const scene = useEditorStore((state) =>
    state.project.scenes.find((candidate) => candidate.id === state.project.activeSceneId),
  );
  const updateSceneEnvironment = useEditorStore((state) => state.updateSceneEnvironment);
  const updateSceneCamera = useEditorStore((state) => state.updateSceneCamera);
  if (!scene) return null;

  const environment = scene.environment;
  const camera = scene.camera;
  const activePreset = findEnvironmentPreset(environment)?.id ?? "custom";

  return (
    <section className="panel-section environment-panel">
      <div className="panel-heading">
        <span>ENVIRONMENT & CAMERA</span>
        <span className="property-type">STAGE 5</span>
      </div>
      <div className="environment-content">
        <label className="environment-preset-row">
          <span>ENVIRONMENT PRESET</span>
          <select
            aria-label="Environment preset"
            value={activePreset}
            onChange={(event) => {
              const preset = ENVIRONMENT_PRESETS.find((entry) => entry.id === event.target.value);
              if (preset) updateSceneEnvironment(preset.environment);
            }}
          >
            <option value="custom">Custom</option>
            {ENVIRONMENT_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>{preset.label}</option>
            ))}
          </select>
        </label>
        <div className="environment-section-title">WORLD</div>
        <label className="environment-color-row">
          <span>Background</span>
          <input
            type="color"
            aria-label="Scene background color"
            value={environment.backgroundColor}
            onChange={(event) => updateSceneEnvironment({ backgroundColor: event.target.value })}
          />
          <code>{environment.backgroundColor.toUpperCase()}</code>
        </label>
        <label className="environment-range-row">
          <span>Ambient light</span>
          <input
            aria-label="Ambient light intensity"
            type="range"
            min="0"
            max="3"
            step="0.05"
            value={environment.ambientIntensity}
            onChange={(event) => updateSceneEnvironment({ ambientIntensity: Number(event.target.value) })}
          />
          <code>{environment.ambientIntensity.toFixed(2)}</code>
        </label>
        <label className="environment-range-row">
          <span>Sun intensity</span>
          <input
            aria-label="Sun intensity"
            type="range"
            min="0"
            max="5"
            step="0.05"
            value={environment.sunIntensity}
            onChange={(event) => updateSceneEnvironment({ sunIntensity: Number(event.target.value) })}
          />
          <code>{environment.sunIntensity.toFixed(2)}</code>
        </label>

        <div className="environment-section-title">FOG</div>
        <label className="environment-toggle">
          <input
            type="checkbox"
            checked={environment.fogEnabled}
            onChange={(event) => updateSceneEnvironment({ fogEnabled: event.target.checked })}
          />
          <span>Enable scene fog</span>
        </label>
        <label className="environment-color-row">
          <span>Fog color</span>
          <input
            type="color"
            aria-label="Fog color"
            value={environment.fogColor}
            disabled={!environment.fogEnabled}
            onChange={(event) => updateSceneEnvironment({ fogColor: event.target.value })}
          />
          <code>{environment.fogColor.toUpperCase()}</code>
        </label>
        <label className="environment-range-row">
          <span>Fog near</span>
          <input
            aria-label="Fog near distance"
            type="range"
            min="0"
            max={Math.max(1, environment.fogFar - 1)}
            step="1"
            value={environment.fogNear}
            disabled={!environment.fogEnabled}
            onChange={(event) => updateSceneEnvironment({
              fogNear: Math.min(Number(event.target.value), environment.fogFar - 1),
            })}
          />
          <code>{environment.fogNear.toFixed(0)}</code>
        </label>
        <label className="environment-range-row">
          <span>Fog far</span>
          <input
            aria-label="Fog far distance"
            type="range"
            min={environment.fogNear + 1}
            max="200"
            step="1"
            value={environment.fogFar}
            disabled={!environment.fogEnabled}
            onChange={(event) => updateSceneEnvironment({
              fogFar: Math.max(Number(event.target.value), environment.fogNear + 1),
            })}
          />
          <code>{environment.fogFar.toFixed(0)}</code>
        </label>

        <div className="environment-section-title">CAMERA</div>
        <label className="environment-range-row">
          <span>Field of view</span>
          <input
            aria-label="Camera field of view"
            type="range"
            min="20"
            max="100"
            step="1"
            value={camera.fov}
            onChange={(event) => updateSceneCamera({ fov: Number(event.target.value) })}
          />
          <code>{camera.fov}°</code>
        </label>
        <p className="environment-note">Use “Save camera” in the viewport controls to store the current camera position and target.</p>
      </div>
    </section>
  );
}
