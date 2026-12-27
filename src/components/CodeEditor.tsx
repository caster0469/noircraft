import type { KeyboardEvent } from 'react';
import type { Locale, Translations } from '../i18n';
import type {
  DiffTarget,
  EditorMode,
  ModElementEntry,
  ModElementKind,
  ModElementsResult,
  ModProjectileEntry,
  ModProjectilesResult,
  ModRecipeEntry,
  ModRecipesResult,
  ModScreenEntry,
  ModScreensResult,
  ProjectMeta,
  ThemeMode,
} from '../types';
import { DiffViewer } from './DiffViewer';
import { GuiDashboard } from './GuiDashboard';
import { BrandMarkIcon, PlusIcon } from './Icons';

interface CodeEditorProps {
  t: Translations;
  locale: Locale;
  theme: ThemeMode;
  mode: EditorMode;
  projectDir: string | null;
  projectMeta: ProjectMeta | null;
  filePath: string | null;
  content: string;
  isDirty: boolean;
  onChange: (value: string) => void;
  onSave: () => void;
  onOpenCodeFile: (filePath: string) => void;
  onElementsChanged: () => void;
  onLog: (stream: 'stdout' | 'stderr' | 'system', line: string) => void;
  onOpenNewProject: () => void;
  elements: ModElementsResult | null;
  elementsLoading: boolean;
  elementsError: string | null;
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
  activeDiff?: DiffTarget | null;
  onCloseDiff?: () => void;
}

export function CodeEditor({
  t,
  locale,
  theme,
  mode,
  projectDir,
  projectMeta,
  filePath,
  content,
  isDirty,
  onChange,
  onSave,
  onOpenCodeFile,
  onElementsChanged,
  onLog,
  onOpenNewProject,
  elements,
  elementsLoading,
  elementsError,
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
  modelRevision = 0,
  onSetEditing,
  onSetEditingRecipe,
  onSetEditingScreen,
  onSetEditingProjectile,
  onReloadElements,
  onReloadRecipes,
  onReloadScreens,
  onReloadProjectiles,
  activeDiff = null,
  onCloseDiff,
}: CodeEditorProps) {
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onSave();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next = content.slice(0, start) + '    ' + content.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
    }
  };

  if (!projectDir) {
    return (
      <main className="main-pane">
        <div className="empty-workspace">
          <div className="welcome-box">
            <div className="welcome-logo">
              <BrandMarkIcon size={20} />
            </div>
            <h1>{t.appName}</h1>
            <p>{t.emptyWorkspaceDesc}</p>
            <div className="welcome-actions">
              <button
                type="button"
                className="welcome-action-btn"
                onClick={onOpenNewProject}
              >
                <PlusIcon size={14} />
                <span>{t.newProject}</span>
                <kbd>Forge 1.20.1</kbd>
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const relativeLabel = filePath
    ? filePath.startsWith(projectDir)
      ? filePath.slice(projectDir.length).replace(/^[\\/]/, '')
      : filePath
    : null;

  return (
    <main className="main-pane">
      {activeDiff ? (
        <DiffViewer
          t={t}
          projectDir={projectDir}
          target={activeDiff}
          onClose={() => onCloseDiff?.()}
        />
      ) : mode === 'gui' ? (
        <GuiDashboard
          t={t}
          locale={locale}
          theme={theme}
          projectDir={projectDir}
          projectMeta={projectMeta}
          elements={elements}
          loading={elementsLoading}
          externalError={elementsError}
          editing={editing}
          editingRecipe={editingRecipe}
          editingScreen={editingScreen}
          editingProjectile={editingProjectile}
          recipes={recipes}
          recipesError={recipesError}
          screens={screens}
          screensError={screensError}
          projectiles={projectiles}
          projectilesError={projectilesError}
          modelJsonOverride={
            filePath && editing?.entry?.modelPath === filePath ? content : null
          }
          modelRevision={modelRevision}
          onSetEditing={onSetEditing}
          onSetEditingRecipe={onSetEditingRecipe}
          onSetEditingScreen={onSetEditingScreen}
          onSetEditingProjectile={onSetEditingProjectile}
          onReloadElements={onReloadElements}
          onReloadRecipes={onReloadRecipes}
          onReloadScreens={onReloadScreens}
          onReloadProjectiles={onReloadProjectiles}
          onOpenCodeFile={onOpenCodeFile}
          onElementsChanged={onElementsChanged}
          onLog={onLog}
        />
      ) : !filePath ? (
        <div className="empty-workspace">
          <span>{t.selectFilePrompt}</span>
        </div>
      ) : (
        <>
          <div className="breadcrumbs-bar">
            <div className="breadcrumbs-left">
              <span className="breadcrumbs-path" title={filePath}>
                {relativeLabel}
              </span>
              {isDirty && <i className="dirty-dot" aria-label="unsaved" />}
            </div>
            <div className="breadcrumbs-actions">
              {isDirty && <span className="breadcrumbs-hint">Ctrl+S</span>}
              <button
                type="button"
                className="btn btn-compact"
                disabled={!isDirty}
                onClick={onSave}
              >
                {isDirty ? t.save : t.saved}
              </button>
            </div>
          </div>
          <textarea
            className="code-textarea"
            spellCheck={false}
            value={content}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
          />
        </>
      )}
    </main>
  );
}
