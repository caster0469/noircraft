import type { KeyboardEvent } from 'react';
import type { Locale, Translations } from '../i18n';
import type { EditorMode, ExtensionInfo, ProjectMeta } from '../types';
import { GuiDashboard } from './GuiDashboard';

interface CodeEditorProps {
  t: Translations;
  locale: Locale;
  mode: EditorMode;
  projectDir: string | null;
  projectMeta: ProjectMeta | null;
  activeExtension: ExtensionInfo | null;
  filePath: string | null;
  content: string;
  isDirty: boolean;
  isRunning: boolean;
  onChange: (value: string) => void;
  onSave: () => void;
  onRunClient: () => void;
  onStopClient: () => void;
  onSwitchToCode: () => void;
  onOpenCodeFile: (filePath: string) => void;
  onElementsChanged: () => void;
  onLog: (stream: 'stdout' | 'stderr' | 'system', line: string) => void;
  onOpenNewProject: () => void;
}

export function CodeEditor({
  t,
  locale,
  mode,
  projectDir,
  projectMeta,
  activeExtension,
  filePath,
  content,
  isDirty,
  isRunning,
  onChange,
  onSave,
  onRunClient,
  onStopClient,
  onSwitchToCode,
  onOpenCodeFile,
  onElementsChanged,
  onLog,
  onOpenNewProject,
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
      <main className="editor-area">
        <div className="empty-workspace">
          <strong>{t.emptyWorkspaceTitle}</strong>
          <span>{t.emptyWorkspaceDesc}</span>
          <button
            type="button"
            className="btn btn-accent"
            onClick={onOpenNewProject}
          >
            + {t.newProject}
          </button>
        </div>
      </main>
    );
  }

  if (mode === 'gui') {
    return (
      <GuiDashboard
        t={t}
        locale={locale}
        projectDir={projectDir}
        projectMeta={projectMeta}
        activeExtension={activeExtension}
        isRunning={isRunning}
        onRunClient={onRunClient}
        onStopClient={onStopClient}
        onSwitchToCode={onSwitchToCode}
        onOpenCodeFile={onOpenCodeFile}
        onElementsChanged={onElementsChanged}
        onLog={onLog}
      />
    );
  }

  if (!filePath) {
    return (
      <main className="editor-area">
        <div className="empty-workspace">
          <span>{t.selectFilePrompt}</span>
        </div>
      </main>
    );
  }

  const relativeLabel = filePath.startsWith(projectDir)
    ? filePath.slice(projectDir.length).replace(/^[\\/]/, '')
    : filePath;

  return (
    <main className="editor-area">
      <div className="editor-header">
        <div className="editor-path" title={filePath}>
          {isDirty && <span className="dirty-dot" />}
          <span>{relativeLabel}</span>
        </div>
        <button
          type="button"
          className="btn"
          disabled={!isDirty}
          onClick={onSave}
        >
          {isDirty ? `${t.save} (⌘/Ctrl+S)` : t.saved}
        </button>
      </div>
      <textarea
        className="code-textarea"
        spellCheck={false}
        value={content}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
      />
    </main>
  );
}
