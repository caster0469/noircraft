import type { Translations } from '../i18n';
import type { ExtensionInfo, JdkInfo, RunStatus, UpdaterState } from '../types';
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArrowUpCircleIcon,
  FolderIcon,
} from './Icons';

interface StatusBarProps {
  t: Translations;
  projectDir: string | null;
  activeExtension: ExtensionInfo | null;
  jdkInfo: JdkInfo | null;
  jdkChecking: boolean;
  errorCount: number;
  warningCount: number;
  problemsOpen: boolean;
  onToggleProblems: () => void;
  onOpenRunManager: () => void;
  runStatus: RunStatus;
  updater: UpdaterState;
  onOpenUpdates: () => void;
}

export function StatusBar({
  t,
  projectDir,
  activeExtension,
  jdkInfo,
  jdkChecking,
  errorCount,
  warningCount,
  problemsOpen,
  onToggleProblems,
  onOpenRunManager,
  runStatus,
  updater,
  onOpenUpdates,
}: StatusBarProps) {
  const projectLabel = projectDir
    ? projectDir.split(/[\\/]/).filter(Boolean).pop() || projectDir
    : t.noProject;

  const targetLabel = activeExtension
    ? `${activeExtension.loader} ${activeExtension.mcVersion}`
    : 'Forge 1.20.1';

  const jdkLabel = jdkChecking
    ? t.jdkChecking
    : jdkInfo?.found
      ? t.jdkReady
      : t.jdkMissing;

  const jdkDotClass = jdkChecking
    ? 'status-dot'
    : jdkInfo?.found
      ? 'status-dot ready'
      : 'status-dot warning';

  const runStatusLabel =
    runStatus === 'preparing'
      ? t.statusPreparing
      : runStatus === 'running'
        ? t.statusRunning
        : runStatus === 'error'
          ? t.statusError
          : null;

  const hasUpdate =
    (updater.status === 'available' ||
      updater.status === 'downloading' ||
      updater.status === 'installing') &&
    Boolean(updater.availableVersion);

  return (
    <footer className="statusbar">
      <div className="status-left">
        <span className="status-item" title={projectDir ?? undefined}>
          <FolderIcon size={11} />
          <span>{projectLabel}</span>
        </span>
        <span className="status-sep" aria-hidden="true">|</span>
        <span className="status-item">{targetLabel}</span>
        <span className="status-sep" aria-hidden="true">|</span>
        <button
          type="button"
          className={`status-btn ${!jdkChecking && !jdkInfo?.found ? 'status-warning' : ''}`}
          onClick={onOpenRunManager}
          title={jdkInfo?.path ?? jdkLabel}
        >
          <span className={jdkDotClass} />
          <span>{jdkLabel}</span>
        </button>
        {hasUpdate && (
          <>
            <span className="status-sep" aria-hidden="true">|</span>
            <button
              type="button"
              className="status-btn status-update"
              title={t.updatesBadgeTitle.replace(
                '{version}',
                updater.availableVersion ?? '',
              )}
              onClick={onOpenUpdates}
            >
              <ArrowUpCircleIcon size={12} />
              <span>
                {t.updatesBadge.replace(
                  '{version}',
                  updater.availableVersion ?? '',
                )}
              </span>
            </button>
          </>
        )}
      </div>

      <div className="status-right">
        {runStatusLabel && (
          <span
            className={`status-item ${runStatus === 'error' ? 'status-error' : ''}`}
          >
            <span
              className={`status-dot ${
                runStatus === 'error'
                  ? 'error'
                  : runStatus === 'preparing'
                    ? 'warning'
                    : 'ready'
              }`}
            />
            <span>{runStatusLabel}</span>
          </span>
        )}
        <button
          type="button"
          className="status-btn"
          aria-pressed={problemsOpen}
          title={t.problemsTitle}
          onClick={onToggleProblems}
        >
          <AlertCircleIcon size={11} />
          <span>{errorCount}</span>
          <AlertTriangleIcon size={11} />
          <span>{warningCount}</span>
        </button>
      </div>
    </footer>
  );
}
