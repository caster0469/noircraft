import { useEffect, useMemo, useRef } from 'react';
import type { Translations } from '../i18n';
import {
  parseLogLine,
  type LogParseContext,
  type ParsedLogLocation,
} from '../lib/logParser';
import type {
  BottomPanelTab,
  GradleLogEvent,
  JdkInfo,
  JdkInstallProgressEvent,
  ProblemCategory,
  ProblemEntry,
} from '../types';
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CloseIcon,
  TerminalIcon,
} from './Icons';

export type { ProblemEntry };

interface ConsolePanelProps {
  t: Translations;
  open: boolean;
  activeTab: BottomPanelTab;
  onSelectTab: (tab: BottomPanelTab) => void;
  onToggleOpen: () => void;
  jdkInfo: JdkInfo | null;
  jdkInstalling: boolean;
  jdkInstallProgress: JdkInstallProgressEvent | null;
  missingJdkPrompt: boolean;
  onDismissMissingJdkPrompt: () => void;
  onInstallJdk: () => void;
  logs: GradleLogEvent[];
  problems: ProblemEntry[];
  logParseContext: LogParseContext;
  onJumpToLocation: (filePath: string, line: number, column?: number) => void;
  onClearLogs: () => void;
}

function getCategoryLabel(
  category: ProblemCategory | undefined,
  t: Translations,
): string | null {
  switch (category) {
    case 'java_compile':
      return t.problemCategoryJavaCompile;
    case 'json_syntax':
      return t.problemCategoryJsonSyntax;
    case 'crash':
      return t.problemCategoryCrash;
    case 'jdk':
      return t.problemCategoryJdk;
    case 'general':
      return t.problemCategoryGeneral;
    default:
      return null;
  }
}

export function ConsolePanel({
  t,
  open,
  activeTab,
  onSelectTab,
  onToggleOpen,
  jdkInfo,
  jdkInstalling,
  jdkInstallProgress,
  missingJdkPrompt,
  onDismissMissingJdkPrompt,
  onInstallJdk,
  logs,
  problems,
  logParseContext,
  onJumpToLocation,
  onClearLogs,
}: ConsolePanelProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && activeTab === 'console') {
      bottomRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [logs, open, activeTab]);

  const parsedLogLocations = useMemo<(ParsedLogLocation | null)[]>(
    () => logs.map((entry) => parseLogLine(entry.line, entry.stream, logParseContext)),
    [logs, logParseContext],
  );

  const installProgressLabel = jdkInstallProgress
    ? jdkInstallProgress.stage === 'extracting'
      ? t.jdkInstallingExtracting
      : jdkInstallProgress.percent !== null
        ? `${t.jdkInstallingDownloading} (${jdkInstallProgress.percent}%)`
        : t.jdkInstallingDownloading
    : t.jdkInstallingDownloading;

  const handleTabClick = (tab: BottomPanelTab) => {
    if (open && activeTab === tab) {
      onToggleOpen();
    } else {
      onSelectTab(tab);
    }
  };

  return (
    <section className={`bottom-panel ${open ? 'open' : ''}`}>
      <div className="bottom-views" role="group" aria-label={t.panelToggle}>
        <button
          type="button"
          className="bottom-tab"
          aria-pressed={open && activeTab === 'console'}
          onClick={() => handleTabClick('console')}
        >
          <TerminalIcon size={12} />
          <span>{t.consoleTitle}</span>
        </button>
        <button
          type="button"
          className="bottom-tab"
          aria-pressed={open && activeTab === 'problems'}
          onClick={() => handleTabClick('problems')}
        >
          <AlertTriangleIcon size={12} />
          <span>
            {problems.length > 0
              ? `${t.problemsTitle} (${problems.length})`
              : t.problemsTitle}
          </span>
        </button>

        <div className="bottom-actions">
          {open && activeTab === 'console' && (
            <button
              type="button"
              className="btn-ghost"
              onClick={onClearLogs}
              title={t.clearLogs}
            >
              {t.clearLogs}
            </button>
          )}
          <button
            type="button"
            className="icon-button"
            onClick={onToggleOpen}
            title={t.panelToggle}
            aria-label={t.panelToggle}
          >
            {open ? <ChevronDownIcon size={13} /> : <ChevronUpIcon size={13} />}
          </button>
        </div>
      </div>

      {open && missingJdkPrompt && !jdkInfo?.found && (
        <div className="missing-jdk-banner" role="alert">
          <span>{t.jdkInstallMissingPrompt}</span>
          <div className="missing-jdk-actions">
            {jdkInstalling ? (
              <span className="jdk-install-progress">
                <span>{installProgressLabel}</span>
              </span>
            ) : (
              <button
                type="button"
                className="btn btn-compact"
                onClick={onInstallJdk}
              >
                {t.installJdk}
              </button>
            )}
            <button
              type="button"
              className="icon-button"
              onClick={onDismissMissingJdkPrompt}
              aria-label={t.dismiss}
              title={t.dismiss}
            >
              <CloseIcon size={12} />
            </button>
          </div>
        </div>
      )}

      {open && activeTab === 'console' && (
        <div className="console-body">
          {logs.map((entry, idx) => {
            const parsed = parsedLogLocations[idx];
            if (parsed) {
              const categoryLabel = getCategoryLabel(parsed.category, t);
              return (
                <div key={idx} className={`console-line ${entry.stream}`}>
                  <button
                    type="button"
                    className="console-line-jump"
                    onClick={() =>
                      onJumpToLocation(parsed.filePath, parsed.line, parsed.column)
                    }
                    title={`${parsed.displayPath}:${parsed.line} — ${t.jumpToLocationHint}`}
                  >
                    <span className="console-line-text">{entry.line}</span>
                    {categoryLabel && (
                      <span className="console-line-badge">{categoryLabel}</span>
                    )}
                  </button>
                </div>
              );
            }
            return (
              <div key={idx} className={`console-line ${entry.stream}`}>
                {entry.line}
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      )}

      {open && activeTab === 'problems' && (
        <div className="console-body" style={{ padding: 0 }}>
          {problems.length === 0 ? (
            <div className="problems-empty">{t.problemsEmpty}</div>
          ) : (
            <ul className="problems-list">
              {problems.map((problem) => {
                const categoryLabel = getCategoryLabel(problem.category, t);
                const isClickable = Boolean(problem.filePath);
                const content = (
                  <>
                    <span className="problem-icon">
                      {problem.severity === 'error' ? (
                        <AlertCircleIcon size={13} />
                      ) : (
                        <AlertTriangleIcon size={13} />
                      )}
                    </span>
                    {categoryLabel && (
                      <span className="problem-category">{categoryLabel}</span>
                    )}
                    <span className="problem-message" title={problem.message}>
                      {problem.message}
                    </span>
                    <span className="problem-source" title={problem.source}>
                      {problem.source}
                    </span>
                  </>
                );

                return (
                  <li key={problem.id}>
                    {isClickable ? (
                      <button
                        type="button"
                        className={`problem-item is-${problem.severity} is-clickable`}
                        onClick={() =>
                          onJumpToLocation(
                            problem.filePath!,
                            problem.line ?? 1,
                            problem.column,
                          )
                        }
                        title={`${problem.source} — ${t.jumpToLocationHint}`}
                      >
                        {content}
                      </button>
                    ) : (
                      <div className={`problem-item is-${problem.severity}`}>
                        {content}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
