import { useCallback, useEffect, useMemo, useState } from 'react';
import { CodeEditor } from './components/CodeEditor';
import { ConsolePanel } from './components/ConsolePanel';
import { FileTree } from './components/FileTree';
import {
  NewProjectModal,
  type CreateProjectRequest,
} from './components/NewProjectModal';
import { TopBar } from './components/TopBar';
import { translations, type Locale } from './i18n';
import {
  createModProject,
  detectJdk,
  listTargetExtensions,
  listenGradleExit,
  listenGradleLog,
  readDirTree,
  readFile,
  runGradleTask,
  stopGradleTask,
  writeFile,
} from './lib/tauri';
import type {
  EditorMode,
  ExtensionInfo,
  FileTreeNode,
  GradleLogEvent,
  JdkInfo,
  ProjectMeta,
  RunStatus,
  ThemeMode,
} from './types';

export function App() {
  const [locale, setLocale] = useState<Locale>('ja');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [mode, setMode] = useState<EditorMode>('gui');

  const [extensions, setExtensions] = useState<ExtensionInfo[]>([]);
  const [activeExtId, setActiveExtId] = useState<string>('forge-1.20.1');
  const [projectDir, setProjectDir] = useState<string | null>(null);
  const [projectMeta, setProjectMeta] = useState<ProjectMeta | null>(null);
  const [fileTree, setFileTree] = useState<FileTreeNode | null>(null);

  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [savedContent, setSavedContent] = useState<string>('');
  const [editorContent, setEditorContent] = useState<string>('');

  const [jdkInfo, setJdkInfo] = useState<JdkInfo | null>(null);
  const [jdkChecking, setJdkChecking] = useState<boolean>(true);
  const [logs, setLogs] = useState<GradleLogEvent[]>([]);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [runStatus, setRunStatus] = useState<RunStatus>('idle');
  const [modalOpen, setModalOpen] = useState<boolean>(false);

  const t = translations[locale];
  const isDirty = selectedFile !== null && editorContent !== savedContent;

  const activeExtension = useMemo(
    () => extensions.find((ext) => ext.id === activeExtId) ?? extensions[0] ?? null,
    [extensions, activeExtId],
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const checkJdk = useCallback(async (major: number) => {
    setJdkChecking(true);
    try {
      const info = await detectJdk(major);
      setJdkInfo(info);
    } catch (err) {
      setJdkInfo({ found: false, version: null, path: null });
      setLogs((prev) => [
        ...prev,
        { stream: 'stderr', line: `JDK check failed: ${String(err)}` },
      ]);
    } finally {
      setJdkChecking(false);
    }
  }, []);

  useEffect(() => {
    listTargetExtensions()
      .then((list) => {
        setExtensions(list);
        if (list.length > 0) {
          setActiveExtId(list[0].id);
          checkJdk(list[0].javaVersion);
        } else {
          checkJdk(17);
        }
      })
      .catch((err) => {
        setLogs((prev) => [
          ...prev,
          { stream: 'stderr', line: `Failed to load extensions: ${String(err)}` },
        ]);
        checkJdk(17);
      });
  }, [checkJdk]);

  useEffect(() => {
    let unlistenLog: (() => void) | undefined;
    let unlistenExit: (() => void) | undefined;

    listenGradleLog((event) => {
      setLogs((prev) => [...prev, event]);
      if (
        event.stream === 'stdout' &&
        (event.line.includes('> Task :runClient') ||
          event.line.includes('Setting user:') ||
          event.line.includes('LWJGL') ||
          event.line.includes('ModLauncher running'))
      ) {
        setRunStatus((prev) => (prev === 'preparing' ? 'running' : prev));
      }
    }).then((fn) => {
      unlistenLog = fn;
    });

    listenGradleExit((event) => {
      setLogs((prev) => [
        ...prev,
        {
          stream: event.cancelled || event.success ? 'system' : 'stderr',
          line: event.cancelled
            ? `[${event.task}] stopped`
            : `[${event.task}] exited with code ${event.code ?? 'unknown'}`,
        },
      ]);
      setIsRunning(false);
      setRunStatus(event.cancelled || event.success ? 'idle' : 'error');
    }).then((fn) => {
      unlistenExit = fn;
    });

    return () => {
      unlistenLog?.();
      unlistenExit?.();
    };
  }, []);

  const refreshTree = useCallback(async (dir: string) => {
    const tree = await readDirTree(dir);
    setFileTree(tree);
  }, []);

  const handleSelectFile = useCallback(async (path: string) => {
    try {
      const content = await readFile(path);
      setSelectedFile(path);
      setSavedContent(content);
      setEditorContent(content);
      setMode('code');
    } catch (err) {
      setLogs((prev) => [
        ...prev,
        { stream: 'stderr', line: `Failed to open file: ${String(err)}` },
      ]);
    }
  }, []);

  const handleSaveFile = useCallback(async () => {
    if (!selectedFile || !isDirty) return;
    try {
      await writeFile(selectedFile, editorContent);
      setSavedContent(editorContent);
    } catch (err) {
      setLogs((prev) => [
        ...prev,
        { stream: 'stderr', line: `Failed to save file: ${String(err)}` },
      ]);
    }
  }, [selectedFile, isDirty, editorContent]);

  const handleCreateProject = useCallback(
    async (params: CreateProjectRequest) => {
      const created = await createModProject({
        targetDir: params.targetDir,
        extensionId: params.extensionId,
        modId: params.modId,
        modName: params.modName,
        packageName: params.packageName,
        modVersion: params.modVersion,
        templateId: params.templateId,
        initGit: params.initGit,
      });
      setActiveExtId(params.extensionId);
      setProjectDir(created.projectDir);
      setProjectMeta({
        modId: created.modId,
        modName: created.modName,
        modVersion: created.modVersion,
        templateId: params.templateId,
      });
      await refreshTree(created.projectDir);
      try {
        const content = await readFile(created.mainFile);
        setSelectedFile(created.mainFile);
        setSavedContent(content);
        setEditorContent(content);
      } catch {
        setSelectedFile(null);
        setSavedContent('');
        setEditorContent('');
      }
      setMode(params.openInCode ? 'code' : 'gui');
      setLogs((prev) => [
        ...prev,
        {
          stream: 'system',
          line: `Created project '${created.modName}' (${created.modId}) at ${created.projectDir}`,
        },
      ]);
    },
    [refreshTree],
  );

  const handleRunClient = useCallback(async () => {
    if (!projectDir || isRunning) return;
    if (!jdkInfo?.found || !jdkInfo.path) {
      setRunStatus('error');
      setLogs((prev) => [
        ...prev,
        { stream: 'stderr', line: t.jdkMissingGuidance },
      ]);
      return;
    }

    setIsRunning(true);
    setRunStatus('preparing');
    try {
      await runGradleTask({
        projectDir,
        task: 'runClient',
        javaHome: jdkInfo.path,
      });
    } catch (err) {
      setLogs((prev) => [
        ...prev,
        { stream: 'stderr', line: `Gradle error: ${String(err)}` },
      ]);
      setRunStatus('error');
      setIsRunning(false);
    }
  }, [projectDir, isRunning, jdkInfo, t.jdkMissingGuidance]);

  const handleStopClient = useCallback(async () => {
    if (!isRunning) return;
    try {
      await stopGradleTask();
    } catch (err) {
      setLogs((prev) => [
        ...prev,
        { stream: 'stderr', line: `Failed to stop Gradle: ${String(err)}` },
      ]);
    }
  }, [isRunning]);

  return (
    <div className="app-shell">
      <TopBar
        t={t}
        projectDir={projectDir}
        mode={mode}
        onModeChange={setMode}
        onOpenNewProject={() => setModalOpen(true)}
        onRunClient={handleRunClient}
        onStopClient={handleStopClient}
        isRunning={isRunning}
        locale={locale}
        onToggleLocale={() => setLocale((prev) => (prev === 'ja' ? 'en' : 'ja'))}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />

      <div className="workspace-main">
        <FileTree
          t={t}
          root={fileTree}
          selectedPath={selectedFile}
          onSelectFile={handleSelectFile}
          onRefresh={() => {
            if (projectDir) {
              void refreshTree(projectDir);
            }
          }}
        />
        <CodeEditor
          t={t}
          mode={mode}
          projectDir={projectDir}
          projectMeta={projectMeta}
          activeExtension={activeExtension}
          filePath={selectedFile}
          content={editorContent}
          isDirty={isDirty}
          isRunning={isRunning}
          onChange={setEditorContent}
          onSave={() => {
            void handleSaveFile();
          }}
          onRunClient={() => {
            void handleRunClient();
          }}
          onStopClient={() => {
            void handleStopClient();
          }}
          onSwitchToCode={() => setMode('code')}
          onOpenNewProject={() => setModalOpen(true)}
        />
      </div>

      <ConsolePanel
        t={t}
        jdkInfo={jdkInfo}
        jdkChecking={jdkChecking}
        onRecheckJdk={() => {
          void checkJdk(activeExtension?.javaVersion ?? 17);
        }}
        runStatus={runStatus}
        isRunning={isRunning}
        onStopClient={() => {
          void handleStopClient();
        }}
        logs={logs}
        onClearLogs={() => setLogs([])}
      />

      <NewProjectModal
        t={t}
        open={modalOpen}
        extensions={extensions}
        onClose={() => setModalOpen(false)}
        onCreate={handleCreateProject}
      />
    </div>
  );
}

export default App;
