import type { Translations } from '../i18n';
import type { ModElementEntry, ModElementKind } from '../types';
import { CodeIcon, ElementsIcon, FileTextIcon, ItemGemIcon, PlusIcon } from './Icons';

interface ElementViewportProps {
  t: Translations;
  modId: string;
  editing: { kind: ModElementKind; entry: ModElementEntry | null } | null;
  draftTextureUrl: string | null;
  loading: boolean;
  onOpenCodeFile: (filePath: string) => void;
  onCreateElement: (kind: ModElementKind) => void;
}

export function ElementViewport({
  t,
  modId,
  editing,
  draftTextureUrl,
  loading,
  onOpenCodeFile,
  onCreateElement,
}: ElementViewportProps) {
  const entry = editing?.entry ?? null;
  const kind = editing?.kind ?? null;
  const textureSrc = draftTextureUrl ?? entry?.textureDataUrl ?? null;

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

  return (
    <section className="viewport-pane" aria-label={title || t.viewportPreview2d}>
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
          <div className="viewport-mode-switch" aria-label="Viewport mode">
            <button
              type="button"
              className="viewport-mode-btn active"
              aria-pressed="true"
            >
              {t.viewportPreview2d}
            </button>
            <button
              type="button"
              className="viewport-mode-btn"
              disabled
              title={t.viewportReadyHint}
            >
              {t.viewportPreview3d}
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

      <div className="viewport-stage">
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
