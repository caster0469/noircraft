import { useEffect, useRef } from 'react';
import type { Translations } from '../i18n';
import type {
  GradleLogEvent,
  JdkInfo,
  JdkInstallProgressEvent,
  RunStatus,
} from '../types';

interface ConsolePanelProps {
  t: Translations;
  jdkInfo: JdkInfo | null;
  jdkChecking: boolean;
  jdkInstalling: boolean;
  jdkInstallProgress: JdkInstallProgressEvent | null;
  missingJdkPrompt: boolean;
  onDismissMissingJdkPrompt: () => void;
  onRecheckJdk: () => void;
  onInstallJdk: () => void;
  runStatus: RunStatus;
  isRunning: boolean;
  onStopClient: () => void;
  logs: GradleLogEvent[];
  onClearLogs: () => void;
}

export function ConsolePanel({
  t,
  jdkInfo,
  jdkChecking,
  jdkInstalling,
  jdkInstallProgress,
  missingJdkPrompt,
  onDismissMissingJdkPrompt,
  onRecheckJdk,
  onInstallJdk,
  runStatus,
  isRunning,
  onStopClient,
  logs,
  onClearLogs,
}: ConsolePanelProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [logs]);

  const badgeClass = jdkChecking
    ? 'jdk-badge'
    : jdkInfo?.found
      ? 'jdk-badge ok'
      : 'jdk-badge missing';

  const badgeLabel = jdkChecking
    ? t.jdkChecking
    : jdkInfo?.found
      ? `${t.jdkReady} (${jdkInfo.version ?? '17'})`
      : t.jdkMissing;

  const installProgressLabel = jdkInstallProgress
    ? jdkInstallProgress.stage === 'extracting'
      ? t.jdkInstallingExtracting
      : jdkInstallProgress.percent !== null
        ? `${t.jdkInstallingDownloading} (${jdkInstallProgress.percent}%)`
        : t.jdkInstallingDownloading
    : t.jdkInstallingDownloading;

  const runStatusLabel =
    runStatus === 'preparing'
      ? t.statusPreparing
      : runStatus === 'running'
        ? t.statusRunning
        : runStatus === 'error'
          ? t.statusError
          : null;

  const showInstallControls = !jdkChecking && !jdkInfo?.found;

  return (
    <section className="console-panel">
      <div className="panel-header">
        <div className="console-header-left">
          <span>{t.consoleTitle}</span>
          <span
            className={badgeClass}
            title={jdkInfo?.path ?? undefined}
          >
            <span className="status-dot" />
            <span>{badgeLabel}</span>
          </span>
          {showInstallControls &&
            (jdkInstalling ? (
              <span className="jdk-install-progress">
                <span>{installProgressLabel}</span>
                {jdkInstallProgress?.stage === 'downloading' &&
                  jdkInstallProgress.percent !== null && (
                    <span className="jdk-progress-track">
                      <span
                        className="jdk-progress-fill"
                        style={{ width: `${jdkInstallProgress.percent}%` }}
                      />
                    </span>
                  )}
              </span>
            ) : (
              <button
                type="button"
                className="btn btn-accent btn-compact"
                onClick={onInstallJdk}
                style={{ textTransform: 'none', letterSpacing: 0 }}
              >
                {t.installJdk}
              </button>
            ))}
          <button
            type="button"
            className="btn-ghost"
            onClick={onRecheckJdk}
            disabled={jdkChecking || jdkInstalling}
            style={{ textTransform: 'none', letterSpacing: 0 }}
          >
            {t.recheckJdk}
          </button>
          {runStatusLabel && (
            <span className={`run-status-badge ${runStatus}`}>
              <span className="status-dot" />
              <span>{runStatusLabel}</span>
            </span>
          )}
        </div>
        <div className="console-header-right">
          {isRunning && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={onStopClient}
              style={{ textTransform: 'none', letterSpacing: 0 }}
            >
              {t.stopRun}
            </button>
          )}
          <button
            type="button"
            className="btn-ghost"
            onClick={onClearLogs}
            style={{ textTransform: 'none', letterSpacing: 0 }}
          >
            {t.clearLogs}
          </button>
        </div>
      </div>

      {missingJdkPrompt && !jdkInfo?.found && (
        <div className="missing-jdk-banner" role="alert">
          <span className="missing-jdk-text">{t.jdkInstallMissingPrompt}</span>
          <div className="missing-jdk-actions">
            {jdkInstalling ? (
              <span className="jdk-install-progress">
                <span>{installProgressLabel}</span>
              </span>
            ) : (
              <button
                type="button"
                className="btn btn-accent btn-compact"
                onClick={onInstallJdk}
              >
                {t.installJdk}
              </button>
            )}
            <button
              type="button"
              className="btn-ghost"
              onClick={onDismissMissingJdkPrompt}
            >
              {t.dismiss}
            </button>
          </div>
        </div>
      )}

      <div className="console-body">
        {logs.map((entry, idx) => (
          <div key={idx} className={`console-line ${entry.stream}`}>
            {entry.line}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </section>
  );
}
