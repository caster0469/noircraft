import { useEffect, useRef } from 'react';
import type { Translations } from '../i18n';
import type { GradleLogEvent, JdkInfo } from '../types';

interface ConsolePanelProps {
  t: Translations;
  jdkInfo: JdkInfo | null;
  jdkChecking: boolean;
  onRecheckJdk: () => void;
  logs: GradleLogEvent[];
  onClearLogs: () => void;
}

export function ConsolePanel({
  t,
  jdkInfo,
  jdkChecking,
  onRecheckJdk,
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
        </div>
        <div className="console-header-right">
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
