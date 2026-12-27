import type { Translations } from '../i18n';
import type { SidebarView } from '../types';
import {
  ElementsIcon,
  ExplorerIcon,
  ExtensionsIcon,
  PlayIcon,
  SettingsIcon,
  SourceControlIcon,
} from './Icons';

interface ActivityBarProps {
  t: Translations;
  activeView: SidebarView;
  sidebarOpen: boolean;
  gitChangedCount?: number;
  onSelectView: (view: SidebarView) => void;
}

export function ActivityBar({
  t,
  activeView,
  sidebarOpen,
  gitChangedCount = 0,
  onSelectView,
}: ActivityBarProps) {
  const isSelected = (view: SidebarView) => sidebarOpen && activeView === view;

  return (
    <nav className="activity" aria-label={t.appName}>
      <button
        type="button"
        className="activity-btn"
        aria-label={t.activityElements}
        aria-pressed={isSelected('elements')}
        title={t.activityElements}
        onClick={() => onSelectView('elements')}
      >
        <ElementsIcon size={17} />
      </button>

      <button
        type="button"
        className="activity-btn"
        aria-label={t.activityExplorer}
        aria-pressed={isSelected('explorer')}
        title={t.activityExplorer}
        onClick={() => onSelectView('explorer')}
      >
        <ExplorerIcon size={17} />
      </button>

      <button
        type="button"
        className="activity-btn"
        aria-label={t.activityGit}
        aria-pressed={isSelected('git')}
        title={t.activityGit}
        onClick={() => onSelectView('git')}
      >
        <SourceControlIcon size={17} />
        {gitChangedCount > 0 && (
          <span className="activity-badge" aria-label={`${gitChangedCount}`}>
            {gitChangedCount > 99 ? '99+' : gitChangedCount}
          </span>
        )}
      </button>

      <button
        type="button"
        className="activity-btn"
        aria-label={t.activityExtensions}
        aria-pressed={isSelected('extensions')}
        title={t.activityExtensions}
        onClick={() => onSelectView('extensions')}
      >
        <ExtensionsIcon size={17} />
      </button>

      <button
        type="button"
        className="activity-btn"
        aria-label={t.activityRun}
        aria-pressed={isSelected('run')}
        title={t.activityRun}
        onClick={() => onSelectView('run')}
      >
        <PlayIcon size={16} />
      </button>

      <div className="activity-bottom">
        <button
          type="button"
          className="activity-btn"
          aria-label={t.activitySettings}
          aria-pressed={isSelected('settings')}
          title={t.activitySettings}
          onClick={() => onSelectView('settings')}
        >
          <SettingsIcon size={17} />
        </button>
      </div>
    </nav>
  );
}
