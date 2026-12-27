import { useEffect, useMemo, useRef, useState } from 'react';
import type { Locale, Translations } from '../i18n';
import {
  createEmptyProjectileDraft,
  projectileEntryToDraft,
} from '../lib/projectiles';
import {
  createEmptyRecipeDraft,
  recipeEntryToDraft,
} from '../lib/recipes';
import {
  createEmptyScreenDraft,
  screenEntryToDraft,
} from '../lib/screens';
import {
  deleteModElement,
  deleteModProjectile,
  deleteModRecipe,
  deleteModScreen,
  upsertModBlock,
  upsertModItem,
  upsertModProjectile,
  upsertModRecipe,
  upsertModScreen,
} from '../lib/tauri';
import { poseModeToDisplaySlot } from '../lib/modelAssets';
import type {
  BlockSpec,
  DisplayTransformSlot,
  ElementDraftPreview,
  ItemSpec,
  ModElementEntry,
  ModElementKind,
  ModElementsResult,
  ModProjectileEntry,
  ModProjectilesResult,
  ModRecipeEntry,
  ModRecipesResult,
  ModScreenEntry,
  ModScreensResult,
  PaletteItem,
  PreviewPoseMode,
  ProjectileDraft,
  ProjectMeta,
  RecipeDraft,
  ScreenDraft,
  ScreenJavaTab,
  ScreenViewMode,
  ThemeMode,
} from '../types';
import { ElementViewport } from './ElementViewport';
import { ProjectileInspector } from './ProjectileInspector';
import { ProjectileViewport } from './ProjectileViewport';
import { PropertiesInspector } from './PropertiesInspector';
import { RecipeInspector } from './RecipeInspector';
import { RecipeViewport } from './RecipeViewport';
import {
  ScreenBuilderHeader,
  ScreenCanvasViewport,
  type ScreenZoomLevel,
} from './ScreenCanvasViewport';
import { ScreenInspector } from './ScreenInspector';
import { ScreenJavaPane } from './ScreenJavaPane';

interface GuiDashboardProps {
  t: Translations;
  locale: Locale;
  theme: ThemeMode;
  projectDir: string;
  projectMeta: ProjectMeta | null;
  elements: ModElementsResult | null;
  loading: boolean;
  externalError: string | null;
  editing: { kind: ModElementKind; entry: ModElementEntry | null } | null;
  editingRecipe: { entry: ModRecipeEntry | null } | null;
  editingScreen: { entry: ModScreenEntry | null } | null;
  editingProjectile: { entry: ModProjectileEntry | null } | null;
  recipes: ModRecipesResult | null;
  recipesError: string | null;
  screens: ModScreensResult | null;
  screensError: string | null;
  projectiles: ModProjectilesResult | null;
  projectilesError: string | null;
  modelJsonOverride?: string | null;
  modelRevision?: number;
  onSetEditing: (
    next: { kind: ModElementKind; entry: ModElementEntry | null } | null,
  ) => void;
  onSetEditingRecipe: (next: { entry: ModRecipeEntry | null } | null) => void;
  onSetEditingScreen: (next: { entry: ModScreenEntry | null } | null) => void;
  onSetEditingProjectile: (next: { entry: ModProjectileEntry | null } | null) => void;
  onReloadElements: () => Promise<ModElementsResult | null>;
  onReloadRecipes: () => Promise<ModRecipesResult | null>;
  onReloadScreens: () => Promise<ModScreensResult | null>;
  onReloadProjectiles: () => Promise<ModProjectilesResult | null>;
  onOpenCodeFile: (filePath: string) => void;
  onElementsChanged: () => void;
  onLog: (stream: 'stdout' | 'stderr' | 'system', line: string) => void;
}

export function GuiDashboard({
  t,
  locale,
  theme,
  projectDir,
  projectMeta,
  elements,
  loading,
  externalError,
  editing,
  editingRecipe,
  editingScreen,
  editingProjectile,
  recipes,
  recipesError,
  screens,
  screensError,
  projectiles,
  projectilesError,
  modelJsonOverride = null,
  modelRevision = 0,
  onSetEditing,
  onSetEditingRecipe,
  onSetEditingScreen,
  onSetEditingProjectile,
  onReloadElements,
  onReloadRecipes,
  onReloadScreens,
  onReloadProjectiles,
  onOpenCodeFile,
  onElementsChanged,
  onLog,
}: GuiDashboardProps) {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [draftTextureUrl, setDraftTextureUrl] = useState<string | null>(null);
  const [draftPreview, setDraftPreview] = useState<ElementDraftPreview | null>(null);
  const [poseMode, setPoseMode] = useState<PreviewPoseMode>('free');
  const [activeDisplaySlot, setActiveDisplaySlot] = useState<DisplayTransformSlot>(
    'firstperson_righthand',
  );
  const [recipeSaving, setRecipeSaving] = useState(false);
  const [screenSaving, setScreenSaving] = useState(false);
  const [projectileSaving, setProjectileSaving] = useState(false);
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [screenViewMode, setScreenViewMode] = useState<ScreenViewMode>('gui');
  const [screenJavaTab, setScreenJavaTab] = useState<ScreenJavaTab>('screen');
  const [screenZoom, setScreenZoom] = useState<ScreenZoomLevel>(2);
  const [screenSnapGrid, setScreenSnapGrid] = useState<boolean>(false);
  const [javaPaneRefreshKey, setJavaPaneRefreshKey] = useState<number>(0);
  const javaFlushRef = useRef<(() => Promise<void>) | null>(null);

  const modId =
    elements?.modId ??
    recipes?.modId ??
    screens?.modId ??
    projectiles?.modId ??
    projectMeta?.modId ??
    '';

  const { modItems, modPaletteMap } = useMemo(() => {
    const list: PaletteItem[] = [];
    const map = new Map<string, PaletteItem>();
    const all = [...(elements?.items ?? []), ...(elements?.blocks ?? [])];
    for (const entry of all) {
      const fullId = modId ? `${modId}:${entry.id}` : entry.id;
      const item: PaletteItem = {
        id: fullId,
        label: entry.nameJa || entry.nameEn || entry.id,
        source: 'mod',
        textureUrl: entry.textureDataUrl,
        kind: entry.kind,
      };
      list.push(item);
      map.set(fullId, item);
    }
    return { modItems: list, modPaletteMap: map };
  }, [elements, modId]);

  const [recipeDraft, setRecipeDraft] = useState<RecipeDraft>(() =>
    createEmptyRecipeDraft(),
  );
  const [screenDraft, setScreenDraft] = useState<ScreenDraft>(() =>
    createEmptyScreenDraft(),
  );
  const [projectileDraft, setProjectileDraft] = useState<ProjectileDraft>(() =>
    createEmptyProjectileDraft(),
  );

  const selectionKey = editingProjectile
    ? `projectile:${editingProjectile.entry?.id ?? '__new__'}`
    : editingScreen
      ? `screen:${editingScreen.entry?.id ?? '__new__'}`
      : editingRecipe
        ? `recipe:${editingRecipe.entry?.id ?? '__new__'}`
        : editing
          ? `${editing.kind}:${editing.entry?.id ?? '__new__'}`
          : '__none__';

  useEffect(() => {
    setDraftTextureUrl(null);
    setError(null);
    if (editingProjectile) {
      if (editingProjectile.entry) {
        setProjectileDraft(projectileEntryToDraft(editingProjectile.entry));
      } else {
        setProjectileDraft(createEmptyProjectileDraft());
      }
    } else if (editingScreen) {
      setSelectedWidgetId(null);
      if (editingScreen.entry) {
        setScreenDraft(screenEntryToDraft(editingScreen.entry));
      } else {
        setScreenDraft(createEmptyScreenDraft());
      }
    } else if (editingRecipe) {
      if (editingRecipe.entry) {
        setRecipeDraft(recipeEntryToDraft(editingRecipe.entry));
      } else {
        setRecipeDraft(createEmptyRecipeDraft(modItems[0]?.id ?? ''));
      }
    }
  }, [selectionKey]);

  const shownError =
    error ??
    (editingProjectile
      ? projectilesError
      : editingScreen
        ? screensError
        : editingRecipe
          ? recipesError
          : externalError);

  const findEntry = (
    result: ModElementsResult | null,
    kind: ModElementKind,
    id: string,
  ): ModElementEntry | null => {
    if (!result) return null;
    const pool = kind === 'item' ? result.items : result.blocks;
    return pool.find((item) => item.id === id) ?? null;
  };

  const handleSaveItem = async (spec: ItemSpec) => {
    setError(null);
    const res = await upsertModItem(projectDir, spec);
    setNotice(t.workshopSavedHint);
    onLog(
      'system',
      `[M1-1] Saved item '${modId}:${res.id}' (${res.writtenFiles.length} files updated)`,
    );
    onElementsChanged();
    const updated = await onReloadElements();
    const savedEntry = findEntry(updated, 'item', res.id);
    if (savedEntry) {
      onSetEditing({ kind: 'item', entry: savedEntry });
    }
    setDraftTextureUrl(null);
  };

  const handleSaveBlock = async (spec: BlockSpec) => {
    setError(null);
    const res = await upsertModBlock(projectDir, spec);
    setNotice(t.workshopSavedHint);
    onLog(
      'system',
      `[M1-1] Saved block '${modId}:${res.id}' (${res.writtenFiles.length} files updated)`,
    );
    onElementsChanged();
    const updated = await onReloadElements();
    const savedEntry = findEntry(updated, 'block', res.id);
    if (savedEntry) {
      onSetEditing({ kind: 'block', entry: savedEntry });
    }
    setDraftTextureUrl(null);
    setDraftPreview(null);
  };

  const handleDelete = async (entry: ModElementEntry) => {
    const label = entry.nameJa || entry.nameEn || entry.id;
    const msg = t.workshopConfirmDelete
      .replace('{name}', label)
      .replace('{id}', `${modId}:${entry.id}`);
    if (!window.confirm(msg)) return;

    setError(null);
    try {
      await deleteModElement(projectDir, entry.kind, entry.id);
      setNotice(null);
      setDraftTextureUrl(null);
      setDraftPreview(null);
      onLog('system', `[M1-1] Deleted ${entry.kind} '${modId}:${entry.id}'`);
      onElementsChanged();
      const updated = await onReloadElements();
      const fallback = updated?.items[0] ?? updated?.blocks[0] ?? null;
      onSetEditing(fallback ? { kind: fallback.kind, entry: fallback } : null);
    } catch (err) {
      setError(String(err));
    }
  };

  const handleCancelCreate = () => {
    const fallback = elements?.items[0] ?? elements?.blocks[0] ?? null;
    onSetEditing(fallback ? { kind: fallback.kind, entry: fallback } : null);
    setDraftTextureUrl(null);
    setDraftPreview(null);
  };

  const handleCreateElement = (kind: ModElementKind) => {
    setNotice(null);
    setError(null);
    setDraftTextureUrl(null);
    setDraftPreview(null);
    onSetEditingScreen(null);
    onSetEditingRecipe(null);
    onSetEditing({ kind, entry: null });
  };

  const handleSaveRecipe = async () => {
    const trimmedId = recipeDraft.id.trim();
    if (!trimmedId) {
      setError(t.recipeIdRequired);
      return;
    }
    if (!recipeDraft.resultItem.trim()) {
      setError(t.recipeResultRequired);
      return;
    }
    if (!recipeDraft.grid.some((cell) => Boolean(cell && cell.trim()))) {
      setError(t.recipeIngredientsRequired);
      return;
    }

    setError(null);
    setRecipeSaving(true);
    try {
      const res = await upsertModRecipe(projectDir, {
        id: trimmedId,
        type: recipeDraft.type,
        category: recipeDraft.category,
        group: recipeDraft.group.trim() || null,
        grid: recipeDraft.grid,
        resultItem: recipeDraft.resultItem.trim(),
        resultCount: Math.max(1, Math.min(64, recipeDraft.resultCount || 1)),
      });
      setNotice(t.recipeSavedHint);
      onLog('system', `[M1-2] Saved recipe '${modId}:${res.id}' (${res.filePath})`);
      onElementsChanged();
      const updated = await onReloadRecipes();
      const savedEntry = updated?.recipes.find((r) => r.id === res.id) ?? null;
      if (savedEntry) {
        onSetEditingRecipe({ entry: savedEntry });
        setRecipeDraft(recipeEntryToDraft(savedEntry));
      }
    } catch (err) {
      setError(String(err));
    } finally {
      setRecipeSaving(false);
    }
  };

  const handleDeleteRecipe = async () => {
    const target = editingRecipe?.entry;
    if (!target) return;
    const msg = t.recipeConfirmDelete.replace(
      '{id}',
      modId ? `${modId}:${target.id}` : target.id,
    );
    if (!window.confirm(msg)) return;

    setError(null);
    try {
      await deleteModRecipe(projectDir, target.id);
      setNotice(null);
      onLog('system', `[M1-2] Deleted recipe '${modId}:${target.id}'`);
      onElementsChanged();
      const updated = await onReloadRecipes();
      const nextRecipe = updated?.recipes[0] ?? null;
      if (nextRecipe) {
        onSetEditingRecipe({ entry: nextRecipe });
      } else {
        onSetEditingRecipe(null);
        const fallback = elements?.items[0] ?? elements?.blocks[0] ?? null;
        onSetEditing(fallback ? { kind: fallback.kind, entry: fallback } : null);
      }
    } catch (err) {
      setError(String(err));
    }
  };

  const handleCancelRecipeCreate = () => {
    setError(null);
    setNotice(null);
    const nextRecipe = recipes?.recipes[0] ?? null;
    if (nextRecipe) {
      onSetEditingRecipe({ entry: nextRecipe });
    } else {
      onSetEditingRecipe(null);
      const fallback = elements?.items[0] ?? elements?.blocks[0] ?? null;
      onSetEditing(fallback ? { kind: fallback.kind, entry: fallback } : null);
    }
  };

  const handleSaveScreen = async () => {
    const trimmedId = screenDraft.id.trim();
    if (!trimmedId) {
      setError(t.screenIdRequired);
      return;
    }

    setError(null);
    setScreenSaving(true);
    try {
      // Flush any unsaved edits in the Split Java editor so user code outside markers is preserved.
      if (javaFlushRef.current) {
        await javaFlushRef.current();
      }
      const res = await upsertModScreen(projectDir, {
        id: trimmedId,
        title: screenDraft.title.trim() || trimmedId,
        width: screenDraft.width,
        height: screenDraft.height,
        widgets: screenDraft.widgets,
      });
      setNotice(t.screenSavedHint);
      onLog(
        'system',
        `[M2-2] Saved screen '${modId}:${res.id}' (${res.writtenFiles.length} files updated)`,
      );
      onElementsChanged();
      const updated = await onReloadScreens();
      const savedEntry = updated?.screens.find((s) => s.id === res.id) ?? null;
      if (savedEntry) {
        onSetEditingScreen({ entry: savedEntry });
        setScreenDraft(screenEntryToDraft(savedEntry));
      }
      setJavaPaneRefreshKey((prev) => prev + 1);
    } catch (err) {
      setError(String(err));
    } finally {
      setScreenSaving(false);
    }
  };

  const handleDeleteScreen = async () => {
    const target = editingScreen?.entry;
    if (!target) return;
    const msg = t.screenConfirmDelete.replace(
      '{id}',
      modId ? `${modId}:${target.id}` : target.id,
    );
    if (!window.confirm(msg)) return;

    setError(null);
    try {
      await deleteModScreen(projectDir, target.id);
      setNotice(null);
      setSelectedWidgetId(null);
      onLog('system', `[M2-2] Deleted screen '${modId}:${target.id}'`);
      onElementsChanged();
      const updated = await onReloadScreens();
      const nextScreen = updated?.screens[0] ?? null;
      if (nextScreen) {
        onSetEditingScreen({ entry: nextScreen });
      } else {
        onSetEditingScreen(null);
        const fallback = elements?.items[0] ?? elements?.blocks[0] ?? null;
        onSetEditing(fallback ? { kind: fallback.kind, entry: fallback } : null);
      }
    } catch (err) {
      setError(String(err));
    }
  };

  const handleCancelScreenCreate = () => {
    setError(null);
    setNotice(null);
    setSelectedWidgetId(null);
    const nextScreen = screens?.screens[0] ?? null;
    if (nextScreen) {
      onSetEditingScreen({ entry: nextScreen });
    } else {
      onSetEditingScreen(null);
      const fallback = elements?.items[0] ?? elements?.blocks[0] ?? null;
      onSetEditing(fallback ? { kind: fallback.kind, entry: fallback } : null);
    }
  };

  const handleSaveProjectile = async () => {
    const trimmedId = projectileDraft.id.trim();
    if (!trimmedId) {
      setError(t.projectileIdRequired);
      return;
    }

    setError(null);
    setProjectileSaving(true);
    try {
      const res = await upsertModProjectile(projectDir, {
        id: trimmedId,
        nameJa: projectileDraft.nameJa.trim() || projectileDraft.nameEn.trim() || trimmedId,
        nameEn: projectileDraft.nameEn.trim() || projectileDraft.nameJa.trim() || trimmedId,
        mode: projectileDraft.mode,
        holdPose: projectileDraft.holdPose,
        modelSource: projectileDraft.modelSource,
        muzzleOffset: projectileDraft.muzzleOffset,
        damage: projectileDraft.damage,
        maxRange: projectileDraft.maxRange,
        velocity: projectileDraft.velocity,
        spreadDegrees: projectileDraft.spreadDegrees,
        gravity: projectileDraft.gravity,
        cooldownTicks: projectileDraft.cooldownTicks,
        pelletCount: projectileDraft.pelletCount,
        consumeOnUse: projectileDraft.consumeOnUse,
        ammoItemId: projectileDraft.ammoItemId.trim() || null,
        explosionPower: projectileDraft.explosionPower,
        textureSourcePath: projectileDraft.textureSourcePath,
        textureBase64: projectileDraft.textureBase64,
      });
      setNotice(t.projectileSavedHint);
      onLog(
        'system',
        `[M2.5-2] Saved projectile weapon '${modId}:${res.id}' (${res.writtenFiles.length} files updated)`,
      );
      onElementsChanged();
      const updated = await onReloadProjectiles();
      const savedEntry = updated?.projectiles.find((p) => p.id === res.id) ?? null;
      if (savedEntry) {
        onSetEditingProjectile({ entry: savedEntry });
        setProjectileDraft(projectileEntryToDraft(savedEntry));
      }
      setDraftTextureUrl(null);
    } catch (err) {
      setError(String(err));
    } finally {
      setProjectileSaving(false);
    }
  };

  const handleDeleteProjectile = async () => {
    const target = editingProjectile?.entry;
    if (!target) return;
    const msg = t.projectileConfirmDelete.replace(
      '{id}',
      modId ? `${modId}:${target.id}` : target.id,
    );
    if (!window.confirm(msg)) return;

    setError(null);
    try {
      await deleteModProjectile(projectDir, target.id);
      setNotice(null);
      setDraftTextureUrl(null);
      onLog('system', `[M2.5-2] Deleted projectile weapon '${modId}:${target.id}'`);
      onElementsChanged();
      const updated = await onReloadProjectiles();
      const nextProj = updated?.projectiles[0] ?? null;
      if (nextProj) {
        onSetEditingProjectile({ entry: nextProj });
      } else {
        onSetEditingProjectile(null);
        const fallback = elements?.items[0] ?? elements?.blocks[0] ?? null;
        onSetEditing(fallback ? { kind: fallback.kind, entry: fallback } : null);
      }
    } catch (err) {
      setError(String(err));
    }
  };

  const handleCancelProjectileCreate = () => {
    setError(null);
    setNotice(null);
    setDraftTextureUrl(null);
    const nextProj = projectiles?.projectiles[0] ?? null;
    if (nextProj) {
      onSetEditingProjectile({ entry: nextProj });
    } else {
      onSetEditingProjectile(null);
      const fallback = elements?.items[0] ?? elements?.blocks[0] ?? null;
      onSetEditing(fallback ? { kind: fallback.kind, entry: fallback } : null);
    }
  };

  if (editingProjectile) {
    return (
      <div className="gui-workspace">
        <ProjectileViewport
          t={t}
          theme={theme}
          modId={modId}
          elements={elements}
          entry={editingProjectile.entry}
          draft={projectileDraft}
          draftTextureUrl={draftTextureUrl}
          modelRevision={modelRevision}
          onOpenCodeFile={onOpenCodeFile}
        />

        <ProjectileInspector
          t={t}
          locale={locale}
          modId={modId}
          entry={editingProjectile.entry}
          draft={projectileDraft}
          draftTextureUrl={draftTextureUrl}
          modItems={modItems}
          modPaletteMap={modPaletteMap}
          saving={projectileSaving}
          notice={notice}
          error={shownError}
          onChangeDraft={setProjectileDraft}
          onTexturePreviewChange={setDraftTextureUrl}
          onDismissNotice={() => setNotice(null)}
          onCancelCreate={handleCancelProjectileCreate}
          onSave={handleSaveProjectile}
          onDelete={handleDeleteProjectile}
          onOpenCodeFile={onOpenCodeFile}
        />
      </div>
    );
  }

  if (editingScreen) {
    return (
      <div className="gui-workspace">
        <div className="screen-builder-main">
          <ScreenBuilderHeader
            t={t}
            modId={modId}
            entry={editingScreen.entry}
            draft={screenDraft}
            viewMode={screenViewMode}
            onViewModeChange={setScreenViewMode}
            zoom={screenZoom}
            onZoomChange={setScreenZoom}
            snapGrid={screenSnapGrid}
            onToggleSnapGrid={() => setScreenSnapGrid((prev) => !prev)}
            onOpenJson={onOpenCodeFile}
          />

          <div
            className={`screen-builder-body ${screenViewMode === 'split' ? 'is-split' : ''}`}
          >
            {screenViewMode !== 'code' && (
              <ScreenCanvasViewport
                t={t}
                modId={modId}
                entry={editingScreen.entry}
                draft={screenDraft}
                selectedWidgetId={selectedWidgetId}
                zoom={screenZoom}
                snapGrid={screenSnapGrid}
                hideHeader
                onSelectWidget={setSelectedWidgetId}
                onChangeDraft={setScreenDraft}
                onOpenJson={onOpenCodeFile}
              />
            )}

            {screenViewMode !== 'gui' && (
              <ScreenJavaPane
                t={t}
                projectDir={projectDir}
                entry={editingScreen.entry}
                activeTab={screenJavaTab}
                onChangeTab={setScreenJavaTab}
                refreshKey={javaPaneRefreshKey}
                flushRef={javaFlushRef}
                onOpenFullFile={onOpenCodeFile}
                onFileSaved={() => onElementsChanged()}
                onLog={onLog}
              />
            )}
          </div>
        </div>

        <ScreenInspector
          t={t}
          locale={locale}
          modId={modId}
          entry={editingScreen.entry}
          draft={screenDraft}
          selectedWidgetId={selectedWidgetId}
          saving={screenSaving}
          notice={notice}
          error={shownError}
          onSelectWidget={setSelectedWidgetId}
          onChangeDraft={setScreenDraft}
          onDismissNotice={() => setNotice(null)}
          onCancelCreate={handleCancelScreenCreate}
          onSave={handleSaveScreen}
          onDelete={handleDeleteScreen}
          onOpenJson={onOpenCodeFile}
        />
      </div>
    );
  }

  if (editingRecipe) {
    return (
      <div className="gui-workspace">
        <RecipeViewport
          t={t}
          locale={locale}
          modId={modId}
          entry={editingRecipe.entry}
          draft={recipeDraft}
          modItems={modItems}
          modPaletteMap={modPaletteMap}
          onChangeDraft={setRecipeDraft}
          onOpenJson={onOpenCodeFile}
        />

        <RecipeInspector
          t={t}
          locale={locale}
          modId={modId}
          entry={editingRecipe.entry}
          draft={recipeDraft}
          saving={recipeSaving}
          notice={notice}
          error={shownError}
          onChangeDraft={setRecipeDraft}
          onDismissNotice={() => setNotice(null)}
          onCancelCreate={handleCancelRecipeCreate}
          onSave={handleSaveRecipe}
          onDelete={handleDeleteRecipe}
          onOpenJson={onOpenCodeFile}
        />
      </div>
    );
  }

  const handlePoseModeChange = (next: PreviewPoseMode) => {
    setPoseMode(next);
    const slot = poseModeToDisplaySlot(next);
    if (slot) setActiveDisplaySlot(slot);
  };

  const handleDisplaySlotChange = (slot: DisplayTransformSlot) => {
    setActiveDisplaySlot(slot);
    if (slot === 'firstperson_righthand') setPoseMode('firstperson');
    else if (slot === 'thirdperson_righthand') setPoseMode('thirdperson');
    else if (slot === 'gui') setPoseMode('gui');
    else if (slot === 'ground') setPoseMode('ground');
  };

  return (
    <div className="gui-workspace">
      <ElementViewport
        t={t}
        theme={theme}
        modId={modId}
        elements={elements}
        editing={editing}
        draftTextureUrl={draftTextureUrl}
        draftPreview={draftPreview}
        poseMode={poseMode}
        onPoseModeChange={handlePoseModeChange}
        modelJsonOverride={modelJsonOverride}
        modelRevision={modelRevision}
        loading={loading}
        onOpenCodeFile={onOpenCodeFile}
        onCreateElement={handleCreateElement}
      />

      <PropertiesInspector
        t={t}
        locale={locale}
        modId={modId}
        editing={editing}
        activeDisplaySlot={activeDisplaySlot}
        onActiveDisplaySlotChange={handleDisplaySlotChange}
        notice={notice}
        error={shownError}
        onDismissNotice={() => setNotice(null)}
        onCancelCreate={handleCancelCreate}
        onCreateElement={handleCreateElement}
        onSaveItem={handleSaveItem}
        onSaveBlock={handleSaveBlock}
        onDelete={handleDelete}
        onOpenCodeFile={onOpenCodeFile}
        onTexturePreviewChange={setDraftTextureUrl}
        onDraftPreviewChange={setDraftPreview}
      />
    </div>
  );
}
