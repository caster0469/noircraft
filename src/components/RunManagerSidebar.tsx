import type { Translations } from '../i18n';
import type {
  ExtensionInfo,
  JdkInfo,
  JdkInstallProgressEvent,
  RunStatus,
} from '../types';
import { PlayIcon, RefreshIcon, StopIcon } from './Icons';

interface RunManagerSidebarProps {
  t: Translations;
  projectDir: string | null;
  activeExtension: ExtensionInfo | null;
  jdkInfo: JdkInfo | null;
  jdkChecking: boolean;
  jdkInstalling: boolean;
  jdkInstallProgress: JdkInstallProgressEvent | null;
  runStatus: RunStatus;
  isRunning: boolean;
  onRunClient: () => void;
  onStopClient: () => void;
  onRecheckJdk: () => void;
  onInstallJdk: () => void;
}

export function RunManagerSidebar({
  t,
  projectDir,
  activeExtension,
  jdkInfo,
  jdkChecking,
  jdkInstalling,
  jdkInstallProgress,
  runStatus,
  isRunning,
  onRunClient,
  onStopClient,
  onRecheckJdk,
  onInstallJdk,
}: RunManagerSidebarProps) {
  const targetLabel = activeExtension
    ? `${activeExtension.loader} ${activeExtension.mcVersion}`
    : 'Forge 1.20.1';

  const statusLabel =
    runStatus === 'preparing'
      ? t.statusPreparing
      : runStatus === 'running'
        ? t.statusRunning
        : runStatus === 'error'
          ? t.statusError
          : t.runStatusIdle;

  const jdkLabel = jdkChecking
    ? t.jdkChecking
    : jdkInfo?.found
      ? `${t.jdkReady} (${jdkInfo.version ?? '17'})`
      : t.jdkMissing;

  const installLabel = jdkInstallProgress
    ? jdkInstallProgress.stage === 'extracting'
      ? t.jdkInstallingExtracting
      : jdkInstallProgress.percent !== null
        ? `${t.jdkInstallingDownloading} (${jdkInstallProgress.percent}%)`
        : t.jdkInstallingDownloading
    : t.jdkInstallingDownloading;

  return (
    <aside className="sidebar">
      <div className="sidebar-heading">
        <h2>{t.runManagerTitle}</h2>
      </div>

      <div className="sidebar-body">
        <div className="sidebar-section">
          <div className="run-controls-stack">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!projectDir || isRunning}
              onClick={onRunClient}
            >
              <PlayIcon size={12} />
              <span>{isRunning ? t.running : t.runClient}</span>
            </button>
            {isRunning && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={onStopClient}
              >
                <StopIcon size={12} />
                <span>{t.stopRun}</span>
              </button>
            )}
          </div>
        </div>

        <div className="sidebar-section">
          <div className="sidebar-section-label">
            <span>{t.runManagerEnvironment}</span>
            <button
              type="button"
              className="icon-button"
              title={t.recheckJdk}
              aria-label={t.recheckJdk}
              disabled={jdkChecking || jdkInstalling}
              onClick={onRecheckJdk}
            >
              <RefreshIcon size={12} />
            </button>
          </div>

          <dl className="run-dl">
            <dt>{t.guiTargetLabel}</dt>
            <dd>{targetLabel}</dd>
            <dt>JDK</dt>
            <dd className={!jdkChecking && !jdkInfo?.found ? 'status-warning' : ''}>
              {jdkLabel}
            </dd>
            <dt>{t.runManagerStatus}</dt>
            <dd className={runStatus === 'error' ? 'status-error' : ''}>
              {statusLabel}
            </dd>
          </dl>

          {!jdkChecking && !jdkInfo?.found && (
            <div style={{ marginTop: 10 }}>
              {jdkInstalling ? (
                <div className="jdk-install-progress">
                  <span>{installLabel}</span>
                  {jdkInstallProgress?.stage === 'downloading' &&
                    jdkInstallProgress.percent !== null && (
                      <span className="jdk-progress-track">
                        <span
                          className="jdk-progress-fill"
                          style={{ width: `${jdkInstallProgress.percent}%` }}
                        />
                      </span>
                    )}
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-compact"
                  style={{ width: '100%' }}
                  onClick={onInstallJdk}
                >
                  {t.installJdk}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
