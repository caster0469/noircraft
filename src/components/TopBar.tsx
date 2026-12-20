import type { Locale, Translations } from '../i18n';
import type { EditorMode, ThemeMode } from '../types';

interface TopBarProps {
  t: Translations;
  projectDir: string | null;
  mode: EditorMode;
  onModeChange: (mode: EditorMode) => void;
  onOpenNewProject: () => void;
  onRunClient: () => void;
  onStopClient: () => void;
  isRunning: boolean;
  locale: Locale;
  onToggleLocale: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export function TopBar({
  t,
  projectDir,
  mode,
  onModeChange,
  onOpenNewProject,
  onRunClient,
  onStopClient,
  isRunning,
  locale,
  onToggleLocale,
  theme,
  onToggleTheme,
}: TopBarProps) {
  const projectLabel = projectDir
    ? projectDir.split(/[\\/]/).filter(Boolean).pop() || projectDir
    : t.noProject;

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand">
          <span className="brand-mark">
            <span className="brand-mark-inner" />
          </span>
          <span>{t.appName}</span>
        </div>
        <span className="project-pill" title={projectDir ?? undefined}>
          {projectLabel}
        </span>
        <button type="button" className="btn" onClick={onOpenNewProject}>
          + {t.newProject}
        </button>
      </div>

      <div className="topbar-center">
        <div className="segmented" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'gui'}
            className={`segmented-btn ${mode === 'gui' ? 'active' : ''}`}
            onClick={() => onModeChange('gui')}
          >
            {t.modeGui}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'code'}
            className={`segmented-btn ${mode === 'code' ? 'active' : ''}`}
            onClick={() => onModeChange('code')}
          >
            {t.modeCode}
          </button>
        </div>
      </div>

      <div className="topbar-right">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={onToggleLocale}
        >
          {locale === 'ja' ? 'JP' : 'EN'}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={onToggleTheme}
        >
          {theme === 'dark' ? t.themeDark : t.themeLight}
        </button>
        {isRunning && (
          <button
            type="button"
            className="btn btn-danger"
            onClick={onStopClient}
          >
            {t.stopRun}
          </button>
        )}
        <button
          type="button"
          className="btn btn-accent"
          disabled={!projectDir || isRunning}
          onClick={onRunClient}
        >
          {isRunning ? t.running : t.runClient}
        </button>
      </div>
    </header>
  );
}
