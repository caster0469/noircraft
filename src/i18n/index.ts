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
  // M1-1 Workshop
  guiEntryActiveBadge: string;
  guiEntryM12Badge: string;
  guiItemCount: string;
  guiBlockCount: string;
  workshopItemsHeading: string;
  workshopBlocksHeading: string;
  workshopBackToDashboard: string;
  workshopNewItem: string;
  workshopNewBlock: string;
  workshopNoItems: string;
  workshopNoBlocks: string;
  workshopEdit: string;
  workshopDelete: string;
  workshopConfirmDelete: string;
  workshopCustomBadge: string;
  workshopRefresh: string;
  workshopLoading: string;
  workshopSavedHint: string;
  editorNewItemTitle: string;
  editorEditItemTitle: string;
  editorNewBlockTitle: string;
  editorEditBlockTitle: string;
  fieldDisplayNameJa: string;
  fieldDisplayNameEn: string;
  fieldRegistryId: string;
  fieldRegistryIdHint: string;
  fieldTexture: string;
  textureDropHint: string;
  texturePickButton: string;
  textureResetPlaceholder: string;
  texturePlaceholderNotice: string;
  textureSelectedNotice: string;
  textureInvalidPng: string;
  fieldCreativeTab: string;
  fieldMaxStackSize: string;
  fieldItemKind: string;
  itemKindStandard: string;
  itemKindFood: string;
  itemKindTool: string;
  fieldFoodNutrition: string;
  fieldFoodSaturation: string;
  fieldFoodAlwaysEat: string;
  fieldToolType: string;
  fieldToolTier: string;
  fieldToolDamage: string;
  fieldToolSpeed: string;
  fieldToolDurability: string;
  fieldToolDurabilityHint: string;
  fieldBlockStrength: string;
  fieldBlockResistance: string;
  fieldBlockResistanceHint: string;
  fieldRequiresTool: string;
  saving: string;
  saveElement: string;
  // IDE Shell
  menuFile: string;
  menuView: string;
  menuRun: string;
  menuToggleSidebar: string;
  menuTogglePanel: string;
  menuTheme: string;
  menuLocale: string;
  activityExplorer: string;
  activityElements: string;
  activityRun: string;
  activitySettings: string;
  runManagerTitle: string;
  runManagerEnvironment: string;
  runManagerStatus: string;
  runStatusIdle: string;
  settingsTitle: string;
  settingsThemeLabel: string;
  settingsLocaleLabel: string;
  settingsJdkPathLabel: string;
  settingsNotDetected: string;
  problemsTitle: string;
  problemsEmpty: string;
  panelToggle: string;
  guiOverviewHeading: string;
  elementsSidebarEmpty: string;
  // 3-pane GUI workspace
  guiUiScreensTitle: string;
  guiEntryM2Badge: string;
  openJava: string;
  openJson: string;
  inspectorTitle: string;
  inspectorEmpty: string;
  inspectorCustomNotice: string;
  viewportPreview2d: string;
  viewportPreview3d: string;
  viewportReadyHint: string;
  viewportEmptyTitle: string;
  viewportEmptyHint: string;
  viewportNoTexture: string;
  viewportResetCamera: string;
  viewportGrid: string;
  viewportAutoRotate: string;
  viewportOrbitHint: string;
  viewportTextureLabel: string;
  projectInfoTitle: string;
  sectionPlannedNote: string;
  saveShort: string;
  modElementsEmptySection: string;
  // M1-2 Recipe Studio
  recipeNewTitle: string;
  recipeEditTitle: string;
  recipeInspectorTitle: string;
  recipeNewButton: string;
  recipeShaped: string;
  recipeShapeless: string;
  recipeIdLabel: string;
  recipeIdPlaceholder: string;
  recipeOutputCountLabel: string;
  recipeCategoryLabel: string;
  recipeGroupLabel: string;
  recipeGroupPlaceholder: string;
  recipeOpenJson: string;
  recipeJsonPreview: string;
  recipeSavedHint: string;
  recipeConfirmDelete: string;
  recipeUnmanagedNotice: string;
  recipePaletteTitle: string;
  recipePaletteMod: string;
  recipePaletteVanilla: string;
  recipePaletteSearchPlaceholder: string;
  recipePaletteEmpty: string;
  recipeCustomIdPlaceholder: string;
  recipeCustomIdUse: string;
  recipeCustomIdInvalid: string;
  recipeActiveBrush: string;
  recipeGridHint: string;
  recipeResultLabel: string;
  recipeClearGrid: string;
  recipeIdRequired: string;
  recipeResultRequired: string;
  recipeIngredientsRequired: string;
  recipeShapedBadge: string;
  recipeShapelessBadge: string;
  // M2-1 Visual UI Builder
  screenNewTitle: string;
  screenNewButton: string;
  screenInspectorTitle: string;
  screenSettingsTitle: string;
  screenWidgetSectionTitle: string;
  screenWidgetsListTitle: string;
  screenNoWidgetSelected: string;
  screenIdLabel: string;
  screenIdPlaceholder: string;
  screenIdRequired: string;
  screenTitleLabel: string;
  screenTitlePlaceholder: string;
  screenWidthLabel: string;
  screenHeightLabel: string;
  screenWidgetIdLabel: string;
  screenWidgetTypeLabel: string;
  screenSlotIndexLabel: string;
  screenLabelTextLabel: string;
  screenEventHookLabel: string;
  screenEventHookPlaceholder: string;
  screenDeleteWidget: string;
  screenSavedHint: string;
  screenConfirmDelete: string;
  screenUnmanagedNotice: string;
  screenCanvasHint: string;
  screenSnapGrid: string;
  screenTextureReady: string;
  screenAddSlot: string;
  screenAddButton: string;
  screenAddLabel: string;
  screenAddProgress: string;
  screenAddPlayerInv: string;
  screenDeleteScreen: string;
  screenSaveScreen: string;
  // M2-2 Split GUI + Code View
  screenModeSplit: string;
  screenViewModeLabel: string;
  screenJavaEmptyNew: string;
  screenJavaMissing: string;
  screenJavaMarkersHint: string;
  screenJavaSavedHint: string;
  screenJavaTabScreen: string;
  screenJavaTabMenu: string;
  // M2.5-2 Ranged Weapon & Projectile Studio
  guiProjectilesTitle: string;
  projectileNewButton: string;
  projectileNewTitle: string;
  projectileInspectorTitle: string;
  projectileViewportTitle: string;
  projectileOverlayToggle: string;
  projectileLegendMuzzle: string;
  projectileLegendCone: string;
  projectileLegendArc: string;
  projectileModeLabel: string;
  projectileModeThrowable: string;
  projectileModeRanged: string;
  projectileIdLabel: string;
  projectileIdPlaceholder: string;
  projectileIdRequired: string;
  projectileNameJaPlaceholder: string;
  projectileNameEnPlaceholder: string;
  projectileHoldPoseLabel: string;
  projectileModelSourceLabel: string;
  projectileMuzzleOffsetLabel: string;
  projectileBallisticsSection: string;
  projectileDamageLabel: string;
  projectileMaxRangeLabel: string;
  projectileVelocityLabel: string;
  projectileSpreadLabel: string;
  projectileCooldownLabel: string;
  projectilePelletLabel: string;
  projectileExplosionLabel: string;
  projectileGravityLabel: string;
  projectileConsumeOnUseLabel: string;
  projectileAmmoLabel: string;
  projectileAmmoInfinite: string;
  projectileOpenEntityJava: string;
  projectileOpenWeaponJava: string;
  projectileSavedHint: string;
  projectileConfirmDelete: string;
  projectileUnmanagedNotice: string;
  // M2.5-1 3D Asset Import & Hold-Pose Preview
  modelFormatLabel: string;
  modelFormat2dPng: string;
  modelFormatCubeAll: string;
  modelFormatCubeFaces: string;
  modelFormatBlockbenchJson: string;
  modelFormatBlenderObj: string;
  modelPickJson: string;
  modelPickObj: string;
  modelPickMtl: string;
  modelPickTextures: string;
  modelFileUnselected: string;
  modelExtraTexturesCount: string;
  modelCubeFacesHint: string;
  modelBlockbenchHint: string;
  modelBlenderObjHint: string;
  holdPoseLabel: string;
  holdPoseOneHand: string;
  holdPoseTwoHand: string;
  displayTransformTitle: string;
  displayPresetRifle: string;
  displayPresetSword: string;
  displayPresetStandard: string;
  displayRotation: string;
  displayTranslation: string;
  displayScale: string;
  poseBarFree: string;
  poseBarFirstPerson: string;
  poseBarThirdPerson: string;
  poseBarGui: string;
  poseBarGround: string;
  posePipLabel: string;
  poseGuiSlotLabel: string;
  // M3-1 Git & GitHub PR
  activityGit: string;
  gitTitle: string;
  gitTabChanges: string;
  gitTabPullRequests: string;
  gitNoWorkspace: string;
  gitNotInstalled: string;
  gitNotARepository: string;
  gitInitRepo: string;
  gitBranch: string;
  gitNewBranch: string;
  gitBranchPlaceholder: string;
  gitCreateBranch: string;
  gitCommitPlaceholder: string;
  gitCommit: string;
  gitPull: string;
  gitPush: string;
  gitStaged: string;
  gitUnstaged: string;
  gitStageAll: string;
  gitUnstageAll: string;
  gitStageFile: string;
  gitUnstageFile: string;
  gitNoChanges: string;
  gitCloseDiff: string;
  gitDiffLoading: string;
  gitDiffBinary: string;
  gitDiffEmpty: string;
  gitDiffBefore: string;
  gitDiffAfter: string;
  gitDiffStagedBadge: string;
  gitDiffUnstagedBadge: string;
  gitPrLoading: string;
  gitPrNotAuthenticated: string;
  gitPrNotGitHubRemote: string;
  gitPrFilterOpen: string;
  gitPrFilterMerged: string;
  gitPrEmpty: string;
  gitPrCreate: string;
  gitPrCreating: string;
  gitPrTitlePlaceholder: string;
  gitPrBodyPlaceholder: string;
  gitPrBaseBranch: string;
  gitPrDraft: string;
  gitPrOnBaseBranch: string;
  gitPrDetachedHead: string;
  gitPrNewBranchPlaceholder: string;
  gitPrCreateAndSwitchBranch: string;
  gitPrCreated: string;
  gitPrViewDiff: string;
  gitPrOpenExternal: string;
  gitPrFilesChanged: string;
  gitPrNoPatch: string;
  gitPrStatusOpen: string;
  gitPrStatusMerged: string;
  gitPrAuthSourceGh: string;
  gitPrAuthSourceEnv: string;
  // M3-2 File Watcher & Log Jump
  externalChangeBanner: string;
  externalChangeReload: string;
  externalChangeFileMissing: string;
  problemCategoryJavaCompile: string;
  problemCategoryJsonSyntax: string;
  problemCategoryCrash: string;
  problemCategoryJdk: string;
  problemCategoryGeneral: string;
  jumpToLocationHint: string;
  jumpFileNotFound: string;
  // M3-3 GitHub OAuth, Repo Clone & Publish
  gitPrAuthSourceOauth: string;
  githubLogin: string;
  githubLogout: string;
  githubAccountTitle: string;
  githubAccountDesc: string;
  githubChecking: string;
  githubConnected: string;
  githubSignedInAs: string;
  githubUserCode: string;
  githubCopyCode: string;
  githubCopied: string;
  githubOpenBrowser: string;
  githubWaiting: string;
  githubExpired: string;
  githubDenied: string;
  githubClipboardError: string;
  githubTabOpenRepo: string;
  githubOpenRepoTitle: string;
  githubOpenRepoAction: string;
  githubRepoSearchPlaceholder: string;
  githubRepoLoading: string;
  githubRepoEmpty: string;
  githubRepoNoMatch: string;
  githubRepoPublic: string;
  githubRepoPrivate: string;
  githubRepoCloneAndOpen: string;
  githubRepoOpenExisting: string;
  githubRepoAlreadyCloned: string;
  githubRepoCloning: string;
  githubRepoNotAuthenticated: string;
  githubRepoDestLabel: string;
  githubRepoDestDefault: string;
  githubRepoDestReset: string;
  githubPublishAction: string;
  githubPublishTitle: string;
  githubPublishDesc: string;
  githubPublishNameLabel: string;
  githubPublishNamePlaceholder: string;
  githubPublishDescLabel: string;
  githubPublishDescPlaceholder: string;
  githubPublishVisibilityLabel: string;
  githubPublishSubmit: string;
  githubPublishing: string;
  githubPublishSuccess: string;
  githubPublishNoCommitHint: string;
  // M4-1 Extension Manager
  activityExtensions: string;
  extTitle: string;
  extSearchPlaceholder: string;
  extInstallCustomBtn: string;
  extSectionInstalled: string;
  extSectionRegistry: string;
  extFilterAll: string;
  extFilterInstalled: string;
  extFilterRegistry: string;
  extTierOfficial: string;
  extTierVerified: string;
  extTierCommunity: string;
  extBundledBadge: string;
  extInstalledBadge: string;
  extInstallBtn: string;
  extInstallingBtn: string;
  extUninstallBtn: string;
  extUninstallingBtn: string;
  extComingSoon: string;
  extEmptyInstalled: string;
  extEmptyRegistry: string;
  extRegistryLoading: string;
  extRegistryRemote: string;
  extRegistryBundled: string;
  extRegistryFallbackHint: string;
  extDetailsTitle: string;
  extDetailsEmpty: string;
  extDetailsJdkLabel: string;
  extDetailsMcLabel: string;
  extDetailsLoaderLabel: string;
  extDetailsVersionLabel: string;
  extDetailsAuthorLabel: string;
  extDetailsTierLabel: string;
  extDetailsSourceLabel: string;
  extDetailsSourceBundled: string;
  extDetailsSourceUser: string;
  extDetailsSourceRegistry: string;
  extDetailsPathsLabel: string;
  extDetailsDescriptionLabel: string;
  extDetailsRepoLabel: string;
  extOpenGitHub: string;
  extModalTitle: string;
  extModalTabUrl: string;
  extModalTabZip: string;
  extModalUrlLabel: string;
  extModalUrlPlaceholder: string;
  extModalUrlHint: string;
  extModalZipLabel: string;
  extModalZipPick: string;
  extModalZipUnselected: string;
  extModalZipHint: string;
  extModalCommunityNote: string;
  extModalSubmit: string;
  extModalInstalling: string;
  extInstallSuccess: string;
  extUninstallSuccess: string;
  extConfirmUninstall: string;
  // In-app updater (matched to Noir Editor)
  updatesTitle: string;
  updatesCurrentVersion: string;
  updatesCheck: string;
  updatesChecking: string;
  updatesAvailable: string;
  updatesUpToDate: string;
  updatesDownloadAndRestart: string;
  updatesDownloading: string;
  updatesDownloadingUnknown: string;
  updatesInstalling: string;
  updatesDownloadLatest: string;
  updatesLinuxDebNote: string;
  updatesBadge: string;
  updatesBadgeTitle: string;
  updatesPromptTitle: string;
  updatesPromptUpdateNow: string;
  updatesPromptOpenDownloadPage: string;
  updatesPromptLater: string;
  updatesErrorNotPublished: string;
  updatesErrorNetwork: string;
  updatesErrorSignature: string;
  updatesErrorGeneric: string;
  updatesErrorUnknown: string;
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
  guiItemsTitle: 'アイテム',
  guiItemsDesc: 'アイテムの登録・テクスチャ・言語設定を GUI で作成',
  guiBlocksTitle: 'ブロック',
  guiBlocksDesc: 'ブロック特性・モデル・ステートを GUI で作成',
  guiRecipesTitle: 'レシピ',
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
  guiEntryActiveBadge: '利用可能',
  guiEntryM12Badge: 'M1-2 予定',
  guiItemCount: '件',
  guiBlockCount: '件',
  workshopItemsHeading: '登録済みアイテム',
  workshopBlocksHeading: '登録済みブロック',
  workshopBackToDashboard: '戻る',
  workshopNewItem: 'アイテムを追加',
  workshopNewBlock: 'ブロックを追加',
  workshopNoItems: 'アイテムがまだありません。「アイテムを追加」から作成できます。',
  workshopNoBlocks: 'ブロックがまだありません。「ブロックを追加」から作成できます。',
  workshopEdit: '編集',
  workshopDelete: '削除',
  workshopConfirmDelete: '「{name}」({id}) を削除しますか？関連するモデル・言語・テクスチャも削除されます。',
  workshopCustomBadge: '手書き',
  workshopRefresh: '再読込',
  workshopLoading: '読み込み中...',
  workshopSavedHint: '標準の Java / JSON / PNG ファイルを即時更新しました。Run Client でそのまま反映されます。',
  editorNewItemTitle: '新規アイテム作成',
  editorEditItemTitle: 'アイテム編集',
  editorNewBlockTitle: '新規ブロック作成',
  editorEditBlockTitle: 'ブロック編集',
  fieldDisplayNameJa: '表示名 (日本語)',
  fieldDisplayNameEn: '表示名 (英語)',
  fieldRegistryId: 'レジストリ ID',
  fieldRegistryIdHint: '半角英小文字・数字・アンダースコア（例: ruby_gem）',
  fieldTexture: 'テクスチャ PNG (16x16 推奨)',
  textureDropHint: 'PNG ファイルをここにドロップ、またはボタンから選択',
  texturePickButton: 'PNG を選択...',
  textureResetPlaceholder: '選択を解除',
  texturePlaceholderNotice: '未選択の場合は 16x16 プレースホルダー PNG を自動生成します。',
  textureSelectedNotice: '選択中:',
  textureInvalidPng: 'PNG 画像ファイル (.png) のみ指定できます。',
  fieldCreativeTab: 'クリエイティブタブ',
  fieldMaxStackSize: '最大スタック数 (1–64)',
  fieldItemKind: 'アイテム種別',
  itemKindStandard: '通常',
  itemKindFood: '食料 (Food)',
  itemKindTool: 'ツール (Tool)',
  fieldFoodNutrition: '満腹度回復 (Nutrition)',
  fieldFoodSaturation: '隠し満腹度係数 (Saturation)',
  fieldFoodAlwaysEat: '満腹時でも食べられる (alwaysEat)',
  fieldToolType: 'ツール種類',
  fieldToolTier: '素材ティア (Tier)',
  fieldToolDamage: '攻撃力補正 (Damage)',
  fieldToolSpeed: '攻撃速度補正 (Speed)',
  fieldToolDurability: '耐久値（任意）',
  fieldToolDurabilityHint: '空欄でティア既定値',
  fieldBlockStrength: '硬さ / 強度 (Hardness / Strength)',
  fieldBlockResistance: '爆破耐性 (Resistance・任意)',
  fieldBlockResistanceHint: '空欄で硬さと同じ',
  fieldRequiresTool: '適正ツールが必要 (requiresCorrectToolForDrops)',
  saving: '保存中...',
  saveElement: '保存して生成',
  menuFile: 'ファイル',
  menuView: '表示',
  menuRun: '実行',
  menuToggleSidebar: 'サイドバーを表示/非表示',
  menuTogglePanel: '下部パネルを表示/非表示',
  menuTheme: 'テーマ切替',
  menuLocale: '言語切替',
  activityExplorer: 'エクスプローラー',
  activityElements: 'Mod 要素',
  activityRun: '実行マネージャー',
  activitySettings: '設定',
  runManagerTitle: '実行マネージャー',
  runManagerEnvironment: '実行環境',
  runManagerStatus: 'ステータス',
  runStatusIdle: '待機中',
  settingsTitle: '設定',
  settingsThemeLabel: 'テーマ',
  settingsLocaleLabel: '表示言語',
  settingsJdkPathLabel: 'JDK パス',
  settingsNotDetected: '未検出',
  problemsTitle: '問題',
  problemsEmpty: '問題は検出されていません。',
  panelToggle: 'パネル切替',
  guiOverviewHeading: 'Mod 概要',
  elementsSidebarEmpty: 'プロジェクトを作成すると要素が表示されます。',
  guiUiScreensTitle: 'UI 画面',
  guiEntryM2Badge: 'M2',
  openJava: 'Open Java',
  openJson: 'Open JSON',
  inspectorTitle: 'プロパティ',
  inspectorEmpty: '左の Mod 要素から選択するか、+ から新規作成してください。',
  inspectorCustomNotice: '手書きコードの要素のため、GUI フォームでは編集できません。',
  viewportPreview2d: '2D',
  viewportPreview3d: '3D',
  viewportReadyHint: '16×16 フルカラープレビュー · ドラッグで回転 / スクロールで拡大縮小',
  viewportEmptyTitle: '要素が選択されていません',
  viewportEmptyHint: '左の Mod 要素から選択するか、+ ボタンで追加してください。',
  viewportNoTexture: 'テクスチャ未設定',
  viewportResetCamera: 'Reset Camera',
  viewportGrid: 'Grid',
  viewportAutoRotate: 'Auto-Rotate',
  viewportOrbitHint: 'ドラッグ: 回転 · スクロール: 拡大縮小',
  viewportTextureLabel: '16×16 テクスチャ',
  projectInfoTitle: 'プロジェクト情報',
  sectionPlannedNote: '今後のマイルストーンで追加予定',
  saveShort: '保存',
  modElementsEmptySection: '要素なし',
  recipeNewTitle: '新規レシピ作成',
  recipeEditTitle: 'レシピ編集',
  recipeInspectorTitle: 'Recipe Inspector',
  recipeNewButton: 'レシピを追加',
  recipeShaped: 'Shaped (定形)',
  recipeShapeless: 'Shapeless (不定形)',
  recipeIdLabel: 'レシピ ID',
  recipeIdPlaceholder: '例: ruby_pickaxe',
  recipeOutputCountLabel: '完成数 (1–64)',
  recipeCategoryLabel: 'カテゴリ',
  recipeGroupLabel: 'グループ（任意）',
  recipeGroupPlaceholder: '例: ruby_tools',
  recipeOpenJson: 'JSONで開く',
  recipeJsonPreview: 'JSON プレビュー',
  recipeSavedHint: 'data/<modid>/recipes/<id>.json を更新しました。Run Client でそのまま反映されます。',
  recipeConfirmDelete: 'レシピ「{id}」を削除しますか？JSON ファイルも削除されます。',
  recipeUnmanagedNotice: '手書き・未対応形式のレシピ JSON のため、GUI 編集は無効です。',
  recipePaletteTitle: '素材パレット',
  recipePaletteMod: '自作MOD',
  recipePaletteVanilla: 'バニラ',
  recipePaletteSearchPlaceholder: '名前または ID で検索...',
  recipePaletteEmpty: '一致する素材がありません。',
  recipeCustomIdPlaceholder: 'カスタム ID（例: minecraft:iron_bars / #minecraft:planks）',
  recipeCustomIdUse: '選択',
  recipeCustomIdInvalid: '正しいリソース ID を入力してください（例: namespace:item_id）。',
  recipeActiveBrush: '選択中',
  recipeGridHint: 'パレット項目を選択してスロットをクリック、またはドラッグ＆ドロップ。右クリックでクリア。',
  recipeResultLabel: '完成品',
  recipeClearGrid: 'グリッドをクリア',
  recipeIdRequired: 'レシピ ID を入力してください。',
  recipeResultRequired: '完成品スロットにアイテムを設定してください。',
  recipeIngredientsRequired: '3×3 グリッドに素材を1つ以上配置してください。',
  recipeShapedBadge: '定形',
  recipeShapelessBadge: '不定形',
  screenNewTitle: '新規 UI 画面',
  screenNewButton: 'UI 画面を追加',
  screenInspectorTitle: 'Widget Inspector',
  screenSettingsTitle: '画面設定',
  screenWidgetSectionTitle: '選択ウィジェット',
  screenWidgetsListTitle: '配置済みウィジェット',
  screenNoWidgetSelected: 'キャンバス上のウィジェットをクリックして編集します。',
  screenIdLabel: 'Screen ID',
  screenIdPlaceholder: '例: crusher_gui',
  screenIdRequired: 'Screen ID を入力してください。',
  screenTitleLabel: 'タイトル',
  screenTitlePlaceholder: '例: Crusher',
  screenWidthLabel: '幅 (W)',
  screenHeightLabel: '高さ (H)',
  screenWidgetIdLabel: 'Widget ID',
  screenWidgetTypeLabel: '種別',
  screenSlotIndexLabel: 'Slot Index',
  screenLabelTextLabel: 'テキスト',
  screenEventHookLabel: 'Event Hook',
  screenEventHookPlaceholder: '例: onCraftPressed',
  screenDeleteWidget: 'ウィジェットを削除',
  screenSavedHint: 'レイアウト JSON、256×256 PNG、Forge 1.20.1 Menu/Screen Java を更新しました。',
  screenConfirmDelete: 'UI 画面「{id}」を削除しますか？JSON・PNG・生成された Menu/Screen Java と登録も削除されます。',
  screenUnmanagedNotice: '手書き・未対応形式のレイアウト JSON のため、GUI 編集は無効です。',
  screenCanvasHint: 'ドラッグ: 1pxスナップ移動 · 矢印キー: 1px微調整 · Delete: 削除',
  screenSnapGrid: 'Snap Grid',
  screenTextureReady: '256×256 PNG',
  screenAddSlot: '+ Slot',
  screenAddButton: '+ Button',
  screenAddLabel: '+ Label',
  screenAddProgress: '+ Progress',
  screenAddPlayerInv: '+ Player Inv (9x3+9)',
  screenDeleteScreen: '削除',
  screenSaveScreen: '保存',
  screenModeSplit: 'Split',
  screenViewModeLabel: '表示モード',
  screenJavaEmptyNew: '画面を保存すると Screen.java / Menu.java / ModMenus.java が自動生成されます。',
  screenJavaMissing: 'Java ファイルがまだ生成されていません。「保存」を押して生成してください。',
  screenJavaMarkersHint: '// <noircraft:...> マーカー外の手書きコードは保護されます',
  screenJavaSavedHint: 'Java ファイルを保存しました。',
  screenJavaTabScreen: 'Screen.java',
  screenJavaTabMenu: 'Menu.java',
  guiProjectilesTitle: '飛び道具・遠距離武器',
  projectileNewButton: '飛び道具・武器を追加',
  projectileNewTitle: '新規飛び道具 / 武器',
  projectileInspectorTitle: 'Ballistics Inspector',
  projectileViewportTitle: '3D 弾道プレビュー',
  projectileOverlayToggle: '弾道オーバーレイ',
  projectileLegendMuzzle: 'マズル原点',
  projectileLegendCone: '拡散コーン',
  projectileLegendArc: '軌道',
  projectileModeLabel: '動作モード',
  projectileModeThrowable: '投擲型 (Throwable)',
  projectileModeRanged: '発射型 (Gun / Bow)',
  projectileIdLabel: 'レジストリ ID',
  projectileIdPlaceholder: '例: rail_pistol',
  projectileIdRequired: 'レジストリ ID を入力してください。',
  projectileNameJaPlaceholder: '例: レールピストル',
  projectileNameEnPlaceholder: '例: Rail Pistol',
  projectileHoldPoseLabel: '構えポーズ (ArmPose)',
  projectileModelSourceLabel: 'モデル種別',
  projectileMuzzleOffsetLabel: 'マズルオフセット (ローカル X / Y / Z)',
  projectileBallisticsSection: '弾道パラメータ',
  projectileDamageLabel: 'ダメージ',
  projectileMaxRangeLabel: '最大射程 (blocks)',
  projectileVelocityLabel: '初速 (velocity)',
  projectileSpreadLabel: '拡散角 (°)',
  projectileCooldownLabel: 'クールダウン (ticks)',
  projectilePelletLabel: '同時発射数 (pellet)',
  projectileExplosionLabel: '着弾爆発力 (0=なし)',
  projectileGravityLabel: '重力を適用 (gravity)',
  projectileConsumeOnUseLabel: '投擲時にアイテム消費',
  projectileAmmoLabel: '弾薬アイテム',
  projectileAmmoInfinite: '無限 (消費なし)',
  projectileOpenEntityJava: 'Entity Java',
  projectileOpenWeaponJava: 'Weapon Java',
  projectileSavedHint: 'スペック JSON・モデル・言語ファイル・Forge 1.20.1 Entity/Weapon Java を更新しました。',
  projectileConfirmDelete: '武器 / 飛び道具「{id}」を削除しますか？JSON・生成 Java・登録も削除されます。',
  projectileUnmanagedNotice: '手書き・未対応形式のスペック JSON のため、GUI 編集は無効です。',
  modelFormatLabel: 'モデル形式',
  modelFormat2dPng: '2D PNG',
  modelFormatCubeAll: '単一キューブ',
  modelFormatCubeFaces: '6面指定',
  modelFormatBlockbenchJson: 'Blockbench JSON',
  modelFormatBlenderObj: 'Blender OBJ',
  modelPickJson: '.json を選択...',
  modelPickObj: '.obj を選択...',
  modelPickMtl: '.mtl を選択...',
  modelPickTextures: 'PNG を追加...',
  modelFileUnselected: '未選択',
  modelExtraTexturesCount: '追加PNG: {count}件',
  modelCubeFacesHint: '各面 (up/down/north/south/east/west) に PNG を設定して block/cube JSON を生成します。',
  modelBlockbenchHint: 'Blockbench 出力の .json と参照 PNG を取り込み、<modid>:item|block/<name> へ自動変換します。',
  modelBlenderObjHint: 'Blender の .obj / .mtl / PNG を取り込み、Forge 1.20.1 OBJ JSON (flip_v: true) を生成します。',
  holdPoseLabel: '構えポーズ (ArmPose)',
  holdPoseOneHand: '片手 (One-Hand)',
  holdPoseTwoHand: '両手 (Two-Hand)',
  displayTransformTitle: '表示トランスフォーム (Display)',
  displayPresetRifle: '銃 (Rifle)',
  displayPresetSword: '剣 (Sword)',
  displayPresetStandard: '標準',
  displayRotation: '回転 (Rotation)',
  displayTranslation: '移動 (Translation)',
  displayScale: '拡大縮小 (Scale)',
  poseBarFree: 'Free',
  poseBarFirstPerson: '1人称',
  poseBarThirdPerson: '3人称',
  poseBarGui: 'GUI',
  poseBarGround: 'Ground',
  posePipLabel: '1st Person',
  poseGuiSlotLabel: '16×16 Slot',
  activityGit: 'ソース管理 (Git)',
  gitTitle: 'ソース管理',
  gitTabChanges: '変更',
  gitTabPullRequests: 'プルリクエスト',
  gitNoWorkspace: 'プロジェクトを開くとソース管理を利用できます。',
  gitNotInstalled: 'Git が見つかりません。PATH に Git をインストールしてください。',
  gitNotARepository: 'このフォルダは Git リポジトリではありません。',
  gitInitRepo: 'Git リポジトリを初期化',
  gitBranch: 'ブランチ切り替え',
  gitNewBranch: '新規ブランチ作成',
  gitBranchPlaceholder: 'ブランチ名 (例: feat/my-item)',
  gitCreateBranch: '作成',
  gitCommitPlaceholder: 'コミットメッセージを入力 (Ctrl+Enter でコミット)',
  gitCommit: 'コミット',
  gitPull: 'Pull',
  gitPush: 'Push',
  gitStaged: 'ステージ済み',
  gitUnstaged: '変更',
  gitStageAll: 'すべてステージ',
  gitUnstageAll: 'すべてアンステージ',
  gitStageFile: 'ステージ',
  gitUnstageFile: 'アンステージ',
  gitNoChanges: '変更されたファイルはありません。',
  gitCloseDiff: '差分を閉じる',
  gitDiffLoading: '差分を読み込み中...',
  gitDiffBinary: 'バイナリまたは大容量ファイルのため差分を表示できません。',
  gitDiffEmpty: '差分はありません。',
  gitDiffBefore: '変更前',
  gitDiffAfter: '変更後',
  gitDiffStagedBadge: 'STAGED',
  gitDiffUnstagedBadge: 'WORKING',
  gitPrLoading: 'プルリクエストを読み込み中...',
  gitPrNotAuthenticated: 'GitHub 未認証です。gh auth login または環境変数 GITHUB_TOKEN / NOIRCRAFT_GITHUB_TOKEN を設定してください。',
  gitPrNotGitHubRemote: 'origin リモートが github.com に設定されていないため、PR 機能は利用できません。',
  gitPrFilterOpen: 'Open',
  gitPrFilterMerged: 'Merged',
  gitPrEmpty: '該当するプルリクエストはありません。',
  gitPrCreate: 'プルリクエストを作成',
  gitPrCreating: '作成中...',
  gitPrTitlePlaceholder: 'PR タイトル',
  gitPrBodyPlaceholder: '説明 (任意)',
  gitPrBaseBranch: 'ベースブランチ',
  gitPrDraft: 'Draft として作成',
  gitPrOnBaseBranch: '現在 {branch} ブランチ上にいます。PR を作成するには作業ブランチを作成してください。',
  gitPrDetachedHead: 'Detached HEAD 状態です。PR を作成するには新しいブランチを作成してください。',
  gitPrNewBranchPlaceholder: '新しいブランチ名',
  gitPrCreateAndSwitchBranch: 'ブランチを作成して切り替え',
  gitPrCreated: 'PR #{number} を作成しました',
  gitPrViewDiff: '差分を表示',
  gitPrOpenExternal: 'GitHub で開く',
  gitPrFilesChanged: '変更ファイル: {count}',
  gitPrNoPatch: 'このファイルのパッチは利用できません。',
  gitPrStatusOpen: 'OPEN',
  gitPrStatusMerged: 'MERGED',
  gitPrAuthSourceGh: 'gh CLI',
  gitPrAuthSourceEnv: 'Token Env',
  externalChangeBanner: '外部変更を検知 — 再読込',
  externalChangeReload: '再読込',
  externalChangeFileMissing: '外部で削除されたファイルのため再読込できませんでした。',
  problemCategoryJavaCompile: 'Javaコンパイルエラー',
  problemCategoryJsonSyntax: 'JSON構文エラー',
  problemCategoryCrash: '起動クラッシュ',
  problemCategoryJdk: 'JDK設定',
  problemCategoryGeneral: 'エラー',
  jumpToLocationHint: 'クリックで Code モードで該当行を開く',
  jumpFileNotFound: '対象ファイルを開けませんでした: {path}',
  gitPrAuthSourceOauth: 'OAuth',
  githubLogin: 'GitHub でログイン',
  githubLogout: 'ログアウト',
  githubAccountTitle: 'GitHub アカウント',
  githubAccountDesc: 'GitHub でログインすると、リポジトリの 1 クリッククローン・作成・プライベートリポジトリの Pull/Push・PR 機能が利用できます。',
  githubChecking: '接続状態を確認中...',
  githubConnected: 'GitHub に接続しました',
  githubSignedInAs: '@{login} としてログイン中',
  githubUserCode: '認証コード',
  githubCopyCode: 'コードをコピー',
  githubCopied: 'コピー済み',
  githubOpenBrowser: 'ブラウザで認証ページを開く',
  githubWaiting: 'ブラウザでの承認を待機中...',
  githubExpired: '認証コードの有効期限が切れました。もう一度お試しください。',
  githubDenied: 'GitHub 側で認証がキャンセルされました。',
  githubClipboardError: 'クリップボードにコピーできませんでした。',
  githubTabOpenRepo: 'GitHub から開く',
  githubOpenRepoTitle: 'GitHub リポジトリから開く',
  githubOpenRepoAction: 'GitHub リポジトリから開く',
  githubRepoSearchPlaceholder: 'リポジトリを検索...',
  githubRepoLoading: 'リポジトリ一覧を取得中...',
  githubRepoEmpty: '表示できるリポジトリがありません。',
  githubRepoNoMatch: '条件に一致するリポジトリがありません。',
  githubRepoPublic: 'Public',
  githubRepoPrivate: 'Private',
  githubRepoCloneAndOpen: 'クローンして開く',
  githubRepoOpenExisting: '開く',
  githubRepoAlreadyCloned: 'クローン済み',
  githubRepoCloning: '{repo} をクローン中...',
  githubRepoNotAuthenticated: 'リポジトリを表示するには GitHub にログインしてください。',
  githubRepoDestLabel: 'クローン先親フォルダ',
  githubRepoDestDefault: '既定: ~/NoirCraftProjects',
  githubRepoDestReset: '既定に戻す',
  githubPublishAction: 'GitHub に公開',
  githubPublishTitle: 'GitHub に公開 (Publish to GitHub)',
  githubPublishDesc: '新しい GitHub リポジトリを作成し、このプロジェクトの origin リモートに接続します。',
  githubPublishNameLabel: 'リポジトリ名',
  githubPublishNamePlaceholder: 'my-minecraft-mod',
  githubPublishDescLabel: '説明 (任意)',
  githubPublishDescPlaceholder: 'Minecraft 1.20.1 Mod',
  githubPublishVisibilityLabel: '公開設定',
  githubPublishSubmit: 'リポジトリを作成して接続',
  githubPublishing: '公開中...',
  githubPublishSuccess: '{repo} を作成して origin に接続しました。',
  githubPublishNoCommitHint: 'まだコミットがありません。「変更」タブで初回コミット後に Push してください。',
  activityExtensions: '拡張機能',
  extTitle: '拡張機能 & ターゲットローダー',
  extSearchPlaceholder: '拡張機能・ローダー・MC バージョンで検索...',
  extInstallCustomBtn: 'GitHub URL / ZIP から導入',
  extSectionInstalled: 'インストール済み',
  extSectionRegistry: 'レジストリ',
  extFilterAll: 'すべて',
  extFilterInstalled: 'インストール済み',
  extFilterRegistry: 'レジストリ',
  extTierOfficial: 'OFFICIAL',
  extTierVerified: 'VERIFIED',
  extTierCommunity: 'COMMUNITY',
  extBundledBadge: '同梱',
  extInstalledBadge: '導入済み',
  extInstallBtn: 'インストール',
  extInstallingBtn: '導入中...',
  extUninstallBtn: 'アンインストール',
  extUninstallingBtn: '削除中...',
  extComingSoon: '準備中',
  extEmptyInstalled: '条件に一致するインストール済み拡張機能はありません。',
  extEmptyRegistry: '条件に一致するレジストリ項目はありません。',
  extRegistryLoading: 'レジストリを取得中...',
  extRegistryRemote: 'リモート',
  extRegistryBundled: '同梱キャッシュ',
  extRegistryFallbackHint: 'リモート取得に失敗したため同梱 registry.json を表示しています。',
  extDetailsTitle: 'Extension Details',
  extDetailsEmpty: '左の一覧から拡張機能を選択すると詳細が表示されます。',
  extDetailsJdkLabel: '必須 JDK',
  extDetailsMcLabel: 'MC バージョン',
  extDetailsLoaderLabel: 'ローダー',
  extDetailsVersionLabel: '拡張バージョン',
  extDetailsAuthorLabel: '作成者',
  extDetailsTierLabel: 'トラストティア',
  extDetailsSourceLabel: '導入元',
  extDetailsSourceBundled: 'アプリ同梱',
  extDetailsSourceUser: 'ユーザー導入',
  extDetailsSourceRegistry: 'レジストリ',
  extDetailsPathsLabel: '対応パス規約',
  extDetailsDescriptionLabel: '概要',
  extDetailsRepoLabel: 'リポジトリ',
  extOpenGitHub: 'GitHub で開く',
  extModalTitle: 'GitHub URL / ZIP から導入',
  extModalTabUrl: 'GitHub URL / ZIP URL',
  extModalTabZip: 'ローカル ZIP',
  extModalUrlLabel: 'リポジトリ URL または ZIP URL',
  extModalUrlPlaceholder: 'https://github.com/owner/noircraft-ext-example',
  extModalUrlHint: 'GitHub リポジトリ URL は自動で archive ZIP に変換されます。',
  extModalZipLabel: '拡張機能パッケージ (.zip)',
  extModalZipPick: 'ZIP を選択...',
  extModalZipUnselected: '未選択',
  extModalZipHint: 'extension.json / paths.json / templates/ を含む ZIP を指定してください。',
  extModalCommunityNote: '外部導入の拡張機能は COMMUNITY ティアとして識別され、zip-slip 対策とマニフェスト検証後に導入されます。',
  extModalSubmit: '検証してインストール',
  extModalInstalling: '導入中...',
  extInstallSuccess: '拡張機能「{name}」({id}) をインストールしました。',
  extUninstallSuccess: '拡張機能「{id}」をアンインストールしました。',
  extConfirmUninstall: '拡張機能「{name}」({id}) をアンインストールしますか？',
  updatesTitle: 'アップデート',
  updatesCurrentVersion: '現在のバージョン: v{version}',
  updatesCheck: 'アップデートを確認',
  updatesChecking: '確認中…',
  updatesAvailable: '新しいバージョン v{version} が利用可能です。',
  updatesUpToDate: '最新バージョンです。',
  updatesDownloadAndRestart: 'ダウンロードして再起動',
  updatesDownloading: 'ダウンロード中… ({progress}%)',
  updatesDownloadingUnknown: 'ダウンロード中…',
  updatesInstalling: 'インストールして再起動中…',
  updatesDownloadLatest: '最新版をダウンロード',
  updatesLinuxDebNote: 'この環境（.deb パッケージ等）はアプリ内自動更新に対応していないため、GitHub Releases から最新版をダウンロードしてください。',
  updatesBadge: 'v{version} が利用可能',
  updatesBadgeTitle: '新しいバージョン v{version} が利用可能です（クリックして設定を開く）',
  updatesPromptTitle: 'アップデートが利用可能です',
  updatesPromptUpdateNow: '今すぐ更新',
  updatesPromptOpenDownloadPage: 'ダウンロードページを開く',
  updatesPromptLater: 'あとで',
  updatesErrorNotPublished: '公開済みのアップデート情報（latest.json）が見つかりませんでした。',
  updatesErrorNetwork: 'ネットワークエラーが発生しました。接続を確認して再試行してください。',
  updatesErrorSignature: 'アップデートの署名検証に失敗しました。',
  updatesErrorGeneric: 'アップデートに失敗しました: {message}',
  updatesErrorUnknown: '不明なエラーによりアップデートに失敗しました。',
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
  guiBlocksDesc: 'Configure block properties, models, and blockstates',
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
  guiEntryActiveBadge: 'Ready',
  guiEntryM12Badge: 'Planned M1-2',
  guiItemCount: 'items',
  guiBlockCount: 'blocks',
  workshopItemsHeading: 'Items',
  workshopBlocksHeading: 'Blocks',
  workshopBackToDashboard: 'Back',
  workshopNewItem: 'New Item',
  workshopNewBlock: 'New Block',
  workshopNoItems: 'No items yet. Click "New Item" to create one.',
  workshopNoBlocks: 'No blocks yet. Click "New Block" to create one.',
  workshopEdit: 'Edit',
  workshopDelete: 'Delete',
  workshopConfirmDelete: 'Delete "{name}" ({id})? Its model, lang keys, and texture PNG will also be removed.',
  workshopCustomBadge: 'Hand-written',
  workshopRefresh: 'Reload',
  workshopLoading: 'Loading...',
  workshopSavedHint: 'Updated standard Java / JSON / PNG files immediately. Click Run Client to test in-game.',
  editorNewItemTitle: 'New Item',
  editorEditItemTitle: 'Edit Item',
  editorNewBlockTitle: 'New Block',
  editorEditBlockTitle: 'Edit Block',
  fieldDisplayNameJa: 'Display Name (JP)',
  fieldDisplayNameEn: 'Display Name (EN)',
  fieldRegistryId: 'Registry ID',
  fieldRegistryIdHint: 'Lowercase letters, digits, and underscore (e.g. ruby_gem)',
  fieldTexture: 'Texture PNG (16x16 recommended)',
  textureDropHint: 'Drop a PNG file here or click to choose',
  texturePickButton: 'Choose PNG...',
  textureResetPlaceholder: 'Clear selection',
  texturePlaceholderNotice: 'If omitted, a clean 16x16 placeholder PNG is generated automatically.',
  textureSelectedNotice: 'Selected:',
  textureInvalidPng: 'Only PNG image files (.png) are supported.',
  fieldCreativeTab: 'Creative Tab',
  fieldMaxStackSize: 'Max Stack Size (1–64)',
  fieldItemKind: 'Item Type',
  itemKindStandard: 'Standard',
  itemKindFood: 'Food',
  itemKindTool: 'Tool',
  fieldFoodNutrition: 'Nutrition',
  fieldFoodSaturation: 'Saturation Mod',
  fieldFoodAlwaysEat: 'Can always eat (alwaysEat)',
  fieldToolType: 'Tool Type',
  fieldToolTier: 'Tier',
  fieldToolDamage: 'Attack Damage Bonus',
  fieldToolSpeed: 'Attack Speed',
  fieldToolDurability: 'Durability (optional)',
  fieldToolDurabilityHint: 'Leave empty for tier default',
  fieldBlockStrength: 'Hardness / Strength',
  fieldBlockResistance: 'Explosion Resistance (optional)',
  fieldBlockResistanceHint: 'Leave empty to match hardness',
  fieldRequiresTool: 'Requires Tool (requiresCorrectToolForDrops)',
  saving: 'Saving...',
  saveElement: 'Save & Generate',
  menuFile: 'File',
  menuView: 'View',
  menuRun: 'Run',
  menuToggleSidebar: 'Toggle Sidebar',
  menuTogglePanel: 'Toggle Bottom Panel',
  menuTheme: 'Switch Theme',
  menuLocale: 'Switch Language',
  activityExplorer: 'Explorer',
  activityElements: 'Mod Elements',
  activityRun: 'Run Manager',
  activitySettings: 'Settings',
  runManagerTitle: 'Run Manager',
  runManagerEnvironment: 'Environment',
  runManagerStatus: 'Status',
  runStatusIdle: 'Idle',
  settingsTitle: 'Settings',
  settingsThemeLabel: 'Theme',
  settingsLocaleLabel: 'Language',
  settingsJdkPathLabel: 'JDK Path',
  settingsNotDetected: 'Not detected',
  problemsTitle: 'Problems',
  problemsEmpty: 'No problems detected.',
  panelToggle: 'Toggle Panel',
  guiOverviewHeading: 'Mod Overview',
  elementsSidebarEmpty: 'Create a project to browse elements.',
  guiUiScreensTitle: 'UI Screens',
  guiEntryM2Badge: 'M2',
  openJava: 'Open Java',
  openJson: 'Open JSON',
  inspectorTitle: 'Properties Inspector',
  inspectorEmpty: 'Select an element from Mod Elements or click + to create one.',
  inspectorCustomNotice: 'Hand-written element; edit directly in Java/JSON.',
  viewportPreview2d: '2D',
  viewportPreview3d: '3D',
  viewportReadyHint: '16×16 full-color preview · Drag to rotate / Scroll to zoom',
  viewportEmptyTitle: 'No element selected',
  viewportEmptyHint: 'Select an item or block from the sidebar, or click + to add one.',
  viewportNoTexture: 'No texture',
  viewportResetCamera: 'Reset Camera',
  viewportGrid: 'Grid',
  viewportAutoRotate: 'Auto-Rotate',
  viewportOrbitHint: 'Drag: Rotate · Scroll: Zoom',
  viewportTextureLabel: '16×16 Texture',
  projectInfoTitle: 'Project Info',
  sectionPlannedNote: 'Planned in upcoming milestone',
  saveShort: 'Save',
  modElementsEmptySection: 'Empty',
  recipeNewTitle: 'New Recipe',
  recipeEditTitle: 'Edit Recipe',
  recipeInspectorTitle: 'Recipe Inspector',
  recipeNewButton: 'New Recipe',
  recipeShaped: 'Shaped',
  recipeShapeless: 'Shapeless',
  recipeIdLabel: 'Recipe ID',
  recipeIdPlaceholder: 'e.g. ruby_pickaxe',
  recipeOutputCountLabel: 'Output Count (1–64)',
  recipeCategoryLabel: 'Category',
  recipeGroupLabel: 'Group (optional)',
  recipeGroupPlaceholder: 'e.g. ruby_tools',
  recipeOpenJson: 'Open JSON',
  recipeJsonPreview: 'JSON Preview',
  recipeSavedHint: 'Updated data/<modid>/recipes/<id>.json. Ready for Run Client.',
  recipeConfirmDelete: 'Delete recipe "{id}"? Its JSON file will also be removed.',
  recipeUnmanagedNotice: 'Hand-written or unsupported recipe JSON; GUI editing is disabled.',
  recipePaletteTitle: 'Ingredient Palette',
  recipePaletteMod: 'Mod Items',
  recipePaletteVanilla: 'Vanilla',
  recipePaletteSearchPlaceholder: 'Search by name or ID...',
  recipePaletteEmpty: 'No matching ingredients.',
  recipeCustomIdPlaceholder: 'Custom ID (e.g. minecraft:iron_bars / #minecraft:planks)',
  recipeCustomIdUse: 'Select',
  recipeCustomIdInvalid: 'Enter a valid resource location (e.g. namespace:item_id).',
  recipeActiveBrush: 'Brush',
  recipeGridHint: 'Click a palette item then a slot, or drag & drop. Right-click a slot to clear.',
  recipeResultLabel: 'Result',
  recipeClearGrid: 'Clear Grid',
  recipeIdRequired: 'Recipe ID is required.',
  recipeResultRequired: 'Set a result item in the output slot.',
  recipeIngredientsRequired: 'Place at least one ingredient in the 3×3 grid.',
  recipeShapedBadge: 'SHAPED',
  recipeShapelessBadge: 'SHAPELESS',
  screenNewTitle: 'New UI Screen',
  screenNewButton: 'New UI Screen',
  screenInspectorTitle: 'Widget Inspector',
  screenSettingsTitle: 'Screen Settings',
  screenWidgetSectionTitle: 'Selected Widget',
  screenWidgetsListTitle: 'Widgets',
  screenNoWidgetSelected: 'Select a widget on the canvas to inspect its properties.',
  screenIdLabel: 'Screen ID',
  screenIdPlaceholder: 'e.g. crusher_gui',
  screenIdRequired: 'Screen ID is required.',
  screenTitleLabel: 'Title',
  screenTitlePlaceholder: 'e.g. Crusher',
  screenWidthLabel: 'Width (W)',
  screenHeightLabel: 'Height (H)',
  screenWidgetIdLabel: 'Widget ID',
  screenWidgetTypeLabel: 'Type',
  screenSlotIndexLabel: 'Slot Index',
  screenLabelTextLabel: 'Label Text',
  screenEventHookLabel: 'Event Hook',
  screenEventHookPlaceholder: 'e.g. onCraftPressed',
  screenDeleteWidget: 'Delete Widget',
  screenSavedHint: 'Updated layout JSON, 256×256 PNG, and Forge 1.20.1 Menu/Screen Java files.',
  screenConfirmDelete: 'Delete UI screen "{id}"? Its JSON, PNG, generated Menu/Screen Java files, and registrations will also be removed.',
  screenUnmanagedNotice: 'Hand-written or unsupported layout JSON; GUI editing is disabled.',
  screenCanvasHint: 'Drag: 1px snap move · Arrows: 1px nudge · Delete: remove',
  screenSnapGrid: 'Snap Grid',
  screenTextureReady: '256×256 PNG',
  screenAddSlot: '+ Slot',
  screenAddButton: '+ Button',
  screenAddLabel: '+ Label',
  screenAddProgress: '+ Progress',
  screenAddPlayerInv: '+ Player Inv (9x3+9)',
  screenDeleteScreen: 'Delete',
  screenSaveScreen: 'Save',
  screenModeSplit: 'Split',
  screenViewModeLabel: 'View Mode',
  screenJavaEmptyNew: 'Save this screen to generate Screen.java, Menu.java, and ModMenus.java.',
  screenJavaMissing: 'Java file has not been generated yet. Click Save to generate it.',
  screenJavaMarkersHint: 'Code outside // <noircraft:...> markers is preserved',
  screenJavaSavedHint: 'Saved Java file.',
  screenJavaTabScreen: 'Screen.java',
  screenJavaTabMenu: 'Menu.java',
  guiProjectilesTitle: 'Projectiles & Weapons',
  projectileNewButton: 'New Projectile / Weapon',
  projectileNewTitle: 'New Projectile / Weapon',
  projectileInspectorTitle: 'Ballistics Inspector',
  projectileViewportTitle: '3D Ballistics Viewport',
  projectileOverlayToggle: 'Ballistics Overlay',
  projectileLegendMuzzle: 'Muzzle Origin',
  projectileLegendCone: 'Spread Cone',
  projectileLegendArc: 'Arc',
  projectileModeLabel: 'Mode',
  projectileModeThrowable: 'Throwable',
  projectileModeRanged: 'Gun / Bow (Ranged)',
  projectileIdLabel: 'Registry ID',
  projectileIdPlaceholder: 'e.g. rail_pistol',
  projectileIdRequired: 'Registry ID is required.',
  projectileNameJaPlaceholder: 'e.g. レールピストル',
  projectileNameEnPlaceholder: 'e.g. Rail Pistol',
  projectileHoldPoseLabel: 'Hold Pose (ArmPose)',
  projectileModelSourceLabel: 'Model Source',
  projectileMuzzleOffsetLabel: 'Muzzle Offset (Local X / Y / Z)',
  projectileBallisticsSection: 'Ballistics',
  projectileDamageLabel: 'Damage',
  projectileMaxRangeLabel: 'Max Range (blocks)',
  projectileVelocityLabel: 'Velocity',
  projectileSpreadLabel: 'Random Spread (°)',
  projectileCooldownLabel: 'Cooldown (ticks)',
  projectilePelletLabel: 'Pellet Count',
  projectileExplosionLabel: 'Explosion Power (0=none)',
  projectileGravityLabel: 'Enable Gravity',
  projectileConsumeOnUseLabel: 'Consume Item on Throw',
  projectileAmmoLabel: 'Ammo Item',
  projectileAmmoInfinite: 'Infinite (no ammo)',
  projectileOpenEntityJava: 'Entity Java',
  projectileOpenWeaponJava: 'Weapon Java',
  projectileSavedHint: 'Updated spec JSON, item model, lang files, and Forge 1.20.1 Entity/Weapon Java files.',
  projectileConfirmDelete: 'Delete projectile/weapon "{id}"? Its JSON, generated Java files, and registrations will also be removed.',
  projectileUnmanagedNotice: 'Hand-written or unsupported spec JSON; GUI editing is disabled.',
  modelFormatLabel: 'Model Format',
  modelFormat2dPng: '2D PNG',
  modelFormatCubeAll: 'Cube All',
  modelFormatCubeFaces: '6-Face Cube',
  modelFormatBlockbenchJson: 'Blockbench JSON',
  modelFormatBlenderObj: 'Blender OBJ',
  modelPickJson: 'Choose .json...',
  modelPickObj: 'Choose .obj...',
  modelPickMtl: 'Choose .mtl...',
  modelPickTextures: 'Add PNGs...',
  modelFileUnselected: 'Not selected',
  modelExtraTexturesCount: 'Extra PNGs: {count}',
  modelCubeFacesHint: 'Assign PNGs for each face (up/down/north/south/east/west) to generate block/cube JSON.',
  modelBlockbenchHint: 'Imports a Blockbench .json and referenced PNGs, rewriting texture refs to <modid>:item|block/<name>.',
  modelBlenderObjHint: 'Imports Blender .obj / .mtl / PNG(s) and generates Forge 1.20.1 OBJ JSON (flip_v: true).',
  holdPoseLabel: 'Hold Pose (ArmPose)',
  holdPoseOneHand: 'One-Hand',
  holdPoseTwoHand: 'Two-Hand',
  displayTransformTitle: 'Display Transform',
  displayPresetRifle: 'Rifle',
  displayPresetSword: 'Sword',
  displayPresetStandard: 'Standard',
  displayRotation: 'Rotation',
  displayTranslation: 'Translation',
  displayScale: 'Scale',
  poseBarFree: 'Free',
  poseBarFirstPerson: '1st',
  poseBarThirdPerson: '3rd',
  poseBarGui: 'GUI',
  poseBarGround: 'Ground',
  posePipLabel: '1st Person',
  poseGuiSlotLabel: '16×16 Slot',
  activityGit: 'Source Control (Git)',
  gitTitle: 'Source Control',
  gitTabChanges: 'Changes',
  gitTabPullRequests: 'Pull Requests',
  gitNoWorkspace: 'Open a project to use Source Control.',
  gitNotInstalled: 'Git was not found. Install Git and ensure it is on PATH.',
  gitNotARepository: 'This folder is not a Git repository.',
  gitInitRepo: 'Initialize Git Repository',
  gitBranch: 'Switch Branch',
  gitNewBranch: 'Create New Branch',
  gitBranchPlaceholder: 'Branch name (e.g. feat/my-item)',
  gitCreateBranch: 'Create',
  gitCommitPlaceholder: 'Commit message (Ctrl+Enter to commit)',
  gitCommit: 'Commit',
  gitPull: 'Pull',
  gitPush: 'Push',
  gitStaged: 'Staged Changes',
  gitUnstaged: 'Changes',
  gitStageAll: 'Stage All',
  gitUnstageAll: 'Unstage All',
  gitStageFile: 'Stage',
  gitUnstageFile: 'Unstage',
  gitNoChanges: 'No changed files.',
  gitCloseDiff: 'Close Diff',
  gitDiffLoading: 'Loading diff...',
  gitDiffBinary: 'Cannot display diff for binary or oversized file.',
  gitDiffEmpty: 'No differences.',
  gitDiffBefore: 'Before',
  gitDiffAfter: 'After',
  gitDiffStagedBadge: 'STAGED',
  gitDiffUnstagedBadge: 'WORKING',
  gitPrLoading: 'Loading pull requests...',
  gitPrNotAuthenticated: 'GitHub is not authenticated. Run `gh auth login` or set GITHUB_TOKEN / NOIRCRAFT_GITHUB_TOKEN.',
  gitPrNotGitHubRemote: 'Pull Requests require an origin remote pointing to github.com.',
  gitPrFilterOpen: 'Open',
  gitPrFilterMerged: 'Merged',
  gitPrEmpty: 'No pull requests found.',
  gitPrCreate: 'Create Pull Request',
  gitPrCreating: 'Creating...',
  gitPrTitlePlaceholder: 'PR Title',
  gitPrBodyPlaceholder: 'Description (optional)',
  gitPrBaseBranch: 'Base Branch',
  gitPrDraft: 'Create as Draft',
  gitPrOnBaseBranch: 'You are on {branch}. Create a working branch to open a pull request.',
  gitPrDetachedHead: 'Detached HEAD state. Create a new branch to open a pull request.',
  gitPrNewBranchPlaceholder: 'New branch name',
  gitPrCreateAndSwitchBranch: 'Create & Switch Branch',
  gitPrCreated: 'Created PR #{number}',
  gitPrViewDiff: 'View Diff',
  gitPrOpenExternal: 'Open on GitHub',
  gitPrFilesChanged: 'Files changed: {count}',
  gitPrNoPatch: 'Patch unavailable for this file.',
  gitPrStatusOpen: 'OPEN',
  gitPrStatusMerged: 'MERGED',
  gitPrAuthSourceGh: 'gh CLI',
  gitPrAuthSourceEnv: 'Token Env',
  externalChangeBanner: 'External change detected — Reload',
  externalChangeReload: 'Reload',
  externalChangeFileMissing: 'Could not reload because the file was removed externally.',
  problemCategoryJavaCompile: 'Java Compile Error',
  problemCategoryJsonSyntax: 'JSON Syntax Error',
  problemCategoryCrash: 'Launch Crash',
  problemCategoryJdk: 'JDK Setup',
  problemCategoryGeneral: 'Error',
  jumpToLocationHint: 'Click to open this line in Code mode',
  jumpFileNotFound: 'Could not open target file: {path}',
  gitPrAuthSourceOauth: 'OAuth',
  githubLogin: 'Sign in with GitHub',
  githubLogout: 'Sign out',
  githubAccountTitle: 'GitHub Account',
  githubAccountDesc: 'Sign in with GitHub to clone repositories in 1 click, publish local projects, sync private repos, and manage pull requests.',
  githubChecking: 'Checking authentication...',
  githubConnected: 'Connected to GitHub',
  githubSignedInAs: 'Signed in as @{login}',
  githubUserCode: 'One-time code',
  githubCopyCode: 'Copy Code',
  githubCopied: 'Copied',
  githubOpenBrowser: 'Open GitHub in Browser',
  githubWaiting: 'Waiting for authorization in browser...',
  githubExpired: 'The verification code expired. Please try again.',
  githubDenied: 'Authorization was cancelled on GitHub.',
  githubClipboardError: 'Could not copy code to clipboard.',
  githubTabOpenRepo: 'Open from GitHub',
  githubOpenRepoTitle: 'Open from GitHub Repository',
  githubOpenRepoAction: 'Open from GitHub Repository',
  githubRepoSearchPlaceholder: 'Search repositories...',
  githubRepoLoading: 'Loading repositories...',
  githubRepoEmpty: 'No repositories found.',
  githubRepoNoMatch: 'No repositories match your search.',
  githubRepoPublic: 'Public',
  githubRepoPrivate: 'Private',
  githubRepoCloneAndOpen: 'Clone & Open',
  githubRepoOpenExisting: 'Open',
  githubRepoAlreadyCloned: 'Cloned',
  githubRepoCloning: 'Cloning {repo}...',
  githubRepoNotAuthenticated: 'Sign in with GitHub to browse your repositories.',
  githubRepoDestLabel: 'Destination Parent Folder',
  githubRepoDestDefault: 'Default: ~/NoirCraftProjects',
  githubRepoDestReset: 'Reset',
  githubPublishAction: 'Publish to GitHub',
  githubPublishTitle: 'Publish to GitHub',
  githubPublishDesc: 'Create a new GitHub repository and connect it as the origin remote for this project.',
  githubPublishNameLabel: 'Repository Name',
  githubPublishNamePlaceholder: 'my-minecraft-mod',
  githubPublishDescLabel: 'Description (optional)',
  githubPublishDescPlaceholder: 'Minecraft 1.20.1 Mod',
  githubPublishVisibilityLabel: 'Visibility',
  githubPublishSubmit: 'Create & Connect Origin',
  githubPublishing: 'Publishing...',
  githubPublishSuccess: 'Created {repo} and connected origin.',
  githubPublishNoCommitHint: 'No commits yet. Commit your files in Changes and push to GitHub.',
  activityExtensions: 'Extensions',
  extTitle: 'Extensions & Target Loaders',
  extSearchPlaceholder: 'Search extensions, loaders, or MC versions...',
  extInstallCustomBtn: 'Install from GitHub URL / ZIP',
  extSectionInstalled: 'Installed',
  extSectionRegistry: 'Registry',
  extFilterAll: 'All',
  extFilterInstalled: 'Installed',
  extFilterRegistry: 'Registry',
  extTierOfficial: 'OFFICIAL',
  extTierVerified: 'VERIFIED',
  extTierCommunity: 'COMMUNITY',
  extBundledBadge: 'Bundled',
  extInstalledBadge: 'Installed',
  extInstallBtn: 'Install',
  extInstallingBtn: 'Installing...',
  extUninstallBtn: 'Uninstall',
  extUninstallingBtn: 'Removing...',
  extComingSoon: 'Coming Soon',
  extEmptyInstalled: 'No installed extensions match your filter.',
  extEmptyRegistry: 'No registry entries match your filter.',
  extRegistryLoading: 'Fetching registry...',
  extRegistryRemote: 'Remote',
  extRegistryBundled: 'Bundled Cache',
  extRegistryFallbackHint: 'Remote registry unavailable; showing bundled registry.json.',
  extDetailsTitle: 'Extension Details',
  extDetailsEmpty: 'Select an extension to view JDK requirements, paths, and details.',
  extDetailsJdkLabel: 'Required JDK',
  extDetailsMcLabel: 'MC Version',
  extDetailsLoaderLabel: 'Loader',
  extDetailsVersionLabel: 'Extension Version',
  extDetailsAuthorLabel: 'Author',
  extDetailsTierLabel: 'Trust Tier',
  extDetailsSourceLabel: 'Source',
  extDetailsSourceBundled: 'Bundled',
  extDetailsSourceUser: 'User Installed',
  extDetailsSourceRegistry: 'Registry',
  extDetailsPathsLabel: 'Supported Paths',
  extDetailsDescriptionLabel: 'Description',
  extDetailsRepoLabel: 'Repository',
  extOpenGitHub: 'Open on GitHub',
  extModalTitle: 'Install from GitHub URL / ZIP',
  extModalTabUrl: 'GitHub URL / ZIP URL',
  extModalTabZip: 'Local ZIP',
  extModalUrlLabel: 'Repository URL or ZIP URL',
  extModalUrlPlaceholder: 'https://github.com/owner/noircraft-ext-example',
  extModalUrlHint: 'GitHub repo URLs are automatically converted to archive ZIP downloads.',
  extModalZipLabel: 'Extension Package (.zip)',
  extModalZipPick: 'Choose ZIP...',
  extModalZipUnselected: 'None selected',
  extModalZipHint: 'Select a ZIP containing extension.json, paths.json, and templates/.',
  extModalCommunityNote: 'Custom packages are tagged COMMUNITY and verified against zip-slip and manifest rules before install.',
  extModalSubmit: 'Validate & Install',
  extModalInstalling: 'Installing...',
  extInstallSuccess: 'Installed extension "{name}" ({id}).',
  extUninstallSuccess: 'Uninstalled extension "{id}".',
  extConfirmUninstall: 'Uninstall extension "{name}" ({id})?',
  updatesTitle: 'Updates',
  updatesCurrentVersion: 'Current version: v{version}',
  updatesCheck: 'Check for Updates',
  updatesChecking: 'Checking…',
  updatesAvailable: 'Version v{version} is available.',
  updatesUpToDate: 'You are on the latest version.',
  updatesDownloadAndRestart: 'Download and Restart',
  updatesDownloading: 'Downloading… ({progress}%)',
  updatesDownloadingUnknown: 'Downloading…',
  updatesInstalling: 'Installing & restarting…',
  updatesDownloadLatest: 'Download Latest Version',
  updatesLinuxDebNote: 'In-app auto-update is not available in this environment (such as .deb packages). Download the latest release from GitHub Releases.',
  updatesBadge: 'v{version} available',
  updatesBadgeTitle: 'Version v{version} is available (click to open Settings)',
  updatesPromptTitle: 'Update Available',
  updatesPromptUpdateNow: 'Update Now',
  updatesPromptOpenDownloadPage: 'Open Download Page',
  updatesPromptLater: 'Later',
  updatesErrorNotPublished: 'No published update manifest (latest.json) was found yet.',
  updatesErrorNetwork: 'Network error. Check your internet connection and try again.',
  updatesErrorSignature: 'Update signature verification failed.',
  updatesErrorGeneric: 'Update failed: {message}',
  updatesErrorUnknown: 'Update failed due to an unknown error.',
};

export const translations: Record<Locale, Translations> = { ja, en };
