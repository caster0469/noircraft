import type { KeyboardEvent } from 'react';
import type { Translations } from '../i18n';
import type { EditorMode, ExtensionInfo } from '../types';

interface CodeEditorProps {
  t: Translations;
  mode: EditorMode;
  projectDir: string | null;
  activeExtension: ExtensionInfo | null;
  filePath: string | null;
  content: string;
  isDirty: boolean;
  onChange: (value: string) => void;
  onSave: () => void;
  onSwitchToCode: () => void;
  onOpenNewProject: () => void;
}

export function CodeEditor({
  t,
  mode,
  projectDir,
  activeExtension,
  filePath,
  content,
  isDirty,
  onChange,
  onSave,
  onSwitchToCode,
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
      <main className="editor-area">
        <div className="gui-panel">
          <div className="gui-card">
            <h3>{t.guiOverviewTitle}</h3>
            <p style={{ margin: '0 0 12px 0', color: 'var(--text-secondary)' }}>
              {t.guiOverviewDesc}
            </p>
            <div className="gui-meta-grid">
              <div className="gui-meta-item">
                <div className="gui-meta-label">{t.guiTargetLabel}</div>
                <div className="gui-meta-value">
                  {activeExtension
                    ? `${activeExtension.name} (${activeExtension.loader} ${activeExtension.loaderVersion})`
                    : 'Forge 1.20.1'}
                </div>
              </div>
              <div className="gui-meta-item">
                <div className="gui-meta-label">{t.guiModDirLabel}</div>
                <div className="gui-meta-value">{projectDir}</div>
              </div>
            </div>
          </div>

          {activeExtension?.paths && (
            <div className="gui-card">
              <h3>{t.guiPathsTitle}</h3>
              <div className="gui-meta-grid">
                <div className="gui-meta-item">
                  <div className="gui-meta-label">mods.toml</div>
                  <div className="gui-meta-value">{activeExtension.paths.modsToml}</div>
                </div>
                <div className="gui-meta-item">
                  <div className="gui-meta-label">recipes</div>
                  <div className="gui-meta-value">{activeExtension.paths.recipesDir}</div>
                </div>
                <div className="gui-meta-item">
                  <div className="gui-meta-label">models</div>
                  <div className="gui-meta-value">{activeExtension.paths.modelsDir}</div>
                </div>
                <div className="gui-meta-item">
                  <div className="gui-meta-label">lang</div>
                  <div className="gui-meta-value">{activeExtension.paths.langDir}</div>
                </div>
              </div>
            </div>
          )}

          <div>
            <button
              type="button"
              className="btn btn-accent"
              onClick={onSwitchToCode}
            >
              {t.openInCode}
            </button>
          </div>
        </div>
      </main>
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
