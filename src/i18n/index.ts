export type Locale = 'ja' | 'en';

export interface Translations {
  appName: string;
  noProject: string;
  newProject: string;
  modeGui: string;
  modeCode: string;
  runClient: string;
  running: string;
  buildMod: string;
  filesTitle: string;
  refresh: string;
  noFilesPrompt: string;
  save: string;
  saved: string;
  selectFilePrompt: string;
  emptyWorkspaceTitle: string;
  emptyWorkspaceDesc: string;
  guiOverviewTitle: string;
  guiOverviewDesc: string;
  guiTargetLabel: string;
  guiModDirLabel: string;
  guiPathsTitle: string;
  openInCode: string;
  consoleTitle: string;
  clearLogs: string;
  jdkChecking: string;
  jdkReady: string;
  jdkMissing: string;
  recheckJdk: string;
  modalTitle: string;
  modNameLabel: string;
  modNamePlaceholder: string;
  modIdLabel: string;
  modIdPlaceholder: string;
  packageLabel: string;
  packagePlaceholder: string;
  dirLabel: string;
  dirPlaceholder: string;
  browse: string;
  targetLabel: string;
  cancel: string;
  create: string;
  creating: string;
  themeDark: string;
  themeLight: string;
}

const ja: Translations = {
  appName: 'NoirCraft',
  noProject: 'プロジェクト未選択',
  newProject: '新規プロジェクト',
  modeGui: 'GUI',
  modeCode: 'Code',
  runClient: 'Run Client',
  running: '実行中...',
  buildMod: 'Build',
  filesTitle: 'ファイル',
  refresh: '更新',
  noFilesPrompt: '「新規プロジェクト」から Mod を作成してください。',
  save: '保存',
  saved: '保存済み',
  selectFilePrompt: '左のツリーからファイルを選択して編集します。',
  emptyWorkspaceTitle: 'NoirCraft ワークスペース',
  emptyWorkspaceDesc: '新規 Forge 1.20.1 Mod プロジェクトを作成して編集を開始しましょう。',
  guiOverviewTitle: 'プロジェクト構成（GUI モード）',
  guiOverviewDesc: 'Phase 1 ではプロジェクト構造の確認とコード編集へのクイック移動に対応しています。',
  guiTargetLabel: 'ターゲット拡張',
  guiModDirLabel: 'プロジェクトパス',
  guiPathsTitle: '登録済みパス規約',
  openInCode: 'Code で開く',
  consoleTitle: 'コンソール',
  clearLogs: 'クリア',
  jdkChecking: 'JDK 17 確認中...',
  jdkReady: 'JDK 17',
  jdkMissing: 'JDK 17 未検出',
  recheckJdk: '再検出',
  modalTitle: '新規 Mod プロジェクト',
  modNameLabel: 'Mod 名',
  modNamePlaceholder: '例: Noir Example Mod',
  modIdLabel: 'Mod ID',
  modIdPlaceholder: '例: noir_example',
  packageLabel: 'パッケージ名',
  packagePlaceholder: '例: com.example.noir_example',
  dirLabel: '保存先ディレクトリ',
  dirPlaceholder: '/path/to/my-mod',
  browse: '参照...',
  targetLabel: 'ターゲット',
  cancel: 'キャンセル',
  create: '作成',
  creating: '作成中...',
  themeDark: 'Dark',
  themeLight: 'Light',
};

const en: Translations = {
  appName: 'NoirCraft',
  noProject: 'No Project',
  newProject: 'New Project',
  modeGui: 'GUI',
  modeCode: 'Code',
  runClient: 'Run Client',
  running: 'Running...',
  buildMod: 'Build',
  filesTitle: 'Files',
  refresh: 'Refresh',
  noFilesPrompt: 'Create a mod from "New Project".',
  save: 'Save',
  saved: 'Saved',
  selectFilePrompt: 'Select a file from the tree to edit.',
  emptyWorkspaceTitle: 'NoirCraft Workspace',
  emptyWorkspaceDesc: 'Create a new Forge 1.20.1 mod project to get started.',
  guiOverviewTitle: 'Project Overview (GUI Mode)',
  guiOverviewDesc: 'Phase 1 provides project metadata inspection and quick navigation to Code mode.',
  guiTargetLabel: 'Target Extension',
  guiModDirLabel: 'Project Directory',
  guiPathsTitle: 'Extension Path Conventions',
  openInCode: 'Open in Code',
  consoleTitle: 'Console',
  clearLogs: 'Clear',
  jdkChecking: 'Checking JDK 17...',
  jdkReady: 'JDK 17',
  jdkMissing: 'JDK 17 Missing',
  recheckJdk: 'Recheck',
  modalTitle: 'New Mod Project',
  modNameLabel: 'Mod Name',
  modNamePlaceholder: 'e.g. Noir Example Mod',
  modIdLabel: 'Mod ID',
  modIdPlaceholder: 'e.g. noir_example',
  packageLabel: 'Package Name',
  packagePlaceholder: 'e.g. com.example.noir_example',
  dirLabel: 'Project Directory',
  dirPlaceholder: '/path/to/my-mod',
  browse: 'Browse...',
  targetLabel: 'Target',
  cancel: 'Cancel',
  create: 'Create',
  creating: 'Creating...',
  themeDark: 'Dark',
  themeLight: 'Light',
};

export const translations: Record<Locale, Translations> = { ja, en };
