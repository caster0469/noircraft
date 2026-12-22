export type Locale = 'ja' | 'en';

export interface Translations {
  appName: string;
  noProject: string;
  newProject: string;
  modeGui: string;
  modeCode: string;
  runClient: string;
  running: string;
  stopRun: string;
  statusPreparing: string;
  statusRunning: string;
  statusError: string;
  jdkMissingGuidance: string;
  gradleStopped: string;
  buildMod: string;
  filesTitle: string;
  refresh: string;
  noFilesPrompt: string;
  save: string;
  saved: string;
  selectFilePrompt: string;
  emptyWorkspaceTitle: string;
  emptyWorkspaceDesc: string;
  guiDashboardTitle: string;
  guiDashboardDesc: string;
  guiModNameLabel: string;
  guiModIdLabel: string;
  guiVersionLabel: string;
  guiTargetLabel: string;
  guiTemplateLabel: string;
  guiModDirLabel: string;
  guiTestRunClient: string;
  openInCode: string;
  guiEntriesTitle: string;
  guiEntryMilestoneBadge: string;
  guiItemsTitle: string;
  guiItemsDesc: string;
  guiBlocksTitle: string;
  guiBlocksDesc: string;
  guiRecipesTitle: string;
  guiRecipesDesc: string;
  consoleTitle: string;
  clearLogs: string;
  jdkChecking: string;
  jdkReady: string;
  jdkMissing: string;
  recheckJdk: string;
  installJdk: string;
  jdkInstallingDownloading: string;
  jdkInstallingExtracting: string;
  jdkInstallMissingPrompt: string;
  dismiss: string;
  modalTitle: string;
  tabBeginner: string;
  tabPro: string;
  templateLabel: string;
  templateBlankTitle: string;
  templateBlankDesc: string;
  templateStarterItemTitle: string;
  templateStarterItemDesc: string;
  beginnerAutoSummary: string;
  modNameLabel: string;
  modNamePlaceholder: string;
  modIdLabel: string;
  modIdPlaceholder: string;
  packageLabel: string;
  packagePlaceholder: string;
  versionLabel: string;
  versionPlaceholder: string;
  dirLabel: string;
  dirPlaceholder: string;
  browse: string;
  targetLabel: string;
  initGitLabel: string;
  openInCodeModeLabel: string;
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
  stopRun: '停止',
  statusPreparing: '準備中...',
  statusRunning: '起動中...',
  statusError: 'エラー',
  jdkMissingGuidance:
    'JDK 17 が検出されていません。Forge 1.20.1 を起動するには JDK 17 をインストールしてから、コンソールの「再検出」を押してください。',
  gradleStopped: '実行を停止しました。',
  buildMod: 'Build',
  filesTitle: 'ファイル',
  refresh: '更新',
  noFilesPrompt: '「新規プロジェクト」から Mod を作成してください。',
  save: '保存',
  saved: '保存済み',
  selectFilePrompt: '左のツリーからファイルを選択して編集します。',
  emptyWorkspaceTitle: 'NoirCraft ワークスペース',
  emptyWorkspaceDesc: '新規 Forge 1.20.1 Mod プロジェクトを作成して編集を開始しましょう。',
  guiDashboardTitle: 'Mod ダッシュボード',
  guiDashboardDesc: 'プロジェクトの概要確認、テスト起動、コード編集への移動が行えます。',
  guiModNameLabel: 'Mod 名',
  guiModIdLabel: 'Mod ID',
  guiVersionLabel: 'バージョン',
  guiTargetLabel: 'ターゲット',
  guiTemplateLabel: 'テンプレート',
  guiModDirLabel: 'プロジェクトパス',
  guiTestRunClient: 'テスト起動 (Run Client)',
  openInCode: 'コードで開く',
  guiEntriesTitle: 'Mod コンテンツ',
  guiEntryMilestoneBadge: 'Milestone 1',
  guiItemsTitle: 'Items',
  guiItemsDesc: 'アイテムの登録・テクスチャ・言語設定を GUI で作成',
  guiBlocksTitle: 'Blocks',
  guiBlocksDesc: 'ブロック特性・モデル・ドロップ設定を GUI で作成',
  guiRecipesTitle: 'Recipes',
  guiRecipesDesc: 'クラフト・かまどレシピをビジュアル編集',
  consoleTitle: 'コンソール',
  clearLogs: 'クリア',
  jdkChecking: 'JDK 17 確認中...',
  jdkReady: 'JDK 17',
  jdkMissing: 'JDK 17 未検出',
  recheckJdk: '再検出',
  installJdk: 'JDK 17を自動インストール',
  jdkInstallingDownloading: 'ダウンロード中',
  jdkInstallingExtracting: '展開中...',
  jdkInstallMissingPrompt: 'JDK 17 が見つかりません。Run Client を実行するには JDK 17 をインストールしてください。',
  dismiss: '閉じる',
  modalTitle: '新規 Mod プロジェクト',
  tabBeginner: 'Beginner',
  tabPro: 'Pro',
  templateLabel: 'テンプレート',
  templateBlankTitle: 'Blank',
  templateBlankDesc: '最小構成の空 Forge 1.20.1 プロジェクト',
  templateStarterItemTitle: 'Starter Item',
  templateStarterItemDesc: 'サンプルアイテム + 日英言語 JSON + モデル + 16x16 テクスチャ付き',
  beginnerAutoSummary: '自動設定',
  modNameLabel: 'Mod 名',
  modNamePlaceholder: '例: Noir Example Mod',
  modIdLabel: 'Mod ID',
  modIdPlaceholder: '例: noir_example',
  packageLabel: 'パッケージ名',
  packagePlaceholder: '例: com.example.noir_example',
  versionLabel: 'バージョン',
  versionPlaceholder: '1.0.0',
  dirLabel: '保存先ディレクトリ',
  dirPlaceholder: 'NoirCraftProjects/my_mod',
  browse: '参照...',
  targetLabel: 'ターゲット',
  initGitLabel: 'git init を実行（.gitignore を生成）',
  openInCodeModeLabel: '作成後に Code モードで開く',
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
  stopRun: 'Stop',
  statusPreparing: 'Preparing...',
  statusRunning: 'Launching...',
  statusError: 'Error',
  jdkMissingGuidance:
    'JDK 17 was not detected. Please install JDK 17 to run Forge 1.20.1, then click "Recheck" in the Console.',
  gradleStopped: 'Execution stopped.',
  buildMod: 'Build',
  filesTitle: 'Files',
  refresh: 'Refresh',
  noFilesPrompt: 'Create a mod from "New Project".',
  save: 'Save',
  saved: 'Saved',
  selectFilePrompt: 'Select a file from the tree to edit.',
  emptyWorkspaceTitle: 'NoirCraft Workspace',
  emptyWorkspaceDesc: 'Create a new Forge 1.20.1 mod project to get started.',
  guiDashboardTitle: 'Mod Dashboard',
  guiDashboardDesc: 'Inspect your mod summary, launch a test client, or jump into Code mode.',
  guiModNameLabel: 'Mod Name',
  guiModIdLabel: 'Mod ID',
  guiVersionLabel: 'Version',
  guiTargetLabel: 'Target',
  guiTemplateLabel: 'Template',
  guiModDirLabel: 'Project Directory',
  guiTestRunClient: 'Run Client (Test)',
  openInCode: 'Open in Code',
  guiEntriesTitle: 'Mod Content',
  guiEntryMilestoneBadge: 'Milestone 1',
  guiItemsTitle: 'Items',
  guiItemsDesc: 'Register items, textures, and localization visually',
  guiBlocksTitle: 'Blocks',
  guiBlocksDesc: 'Configure block properties, models, and loot',
  guiRecipesTitle: 'Recipes',
  guiRecipesDesc: 'Edit crafting and smelting recipes visually',
  consoleTitle: 'Console',
  clearLogs: 'Clear',
  jdkChecking: 'Checking JDK 17...',
  jdkReady: 'JDK 17',
  jdkMissing: 'JDK 17 Missing',
  recheckJdk: 'Recheck',
  installJdk: 'Auto-install JDK 17',
  jdkInstallingDownloading: 'Downloading',
  jdkInstallingExtracting: 'Extracting...',
  jdkInstallMissingPrompt: 'JDK 17 is missing. Install JDK 17 to launch Run Client.',
  dismiss: 'Dismiss',
  modalTitle: 'New Mod Project',
  tabBeginner: 'Beginner',
  tabPro: 'Pro',
  templateLabel: 'Template',
  templateBlankTitle: 'Blank',
  templateBlankDesc: 'Minimal empty Forge 1.20.1 project',
  templateStarterItemTitle: 'Starter Item',
  templateStarterItemDesc: 'Includes 1.20.1 item, ja_jp/en_us lang, model JSON & 16x16 PNG',
  beginnerAutoSummary: 'Auto-generated',
  modNameLabel: 'Mod Name',
  modNamePlaceholder: 'e.g. Noir Example Mod',
  modIdLabel: 'Mod ID',
  modIdPlaceholder: 'e.g. noir_example',
  packageLabel: 'Package Name',
  packagePlaceholder: 'e.g. com.example.noir_example',
  versionLabel: 'Version',
  versionPlaceholder: '1.0.0',
  dirLabel: 'Project Directory',
  dirPlaceholder: 'NoirCraftProjects/my_mod',
  browse: 'Browse...',
  targetLabel: 'Target',
  initGitLabel: 'Initialize Git repository (+ .gitignore)',
  openInCodeModeLabel: 'Open in Code mode',
  cancel: 'Cancel',
  create: 'Create',
  creating: 'Creating...',
  themeDark: 'Dark',
  themeLight: 'Light',
};

export const translations: Record<Locale, Translations> = { ja, en };
