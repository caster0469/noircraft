import { useState, type DragEvent } from 'react';
import type { Locale, Translations } from '../i18n';
import {
  normalizeResourceLocation,
  RECIPE_TYPE_SHAPED,
  RECIPE_TYPE_SHAPELESS,
} from '../lib/recipes';
import { resolveItemVisual } from '../lib/vanillaItems';
import type { ModRecipeEntry, PaletteItem, RecipeDraft, RecipeType } from '../types';
import { ArrowRightIcon, FileTextIcon, RecipeIcon } from './Icons';
import { RECIPE_DND_MIME, RecipePalette } from './RecipePalette';

interface RecipeViewportProps {
  t: Translations;
  locale: Locale;
  modId: string;
  entry: ModRecipeEntry | null;
  draft: RecipeDraft;
  modItems: PaletteItem[];
  modPaletteMap: Map<string, PaletteItem>;
  onChangeDraft: (updater: (prev: RecipeDraft) => RecipeDraft) => void;
  onOpenJson: (filePath: string) => void;
}

export function RecipeViewport({
  t,
  locale,
  modId,
  entry,
  draft,
  modItems,
  modPaletteMap,
  onChangeDraft,
  onOpenJson,
}: RecipeViewportProps) {
  const [activeBrush, setActiveBrush] = useState<string | null>(null);
  const [hoverSlot, setHoverSlot] = useState<number | 'result' | null>(null);

  const isUnmanaged = Boolean(entry && !entry.managed);
  const isShaped = draft.type === RECIPE_TYPE_SHAPED;
  const title = entry ? entry.id : t.recipeNewTitle;
  const registryLabel = entry
    ? modId
      ? `${modId}:${entry.id}`
      : entry.id
    : null;

  const setType = (nextType: RecipeType) => {
    if (isUnmanaged) return;
    onChangeDraft((prev) => ({ ...prev, type: nextType }));
  };

  const assignGridSlot = (index: number, itemId: string | null) => {
    if (isUnmanaged) return;
    onChangeDraft((prev) => {
      const nextGrid = [...prev.grid];
      nextGrid[index] = itemId;
      return { ...prev, grid: nextGrid };
    });
  };

  const assignResultSlot = (itemId: string | null) => {
    if (isUnmanaged) return;
    if (itemId && itemId.startsWith('#')) return;
    onChangeDraft((prev) => ({ ...prev, resultItem: itemId ?? '' }));
  };

  const extractDroppedItem = (e: DragEvent): string | null => {
    const raw =
      e.dataTransfer.getData(RECIPE_DND_MIME) ||
      e.dataTransfer.getData('text/plain');
    return normalizeResourceLocation(raw, true);
  };

  const handleSlotDragOver = (e: DragEvent, target: number | 'result') => {
    if (isUnmanaged) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (hoverSlot !== target) {
      setHoverSlot(target);
    }
  };

  const handleSlotDrop = (e: DragEvent, target: number | 'result') => {
    e.preventDefault();
    setHoverSlot(null);
    if (isUnmanaged) return;
    const itemId = extractDroppedItem(e);
    if (!itemId) return;
    if (target === 'result') {
      assignResultSlot(itemId);
    } else {
      assignGridSlot(target, itemId);
    }
  };

  const resultVisual = resolveItemVisual(draft.resultItem, modPaletteMap, locale);

  return (
    <section className="viewport-pane recipe-viewport" aria-label={title}>
      <div className="viewport-toolbar">
        <div className="viewport-toolbar-left">
          <span className="viewport-kind-pill">
            <RecipeIcon size={11} />
            <span>RECIPE</span>
          </span>
          <span className="viewport-title">{title}</span>
          {registryLabel && (
            <code className="inline-code viewport-id">{registryLabel}</code>
          )}
          {isUnmanaged && (
            <span className="flat-tag">{t.workshopCustomBadge}</span>
          )}
        </div>

        <div className="viewport-toolbar-right">
          <div className="viewport-mode-switch" role="group" aria-label="Recipe type">
            <button
              type="button"
              className={`viewport-mode-btn ${isShaped ? 'active' : ''}`}
              aria-pressed={isShaped}
              disabled={isUnmanaged}
              onClick={() => setType(RECIPE_TYPE_SHAPED)}
            >
              {t.recipeShaped}
            </button>
            <button
              type="button"
              className={`viewport-mode-btn ${!isShaped ? 'active' : ''}`}
              aria-pressed={!isShaped}
              disabled={isUnmanaged}
              onClick={() => setType(RECIPE_TYPE_SHAPELESS)}
            >
              {t.recipeShapeless}
            </button>
          </div>

          {!isUnmanaged && (
            <button
              type="button"
              className="btn btn-compact"
              onClick={() =>
                onChangeDraft((prev) => ({
                  ...prev,
                  grid: Array<string | null>(9).fill(null),
                }))
              }
            >
              {t.recipeClearGrid}
            </button>
          )}

          {entry && (
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => onOpenJson(entry.filePath)}
              title={entry.filePath}
            >
              <FileTextIcon size={12} />
              <span>{t.recipeOpenJson}</span>
            </button>
          )}
        </div>
      </div>

      <div className="viewport-stage recipe-stage">
        {isUnmanaged && entry ? (
          <div className="viewport-empty">
            <div className="viewport-empty-title">{entry.type}</div>
            <p className="viewport-empty-hint">{t.recipeUnmanagedNotice}</p>
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => onOpenJson(entry.filePath)}
            >
              <FileTextIcon size={12} />
              <span>{t.recipeOpenJson}</span>
            </button>
          </div>
        ) : (
          <div className="recipe-bench">
            <div className="recipe-bench-row">
              <div
                className={`recipe-grid-3x3 ${!isShaped ? 'is-shapeless' : ''}`}
                role="grid"
                aria-label="3x3 Crafting Grid"
              >
                {draft.grid.map((cellId, index) => {
                  const visual = resolveItemVisual(cellId, modPaletteMap, locale);
                  const isOver = hoverSlot === index;
                  return (
                    <button
                      key={index}
                      type="button"
                      className={`recipe-slot ${cellId ? 'filled' : ''} ${isOver ? 'drag-over' : ''}`}
                      title={
                        cellId
                          ? `${visual.label}\n${cellId}\n(Right-click to clear)`
                          : `Slot ${index + 1}`
                      }
                      aria-label={cellId ? `${visual.label} (${cellId})` : `Empty slot ${index + 1}`}
                      draggable={Boolean(cellId)}
                      onClick={() => {
                        if (activeBrush !== null) {
                          assignGridSlot(index, activeBrush);
                        } else if (cellId) {
                          setActiveBrush(cellId);
                        }
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        assignGridSlot(index, null);
                      }}
                      onDragStart={(e) => {
                        if (!cellId) return;
                        e.dataTransfer.setData(RECIPE_DND_MIME, cellId);
                        e.dataTransfer.setData('text/plain', cellId);
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onDragOver={(e) => handleSlotDragOver(e, index)}
                      onDragLeave={() => {
                        if (hoverSlot === index) setHoverSlot(null);
                      }}
                      onDrop={(e) => handleSlotDrop(e, index)}
                    >
                      {cellId &&
                        (visual.textureUrl ? (
                          <img
                            src={visual.textureUrl}
                            alt=""
                            className="recipe-slot-img"
                            draggable={false}
                          />
                        ) : (
                          <span className="recipe-item-code">{visual.shortCode}</span>
                        ))}
                    </button>
                  );
                })}
              </div>

              <div className="recipe-arrow" aria-hidden="true">
                <ArrowRightIcon size={22} />
              </div>

              <div className="recipe-result-wrap">
                <button
                  type="button"
                  className={`recipe-slot recipe-result-slot ${draft.resultItem ? 'filled' : ''} ${hoverSlot === 'result' ? 'drag-over' : ''}`}
                  title={
                    draft.resultItem
                      ? `${resultVisual.label}\n${draft.resultItem} ×${draft.resultCount}`
                      : t.recipeResultLabel
                  }
                  aria-label={
                    draft.resultItem
                      ? `${t.recipeResultLabel}: ${resultVisual.label}`
                      : t.recipeResultLabel
                  }
                  onClick={() => {
                    if (activeBrush !== null) {
                      assignResultSlot(activeBrush);
                    }
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    assignResultSlot(null);
                  }}
                  onDragOver={(e) => handleSlotDragOver(e, 'result')}
                  onDragLeave={() => {
                    if (hoverSlot === 'result') setHoverSlot(null);
                  }}
                  onDrop={(e) => handleSlotDrop(e, 'result')}
                >
                  {draft.resultItem ? (
                    <>
                      {resultVisual.textureUrl ? (
                        <img
                          src={resultVisual.textureUrl}
                          alt=""
                          className="recipe-slot-img"
                          draggable={false}
                        />
                      ) : (
                        <span className="recipe-item-code">
                          {resultVisual.shortCode}
                        </span>
                      )}
                      {draft.resultCount > 1 && (
                        <span className="recipe-count-badge">
                          {draft.resultCount}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="recipe-result-placeholder">
                      {t.recipeResultLabel}
                    </span>
                  )}
                </button>
                <span className="recipe-result-caption">
                  {draft.resultItem || t.recipeResultLabel}
                </span>
              </div>
            </div>

            <div className="recipe-grid-hint">{t.recipeGridHint}</div>
          </div>
        )}
      </div>

      {!isUnmanaged && (
        <RecipePalette
          t={t}
          locale={locale}
          modItems={modItems}
          modPaletteMap={modPaletteMap}
          activeBrush={activeBrush}
          onSelectBrush={setActiveBrush}
        />
      )}
    </section>
  );
}
