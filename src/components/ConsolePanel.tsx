import { useEffect, useRef } from 'react';
import type { Translations } from '../i18n';
import type { GradleLogEvent, JdkInfo, RunStatus } from '../types';

interface ConsolePanelProps {
  t: Translations;
  jdkInfo: JdkInfo | null;
  jdkChecking: boolean;
  onRecheckJdk: () => void;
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
  onRecheckJdk,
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

  const runStatusLabel =
    runStatus === 'preparing'
      ? t.statusPreparing
      : runStatus === 'running'
        ? t.statusRunning
        : runStatus === 'error'
          ? t.statusError
          : null;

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
          <button
            type="button"
            className="btn-ghost"
            onClick={onRecheckJdk}
            disabled={jdkChecking}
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
