import { useMemo, useState } from 'react';
import type { Translations } from '../i18n';
import {
  computeBallisticsScale,
  simulateTrajectory,
} from '../lib/projectiles';
import type {
  BallisticsOverlayParams,
  ModElementsResult,
  ModProjectileEntry,
  ProjectileDraft,
  ThemeMode,
} from '../types';
import {
  AutoRotateIcon,
  CodeIcon,
  CrosshairIcon,
  GridIcon,
  ProjectileIcon,
  ResetCameraIcon,
} from './Icons';
import { ModelPreview3D, type ModelPreviewStatus } from './ModelPreview3D';

interface ProjectileViewportProps {
  t: Translations;
  theme: ThemeMode;
  modId: string;
  elements: ModElementsResult | null;
  entry: ModProjectileEntry | null;
  draft: ProjectileDraft;
  draftTextureUrl: string | null;
  modelRevision?: number;
  onOpenCodeFile: (filePath: string) => void;
}

const MODE_LABELS: Record<ModelPreviewStatus['mode'], string> = {
  cube_all: 'cube_all',
  cube: 'cube',
  item_generated: 'item/generated',
  item_handheld: 'item/handheld',
  elements: 'elements',
  forge_obj: 'forge:obj',
};

export function ProjectileViewport({
  t,
  theme,
  modId,
  elements,
  entry,
  draft,
  draftTextureUrl,
  modelRevision = 0,
  onOpenCodeFile,
}: ProjectileViewportProps) {
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [resetSignal, setResetSignal] = useState<number>(0);
  const [modelStatus, setModelStatus] = useState<ModelPreviewStatus | null>(null);

  const textureSrc = draftTextureUrl ?? entry?.textureDataUrl ?? null;

  const siblingTextures = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    if (!elements) return map;
    for (const el of [...elements.items, ...elements.blocks]) {
      if (!el.textureDataUrl) continue;
      const rel = `${el.kind}/${el.id}`;
      map[rel] = el.textureDataUrl;
      map[el.id] = el.textureDataUrl;
      if (modId) map[`${modId}:${rel}`] = el.textureDataUrl;
    }
    return map;
  }, [elements, modId]);

  const ballistics = useMemo<BallisticsOverlayParams>(
    () => ({
      visible: showOverlay,
      muzzleOffset: draft.muzzleOffset,
      velocity: draft.velocity,
      spreadDegrees: draft.spreadDegrees,
      gravity: draft.gravity,
      maxRange: draft.maxRange,
      pelletCount: draft.pelletCount,
    }),
    [
      showOverlay,
      draft.muzzleOffset,
      draft.velocity,
      draft.spreadDegrees,
      draft.gravity,
      draft.maxRange,
      draft.pelletCount,
    ],
  );

  const sim = useMemo(
    () =>
      simulateTrajectory(
        draft.muzzleOffset,
        draft.velocity,
        draft.gravity,
        draft.maxRange,
      ),
    [draft.muzzleOffset, draft.velocity, draft.gravity, draft.maxRange],
  );

  const blocksPerUnit = useMemo(() => {
    const scale = computeBallisticsScale(draft.maxRange);
    return scale > 0 ? 1 / scale : 1;
  }, [draft.maxRange]);

  const displayName =
    draft.nameJa.trim() ||
    draft.nameEn.trim() ||
    entry?.nameJa ||
    entry?.nameEn ||
    entry?.id ||
    t.projectileNewTitle;

  const registryLabel = entry
    ? modId
      ? `${modId}:${entry.id}`
      : entry.id
    : draft.id.trim()
      ? modId
        ? `${modId}:${draft.id.trim()}`
        : draft.id.trim()
      : null;

  const effectiveModelJsonOverride = !entry
    ? JSON.stringify({
        parent:
          draft.mode === 'ranged'
            ? 'minecraft:item/handheld'
            : 'minecraft:item/generated',
      })
    : null;

  const modelTypeLabel = modelStatus
    ? MODE_LABELS[modelStatus.mode]
    : draft.mode === 'ranged'
      ? 'item/handheld'
      : 'item/generated';

  return (
    <section className="viewport-pane" aria-label={t.projectileViewportTitle}>
      <div className="viewport-toolbar">
        <div className="viewport-toolbar-left">
          <span className="viewport-kind-pill">
            <ProjectileIcon size={11} />
            <span>{draft.mode === 'throwable' ? 'THROW' : 'RANGED'}</span>
          </span>
          <span className="viewport-title">{displayName}</span>
          {registryLabel && (
            <code className="inline-code viewport-id">{registryLabel}</code>
          )}
          {entry && !entry.managed && (
            <span className="flat-tag">{t.workshopCustomBadge}</span>
          )}
        </div>

        <div className="viewport-toolbar-right">
          {entry && (
            <div className="viewport-quick-actions">
              <button
                type="button"
                className="btn btn-compact"
                onClick={() => onOpenCodeFile(entry.entityClassPath)}
                title={entry.entityClassPath}
              >
                <CodeIcon size={12} />
                <span>{t.projectileOpenEntityJava}</span>
              </button>
              <button
                type="button"
                className="btn btn-compact"
                onClick={() => onOpenCodeFile(entry.weaponClassPath)}
                title={entry.weaponClassPath}
              >
                <CodeIcon size={12} />
                <span>{t.projectileOpenWeaponJava}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="viewport-stage is-3d">
        <div className="viewport-3d-shell">
          <div
            className="viewport-3d-controls"
            role="toolbar"
            aria-label={t.projectileViewportTitle}
          >
            <button
              type="button"
              className="viewport-ctrl-btn"
              onClick={() => setResetSignal((prev) => prev + 1)}
              title={t.viewportResetCamera}
            >
              <ResetCameraIcon size={12} />
              <span>{t.viewportResetCamera}</span>
            </button>
            <button
              type="button"
              className={`viewport-ctrl-btn ${showGrid ? 'active' : ''}`}
              aria-pressed={showGrid}
              onClick={() => setShowGrid((prev) => !prev)}
              title={t.viewportGrid}
            >
              <GridIcon size={12} />
              <span>{t.viewportGrid}</span>
            </button>
            <button
              type="button"
              className={`viewport-ctrl-btn ${autoRotate ? 'active' : ''}`}
              aria-pressed={autoRotate}
              onClick={() => setAutoRotate((prev) => !prev)}
              title={t.viewportAutoRotate}
            >
              <AutoRotateIcon size={12} />
              <span>{t.viewportAutoRotate}</span>
            </button>
            <button
              type="button"
              className={`viewport-ctrl-btn ${showOverlay ? 'active' : ''}`}
              aria-pressed={showOverlay}
              onClick={() => setShowOverlay((prev) => !prev)}
              title={t.projectileOverlayToggle}
            >
              <CrosshairIcon size={12} />
              <span>{t.projectileOverlayToggle}</span>
            </button>
          </div>

          <div className="projectile-overlay-legend" aria-hidden="true">
            <span>{t.projectileLegendMuzzle}</span>
            <span>·</span>
            <span>{t.projectileLegendCone}: ±{draft.spreadDegrees.toFixed(1)}°</span>
            <span>·</span>
            <span>{t.projectileLegendArc}: {sim.totalBlocks.toFixed(1)}b</span>
          </div>

          <div className="viewport-3d-canvas-wrap">
            <ModelPreview3D
              kind="item"
              modId={modId}
              elementId={entry?.id ?? '__new_projectile__'}
              modelPath={entry?.modelPath ?? null}
              modelJsonOverride={effectiveModelJsonOverride}
              modelRevision={modelRevision}
              textureDataUrl={textureSrc}
              siblingTextures={siblingTextures}
              theme={theme}
              showGrid={showGrid}
              autoRotate={autoRotate}
              resetSignal={resetSignal}
              noTextureLabel={t.viewportNoTexture}
              ballistics={ballistics}
              holdPose={draft.holdPose}
              onStatusChange={setModelStatus}
            />
          </div>

          <div className="viewport-texture-strip">
            <div className="viewport-texture-strip-left">
              <div className="viewport-texture-thumb">
                {textureSrc ? (
                  <img
                    src={textureSrc}
                    alt={entry?.id ?? 'projectile'}
                    className="viewport-texture-thumb-img"
                  />
                ) : (
                  <span className="viewport-texture-thumb-empty">16×16</span>
                )}
              </div>
              <div className="viewport-texture-meta">
                <div className="viewport-texture-meta-top">
                  <span className="viewport-texture-label">
                    {t.projectileViewportTitle}
                  </span>
                  <code className="inline-code viewport-model-tag">
                    {modelTypeLabel}
                  </code>
                  <code className="inline-code viewport-model-tag">
                    {draft.holdPose === 'two_hand' ? 'CROSSBOW_HOLD' : 'ArmPose.ITEM'}
                  </code>
                </div>
                <div className="viewport-spec-row">
                  <span>dmg {draft.damage}</span>
                  <span aria-hidden="true">·</span>
                  <span>v {draft.velocity.toFixed(2)}</span>
                  <span aria-hidden="true">·</span>
                  <span>range {draft.maxRange}b</span>
                  <span aria-hidden="true">·</span>
                  <span>drop {sim.maxDropBlocks.toFixed(1)}b</span>
                  {draft.mode === 'ranged' && draft.pelletCount > 1 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>×{draft.pelletCount}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{draft.gravity ? 'gravity' : 'no-gravity'}</span>
                </div>
              </div>
            </div>
            <span className="viewport-orbit-hint">
              1 unit ≈ {blocksPerUnit.toFixed(1)}b · {t.viewportOrbitHint}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
