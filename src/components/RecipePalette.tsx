import { useMemo, useState, type FormEvent } from 'react';
import type { Locale, Translations } from '../i18n';
import { normalizeResourceLocation } from '../lib/recipes';
import { getVanillaPaletteItems, resolveItemVisual } from '../lib/vanillaItems';
import type { PaletteItem } from '../types';
import { CloseIcon, SearchIcon } from './Icons';

export const RECIPE_DND_MIME = 'application/x-noircraft-item';

interface RecipePaletteProps {
  t: Translations;
  locale: Locale;
  modItems: PaletteItem[];
  modPaletteMap: Map<string, PaletteItem>;
  activeBrush: string | null;
  onSelectBrush: (itemId: string | null) => void;
}

type PaletteTab = 'mod' | 'vanilla';

export function RecipePalette({
  t,
  locale,
  modItems,
  modPaletteMap,
  activeBrush,
  onSelectBrush,
}: RecipePaletteProps) {
  const [tab, setTab] = useState<PaletteTab>(modItems.length > 0 ? 'mod' : 'vanilla');
  const [query, setQuery] = useState('');
  const [customId, setCustomId] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);

  const vanillaItems = useMemo(() => getVanillaPaletteItems(locale), [locale]);

  const activeList = tab === 'mod' ? modItems : vanillaItems;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return activeList;
    return activeList.filter(
      (item) =>
        item.id.toLowerCase().includes(q) || item.label.toLowerCase().includes(q),
    );
  }, [activeList, query]);

  const brushVisual = activeBrush
    ? resolveItemVisual(activeBrush, modPaletteMap, locale)
    : null;

  const handleApplyCustom = (e: FormEvent) => {
    e.preventDefault();
    const normalized = normalizeResourceLocation(customId, true);
    if (!normalized) {
      setCustomError(t.recipeCustomIdInvalid);
      return;
    }
    setCustomError(null);
    setCustomId(normalized);
    onSelectBrush(normalized);
  };

  return (
    <section className="recipe-palette" aria-label={t.recipePaletteTitle}>
      <div className="recipe-palette-bar">
        <div className="recipe-palette-tabs" role="tablist" aria-label={t.recipePaletteTitle}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'mod'}
            className={`recipe-palette-tab ${tab === 'mod' ? 'active' : ''}`}
            onClick={() => setTab('mod')}
          >
            <span>{t.recipePaletteMod}</span>
            <span className="recipe-tab-count">{modItems.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'vanilla'}
            className={`recipe-palette-tab ${tab === 'vanilla' ? 'active' : ''}`}
            onClick={() => setTab('vanilla')}
          >
            <span>{t.recipePaletteVanilla}</span>
            <span className="recipe-tab-count">{vanillaItems.length}</span>
          </button>
        </div>

        <label className="recipe-search-wrap">
          <SearchIcon size={12} className="recipe-search-icon" />
          <input
            type="text"
            className="recipe-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.recipePaletteSearchPlaceholder}
            aria-label={t.recipePaletteSearchPlaceholder}
          />
          {query && (
            <button
              type="button"
              className="recipe-search-clear"
              onClick={() => setQuery('')}
              aria-label={t.dismiss}
            >
              <CloseIcon size={11} />
            </button>
          )}
        </label>

        {activeBrush && brushVisual && (
          <div className="recipe-brush-chip" title={activeBrush}>
            <span className="recipe-brush-label">{t.recipeActiveBrush}:</span>
            {brushVisual.textureUrl ? (
              <img
                src={brushVisual.textureUrl}
                alt=""
                className="recipe-item-img-sm"
              />
            ) : (
              <span className="recipe-item-code-sm">{brushVisual.shortCode}</span>
            )}
            <span className="recipe-brush-id">{activeBrush}</span>
            <button
              type="button"
              className="icon-button recipe-brush-clear"
              onClick={() => onSelectBrush(null)}
              title={t.dismiss}
              aria-label={t.dismiss}
            >
              <CloseIcon size={11} />
            </button>
          </div>
        )}
      </div>

      <div className="recipe-palette-grid" role="list">
        {filtered.length === 0 ? (
          <div className="recipe-palette-empty">{t.recipePaletteEmpty}</div>
        ) : (
          filtered.map((item) => {
            const isActive = activeBrush === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="listitem"
                draggable
                className={`recipe-palette-tile ${isActive ? 'active' : ''}`}
                title={`${item.label}\n${item.id}`}
                onClick={() => onSelectBrush(isActive ? null : item.id)}
                onDragStart={(e) => {
                  e.dataTransfer.setData(RECIPE_DND_MIME, item.id);
                  e.dataTransfer.setData('text/plain', item.id);
                  e.dataTransfer.effectAllowed = 'copy';
                  onSelectBrush(item.id);
                }}
              >
                <span className="recipe-tile-icon">
                  {item.textureUrl ? (
                    <img
                      src={item.textureUrl}
                      alt=""
                      className="recipe-item-img"
                      draggable={false}
                    />
                  ) : (
                    <span className="recipe-item-code">
                      {item.id.split(':').pop()?.slice(0, 2).toUpperCase() ?? 'I'}
                    </span>
                  )}
                </span>
                <span className="recipe-tile-name">{item.label}</span>
              </button>
            );
          })
        )}
      </div>

      <form className="recipe-custom-row" onSubmit={handleApplyCustom}>
        <input
          type="text"
          className="input mono-input recipe-custom-input"
          value={customId}
          onChange={(e) => {
            setCustomId(e.target.value);
            if (customError) setCustomError(null);
          }}
          placeholder={t.recipeCustomIdPlaceholder}
          aria-label={t.recipeCustomIdPlaceholder}
        />
        <button type="submit" className="btn btn-compact">
          {t.recipeCustomIdUse}
        </button>
        {customError && <span className="recipe-custom-error">{customError}</span>}
      </form>
    </section>
  );
}
