import { useEffect, useMemo, useState } from "react";
import type { AnimationInterpolation } from "../types/project";
import { useEditorStore } from "../store/editor-store";

export default function AnimationTimeline() {
  const scene = useEditorStore((state) =>
    state.project.scenes.find((candidate) => candidate.id === state.project.activeSceneId),
  );
  const activeAnimationId = useEditorStore((state) => state.activeAnimationId);
  const currentFrame = useEditorStore((state) => state.currentFrame);
  const isPlaying = useEditorStore((state) => state.isPlaying);
  const selectedId = useEditorStore((state) => state.selectedId);
  const createAnimation = useEditorStore((state) => state.createAnimation);
  const setActiveAnimation = useEditorStore((state) => state.setActiveAnimation);
  const setCurrentFrame = useEditorStore((state) => state.setCurrentFrame);
  const setPlaying = useEditorStore((state) => state.setPlaying);
  const addKeyframe = useEditorStore((state) => state.addKeyframe);
  const removeKeyframeAtCurrentFrame = useEditorStore((state) => state.removeKeyframeAtCurrentFrame);
  const deleteAnimation = useEditorStore((state) => state.deleteAnimation);
  const updateKeyframeInterpolation = useEditorStore((state) => state.updateKeyframeInterpolation);
  const [loop, setLoop] = useState(false);

  const clip = scene?.animations.find((animation) => animation.id === activeAnimationId)
    ?? scene?.animations[0];
  const selectedObject = scene?.objects.find((object) => object.id === selectedId);
  const selectedTrack = clip?.tracks.find((track) => track.targetObjectId === selectedId);
  const currentKeyframe = selectedTrack?.keyframes.find((key) => key.frame === currentFrame);
  const hasCurrentKey = currentKeyframe !== undefined;

  useEffect(() => {
    if (clip && clip.id !== activeAnimationId) setActiveAnimation(clip.id);
    if (!clip && activeAnimationId) setActiveAnimation(null);
  }, [clip?.id, activeAnimationId, setActiveAnimation]);

  useEffect(() => {
    if (!isPlaying || !clip) return;
    let request = 0;
    let previous = 0;
    let elapsed = 0;
    const frameDuration = 1000 / clip.fps;

    const tick = (timestamp: number) => {
      if (previous === 0) previous = timestamp;
      elapsed += timestamp - previous;
      previous = timestamp;

      if (elapsed >= frameDuration) {
        const frameSteps = Math.floor(elapsed / frameDuration);
        elapsed %= frameDuration;
        const state = useEditorStore.getState();
        const next = state.currentFrame + frameSteps;
        if (next >= clip.durationFrames) {
          if (loop) state.setCurrentFrame(0);
          else {
            state.setCurrentFrame(clip.durationFrames - 1);
            state.setPlaying(false);
          }
        } else {
          state.setCurrentFrame(next);
        }
      }
      request = window.requestAnimationFrame(tick);
    };

    request = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(request);
  }, [isPlaying, loop, clip?.id, clip?.fps, clip?.durationFrames]);

  const trackRows = useMemo(() => {
    if (!clip || !scene) return [];
    return clip.tracks.map((track) => ({
      ...track,
      objectName: scene.objects.find((object) => object.id === track.targetObjectId)?.name ?? "Missing object",
    }));
  }, [clip, scene]);

  return (
    <section className="timeline-dock">
      <div className="timeline-header">
        <div className="timeline-heading">
          <span className="timeline-title">ANIMATION TIMELINE</span>
          <span className="timeline-subtitle">KEYFRAME EDITOR</span>
        </div>
        <div className="timeline-actions">
          <select
            aria-label="Active animation clip"
            value={clip?.id ?? ""}
            onChange={(event) => setActiveAnimation(event.target.value || null)}
            disabled={!clip}
          >
            {!clip && <option value="">No animation clips</option>}
            {scene?.animations.map((animation) => (
              <option value={animation.id} key={animation.id}>{animation.name}</option>
            ))}
          </select>
          <button type="button" onClick={() => createAnimation()}>＋ Clip</button>
          <button type="button" disabled={!clip} onClick={() => clip && deleteAnimation(clip.id)}>Delete</button>
        </div>
      </div>
      {!clip ? (
        <div className="timeline-empty">
          Create an animation clip, select an object, move it with the transform tools, and add keyframes to animate it.
        </div>
      ) : (
        <>
          <div className="timeline-transport">
            <button
              type="button"
              className="timeline-play-button"
              onClick={() => {
                if (!isPlaying && currentFrame >= clip.durationFrames - 1) setCurrentFrame(0);
                setPlaying(!isPlaying);
              }}
              aria-label={isPlaying ? "Pause animation" : "Play animation"}
            >{isPlaying ? "Ⅱ" : "▶"}</button>
            <button type="button" onClick={() => { setPlaying(false); setCurrentFrame(0); }} aria-label="Stop and return to first frame">⏮</button>
            <button type="button" disabled={currentFrame <= 0} onClick={() => { setPlaying(false); setCurrentFrame(Math.max(0, currentFrame - 1)); }} aria-label="Previous frame">◀ Frame</button>
            <button type="button" disabled={currentFrame >= clip.durationFrames - 1} onClick={() => { setPlaying(false); setCurrentFrame(Math.min(clip.durationFrames - 1, currentFrame + 1)); }} aria-label="Next frame">Frame ▶</button>
            <button type="button" className={loop ? "active" : ""} aria-pressed={loop} onClick={() => setLoop(!loop)}>Loop {loop ? "On" : "Off"}</button>
            <span className="timeline-frame-count">
              <strong>{String(currentFrame).padStart(3, "0")}</strong>
              <span> / {String(clip.durationFrames - 1).padStart(3, "0")}</span>
            </span>
            <label className="timeline-fps">
              <span>FPS</span>
              <strong>{clip.fps}</strong>
            </label>
            <button
              type="button"
              className="timeline-key-button"
              disabled={!selectedObject}
              onClick={addKeyframe}
            >＋ Keyframe</button>
            <button
              type="button"
              disabled={!selectedObject || !hasCurrentKey}
              onClick={removeKeyframeAtCurrentFrame}
            >Remove key</button>
            <label className="timeline-interpolation">
              <span>INTERPOLATION</span>
              <select
                aria-label="Selected keyframe interpolation"
                value={currentKeyframe?.interpolation ?? "linear"}
                disabled={!currentKeyframe || !clip || !selectedId}
                onChange={(event) => {
                  if (selectedId && currentKeyframe) {
                    updateKeyframeInterpolation(
                      clip.id,
                      selectedId,
                      currentFrame,
                      event.target.value as AnimationInterpolation,
                    );
                  }
                }}
              >
                <option value="linear">Linear</option>
                <option value="ease">Ease</option>
              </select>
            </label>
          </div>
          <div className="timeline-frame-scrubber">
            <input
              type="range"
              min={0}
              max={clip.durationFrames - 1}
              value={Math.min(currentFrame, clip.durationFrames - 1)}
              aria-label="Current animation frame"
              onPointerDown={() => setPlaying(false)}
              onChange={(event) => setCurrentFrame(Number(event.target.value))}
            />
            <div className="timeline-ruler">
              {Array.from({ length: Math.min(9, Math.ceil(clip.durationFrames / 30)) }, (_, index) => {
                const frame = Math.round(index * (clip.durationFrames - 1) / Math.max(1, Math.min(8, Math.ceil(clip.durationFrames / 30) - 1)));
                return <span key={frame}>{frame}</span>;
              })}
            </div>
          </div>
          <div className="timeline-tracks">
            {trackRows.map((track) => (
              <div className="timeline-track-row" key={track.id}>
                <button
                  type="button"
                  className={track.targetObjectId === selectedId ? "active" : ""}
                  onClick={() => useEditorStore.getState().selectObject(track.targetObjectId)}
                  title={track.objectName}
                >{track.objectName}</button>
                <div className="timeline-track-lane">
                  {track.keyframes.map((keyframe) => (
                    <button
                      type="button"
                      key={keyframe.id}
                      className={`timeline-key-marker ${keyframe.frame === currentFrame ? "current" : ""}`}
                      style={{ left: `${(keyframe.frame / Math.max(1, clip.durationFrames - 1)) * 100}%` }}
                      onClick={() => { setPlaying(false); setCurrentFrame(keyframe.frame); }}
                      aria-label={`Go to frame ${keyframe.frame} for ${track.objectName}`}
                      title={`Frame ${keyframe.frame}`}
                    />
                  ))}
                </div>
              </div>
            ))}
            {trackRows.length === 0 && (
              <p className="timeline-track-empty">No keyframes yet. Select a scene object and add its first key.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
