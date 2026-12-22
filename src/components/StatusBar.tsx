import type { Translations } from '../i18n';
import type { ExtensionInfo, JdkInfo, RunStatus } from '../types';
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  FolderIcon,
  PlayIcon,
  StopIcon,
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
  isRunning: boolean;
  onRunClient: () => void;
  onStopClient: () => void;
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
  isRunning,
  onRunClient,
  onStopClient,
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
      ? `${t.jdkReady}`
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

  return (
    <footer className="statusbar">
      <div className="status-left">
        <span className="status-item" title={projectDir ?? undefined}>
          <FolderIcon size={12} />
          <span>{projectLabel}</span>
        </span>
        <span className="status-item">{targetLabel}</span>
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
          className={`status-btn ${!jdkChecking && !jdkInfo?.found ? 'status-warning' : ''}`}
          onClick={onOpenRunManager}
          title={jdkInfo?.path ?? jdkLabel}
        >
          <span className={jdkDotClass} />
          <span>{jdkLabel}</span>
        </button>
        {isRunning ? (
          <button
            type="button"
            className="status-btn status-btn-run"
            onClick={onStopClient}
          >
            <StopIcon size={10} />
            <span>{t.stopRun}</span>
          </button>
        ) : (
          <button
            type="button"
            className="status-btn status-btn-run"
            disabled={!projectDir}
            onClick={onRunClient}
          >
            <PlayIcon size={10} />
            <span>{t.runClient}</span>
          </button>
        )}
      </div>
    </footer>
  );
}
