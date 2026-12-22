import type { KeyboardEvent } from 'react';
import type { Locale, Translations } from '../i18n';
import type {
  EditorMode,
  ExtensionInfo,
  ModElementEntry,
  ModElementKind,
  ModElementsResult,
  ProjectMeta,
  WorkshopSection,
} from '../types';
import { GuiDashboard } from './GuiDashboard';
import { BrandMarkIcon, CodeIcon, LayoutIcon, PlusIcon } from './Icons';

interface CodeEditorProps {
  t: Translations;
  locale: Locale;
  mode: EditorMode;
  onModeChange: (mode: EditorMode) => void;
  projectDir: string | null;
  projectMeta: ProjectMeta | null;
  activeExtension: ExtensionInfo | null;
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
  activeSection: WorkshopSection;
  onSelectSection: (section: WorkshopSection) => void;
  editing: { kind: ModElementKind; entry: ModElementEntry | null } | null;
  onSetEditing: (
    next: { kind: ModElementKind; entry: ModElementEntry | null } | null,
  ) => void;
  onReloadElements: () => Promise<void>;
}

export function CodeEditor({
  t,
  locale,
  mode,
  onModeChange,
  projectDir,
  projectMeta,
  activeExtension,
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
  activeSection,
  onSelectSection,
  editing,
  onSetEditing,
  onReloadElements,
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

  const fileName = relativeLabel
    ? relativeLabel.split(/[\\/]/).pop() ?? relativeLabel
    : t.modeCode;

  return (
    <main className="main-pane">
      {/* Slim integrated view/file tab bar (replaces floating pill toggle) */}
      <div className="tabs" role="tablist" aria-label={t.appName}>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'gui'}
          data-active={mode === 'gui'}
          className="editor-tab"
          onClick={() => onModeChange('gui')}
        >
          <LayoutIcon size={13} />
          <span>{t.modeGui}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'code'}
          data-active={mode === 'code'}
          className="editor-tab"
          onClick={() => onModeChange('code')}
          title={filePath ?? undefined}
        >
          <CodeIcon size={13} />
          <span>{fileName}</span>
          {isDirty && <i className="dirty-dot" aria-label="unsaved" />}
        </button>

        <div className="tabs-spacer" />

        {mode === 'code' && filePath && (
          <div className="tabs-actions">
            <button
              type="button"
              className="btn btn-compact"
              disabled={!isDirty}
              onClick={onSave}
            >
              {isDirty ? `${t.save}` : t.saved}
            </button>
          </div>
        )}
      </div>

      {mode === 'gui' ? (
        <GuiDashboard
          t={t}
          locale={locale}
          projectDir={projectDir}
          projectMeta={projectMeta}
          activeExtension={activeExtension}
          elements={elements}
          loading={elementsLoading}
          externalError={elementsError}
          activeSection={activeSection}
          onSelectSection={onSelectSection}
          editing={editing}
          onSetEditing={onSetEditing}
          onReloadElements={onReloadElements}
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
            <span className="breadcrumbs-path" title={filePath}>
              {relativeLabel}
            </span>
            {isDirty && <span>Ctrl+S</span>}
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
