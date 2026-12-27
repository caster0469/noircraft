import { useMemo, useState } from 'react';
import type { Locale, Translations } from '../i18n';
import { RECIPE_TYPE_SHAPELESS } from '../lib/recipes';
import { resolveItemVisual } from '../lib/vanillaItems';
import type {
  ModElementEntry,
  ModElementKind,
  ModProjectileEntry,
  ModRecipeEntry,
  ModScreenEntry,
  PaletteItem,
} from '../types';
import {
  ChevronDownIcon,
  ChevronRightIcon,
  ElementsIcon,
  ItemGemIcon,
  PlusIcon,
  ProjectileIcon,
  RecipeIcon,
  RefreshIcon,
  ScreenIcon,
} from './Icons';

type SectionKey = 'items' | 'blocks' | 'recipes' | 'screens' | 'projectiles';

interface ModElementsSidebarProps {
  t: Translations;
  locale: Locale;
  hasProject: boolean;
  modId: string;
  items: ModElementEntry[];
  blocks: ModElementEntry[];
  recipes: ModRecipeEntry[];
  screens: ModScreenEntry[];
  projectiles: ModProjectileEntry[];
  selectedKey: string | null;
  selectedRecipeId: string | null;
  selectedScreenId: string | null;
  selectedProjectileId: string | null;
  onCreateElement: (kind: ModElementKind) => void;
  onSelectElement: (entry: ModElementEntry) => void;
  onCreateRecipe: () => void;
  onSelectRecipe: (entry: ModRecipeEntry) => void;
  onCreateScreen: () => void;
  onSelectScreen: (entry: ModScreenEntry) => void;
  onCreateProjectile: () => void;
  onSelectProjectile: (entry: ModProjectileEntry) => void;
  onRefresh: () => void;
}

export function ModElementsSidebar({
  t,
  locale,
  hasProject,
  modId,
  items,
  blocks,
  recipes,
  screens,
  projectiles,
  selectedKey,
  selectedRecipeId,
  selectedScreenId,
  selectedProjectileId,
  onCreateElement,
  onSelectElement,
  onCreateRecipe,
  onSelectRecipe,
  onCreateScreen,
  onSelectScreen,
  onCreateProjectile,
  onSelectProjectile,
  onRefresh,
}: ModElementsSidebarProps) {
  const [expanded, setExpanded] = useState<Record<SectionKey, boolean>>({
    items: true,
    blocks: true,
    recipes: true,
    screens: true,
    projectiles: true,
  });

  const modPaletteMap = useMemo(() => {
    const map = new Map<string, PaletteItem>();
    for (const entry of [...items, ...blocks]) {
      const fullId = modId ? `${modId}:${entry.id}` : entry.id;
      map.set(fullId, {
        id: fullId,
        label: entry.nameJa || entry.nameEn || entry.id,
        source: 'mod',
        textureUrl: entry.textureDataUrl,
        kind: entry.kind,
      });
    }
    return map;
  }, [items, blocks, modId]);

  const toggleSection = (key: SectionKey) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCreate = (kind: ModElementKind) => {
    const key: SectionKey = kind === 'item' ? 'items' : 'blocks';
    setExpanded((prev) => ({ ...prev, [key]: true }));
    onCreateElement(kind);
  };

  const handleCreateRecipeClick = () => {
    setExpanded((prev) => ({ ...prev, recipes: true }));
    onCreateRecipe();
  };

  const handleCreateScreenClick = () => {
    setExpanded((prev) => ({ ...prev, screens: true }));
    onCreateScreen();
  };

  const handleCreateProjectileClick = () => {
    setExpanded((prev) => ({ ...prev, projectiles: true }));
    onCreateProjectile();
  };

  const renderElementRow = (entry: ModElementEntry) => {
    const key = `${entry.kind}:${entry.id}`;
    const isActive = selectedKey === key;
    const displayName = entry.nameJa || entry.nameEn || entry.id;
    return (
      <button
        key={key}
        type="button"
        className={`element-row ${isActive ? 'active' : ''}`}
        onClick={() => onSelectElement(entry)}
        title={`${displayName} (${entry.id})`}
        aria-current={isActive ? 'true' : undefined}
      >
        <span className="element-thumb-wrap">
          {entry.textureDataUrl ? (
            <img
              src={entry.textureDataUrl}
              alt=""
              className="element-thumb"
            />
          ) : (
            <span className="element-thumb-fallback" aria-hidden="true">
              {entry.kind === 'block' ? 'B' : 'I'}
            </span>
          )}
        </span>
        <span className="element-row-label">{displayName}</span>
        {!entry.managed && (
          <span className="element-row-tag">{t.workshopCustomBadge}</span>
        )}
        <span className="element-row-id">{entry.id}</span>
      </button>
    );
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-heading">
        <h2>{t.activityElements}</h2>
        {hasProject && (
          <div className="sidebar-tools">
            <button
              type="button"
              className="icon-button"
              title={t.workshopRefresh}
              aria-label={t.workshopRefresh}
              onClick={onRefresh}
            >
              <RefreshIcon size={13} />
            </button>
          </div>
        )}
      </div>

      {!hasProject ? (
        <div className="sidebar-empty">
          <p>{t.elementsSidebarEmpty}</p>
        </div>
      ) : (
        <div className="sidebar-body">
          {/* Items */}
          <div className="element-section">
            <div className="element-section-head">
              <button
                type="button"
                className="element-section-toggle"
                aria-expanded={expanded.items}
                onClick={() => toggleSection('items')}
              >
                <span className="tree-caret">
                  {expanded.items ? (
                    <ChevronDownIcon size={12} />
                  ) : (
                    <ChevronRightIcon size={12} />
                  )}
                </span>
                <ItemGemIcon size={13} />
                <span className="element-section-label">{t.guiItemsTitle}</span>
                <span className="element-section-count">{items.length}</span>
              </button>
              <button
                type="button"
                className="icon-button element-add-btn"
                title={t.workshopNewItem}
                aria-label={t.workshopNewItem}
                onClick={() => handleCreate('item')}
              >
                <PlusIcon size={13} />
              </button>
            </div>
            {expanded.items && (
              <div className="element-section-body">
                {items.length === 0 ? (
                  <div className="element-section-empty">
                    {t.modElementsEmptySection}
                  </div>
                ) : (
                  items.map(renderElementRow)
                )}
              </div>
            )}
          </div>

          {/* Blocks */}
          <div className="element-section">
            <div className="element-section-head">
              <button
                type="button"
                className="element-section-toggle"
                aria-expanded={expanded.blocks}
                onClick={() => toggleSection('blocks')}
              >
                <span className="tree-caret">
                  {expanded.blocks ? (
                    <ChevronDownIcon size={12} />
                  ) : (
                    <ChevronRightIcon size={12} />
                  )}
                </span>
                <ElementsIcon size={13} />
                <span className="element-section-label">{t.guiBlocksTitle}</span>
                <span className="element-section-count">{blocks.length}</span>
              </button>
              <button
                type="button"
                className="icon-button element-add-btn"
                title={t.workshopNewBlock}
                aria-label={t.workshopNewBlock}
                onClick={() => handleCreate('block')}
              >
                <PlusIcon size={13} />
              </button>
            </div>
            {expanded.blocks && (
              <div className="element-section-body">
                {blocks.length === 0 ? (
                  <div className="element-section-empty">
                    {t.modElementsEmptySection}
                  </div>
                ) : (
                  blocks.map(renderElementRow)
                )}
              </div>
            )}
          </div>

          {/* Recipes */}
          <div className="element-section">
            <div className="element-section-head">
              <button
                type="button"
                className="element-section-toggle"
                aria-expanded={expanded.recipes}
                onClick={() => toggleSection('recipes')}
              >
                <span className="tree-caret">
                  {expanded.recipes ? (
                    <ChevronDownIcon size={12} />
                  ) : (
                    <ChevronRightIcon size={12} />
                  )}
                </span>
                <RecipeIcon size={13} />
                <span className="element-section-label">{t.guiRecipesTitle}</span>
                <span className="element-section-count">{recipes.length}</span>
              </button>
              <button
                type="button"
                className="icon-button element-add-btn"
                title={t.recipeNewButton}
                aria-label={t.recipeNewButton}
                onClick={handleCreateRecipeClick}
              >
                <PlusIcon size={13} />
              </button>
            </div>
            {expanded.recipes && (
              <div className="element-section-body">
                {recipes.length === 0 ? (
                  <div className="element-section-empty">
                    {t.modElementsEmptySection}
                  </div>
                ) : (
                  recipes.map((recipe) => {
                    const isActive = selectedRecipeId === recipe.id;
                    const visual = resolveItemVisual(
                      recipe.resultItem,
                      modPaletteMap,
                      locale,
                    );
                    const typeTag = !recipe.managed
                      ? t.workshopCustomBadge
                      : recipe.type === RECIPE_TYPE_SHAPELESS
                        ? t.recipeShapelessBadge
                        : t.recipeShapedBadge;
                    return (
                      <button
                        key={recipe.id}
                        type="button"
                        className={`element-row ${isActive ? 'active' : ''}`}
                        onClick={() => onSelectRecipe(recipe)}
                        title={`${recipe.id} → ${recipe.resultItem || '?'} (×${recipe.resultCount})`}
                        aria-current={isActive ? 'true' : undefined}
                      >
                        <span className="element-thumb-wrap">
                          {visual.textureUrl ? (
                            <img
                              src={visual.textureUrl}
                              alt=""
                              className="element-thumb"
                            />
                          ) : (
                            <span className="element-thumb-fallback" aria-hidden="true">
                              R
                            </span>
                          )}
                        </span>
                        <span className="element-row-label">{recipe.id}</span>
                        <span className="element-row-tag">{typeTag}</span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* UI Screens (M2-1) */}
          <div className="element-section">
            <div className="element-section-head">
              <button
                type="button"
                className="element-section-toggle"
                aria-expanded={expanded.screens}
                onClick={() => toggleSection('screens')}
              >
                <span className="tree-caret">
                  {expanded.screens ? (
                    <ChevronDownIcon size={12} />
                  ) : (
                    <ChevronRightIcon size={12} />
                  )}
                </span>
                <ScreenIcon size={13} />
                <span className="element-section-label">{t.guiUiScreensTitle}</span>
                <span className="element-section-count">{screens.length}</span>
              </button>
              <button
                type="button"
                className="icon-button element-add-btn"
                title={t.screenNewButton}
                aria-label={t.screenNewButton}
                onClick={handleCreateScreenClick}
              >
                <PlusIcon size={13} />
              </button>
            </div>
            {expanded.screens && (
              <div className="element-section-body">
                {screens.length === 0 ? (
                  <div className="element-section-empty">
                    {t.modElementsEmptySection}
                  </div>
                ) : (
                  screens.map((screen) => {
                    const isActive = selectedScreenId === screen.id;
                    const displayLabel = screen.title || screen.id;
                    return (
                      <button
                        key={screen.id}
                        type="button"
                        className={`element-row ${isActive ? 'active' : ''}`}
                        onClick={() => onSelectScreen(screen)}
                        title={`${displayLabel} (${screen.width}×${screen.height})`}
                        aria-current={isActive ? 'true' : undefined}
                      >
                        <span className="element-thumb-wrap">
                          {screen.textureDataUrl ? (
                            <img
                              src={screen.textureDataUrl}
                              alt=""
                              className="element-thumb"
                            />
                          ) : (
                            <span className="element-thumb-fallback" aria-hidden="true">
                              S
                            </span>
                          )}
                        </span>
                        <span className="element-row-label">{displayLabel}</span>
                        {!screen.managed && (
                          <span className="element-row-tag">{t.workshopCustomBadge}</span>
                        )}
                        <span className="element-row-id">
                          {screen.width}×{screen.height}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Projectiles & Weapons (M2.5-2) */}
          <div className="element-section">
            <div className="element-section-head">
              <button
                type="button"
                className="element-section-toggle"
                aria-expanded={expanded.projectiles}
                onClick={() => toggleSection('projectiles')}
              >
                <span className="tree-caret">
                  {expanded.projectiles ? (
                    <ChevronDownIcon size={12} />
                  ) : (
                    <ChevronRightIcon size={12} />
                  )}
                </span>
                <ProjectileIcon size={13} />
                <span className="element-section-label">
                  {t.guiProjectilesTitle}
                </span>
                <span className="element-section-count">
                  {projectiles.length}
                </span>
              </button>
              <button
                type="button"
                className="icon-button element-add-btn"
                title={t.projectileNewButton}
                aria-label={t.projectileNewButton}
                onClick={handleCreateProjectileClick}
              >
                <PlusIcon size={13} />
              </button>
            </div>
            {expanded.projectiles && (
              <div className="element-section-body">
                {projectiles.length === 0 ? (
                  <div className="element-section-empty">
                    {t.modElementsEmptySection}
                  </div>
                ) : (
                  projectiles.map((proj) => {
                    const isActive = selectedProjectileId === proj.id;
                    const displayLabel = proj.nameJa || proj.nameEn || proj.id;
                    return (
                      <button
                        key={proj.id}
                        type="button"
                        className={`element-row ${isActive ? 'active' : ''}`}
                        onClick={() => onSelectProjectile(proj)}
                        title={`${displayLabel} (${proj.mode} · dmg ${proj.damage})`}
                        aria-current={isActive ? 'true' : undefined}
                      >
                        <span className="element-thumb-wrap">
                          {proj.textureDataUrl ? (
                            <img
                              src={proj.textureDataUrl}
                              alt=""
                              className="element-thumb"
                            />
                          ) : (
                            <span
                              className="element-thumb-fallback"
                              aria-hidden="true"
                            >
                              P
                            </span>
                          )}
                        </span>
                        <span className="element-row-label">{displayLabel}</span>
                        <span className="element-row-tag">
                          {!proj.managed
                            ? t.workshopCustomBadge
                            : proj.mode === 'throwable'
                              ? 'THROW'
                              : 'GUN'}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
