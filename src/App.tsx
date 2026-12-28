import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityBar } from './components/ActivityBar';
import { CodeEditor } from './components/CodeEditor';
import { ConsolePanel, type ProblemEntry } from './components/ConsolePanel';
import { ExtensionInstallModal } from './components/ExtensionInstallModal';
import { ExtensionsSidebar } from './components/ExtensionsSidebar';
import { ExtensionsView } from './components/ExtensionsView';
import { FileTree } from './components/FileTree';
import { GitHubAuthModal } from './components/GitHubAuthModal';
import { GitHubRepoModal } from './components/GitHubRepoModal';
import { ModElementsSidebar } from './components/ModElementsSidebar';
import {
  NewProjectModal,
  type CreateProjectRequest,
} from './components/NewProjectModal';
import { PublishRepoModal } from './components/PublishRepoModal';
import { RunManagerSidebar } from './components/RunManagerSidebar';
import { SettingsSidebar } from './components/SettingsSidebar';
import { SourceControlSidebar } from './components/SourceControlSidebar';
import { StatusBar } from './components/StatusBar';
import { TopBar } from './components/TopBar';
import { UpdatePromptModal } from './components/UpdatePromptModal';
import { translations, type Locale } from './i18n';
import {
  checkForUpdates,
  dismissUpdatePrompt,
  setUpdaterLocale,
  useUpdater,
} from './lib/updater';
import {
  extractModPackageFromMainFile,
  extractProblemsFromLogs,
  indexProjectFiles,
  type LogParseContext,
} from './lib/logParser';
import {
  createModProject,
  detectJdk,
  fetchExtensionRegistry,
  gitStatus,
  githubGetUser,
  githubLogout,
  installExtensionFromUrl,
  installJdk,
  listModElements,
  listModProjectiles,
  listModRecipes,
  listModScreens,
  listTargetExtensions,
  listenGradleExit,
  listenGradleLog,
  listenJdkInstallProgress,
  listenProjectFilesChanged,
  readDirTree,
  readFile,
  runGradleTask,
  startProjectWatcher,
  stopGradleTask,
  stopProjectWatcher,
  uninstallExtension,
  writeFile,
} from './lib/tauri';
import type {
  BottomPanelTab,
  CodeJumpTarget,
  DiffTarget,
  EditorMode,
  ExtensionFilter,
  ExtensionInfo,
  ExtensionRegistryResult,
  FileTreeNode,
  GitHubCreateRepoResult,
  GitHubUser,
  GradleLogEvent,
  JdkInfo,
  JdkInstallProgressEvent,
  ModElementEntry,
  ModElementKind,
  ModElementsResult,
  ModProjectileEntry,
  ModProjectilesResult,
  ModRecipeEntry,
  ModRecipesResult,
  ModScreenEntry,
  ModScreensResult,
  ProjectMeta,
  RegistryExtensionEntry,
  RunStatus,
  SidebarView,
  ThemeMode,
} from './types';

export function App() {
  const [locale, setLocale] = useState<Locale>('ja');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [mode, setMode] = useState<EditorMode>('gui');

  // IDE Shell layout state: default to Mod Elements sidebar in GUI mode
  const [sidebarView, setSidebarView] = useState<SidebarView>('elements');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [bottomPanelOpen, setBottomPanelOpen] = useState<boolean>(true);
  const [bottomPanelTab, setBottomPanelTab] = useState<BottomPanelTab>('console');

  const [extensions, setExtensions] = useState<ExtensionInfo[]>([]);
  const [extensionRegistry, setExtensionRegistry] =
    useState<ExtensionRegistryResult | null>(null);
  const [registryLoading, setRegistryLoading] = useState<boolean>(false);
  const [extSearchQuery, setExtSearchQuery] = useState<string>('');
  const [extFilter, setExtFilter] = useState<ExtensionFilter>('all');
  const [selectedExtDetailId, setSelectedExtDetailId] = useState<string | null>(
    null,
  );
  const [extBusyId, setExtBusyId] = useState<string | null>(null);
  const [extBanner, setExtBanner] = useState<{
    kind: 'info' | 'error';
    text: string;
  } | null>(null);
  const [extInstallModalOpen, setExtInstallModalOpen] =
    useState<boolean>(false);
  const [extensionsViewOpen, setExtensionsViewOpen] = useState<boolean>(false);
  const [activeExtId, setActiveExtId] = useState<string>('forge-1.20.1');
  const [projectDir, setProjectDir] = useState<string | null>(null);
  const [projectMeta, setProjectMeta] = useState<ProjectMeta | null>(null);
  const [fileTree, setFileTree] = useState<FileTreeNode | null>(null);

  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [savedContent, setSavedContent] = useState<string>('');
  const [editorContent, setEditorContent] = useState<string>('');

  // Shared Mod Elements state (used by both ModElementsSidebar and 3-pane GuiDashboard)
  const [elements, setElements] = useState<ModElementsResult | null>(null);
  const [elementsLoading, setElementsLoading] = useState<boolean>(false);
  const [elementsError, setElementsError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{
    kind: ModElementKind;
    entry: ModElementEntry | null;
  } | null>(null);
  const [modelRevision, setModelRevision] = useState<number>(0);
  const [recipes, setRecipes] = useState<ModRecipesResult | null>(null);
  const [recipesError, setRecipesError] = useState<string | null>(null);
  const [editingRecipe, setEditingRecipe] = useState<{
    entry: ModRecipeEntry | null;
  } | null>(null);
  const [screens, setScreens] = useState<ModScreensResult | null>(null);
  const [screensError, setScreensError] = useState<string | null>(null);
  const [editingScreen, setEditingScreen] = useState<{
    entry: ModScreenEntry | null;
  } | null>(null);
  const [projectiles, setProjectiles] = useState<ModProjectilesResult | null>(null);
  const [projectilesError, setProjectilesError] = useState<string | null>(null);
  const [editingProjectile, setEditingProjectile] = useState<{
    entry: ModProjectileEntry | null;
  } | null>(null);

  const [jdkInfo, setJdkInfo] = useState<JdkInfo | null>(null);
  const [jdkChecking, setJdkChecking] = useState<boolean>(true);
  const [jdkInstalling, setJdkInstalling] = useState<boolean>(false);
  const [jdkInstallProgress, setJdkInstallProgress] =
    useState<JdkInstallProgressEvent | null>(null);
  const [missingJdkPrompt, setMissingJdkPrompt] = useState<boolean>(false);
  const [logs, setLogs] = useState<GradleLogEvent[]>([]);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [runStatus, setRunStatus] = useState<RunStatus>('idle');
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [githubUser, setGithubUser] = useState<GitHubUser | null>(null);
  const [githubAuthOpen, setGithubAuthOpen] = useState<boolean>(false);
  const [githubRepoModalOpen, setGithubRepoModalOpen] = useState<boolean>(false);
  const [publishRepoModalOpen, setPublishRepoModalOpen] = useState<boolean>(false);
  const [gitChangedCount, setGitChangedCount] = useState<number>(0);
  const [gitRefreshSignal, setGitRefreshSignal] = useState<number>(0);
  const [activeDiff, setActiveDiff] = useState<DiffTarget | null>(null);
  const [externalChangeDetected, setExternalChangeDetected] =
    useState<boolean>(false);
  const [jumpTarget, setJumpTarget] = useState<CodeJumpTarget | null>(null);
  const jumpNonceRef = useRef<number>(0);
  const { updater, showUpdatePrompt } = useUpdater();
  const [focusUpdatesTick, setFocusUpdatesTick] = useState<number>(0);

  const t = translations[locale];
  const isDirty = selectedFile !== null && editorContent !== savedContent;

  const projectDirRef = useRef<string | null>(projectDir);
  const selectedFileRef = useRef<string | null>(selectedFile);
  const savedContentRef = useRef<string>(savedContent);
  const isDirtyRef = useRef<boolean>(isDirty);

  useEffect(() => {
    projectDirRef.current = projectDir;
  }, [projectDir]);
  useEffect(() => {
    selectedFileRef.current = selectedFile;
  }, [selectedFile]);
  useEffect(() => {
    savedContentRef.current = savedContent;
  }, [savedContent]);
  useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  const activeExtension = useMemo(
    () => extensions.find((ext) => ext.id === activeExtId) ?? extensions[0] ?? null,
    [extensions, activeExtId],
  );

  const activeModId =
    elements?.modId ??
    recipes?.modId ??
    screens?.modId ??
    projectiles?.modId ??
    projectMeta?.modId ??
    '';

  const fileIndex = useMemo(() => indexProjectFiles(fileTree), [fileTree]);

  const logParseContext = useMemo<LogParseContext>(
    () => ({
      projectDir,
      modId: activeModId || null,
      modPackage: extractModPackageFromMainFile(elements?.mainFile),
      fileIndex,
    }),
    [projectDir, activeModId, elements?.mainFile, fileIndex],
  );

  // Derive Problems tab entries from JDK detection and parsed Gradle/runClient logs
  const problems = useMemo<ProblemEntry[]>(() => {
    const jdkProblem: ProblemEntry | null =
      !jdkChecking && !jdkInfo?.found
        ? {
            id: 'jdk-missing',
            severity: 'warning',
            message: t.jdkInstallMissingPrompt,
            source: 'JDK 17',
            category: 'jdk',
          }
        : null;
    return extractProblemsFromLogs(logs, logParseContext, jdkProblem);
  }, [jdkChecking, jdkInfo, logs, logParseContext, t.jdkInstallMissingPrompt]);

  const errorCount = useMemo(
    () => problems.filter((p) => p.severity === 'error').length,
    [problems],
  );
  const warningCount = useMemo(
    () => problems.filter((p) => p.severity === 'warning').length,
    [problems],
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
    setUpdaterLocale(locale);
  }, [locale]);

  useEffect(() => {
    void checkForUpdates({ silent: true });
  }, []);

  const loadElements = useCallback(
    async (dir: string): Promise<ModElementsResult | null> => {
      setElementsLoading(true);
      setElementsError(null);
      try {
        const result = await listModElements(dir);
        setElements(result);
        setModelRevision((prev) => prev + 1);
        setEditing((prev) => {
          if (prev?.entry) {
            const pool = prev.kind === 'item' ? result.items : result.blocks;
            const refreshed = pool.find((el) => el.id === prev.entry?.id);
            if (refreshed) {
              return { kind: refreshed.kind, entry: refreshed };
            }
          }
          if (prev && prev.entry === null) {
            return prev;
          }
          const first = result.items[0] ?? result.blocks[0] ?? null;
          return first ? { kind: first.kind, entry: first } : null;
        });
        return result;
      } catch (err) {
        setElementsError(String(err));
        return null;
      } finally {
        setElementsLoading(false);
      }
    },
    [],
  );

  const loadRecipes = useCallback(
    async (dir: string): Promise<ModRecipesResult | null> => {
      setRecipesError(null);
      try {
        const result = await listModRecipes(dir);
        setRecipes(result);
        setEditingRecipe((prev) => {
          if (prev?.entry) {
            const refreshed = result.recipes.find((r) => r.id === prev.entry?.id);
            return refreshed ? { entry: refreshed } : prev;
          }
          return prev;
        });
        return result;
      } catch (err) {
        setRecipesError(String(err));
        return null;
      }
    },
    [],
  );

  const loadScreens = useCallback(
    async (dir: string): Promise<ModScreensResult | null> => {
      setScreensError(null);
      try {
        const result = await listModScreens(dir);
        setScreens(result);
        setEditingScreen((prev) => {
          if (prev?.entry) {
            const refreshed = result.screens.find((s) => s.id === prev.entry?.id);
            return refreshed ? { entry: refreshed } : prev;
          }
          return prev;
        });
        return result;
      } catch (err) {
        setScreensError(String(err));
        return null;
      }
    },
    [],
  );

  const loadProjectiles = useCallback(
    async (dir: string): Promise<ModProjectilesResult | null> => {
      setProjectilesError(null);
      try {
        const result = await listModProjectiles(dir);
        setProjectiles(result);
        setEditingProjectile((prev) => {
          if (prev?.entry) {
            const refreshed = result.projectiles.find((p) => p.id === prev.entry?.id);
            return refreshed ? { entry: refreshed } : prev;
          }
          return prev;
        });
        return result;
      } catch (err) {
        setProjectilesError(String(err));
        return null;
      }
    },
    [],
  );

  useEffect(() => {
    if (!projectDir) {
      setElements(null);
      setEditing(null);
      setElementsError(null);
      setRecipes(null);
      setEditingRecipe(null);
      setRecipesError(null);
      setScreens(null);
      setEditingScreen(null);
      setScreensError(null);
      setProjectiles(null);
      setEditingProjectile(null);
      setProjectilesError(null);
      setGitChangedCount(0);
      setActiveDiff(null);
      setExternalChangeDetected(false);
      setJumpTarget(null);
      return;
    }
    setEditing(null);
    setEditingRecipe(null);
    setEditingScreen(null);
    setEditingProjectile(null);
    setActiveDiff(null);
    void loadElements(projectDir);
    void loadRecipes(projectDir);
    void loadScreens(projectDir);
    void loadProjectiles(projectDir);
    void gitStatus(projectDir)
      .then((res) => setGitChangedCount(res.changes.length))
      .catch(() => setGitChangedCount(0));
  }, [projectDir, loadElements, loadRecipes, loadScreens, loadProjectiles]);

  const checkJdk = useCallback(async (major: number) => {
    setJdkChecking(true);
    try {
      const info = await detectJdk(major);
      setJdkInfo(info);
      if (info.found) {
        setMissingJdkPrompt(false);
      }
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

  const reloadExtensions = useCallback(async (): Promise<ExtensionInfo[]> => {
    const list = await listTargetExtensions();
    setExtensions(list);
    setActiveExtId((prev) =>
      list.some((ext) => ext.id === prev) ? prev : (list[0]?.id ?? 'forge-1.20.1'),
    );
    return list;
  }, []);

  const loadExtensionRegistry = useCallback(async () => {
    setRegistryLoading(true);
    try {
      const result = await fetchExtensionRegistry();
      setExtensionRegistry(result);
    } catch (err) {
      setExtBanner({ kind: 'error', text: String(err) });
    } finally {
      setRegistryLoading(false);
    }
  }, []);

  const handleInstallRegistryEntry = useCallback(
    async (entry: RegistryExtensionEntry) => {
      if (entry.status !== 'available' || !entry.downloadUrl) return;
      setExtBusyId(entry.id);
      setExtBanner(null);
      try {
        const installed = await installExtensionFromUrl(
          entry.downloadUrl,
          entry.tier,
        );
        await reloadExtensions();
        setSelectedExtDetailId(installed.id);
        setExtBanner({
          kind: 'info',
          text: t.extInstallSuccess
            .replace('{name}', installed.name)
            .replace('{id}', installed.id),
        });
      } catch (err) {
        setExtBanner({ kind: 'error', text: String(err) });
      } finally {
        setExtBusyId(null);
      }
    },
    [reloadExtensions, t.extInstallSuccess],
  );

  const handleUninstallExt = useCallback(
    async (ext: ExtensionInfo) => {
      if (ext.source === 'bundled' || ext.id === 'forge-1.20.1') return;
      const confirmed = window.confirm(
        t.extConfirmUninstall
          .replace('{name}', ext.name)
          .replace('{id}', ext.id),
      );
      if (!confirmed) return;

      setExtBusyId(ext.id);
      setExtBanner(null);
      try {
        await uninstallExtension(ext.id);
        await reloadExtensions();
        setExtBanner({
          kind: 'info',
          text: t.extUninstallSuccess.replace('{id}', ext.id),
        });
      } catch (err) {
        setExtBanner({ kind: 'error', text: String(err) });
      } finally {
        setExtBusyId(null);
      }
    },
    [reloadExtensions, t.extConfirmUninstall, t.extUninstallSuccess],
  );

  const handleCustomExtensionInstalled = useCallback(
    async (installed: ExtensionInfo) => {
      await reloadExtensions();
      setSelectedExtDetailId(installed.id);
      setExtBanner({
        kind: 'info',
        text: t.extInstallSuccess
          .replace('{name}', installed.name)
          .replace('{id}', installed.id),
      });
    },
    [reloadExtensions, t.extInstallSuccess],
  );

  const extFilterCounts = useMemo(() => {
    const installedIds = new Set(extensions.map((ext) => ext.id));
    const registryById = new Map(
      (extensionRegistry?.entries ?? []).map((entry) => [entry.id, entry]),
    );
    const registryUninstalled = (extensionRegistry?.entries ?? []).filter(
      (entry) => !installedIds.has(entry.id),
    );
    let official = 0;
    let verified = 0;
    let community = 0;
    const countTier = (raw: string | null | undefined) => {
      const lower = (raw ?? '').trim().toLowerCase();
      if (lower === 'official') official += 1;
      else if (lower === 'verified') verified += 1;
      else community += 1;
    };
    for (const ext of extensions) {
      countTier(
        ext.tier ??
          registryById.get(ext.id)?.tier ??
          (ext.source === 'bundled' || ext.id === 'forge-1.20.1'
            ? 'official'
            : 'community'),
      );
    }
    for (const entry of registryUninstalled) {
      countTier(entry.tier);
    }
    return {
      installed: extensions.length,
      registry: registryUninstalled.length,
      official,
      verified,
      community,
    };
  }, [extensions, extensionRegistry]);

  useEffect(() => {
    reloadExtensions()
      .then((list) => {
        if (list.length > 0) {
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
  }, [reloadExtensions, checkJdk]);

  useEffect(() => {
    if (extensionsViewOpen && !extensionRegistry && !registryLoading) {
      void loadExtensionRegistry();
    }
  }, [
    extensionsViewOpen,
    extensionRegistry,
    registryLoading,
    loadExtensionRegistry,
  ]);

  useEffect(() => {
    let active = true;
    githubGetUser()
      .then((status) => {
        if (active) setGithubUser(status.user);
      })
      .catch(() => {
        // Ignore offline/unauthenticated startup check failures.
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let unlistenLog: (() => void) | undefined;
    let unlistenExit: (() => void) | undefined;
    let unlistenJdkProgress: (() => void) | undefined;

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

    listenJdkInstallProgress((event) => {
      setJdkInstallProgress(event);
    }).then((fn) => {
      unlistenJdkProgress = fn;
    });

    return () => {
      unlistenLog?.();
      unlistenExit?.();
      unlistenJdkProgress?.();
    };
  }, []);

  const refreshTree = useCallback(async (dir: string) => {
    const tree = await readDirTree(dir);
    setFileTree(tree);
  }, []);

  // Manage Rust notify file watcher lifecycle tied to the active projectDir
  useEffect(() => {
    if (!projectDir) {
      void stopProjectWatcher().catch(() => {});
      return;
    }
    void startProjectWatcher(projectDir).catch((err) => {
      setLogs((prev) => [
        ...prev,
        { stream: 'stderr', line: `File watcher error: ${String(err)}` },
      ]);
    });
    return () => {
      void stopProjectWatcher().catch(() => {});
    };
  }, [projectDir]);

  // Bidirectional auto-sync on external file changes
  useEffect(() => {
    let unlistenWatcher: (() => void) | undefined;

    listenProjectFilesChanged((event) => {
      const currentDir = projectDirRef.current;
      if (!currentDir) return;

      const normEventDir = event.projectDir.replace(/\\/g, '/').replace(/\/+$/, '');
      const normCurrentDir = currentDir.replace(/\\/g, '/').replace(/\/+$/, '');
      if (normEventDir.toLowerCase() !== normCurrentDir.toLowerCase()) return;

      void refreshTree(currentDir).catch(() => {});
      void loadElements(currentDir);
      void loadRecipes(currentDir);
      void loadScreens(currentDir);
      void loadProjectiles(currentDir);

      const touchesAssetOrModel = event.paths.some((p) =>
        /\.(png|json|obj|mtl)$/i.test(p),
      );
      if (touchesAssetOrModel) {
        setModelRevision((prev) => prev + 1);
      }

      setGitRefreshSignal((prev) => prev + 1);
      void gitStatus(currentDir)
        .then((res) => setGitChangedCount(res.changes.length))
        .catch(() => {});

      const openFile = selectedFileRef.current;
      if (!openFile) return;

      const normOpen = openFile.replace(/\\/g, '/');
      const openRel = normOpen.toLowerCase().startsWith(normCurrentDir.toLowerCase() + '/')
        ? normOpen.slice(normCurrentDir.length + 1)
        : null;
      if (!openRel) return;

      const openChanged = event.paths.some(
        (rel) => rel.toLowerCase() === openRel.toLowerCase(),
      );
      if (!openChanged) return;

      void readFile(openFile)
        .then((diskContent) => {
          // Guard against file-switch race
          if (selectedFileRef.current !== openFile) return;
          if (diskContent === savedContentRef.current) {
            setExternalChangeDetected(false);
            return;
          }
          if (!isDirtyRef.current) {
            setSavedContent(diskContent);
            setEditorContent(diskContent);
            setExternalChangeDetected(false);
          } else {
            setExternalChangeDetected(true);
          }
        })
        .catch(() => {
          if (selectedFileRef.current !== openFile) return;
          if (!isDirtyRef.current) {
            setSelectedFile(null);
            setSavedContent('');
            setEditorContent('');
            setExternalChangeDetected(false);
          } else {
            setExternalChangeDetected(true);
          }
        });
    }).then((fn) => {
      unlistenWatcher = fn;
    });

    return () => {
      unlistenWatcher?.();
    };
  }, [refreshTree, loadElements, loadRecipes, loadScreens, loadProjectiles]);

  const handleSelectFile = useCallback(async (path: string) => {
    try {
      const content = await readFile(path);
      setSelectedFile(path);
      setSavedContent(content);
      setEditorContent(content);
      setExternalChangeDetected(false);
      setActiveDiff(null);
      setExtensionsViewOpen(false);
      setMode('code');
    } catch (err) {
      setLogs((prev) => [
        ...prev,
        { stream: 'stderr', line: `Failed to open file: ${String(err)}` },
      ]);
    }
  }, []);

  const handleReloadExternalChange = useCallback(async () => {
    const target = selectedFileRef.current;
    if (!target) return;
    try {
      const content = await readFile(target);
      setSavedContent(content);
      setEditorContent(content);
      setExternalChangeDetected(false);
    } catch {
      setLogs((prev) => [
        ...prev,
        { stream: 'stderr', line: t.externalChangeFileMissing },
      ]);
      setExternalChangeDetected(false);
    }
  }, [t.externalChangeFileMissing]);

  const handleJumpToLocation = useCallback(
    async (filePath: string, line: number, column?: number) => {
      const nextNonce = ++jumpNonceRef.current;
      setActiveDiff(null);
      setExtensionsViewOpen(false);

      if (selectedFileRef.current === filePath) {
        setMode('code');
        setJumpTarget({ filePath, line, column, nonce: nextNonce });
        return;
      }

      try {
        const content = await readFile(filePath);
        setSelectedFile(filePath);
        setSavedContent(content);
        setEditorContent(content);
        setExternalChangeDetected(false);
        setMode('code');
        setJumpTarget({ filePath, line, column, nonce: nextNonce });
      } catch {
        setLogs((prev) => [
          ...prev,
          {
            stream: 'stderr',
            line: t.jumpFileNotFound.replace('{path}', filePath),
          },
        ]);
      }
    },
    [t.jumpFileNotFound],
  );

  const handleSaveFile = useCallback(async () => {
    if (!selectedFile || !isDirty) return;
    try {
      await writeFile(selectedFile, editorContent);
      setSavedContent(editorContent);
      setExternalChangeDetected(false);
      if (selectedFile.toLowerCase().endsWith('.json')) {
        setModelRevision((prev) => prev + 1);
      }
      if (projectDir) {
        setGitRefreshSignal((prev) => prev + 1);
        void gitStatus(projectDir)
          .then((res) => setGitChangedCount(res.changes.length))
          .catch(() => {});
      }
    } catch (err) {
      setLogs((prev) => [
        ...prev,
        { stream: 'stderr', line: `Failed to save file: ${String(err)}` },
      ]);
    }
  }, [selectedFile, isDirty, editorContent, projectDir]);

  const handleWorkspaceMutatedByGit = useCallback(() => {
    if (!projectDir) return;
    void refreshTree(projectDir);
    void loadElements(projectDir);
    void loadRecipes(projectDir);
    void loadScreens(projectDir);
    void loadProjectiles(projectDir);
    if (selectedFile && !isDirty) {
      void readFile(selectedFile)
        .then((updated) => {
          setSavedContent(updated);
          setEditorContent(updated);
        })
        .catch(() => {
          setSelectedFile(null);
          setSavedContent('');
          setEditorContent('');
        });
    }
  }, [
    projectDir,
    refreshTree,
    loadElements,
    loadRecipes,
    loadScreens,
    loadProjectiles,
    selectedFile,
    isDirty,
  ]);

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
      setSidebarView(params.openInCode ? 'explorer' : 'elements');
      setSidebarOpen(true);
      setExtensionsViewOpen(false);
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

  const handleOpenGitHubRepo = useCallback(
    (dir: string, repoName: string, alreadyExisted: boolean) => {
      setProjectMeta(null);
      setSelectedFile(null);
      setSavedContent('');
      setEditorContent('');
      setExternalChangeDetected(false);
      setActiveDiff(null);
      setExtensionsViewOpen(false);
      setProjectDir(dir);
      void refreshTree(dir).catch(() => {});
      setGitRefreshSignal((prev) => prev + 1);
      setSidebarView('explorer');
      setSidebarOpen(true);
      setMode('gui');
      setLogs((prev) => [
        ...prev,
        {
          stream: 'system',
          line: alreadyExisted
            ? `Opened existing repository '${repoName}' at ${dir}`
            : `Cloned and opened repository '${repoName}' at ${dir}`,
        },
      ]);
    },
    [refreshTree],
  );

  const handleGitHubLogout = useCallback(async () => {
    try {
      await githubLogout();
      setGithubUser(null);
      setGitRefreshSignal((prev) => prev + 1);
      setLogs((prev) => [
        ...prev,
        { stream: 'system', line: '[GitHub] Signed out.' },
      ]);
    } catch (err) {
      setLogs((prev) => [
        ...prev,
        { stream: 'stderr', line: `[GitHub] Logout failed: ${String(err)}` },
      ]);
    }
  }, []);

  const handleRepoPublished = useCallback(
    (result: GitHubCreateRepoResult) => {
      setGitRefreshSignal((prev) => prev + 1);
      setLogs((prev) => {
        const next: GradleLogEvent[] = [
          ...prev,
          {
            stream: 'system',
            line: t.githubPublishSuccess.replace('{repo}', result.fullName),
          },
        ];
        if (result.pushError) {
          next.push({
            stream: 'stderr',
            line: `[GitHub Push] ${result.pushError}`,
          });
        } else if (!result.pushed) {
          next.push({
            stream: 'system',
            line: t.githubPublishNoCommitHint,
          });
        }
        return next;
      });
    },
    [t.githubPublishSuccess, t.githubPublishNoCommitHint],
  );

  const handleInstallJdk = useCallback(async () => {
    if (jdkInstalling) return;
    const requiredMajor = activeExtension?.javaVersion ?? 17;
    setJdkInstalling(true);
    setBottomPanelOpen(true);
    setBottomPanelTab('console');
    setJdkInstallProgress({
      stage: 'downloading',
      downloaded: 0,
      total: null,
      percent: 0,
      message: '',
    });
    setLogs((prev) => [
      ...prev,
      { stream: 'system', line: `Installing Temurin JDK ${requiredMajor}...` },
    ]);
    try {
      const installed = await installJdk(requiredMajor);
      setLogs((prev) => [
        ...prev,
        {
          stream: 'system',
          line: `Installed Temurin JDK ${installed.version ?? requiredMajor} at ${installed.path ?? ''}`,
        },
      ]);
      setMissingJdkPrompt(false);
      setRunStatus((prev) => (prev === 'error' ? 'idle' : prev));
      await checkJdk(requiredMajor);
    } catch (err) {
      setLogs((prev) => [
        ...prev,
        { stream: 'stderr', line: `JDK installation failed: ${String(err)}` },
      ]);
    } finally {
      setJdkInstalling(false);
      setJdkInstallProgress(null);
    }
  }, [jdkInstalling, activeExtension, checkJdk]);

  const handleRunClient = useCallback(async () => {
    if (!projectDir || isRunning) return;
    setBottomPanelOpen(true);
    setBottomPanelTab('console');
    if (!jdkInfo?.found || !jdkInfo.path) {
      setMissingJdkPrompt(true);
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

  const handleSelectSidebarView = useCallback(
    (view: SidebarView) => {
      if (view === 'extensions') {
        if (sidebarOpen && sidebarView === 'extensions' && extensionsViewOpen) {
          setSidebarOpen(false);
          setExtensionsViewOpen(false);
        } else {
          setSidebarView('extensions');
          setSidebarOpen(true);
          setActiveDiff(null);
          setExtensionsViewOpen(true);
        }
        return;
      }

      if (sidebarOpen && sidebarView === view) {
        setSidebarOpen(false);
      } else {
        setSidebarView(view);
        setSidebarOpen(true);
      }
      if (view === 'elements' || view === 'explorer') {
        setExtensionsViewOpen(false);
      }
    },
    [sidebarOpen, sidebarView, extensionsViewOpen],
  );

  const handleToggleProblems = useCallback(() => {
    if (bottomPanelOpen && bottomPanelTab === 'problems') {
      setBottomPanelOpen(false);
    } else {
      setBottomPanelTab('problems');
      setBottomPanelOpen(true);
    }
  }, [bottomPanelOpen, bottomPanelTab]);

  const selectedElementKey =
    !editingProjectile && !editingScreen && !editingRecipe && editing?.entry
      ? `${editing.entry.kind}:${editing.entry.id}`
      : null;
  const selectedRecipeId =
    !editingProjectile && !editingScreen && editingRecipe?.entry
      ? editingRecipe.entry.id
      : null;
  const selectedScreenId =
    !editingProjectile && editingScreen?.entry ? editingScreen.entry.id : null;
  const selectedProjectileId = editingProjectile?.entry?.id ?? null;

  return (
    <div className="app-shell">
      <TopBar
        t={t}
        projectDir={projectDir}
        projectMeta={projectMeta}
        activeExtension={activeExtension}
        mode={mode}
        onModeChange={(nextMode) => {
          setActiveDiff(null);
          setExtensionsViewOpen(false);
          setMode(nextMode);
        }}
        isDirty={isDirty}
        onOpenNewProject={() => setModalOpen(true)}
        onRefreshTree={() => {
          if (projectDir) {
            void refreshTree(projectDir);
          }
        }}
        onSaveFile={() => {
          void handleSaveFile();
        }}
        canSaveFile={isDirty}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        onToggleBottomPanel={() => setBottomPanelOpen((prev) => !prev)}
        onRunClient={() => {
          void handleRunClient();
        }}
        onStopClient={() => {
          void handleStopClient();
        }}
        onRecheckJdk={() => {
          void checkJdk(activeExtension?.javaVersion ?? 17);
        }}
        onInstallJdk={() => {
          void handleInstallJdk();
        }}
        jdkFound={Boolean(jdkInfo?.found)}
        jdkInstalling={jdkInstalling}
        isRunning={isRunning}
        locale={locale}
        onToggleLocale={() => setLocale((prev) => (prev === 'ja' ? 'en' : 'ja'))}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />

      <div className="workbench">
        <ActivityBar
          t={t}
          activeView={sidebarView}
          sidebarOpen={sidebarOpen}
          gitChangedCount={gitChangedCount}
          onSelectView={handleSelectSidebarView}
        />

        {sidebarOpen &&
          (sidebarView === 'elements' ? (
            <ModElementsSidebar
              t={t}
              locale={locale}
              hasProject={Boolean(projectDir)}
              modId={
                elements?.modId ??
                recipes?.modId ??
                screens?.modId ??
                projectiles?.modId ??
                projectMeta?.modId ??
                ''
              }
              items={elements?.items ?? []}
              blocks={elements?.blocks ?? []}
              recipes={recipes?.recipes ?? []}
              screens={screens?.screens ?? []}
              projectiles={projectiles?.projectiles ?? []}
              selectedKey={selectedElementKey}
              selectedRecipeId={selectedRecipeId}
              selectedScreenId={selectedScreenId}
              selectedProjectileId={selectedProjectileId}
              onCreateElement={(kind) => {
                setEditingProjectile(null);
                setEditingScreen(null);
                setEditingRecipe(null);
                setEditing({ kind, entry: null });
                setActiveDiff(null);
                setMode('gui');
              }}
              onSelectElement={(entry) => {
                setEditingProjectile(null);
                setEditingScreen(null);
                setEditingRecipe(null);
                setEditing({ kind: entry.kind, entry });
                setActiveDiff(null);
                setMode('gui');
              }}
              onCreateRecipe={() => {
                setEditingProjectile(null);
                setEditingScreen(null);
                setEditing(null);
                setEditingRecipe({ entry: null });
                setActiveDiff(null);
                setMode('gui');
              }}
              onSelectRecipe={(entry) => {
                setEditingProjectile(null);
                setEditingScreen(null);
                setEditing(null);
                setEditingRecipe({ entry });
                setActiveDiff(null);
                setMode('gui');
              }}
              onCreateScreen={() => {
                setEditingProjectile(null);
                setEditing(null);
                setEditingRecipe(null);
                setEditingScreen({ entry: null });
                setActiveDiff(null);
                setMode('gui');
              }}
              onSelectScreen={(entry) => {
                setEditingProjectile(null);
                setEditing(null);
                setEditingRecipe(null);
                setEditingScreen({ entry });
                setActiveDiff(null);
                setMode('gui');
              }}
              onCreateProjectile={() => {
                setEditing(null);
                setEditingRecipe(null);
                setEditingScreen(null);
                setEditingProjectile({ entry: null });
                setActiveDiff(null);
                setMode('gui');
              }}
              onSelectProjectile={(entry) => {
                setEditing(null);
                setEditingRecipe(null);
                setEditingScreen(null);
                setEditingProjectile({ entry });
                setActiveDiff(null);
                setMode('gui');
              }}
              onRefresh={() => {
                if (projectDir) {
                  void loadElements(projectDir);
                  void loadRecipes(projectDir);
                  void loadScreens(projectDir);
                  void loadProjectiles(projectDir);
                }
              }}
            />
          ) : sidebarView === 'explorer' ? (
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
              onOpenNewProject={() => setModalOpen(true)}
            />
          ) : sidebarView === 'git' ? (
            <SourceControlSidebar
              t={t}
              projectDir={projectDir}
              activeDiff={activeDiff}
              onSelectDiff={(target) => setActiveDiff(target)}
              onWorkspaceMutated={handleWorkspaceMutatedByGit}
              onChangedCountChange={setGitChangedCount}
              onLog={(stream, line) => {
                setLogs((prev) => [...prev, { stream, line }]);
              }}
              refreshSignal={gitRefreshSignal}
              githubUser={githubUser}
              onOpenGitHubAuth={() => setGithubAuthOpen(true)}
              onOpenGitHubRepos={() => setGithubRepoModalOpen(true)}
              onOpenPublishRepo={() => setPublishRepoModalOpen(true)}
              onGitHubLogout={() => {
                void handleGitHubLogout();
              }}
            />
          ) : sidebarView === 'extensions' ? (
            <ExtensionsSidebar
              t={t}
              activeFilter={extFilter}
              installedCount={extFilterCounts.installed}
              registryCount={extFilterCounts.registry}
              officialCount={extFilterCounts.official}
              verifiedCount={extFilterCounts.verified}
              communityCount={extFilterCounts.community}
              registryLoading={registryLoading}
              onSelectFilter={(filter) => {
                setExtFilter(filter);
                setExtensionsViewOpen(true);
              }}
              onRefresh={() => {
                void reloadExtensions().catch(() => {});
                void loadExtensionRegistry();
              }}
              onOpenInstallModal={() => setExtInstallModalOpen(true)}
            />
          ) : sidebarView === 'run' ? (
            <RunManagerSidebar
              t={t}
              projectDir={projectDir}
              activeExtension={activeExtension}
              jdkInfo={jdkInfo}
              jdkChecking={jdkChecking}
              jdkInstalling={jdkInstalling}
              jdkInstallProgress={jdkInstallProgress}
              runStatus={runStatus}
              isRunning={isRunning}
              onRunClient={() => {
                void handleRunClient();
              }}
              onStopClient={() => {
                void handleStopClient();
              }}
              onRecheckJdk={() => {
                void checkJdk(activeExtension?.javaVersion ?? 17);
              }}
              onInstallJdk={() => {
                void handleInstallJdk();
              }}
            />
          ) : (
            <SettingsSidebar
              t={t}
              theme={theme}
              onSetTheme={setTheme}
              locale={locale}
              onSetLocale={setLocale}
              jdkInfo={jdkInfo}
              onRecheckJdk={() => {
                void checkJdk(activeExtension?.javaVersion ?? 17);
              }}
              jdkChecking={jdkChecking}
              updater={updater}
              focusUpdatesTick={focusUpdatesTick}
            />
          ))}

        <div className="editor-area">
          {extensionsViewOpen ? (
            <ExtensionsView
              t={t}
              extensions={extensions}
              registry={extensionRegistry}
              registryLoading={registryLoading}
              searchQuery={extSearchQuery}
              activeFilter={extFilter}
              selectedId={selectedExtDetailId}
              busyExtId={extBusyId}
              banner={extBanner}
              onSearchChange={setExtSearchQuery}
              onSelectExt={setSelectedExtDetailId}
              onInstallRegistryEntry={(entry) => {
                void handleInstallRegistryEntry(entry);
              }}
              onUninstallExtension={(ext) => {
                void handleUninstallExt(ext);
              }}
              onRefresh={() => {
                void reloadExtensions().catch(() => {});
                void loadExtensionRegistry();
              }}
              onOpenInstallModal={() => setExtInstallModalOpen(true)}
              onDismissBanner={() => setExtBanner(null)}
              onClose={() => setExtensionsViewOpen(false)}
            />
          ) : (
          <CodeEditor
            t={t}
            locale={locale}
            theme={theme}
            mode={mode}
            projectDir={projectDir}
            projectMeta={projectMeta}
            filePath={selectedFile}
            content={editorContent}
            isDirty={isDirty}
            externalChangeDetected={externalChangeDetected}
            onReloadExternalChange={() => {
              void handleReloadExternalChange();
            }}
            onDismissExternalChange={() => setExternalChangeDetected(false)}
            jumpTarget={jumpTarget}
            onChange={setEditorContent}
            onSave={() => {
              void handleSaveFile();
            }}
            onOpenCodeFile={(filePath) => {
              void handleSelectFile(filePath);
            }}
            onElementsChanged={() => {
              if (projectDir) {
                void refreshTree(projectDir);
                setGitRefreshSignal((prev) => prev + 1);
                void gitStatus(projectDir)
                  .then((res) => setGitChangedCount(res.changes.length))
                  .catch(() => {});
              }
              if (selectedFile && !isDirty) {
                void readFile(selectedFile)
                  .then((updated) => {
                    setSavedContent(updated);
                    setEditorContent(updated);
                  })
                  .catch(() => {
                    setSelectedFile(null);
                    setSavedContent('');
                    setEditorContent('');
                  });
              }
            }}
            activeDiff={activeDiff}
            onCloseDiff={() => setActiveDiff(null)}
            onLog={(stream, line) => {
              setLogs((prev) => [...prev, { stream, line }]);
            }}
            onOpenNewProject={() => setModalOpen(true)}
            githubUser={githubUser}
            onOpenGitHubAuth={() => setGithubAuthOpen(true)}
            onOpenGitHubRepos={() => setGithubRepoModalOpen(true)}
            onGitHubLogout={() => {
              void handleGitHubLogout();
            }}
            elements={elements}
            elementsLoading={elementsLoading}
            elementsError={elementsError}
            editing={editing}
            editingRecipe={editingRecipe}
            editingScreen={editingScreen}
            editingProjectile={editingProjectile}
            recipes={recipes}
            recipesError={recipesError}
            screens={screens}
            screensError={screensError}
            projectiles={projectiles}
            projectilesError={projectilesError}
            modelRevision={modelRevision}
            onSetEditing={setEditing}
            onSetEditingRecipe={setEditingRecipe}
            onSetEditingScreen={setEditingScreen}
            onSetEditingProjectile={setEditingProjectile}
            onReloadElements={async () => {
              if (projectDir) {
                return loadElements(projectDir);
              }
              return null;
            }}
            onReloadRecipes={async () => {
              if (projectDir) {
                return loadRecipes(projectDir);
              }
              return null;
            }}
            onReloadScreens={async () => {
              if (projectDir) {
                return loadScreens(projectDir);
              }
              return null;
            }}
            onReloadProjectiles={async () => {
              if (projectDir) {
                return loadProjectiles(projectDir);
              }
              return null;
            }}
          />
          )}

          <ConsolePanel
            t={t}
            open={bottomPanelOpen}
            activeTab={bottomPanelTab}
            onSelectTab={(tab) => {
              setBottomPanelTab(tab);
              setBottomPanelOpen(true);
            }}
            onToggleOpen={() => setBottomPanelOpen((prev) => !prev)}
            jdkInfo={jdkInfo}
            jdkInstalling={jdkInstalling}
            jdkInstallProgress={jdkInstallProgress}
            missingJdkPrompt={missingJdkPrompt}
            onDismissMissingJdkPrompt={() => setMissingJdkPrompt(false)}
            onInstallJdk={() => {
              void handleInstallJdk();
            }}
            logs={logs}
            problems={problems}
            logParseContext={logParseContext}
            onJumpToLocation={(filePath, line, column) => {
              void handleJumpToLocation(filePath, line, column);
            }}
            onClearLogs={() => setLogs([])}
          />
        </div>
      </div>

      <StatusBar
        t={t}
        projectDir={projectDir}
        activeExtension={activeExtension}
        jdkInfo={jdkInfo}
        jdkChecking={jdkChecking}
        errorCount={errorCount}
        warningCount={warningCount}
        problemsOpen={bottomPanelOpen && bottomPanelTab === 'problems'}
        onToggleProblems={handleToggleProblems}
        onOpenRunManager={() => {
          setSidebarView('run');
          setSidebarOpen(true);
        }}
        runStatus={runStatus}
        updater={updater}
        onOpenUpdates={() => {
          setSidebarView('settings');
          setSidebarOpen(true);
          setFocusUpdatesTick((prev) => prev + 1);
        }}
      />

      <NewProjectModal
        t={t}
        locale={locale}
        open={modalOpen}
        extensions={extensions}
        githubUser={githubUser}
        onGitHubUserChange={setGithubUser}
        onOpenGitHubAuth={() => setGithubAuthOpen(true)}
        onRepoOpened={handleOpenGitHubRepo}
        onClose={() => setModalOpen(false)}
        onCreate={handleCreateProject}
      />

      <GitHubAuthModal
        t={t}
        open={githubAuthOpen}
        user={githubUser}
        onUserChange={(nextUser) => {
          setGithubUser(nextUser);
          setGitRefreshSignal((prev) => prev + 1);
        }}
        onClose={() => setGithubAuthOpen(false)}
      />

      <GitHubRepoModal
        t={t}
        locale={locale}
        open={githubRepoModalOpen}
        user={githubUser}
        onUserChange={setGithubUser}
        onOpenAuth={() => setGithubAuthOpen(true)}
        onRepoOpened={handleOpenGitHubRepo}
        onClose={() => setGithubRepoModalOpen(false)}
      />

      <PublishRepoModal
        t={t}
        open={publishRepoModalOpen}
        projectDir={projectDir}
        defaultName={
          activeModId ||
          (projectDir
            ? projectDir.split(/[\\/]/).filter(Boolean).pop() ?? 'noircraft-mod'
            : 'noircraft-mod')
        }
        onClose={() => setPublishRepoModalOpen(false)}
        onPublished={handleRepoPublished}
        onRequireAuth={() => setGithubAuthOpen(true)}
      />

      <ExtensionInstallModal
        t={t}
        open={extInstallModalOpen}
        onClose={() => setExtInstallModalOpen(false)}
        onInstalled={handleCustomExtensionInstalled}
      />

      <UpdatePromptModal
        t={t}
        open={showUpdatePrompt}
        updater={updater}
        onClose={dismissUpdatePrompt}
      />
    </div>
  );
}

export default App;
