import {
  useCallback,
  useEffect,
  useState,
  type KeyboardEvent,
  type MutableRefObject,
} from 'react';
import type { Translations } from '../i18n';
import { readFile, writeFile } from '../lib/tauri';
import type { ModScreenEntry, ScreenJavaTab } from '../types';
import { FileTextIcon } from './Icons';

interface FileBuffer {
  path: string | null;
  content: string;
  saved: string;
  exists: boolean;
  loading: boolean;
  error: string | null;
}

const EMPTY_BUFFER: FileBuffer = {
  path: null,
  content: '',
  saved: '',
  exists: false,
  loading: false,
  error: null,
};

interface ScreenJavaPaneProps {
  t: Translations;
  projectDir: string;
  entry: ModScreenEntry | null;
  activeTab: ScreenJavaTab;
  onChangeTab: (tab: ScreenJavaTab) => void;
  refreshKey: number;
  flushRef?: MutableRefObject<(() => Promise<void>) | null>;
  onOpenFullFile: (filePath: string) => void;
  onFileSaved: (filePath: string) => void;
  onLog: (stream: 'stdout' | 'stderr' | 'system', line: string) => void;
}

function formatRelativePath(projectDir: string, filePath: string): string {
  if (filePath.startsWith(projectDir)) {
    return filePath.slice(projectDir.length).replace(/^[\\/]/, '');
  }
  return filePath;
}

export function ScreenJavaPane({
  t,
  projectDir,
  entry,
  activeTab,
  onChangeTab,
  refreshKey,
  flushRef,
  onOpenFullFile,
  onFileSaved,
  onLog,
}: ScreenJavaPaneProps) {
  const [buffers, setBuffers] = useState<Record<ScreenJavaTab, FileBuffer>>({
    screen: EMPTY_BUFFER,
    menu: EMPTY_BUFFER,
  });
  const [savingTab, setSavingTab] = useState<ScreenJavaTab | null>(null);

  const screenPath = entry?.screenClassPath || null;
  const menuPath = entry?.menuClassPath || null;

  const loadTabFile = useCallback(async (tab: ScreenJavaTab, path: string | null) => {
    if (!path) {
      setBuffers((prev) => ({ ...prev, [tab]: EMPTY_BUFFER }));
      return;
    }

    setBuffers((prev) => ({
      ...prev,
      [tab]: {
        ...prev[tab],
        path,
        loading: true,
        error: null,
      },
    }));

    try {
      const content = await readFile(path);
      setBuffers((prev) => ({
        ...prev,
        [tab]: {
          path,
          content,
          saved: content,
          exists: true,
          loading: false,
          error: null,
        },
      }));
    } catch {
      setBuffers((prev) => ({
        ...prev,
        [tab]: {
          path,
          content: '',
          saved: '',
          exists: false,
          loading: false,
          error: null,
        },
      }));
    }
  }, []);

  useEffect(() => {
    void loadTabFile('screen', screenPath);
    void loadTabFile('menu', menuPath);
  }, [screenPath, menuPath, refreshKey, loadTabFile]);

  const saveTab = useCallback(
    async (tab: ScreenJavaTab, target: FileBuffer) => {
      if (!target.path || !target.exists || target.content === target.saved) {
        return;
      }
      setSavingTab(tab);
      try {
        await writeFile(target.path, target.content);
        setBuffers((prev) => ({
          ...prev,
          [tab]: {
            ...prev[tab],
            saved: target.content,
            error: null,
          },
        }));
        onFileSaved(target.path);
        onLog('system', `[M2-2] ${t.screenJavaSavedHint} (${target.path})`);
      } catch (err) {
        const message = String(err);
        setBuffers((prev) => ({
          ...prev,
          [tab]: { ...prev[tab], error: message },
        }));
        onLog('stderr', `Failed to save Java file: ${message}`);
      } finally {
        setSavingTab(null);
      }
    },
    [onFileSaved, onLog, t.screenJavaSavedHint],
  );

  // Flush unsaved Java edits before GUI save so user edits outside markers are preserved.
  useEffect(() => {
    if (!flushRef) return;
    flushRef.current = async () => {
      if (buffers.screen.exists && buffers.screen.content !== buffers.screen.saved) {
        await saveTab('screen', buffers.screen);
      }
      if (buffers.menu.exists && buffers.menu.content !== buffers.menu.saved) {
        await saveTab('menu', buffers.menu);
      }
    };
    return () => {
      flushRef.current = null;
    };
  }, [flushRef, buffers, saveTab]);

  const activeBuffer = buffers[activeTab];
  const isDirty = activeBuffer.exists && activeBuffer.content !== activeBuffer.saved;
  const screenDirty =
    buffers.screen.exists && buffers.screen.content !== buffers.screen.saved;
  const menuDirty =
    buffers.menu.exists && buffers.menu.content !== buffers.menu.saved;

  const handleChange = (value: string) => {
    setBuffers((prev) => ({
      ...prev,
      [activeTab]: { ...prev[activeTab], content: value },
    }));
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      void saveTab(activeTab, activeBuffer);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const next =
        activeBuffer.content.slice(0, start) +
        '    ' +
        activeBuffer.content.slice(end);
      handleChange(next);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
    }
  };

  const screenTabLabel = entry?.className
    ? `${entry.className}Screen.java`
    : t.screenJavaTabScreen;
  const menuTabLabel = entry?.className
    ? `${entry.className}Menu.java`
    : t.screenJavaTabMenu;

  return (
    <section className="screen-java-pane" aria-label="Java Code Editor">
      <div className="screen-java-header">
        <div className="screen-java-tabs" role="tablist" aria-label="Screen Java files">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'screen'}
            className={`screen-java-tab ${activeTab === 'screen' ? 'active' : ''}`}
            onClick={() => onChangeTab('screen')}
            title={screenPath ?? screenTabLabel}
          >
            <span>{screenTabLabel}</span>
            {screenDirty && <i className="dirty-dot" aria-label="unsaved" />}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'menu'}
            className={`screen-java-tab ${activeTab === 'menu' ? 'active' : ''}`}
            onClick={() => onChangeTab('menu')}
            title={menuPath ?? menuTabLabel}
          >
            <span>{menuTabLabel}</span>
            {menuDirty && <i className="dirty-dot" aria-label="unsaved" />}
          </button>
        </div>

        <div className="screen-java-actions">
          {isDirty && <span className="breadcrumbs-hint">Ctrl+S</span>}
          <button
            type="button"
            className="btn btn-compact"
            disabled={!isDirty || savingTab !== null}
            onClick={() => void saveTab(activeTab, activeBuffer)}
          >
            {savingTab === activeTab ? t.saving : isDirty ? t.save : t.saved}
          </button>
          {activeBuffer.path && activeBuffer.exists && (
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => activeBuffer.path && onOpenFullFile(activeBuffer.path)}
              title={activeBuffer.path}
              aria-label={t.openJava}
            >
              <FileTextIcon size={12} />
            </button>
          )}
        </div>
      </div>

      {activeBuffer.error && (
        <div className="inspector-error">{activeBuffer.error}</div>
      )}

      {!entry ? (
        <div className="screen-java-empty">
          <span className="viewport-empty-hint">{t.screenJavaEmptyNew}</span>
        </div>
      ) : activeBuffer.loading ? (
        <div className="screen-java-empty">
          <span className="viewport-empty-hint">{t.workshopLoading}</span>
        </div>
      ) : !activeBuffer.exists ? (
        <div className="screen-java-empty">
          <span className="viewport-empty-hint">{t.screenJavaMissing}</span>
        </div>
      ) : (
        <textarea
          className="code-textarea screen-java-textarea"
          spellCheck={false}
          value={activeBuffer.content}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          aria-label={activeTab === 'screen' ? screenTabLabel : menuTabLabel}
        />
      )}

      <div className="viewport-texture-strip screen-status-strip screen-java-strip">
        <div className="viewport-texture-strip-left">
          {activeBuffer.path ? (
            <code className="inline-code screen-java-path" title={activeBuffer.path}>
              {formatRelativePath(projectDir, activeBuffer.path)}
            </code>
          ) : (
            <span className="viewport-toolbar-muted">Java 17</span>
          )}
        </div>
        <span className="viewport-orbit-hint screen-java-hint">
          {t.screenJavaMarkersHint}
        </span>
      </div>
    </section>
  );
}
