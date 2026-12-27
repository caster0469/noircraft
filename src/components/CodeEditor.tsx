import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Locale, Translations } from '../i18n';
import type {
  CodeJumpTarget,
  DiffTarget,
  EditorMode,
  GitHubUser,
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
import {
  BrandMarkIcon,
  CloseIcon,
  DownloadIcon,
  GitHubIcon,
  LogOutIcon,
  PlusIcon,
  UserIcon,
} from './Icons';

const CODE_LINE_HEIGHT_PX = 21;
const CODE_PADDING_TOP_PX = 12;

function getLineOffsets(text: string, targetLine: number): {
  clampedLine: number;
  start: number;
  end: number;
} {
  const lines = text.split('\n');
  const maxLine = Math.max(1, lines.length);
  const clampedLine = Math.min(Math.max(1, targetLine), maxLine);
  let start = 0;
  for (let i = 0; i < clampedLine - 1; i += 1) {
    start += lines[i].length + 1;
  }
  const end = start + (lines[clampedLine - 1]?.length ?? 0);
  return { clampedLine, start, end };
}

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
  externalChangeDetected?: boolean;
  onReloadExternalChange?: () => void;
  onDismissExternalChange?: () => void;
  jumpTarget?: CodeJumpTarget | null;
  onChange: (value: string) => void;
  onSave: () => void;
  onOpenCodeFile: (filePath: string) => void;
  onElementsChanged: () => void;
  onLog: (stream: 'stdout' | 'stderr' | 'system', line: string) => void;
  onOpenNewProject: () => void;
  githubUser?: GitHubUser | null;
  onOpenGitHubAuth?: () => void;
  onOpenGitHubRepos?: () => void;
  onGitHubLogout?: () => void;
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
  externalChangeDetected = false,
  onReloadExternalChange,
  onDismissExternalChange,
  jumpTarget = null,
  onChange,
  onSave,
  onOpenCodeFile,
  onElementsChanged,
  onLog,
  onOpenNewProject,
  githubUser = null,
  onOpenGitHubAuth,
  onOpenGitHubRepos,
  onGitHubLogout,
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
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const highlightRef = useRef<HTMLDivElement | null>(null);
  const [highlightedLine, setHighlightedLine] = useState<number | null>(null);
  const lastJumpNonceRef = useRef<number | null>(null);

  // Clear highlight when switching files
  useEffect(() => {
    setHighlightedLine(null);
  }, [filePath]);

  // Apply scroll + native selection + line highlight when a jump target matches the open file
  useEffect(() => {
    if (
      mode !== 'code' ||
      !filePath ||
      !jumpTarget ||
      jumpTarget.filePath !== filePath ||
      lastJumpNonceRef.current === jumpTarget.nonce
    ) {
      return;
    }

    lastJumpNonceRef.current = jumpTarget.nonce;
    const { clampedLine, start, end } = getLineOffsets(content, jumpTarget.line);
    setHighlightedLine(clampedLine);

    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      const targetScrollTop = Math.max(
        0,
        CODE_PADDING_TOP_PX +
          (clampedLine - 1) * CODE_LINE_HEIGHT_PX -
          textarea.clientHeight * 0.35,
      );
      textarea.scrollTop = targetScrollTop;
      if (highlightRef.current) {
        const y =
          CODE_PADDING_TOP_PX +
          (clampedLine - 1) * CODE_LINE_HEIGHT_PX -
          targetScrollTop;
        highlightRef.current.style.transform = `translateY(${y}px)`;
      }
      textarea.focus({ preventScroll: true });
      textarea.setSelectionRange(start, end);
    });
  }, [mode, filePath, jumpTarget, content]);

  const handleTextareaScroll = () => {
    const textarea = textareaRef.current;
    const highlight = highlightRef.current;
    if (!textarea || !highlight || highlightedLine === null) return;
    const y =
      CODE_PADDING_TOP_PX +
      (highlightedLine - 1) * CODE_LINE_HEIGHT_PX -
      textarea.scrollTop;
    highlight.style.transform = `translateY(${y}px)`;
  };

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
              {onOpenGitHubRepos && (
                <button
                  type="button"
                  className="welcome-action-btn"
                  onClick={onOpenGitHubRepos}
                >
                  <DownloadIcon size={14} />
                  <span>{t.githubOpenRepoAction}</span>
                  <kbd>GitHub</kbd>
                </button>
              )}
              {onOpenGitHubAuth &&
                (githubUser ? (
                  <div className="gh-welcome-account">
                    <button
                      type="button"
                      className="gh-welcome-profile"
                      onClick={onOpenGitHubAuth}
                    >
                      {githubUser.avatarUrl ? (
                        <img
                          src={githubUser.avatarUrl}
                          alt={githubUser.login}
                          width={18}
                          height={18}
                          className="gh-sc-avatar"
                        />
                      ) : (
                        <UserIcon size={13} />
                      )}
                      <span>{t.githubSignedInAs.replace('{login}', githubUser.login)}</span>
                    </button>
                    {onGitHubLogout && (
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={t.githubLogout}
                        title={t.githubLogout}
                        onClick={onGitHubLogout}
                      >
                        <LogOutIcon size={13} />
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    className="welcome-action-btn"
                    onClick={onOpenGitHubAuth}
                  >
                    <GitHubIcon size={14} />
                    <span>{t.githubLogin}</span>
                    <kbd>OAuth</kbd>
                  </button>
                ))}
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
              {highlightedLine !== null && (
                <span className="breadcrumbs-line">:{highlightedLine}</span>
              )}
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
          {externalChangeDetected && (
            <div className="external-change-bar" role="status">
              <span className="external-change-text">
                {t.externalChangeBanner}
              </span>
              <div className="external-change-actions">
                <button
                  type="button"
                  className="btn btn-compact"
                  onClick={onReloadExternalChange}
                >
                  {t.externalChangeReload}
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={onDismissExternalChange}
                  aria-label={t.dismiss}
                  title={t.dismiss}
                >
                  <CloseIcon size={12} />
                </button>
              </div>
            </div>
          )}
          <div className="code-editor-surface">
            {highlightedLine !== null && (
              <div
                ref={highlightRef}
                className="code-line-highlight"
                aria-hidden="true"
                style={{
                  height: `${CODE_LINE_HEIGHT_PX}px`,
                  transform: `translateY(${
                    CODE_PADDING_TOP_PX +
                    (highlightedLine - 1) * CODE_LINE_HEIGHT_PX -
                    (textareaRef.current?.scrollTop ?? 0)
                  }px)`,
                }}
              />
            )}
            <textarea
              ref={textareaRef}
              className="code-textarea"
              spellCheck={false}
              value={content}
              onScroll={handleTextareaScroll}
              onChange={(e) => {
                if (highlightedLine !== null) {
                  setHighlightedLine(null);
                }
                onChange(e.target.value);
              }}
              onKeyDown={handleKeyDown}
            />
          </div>
        </>
      )}
    </main>
  );
}
