import { useMemo, useState } from 'react';
import type { Translations } from '../i18n';
import type {
  ElementDraftPreview,
  ModElementEntry,
  ModElementKind,
  ModElementsResult,
  PreviewPoseMode,
  ThemeMode,
} from '../types';
import {
  AutoRotateIcon,
  CodeIcon,
  ElementsIcon,
  FileTextIcon,
  GridIcon,
  ItemGemIcon,
  PlusIcon,
  ResetCameraIcon,
} from './Icons';
import { ModelPreview3D, type ModelPreviewStatus } from './ModelPreview3D';

type ViewportMode = '3d' | '2d';

interface ElementViewportProps {
  t: Translations;
  theme: ThemeMode;
  modId: string;
  elements: ModElementsResult | null;
  editing: { kind: ModElementKind; entry: ModElementEntry | null } | null;
  draftTextureUrl: string | null;
  draftPreview?: ElementDraftPreview | null;
  poseMode?: PreviewPoseMode;
  onPoseModeChange?: (mode: PreviewPoseMode) => void;
  modelJsonOverride?: string | null;
  modelRevision?: number;
  loading: boolean;
  onOpenCodeFile: (filePath: string) => void;
  onCreateElement: (kind: ModElementKind) => void;
}

const MODE_LABELS: Record<ModelPreviewStatus['mode'], string> = {
  cube_all: 'cube_all',
  cube: 'cube',
  item_generated: 'item/generated',
  item_handheld: 'item/handheld',
  elements: 'elements',
  forge_obj: 'forge:obj',
};

export function ElementViewport({
  t,
  theme,
  modId,
  elements,
  editing,
  draftTextureUrl,
  draftPreview = null,
  poseMode: controlledPoseMode,
  onPoseModeChange,
  modelJsonOverride = null,
  modelRevision = 0,
  loading,
  onOpenCodeFile,
  onCreateElement,
}: ElementViewportProps) {
  const [viewMode, setViewMode] = useState<ViewportMode>('3d');
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [resetSignal, setResetSignal] = useState<number>(0);
  const [modelStatus, setModelStatus] = useState<ModelPreviewStatus | null>(null);
  const [internalPoseMode, setInternalPoseMode] = useState<PreviewPoseMode>('free');

  const poseMode = controlledPoseMode ?? internalPoseMode;
  const setPoseMode = (next: PreviewPoseMode) => {
    setInternalPoseMode(next);
    onPoseModeChange?.(next);
  };

  const entry = editing?.entry ?? null;
  const kind = editing?.kind ?? null;
  const textureSrc = draftTextureUrl ?? entry?.textureDataUrl ?? null;

  const siblingTextures = useMemo<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    if (elements) {
      const all = [...elements.items, ...elements.blocks];
      for (const el of all) {
        if (!el.textureDataUrl) continue;
        const rel = `${el.kind}/${el.id}`;
        map[rel] = el.textureDataUrl;
        map[el.id] = el.textureDataUrl;
        if (modId) {
          map[`${modId}:${rel}`] = el.textureDataUrl;
        }
      }
    }
    if (draftPreview?.extraTextureUrls) {
      Object.assign(map, draftPreview.extraTextureUrls);
    }
    return map;
  }, [elements, modId, draftPreview?.extraTextureUrls]);

  const title = entry
    ? entry.nameJa || entry.nameEn || entry.id
    : kind === 'item'
      ? t.editorNewItemTitle
      : kind === 'block'
        ? t.editorNewBlockTitle
        : '';

  const registryLabel = entry
    ? modId
      ? `${modId}:${entry.id}`
      : entry.id
    : null;

  const renderSpecSummary = () => {
    if (!entry) return null;
    if (entry.kind === 'item') {
      if (entry.tool) {
        return `${entry.tool.toolType} · ${entry.tool.tier}`;
      }
      if (entry.food) {
        return `food · ${entry.food.nutrition} / ${entry.food.saturation}`;
      }
      return `stack ${entry.maxStackSize ?? 64}`;
    }
    const strengthStr = entry.strength ?? 1.5;
    return `hardness ${strengthStr}${entry.requiresTool ? ' · tool' : ''}`;
  };

  const effectiveModelJsonOverride =
    draftPreview?.modelJsonOverride ??
    modelJsonOverride ??
    (!entry && kind
      ? JSON.stringify(
          kind === 'block'
            ? { parent: 'minecraft:block/cube_all' }
            : { parent: 'minecraft:item/generated' },
        )
      : null);

  const effectiveHoldPose = draftPreview?.holdPose ?? entry?.holdPose ?? 'one_hand';
  const effectiveDisplay = draftPreview?.display ?? entry?.display ?? null;
  const effectiveObjOverride =
    draftPreview?.objAssetOverride ??
    (entry?.modelFormat === 'blender_obj' && entry.objModelPath
      ? { objPath: entry.objModelPath, mtlPath: entry.mtlModelPath }
      : null);
  const effectiveFaceTextures =
    draftPreview?.faceTextureUrls ?? entry?.faceTextureUrls ?? null;

  const modelTypeLabel = modelStatus
    ? MODE_LABELS[modelStatus.mode]
    : kind === 'block'
      ? 'cube_all'
      : 'item/generated';

  const poseButtons: { mode: PreviewPoseMode; label: string }[] = [
    { mode: 'free', label: t.poseBarFree },
    { mode: 'firstperson', label: t.poseBarFirstPerson },
    { mode: 'thirdperson', label: t.poseBarThirdPerson },
    { mode: 'gui', label: t.poseBarGui },
    { mode: 'ground', label: t.poseBarGround },
  ];

  return (
    <section
      className="viewport-pane"
      aria-label={title || (viewMode === '3d' ? t.viewportPreview3d : t.viewportPreview2d)}
    >
      <div className="viewport-toolbar">
        <div className="viewport-toolbar-left">
          {kind ? (
            <>
              <span className="viewport-kind-pill">
                {kind === 'block' ? (
                  <ElementsIcon size={11} />
                ) : (
                  <ItemGemIcon size={11} />
                )}
                <span>{kind === 'block' ? 'BLOCK' : 'ITEM'}</span>
              </span>
              <span className="viewport-title">{title}</span>
              {registryLabel && (
                <code className="inline-code viewport-id">{registryLabel}</code>
              )}
              {entry && !entry.managed && (
                <span className="flat-tag">{t.workshopCustomBadge}</span>
              )}
            </>
          ) : (
            <span className="viewport-toolbar-muted">{t.appName} Viewport</span>
          )}
        </div>

        <div className="viewport-toolbar-right">
          <div className="viewport-mode-switch" role="group" aria-label="Viewport mode">
            <button
              type="button"
              className={`viewport-mode-btn ${viewMode === '3d' ? 'active' : ''}`}
              aria-pressed={viewMode === '3d'}
              onClick={() => setViewMode('3d')}
            >
              {t.viewportPreview3d}
            </button>
            <button
              type="button"
              className={`viewport-mode-btn ${viewMode === '2d' ? 'active' : ''}`}
              aria-pressed={viewMode === '2d'}
              onClick={() => setViewMode('2d')}
            >
              {t.viewportPreview2d}
            </button>
          </div>

          {entry && (
            <div className="viewport-quick-actions">
              <button
                type="button"
                className="btn btn-compact"
                onClick={() => onOpenCodeFile(entry.codeFilePath)}
                title={entry.codeFilePath}
              >
                <CodeIcon size={12} />
                <span>{t.openJava}</span>
              </button>
              <button
                type="button"
                className="btn btn-compact"
                onClick={() => onOpenCodeFile(entry.modelPath)}
                title={entry.modelPath}
              >
                <FileTextIcon size={12} />
                <span>{t.openJson}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className={`viewport-stage ${editing && viewMode === '3d' ? 'is-3d' : ''}`}>
        {loading && !editing ? (
          <div className="viewport-empty">{t.workshopLoading}</div>
        ) : !editing ? (
          <div className="viewport-empty">
            <div className="viewport-empty-title">{t.viewportEmptyTitle}</div>
            <p className="viewport-empty-hint">{t.viewportEmptyHint}</p>
            <div className="viewport-empty-actions">
              <button
                type="button"
                className="btn btn-compact"
                onClick={() => onCreateElement('item')}
              >
                <PlusIcon size={12} />
                <span>{t.workshopNewItem}</span>
              </button>
              <button
                type="button"
                className="btn btn-compact"
                onClick={() => onCreateElement('block')}
              >
                <PlusIcon size={12} />
                <span>{t.workshopNewBlock}</span>
              </button>
            </div>
          </div>
        ) : viewMode === '3d' && kind ? (
          <div className="viewport-3d-shell">
            <div className="viewport-3d-controls" role="toolbar" aria-label="3D Viewport Controls">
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
            </div>

            <div className="viewport-pose-bar" role="tablist" aria-label="Hold Pose Preview">
              {poseButtons.map((btn) => (
                <button
                  key={btn.mode}
                  type="button"
                  role="tab"
                  aria-selected={poseMode === btn.mode}
                  className={`viewport-ctrl-btn ${poseMode === btn.mode ? 'active' : ''}`}
                  onClick={() => setPoseMode(btn.mode)}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            <div className="viewport-3d-canvas-wrap">
              <ModelPreview3D
                kind={kind}
                modId={modId}
                elementId={entry?.id ?? '__new__'}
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
                poseMode={poseMode}
                holdPose={effectiveHoldPose}
                displayTransforms={effectiveDisplay}
                objAssetOverride={effectiveObjOverride}
                faceTextureUrls={effectiveFaceTextures}
                onStatusChange={setModelStatus}
              />

              {poseMode === 'thirdperson' && (
                <div className="viewport-pip-frame" aria-hidden="true">
                  <span className="viewport-pip-label">{t.posePipLabel}</span>
                </div>
              )}

              {poseMode === 'gui' && (
                <div className="viewport-gui-overlay" aria-hidden="true">
                  <div className="viewport-gui-slot">
                    <span className="viewport-gui-slot-label">{t.poseGuiSlotLabel}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="viewport-texture-strip">
              <div className="viewport-texture-strip-left">
                <div className="viewport-texture-thumb">
                  {textureSrc ? (
                    <img
                      src={textureSrc}
                      alt={entry?.id ?? kind}
                      className="viewport-texture-thumb-img"
                    />
                  ) : (
                    <span className="viewport-texture-thumb-empty">16×16</span>
                  )}
                </div>
                <div className="viewport-texture-meta">
                  <div className="viewport-texture-meta-top">
                    <span className="viewport-texture-label">{t.viewportTextureLabel}</span>
                    <code className="inline-code viewport-model-tag">{modelTypeLabel}</code>
                    {kind === 'item' && (
                      <code className="inline-code viewport-model-tag">
                        {effectiveHoldPose === 'two_hand'
                          ? 'CROSSBOW_HOLD'
                          : 'ArmPose.ITEM'}
                      </code>
                    )}
                  </div>
                  <div className="viewport-spec-row">
                    {entry && <span>{renderSpecSummary()}</span>}
                    {entry && entry.creativeTab !== 'NONE' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{entry.creativeTab}</span>
                      </>
                    )}
                    {!entry && <span>{t.viewportOrbitHint}</span>}
                  </div>
                </div>
              </div>
              <span className="viewport-orbit-hint">{t.viewportOrbitHint}</span>
            </div>
          </div>
        ) : (
          <div className="viewport-center">
            <div className={`viewport-frame ${kind === 'block' ? 'is-block' : ''}`}>
              <span className="viewport-corner tl" aria-hidden="true" />
              <span className="viewport-corner tr" aria-hidden="true" />
              <span className="viewport-corner bl" aria-hidden="true" />
              <span className="viewport-corner br" aria-hidden="true" />

              {textureSrc ? (
                <img
                  src={textureSrc}
                  alt={entry?.id ?? kind ?? ''}
                  className="viewport-img"
                />
              ) : (
                <div className="viewport-placeholder">
                  <span className="viewport-placeholder-size">16×16</span>
                  <span className="viewport-placeholder-label">
                    {t.viewportNoTexture}
                  </span>
                </div>
              )}
            </div>

            <div className="viewport-caption">
              <span>{t.viewportReadyHint}</span>
              {entry && (
                <span className="viewport-spec-row">
                  <span>{renderSpecSummary()}</span>
                  {entry.creativeTab !== 'NONE' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{entry.creativeTab}</span>
                    </>
                  )}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
