export type EditorMode = 'gui' | 'code';
export type ThemeMode = 'dark' | 'light';
export type TemplateId = 'blank' | 'starter-item';
export type NewProjectTab = 'beginner' | 'pro' | 'github';
export type SidebarView =
  | 'explorer'
  | 'elements'
  | 'git'
  | 'extensions'
  | 'run'
  | 'settings';
export type BottomPanelTab = 'console' | 'problems';
export type WorkshopSection = 'items' | 'blocks';
export type ExtensionTier = 'official' | 'verified' | 'community';
export type ExtensionSource = 'bundled' | 'user';
export type ExtensionFilter =
  | 'all'
  | 'installed'
  | 'registry'
  | ExtensionTier;

export interface ExtensionTask {
  id: string;
  label: string;
  gradleTask: string;
}

export interface ExtensionPaths {
  modsToml: string;
  recipesDir: string;
  modelsDir: string;
  blockstatesDir?: string;
  texturesDir?: string;
  langDir: string;
  javaDir: string;
}

export interface ExtensionInfo {
  id: string;
  name: string;
  loader: string;
  mcVersion: string;
  loaderVersion: string;
  javaVersion: number;
  tasks: ExtensionTask[];
  paths?: ExtensionPaths | null;
  version?: string | null;
  author?: string | null;
  description?: string | null;
  repoUrl?: string | null;
  tier?: ExtensionTier | string | null;
  source?: ExtensionSource | string | null;
}

export interface RegistryExtensionEntry {
  id: string;
  name: string;
  description: string;
  loader: string;
  mcVersion: string;
  javaVersion: number;
  tier: 'official' | 'verified' | string;
  author: string;
  repoUrl: string;
  downloadUrl: string;
  version: string;
  status: 'available' | 'coming_soon' | string;
}

export interface ExtensionRegistryResult {
  entries: RegistryExtensionEntry[];
  source: 'remote' | 'bundled' | string;
  registryUrl: string;
  fallbackReason?: string | null;
}

export interface ProjectMeta {
  modId: string;
  modName: string;
  modVersion: string;
  templateId: TemplateId;
}

export interface ProjectCreatedResult {
  projectDir: string;
  mainFile: string;
  modId: string;
  modName: string;
  modVersion: string;
  templateId: string;
}

export interface JdkInfo {
  found: boolean;
  version: string | null;
  path: string | null;
}

export interface JdkInstallProgressEvent {
  stage: 'downloading' | 'extracting' | 'done' | 'error';
  downloaded: number;
  total: number | null;
  percent: number | null;
  message: string;
}

export type RunStatus = 'idle' | 'preparing' | 'running' | 'error';

export interface GradleLogEvent {
  stream: 'stdout' | 'stderr' | 'system';
  line: string;
}

export interface GradleExitEvent {
  task: string;
  code: number | null;
  success: boolean;
  cancelled: boolean;
}

export interface GradleTaskResult {
  code: number | null;
  success: boolean;
  cancelled: boolean;
}

export interface ProjectFilesChangedEvent {
  projectDir: string;
  paths: string[];
}

export type ProblemCategory =
  | 'java_compile'
  | 'json_syntax'
  | 'crash'
  | 'jdk'
  | 'general';

export interface ProblemEntry {
  id: string;
  severity: 'error' | 'warning';
  message: string;
  source: string;
  category?: ProblemCategory;
  filePath?: string;
  displayPath?: string;
  line?: number;
  column?: number;
}

export interface CodeJumpTarget {
  filePath: string;
  line: number;
  column?: number;
  nonce: number;
}

export interface FileTreeNode {
  name: string;
  path: string;
  isDir: boolean;
  children: FileTreeNode[];
}

export type ModElementKind = 'item' | 'block';

export type ItemModelFormat = '2d_png' | 'blockbench_json' | 'blender_obj';
export type BlockModelFormat = 'cube_all' | 'cube_faces' | 'blockbench_json' | 'blender_obj';
export type ModelFormat = ItemModelFormat | BlockModelFormat;
export type HoldPose = 'one_hand' | 'two_hand';
export type FaceDir = 'up' | 'down' | 'north' | 'south' | 'east' | 'west';
export type PreviewPoseMode = 'free' | 'firstperson' | 'thirdperson' | 'gui' | 'ground';
export type DisplayTransformSlot =
  | 'firstperson_righthand'
  | 'thirdperson_righthand'
  | 'gui'
  | 'ground';

export interface DisplayTransform {
  rotation: [number, number, number];
  translation: [number, number, number];
  scale: [number, number, number];
}

export type ModelDisplayTransforms = Partial<Record<DisplayTransformSlot, DisplayTransform>>;

export interface FaceTextureInput {
  sourcePath?: string | null;
  base64Data?: string | null;
}

export type BlockFaceTextures = Partial<Record<FaceDir, FaceTextureInput>>;

export interface ObjAssetBundle {
  objText: string;
  objPath: string;
  mtlText: string | null;
  mtlPath: string | null;
  textures: Record<string, string>;
}

export interface ObjAssetOverride {
  objPath: string;
  mtlPath?: string | null;
  extraTexturePaths?: string[];
  extraTextureUrls?: Record<string, string>;
}

export interface ElementDraftPreview {
  modelFormat: ModelFormat;
  holdPose: HoldPose;
  display: ModelDisplayTransforms;
  modelJsonOverride: string | null;
  objAssetOverride: ObjAssetOverride | null;
  faceTextureUrls: Partial<Record<FaceDir, string>> | null;
  extraTextureUrls: Record<string, string>;
}

export type CreativeTabId =
  | 'BUILDING_BLOCKS'
  | 'COLORED_BLOCKS'
  | 'NATURAL_BLOCKS'
  | 'FUNCTIONAL_BLOCKS'
  | 'REDSTONE_BLOCKS'
  | 'TOOLS_AND_UTILITIES'
  | 'COMBAT'
  | 'FOOD_AND_DRINKS'
  | 'INGREDIENTS'
  | 'SPAWN_EGGS'
  | 'NONE';

export type ToolType = 'sword' | 'pickaxe' | 'axe' | 'shovel' | 'hoe';
export type ToolTier = 'wood' | 'stone' | 'iron' | 'diamond' | 'gold' | 'netherite';

export interface FoodSpec {
  nutrition: number;
  saturation: number;
  alwaysEat: boolean;
}

export interface ToolSpec {
  toolType: ToolType;
  tier: ToolTier;
  attackDamage: number;
  attackSpeed: number;
  durability?: number | null;
}

export interface ItemSpec {
  id: string;
  nameJa: string;
  nameEn: string;
  maxStackSize: number;
  creativeTab: CreativeTabId;
  food?: FoodSpec | null;
  tool?: ToolSpec | null;
  textureSourcePath?: string | null;
  textureBase64?: string | null;
  holdPose?: HoldPose;
  modelFormat?: ItemModelFormat;
  modelSourcePath?: string | null;
  objSourcePath?: string | null;
  mtlSourcePath?: string | null;
  extraTexturePaths?: string[];
  display?: ModelDisplayTransforms | null;
}

export interface BlockSpec {
  id: string;
  nameJa: string;
  nameEn: string;
  strength: number;
  resistance?: number | null;
  requiresTool: boolean;
  creativeTab: CreativeTabId;
  textureSourcePath?: string | null;
  textureBase64?: string | null;
  modelFormat?: BlockModelFormat;
  faceTextures?: BlockFaceTextures | null;
  modelSourcePath?: string | null;
  objSourcePath?: string | null;
  mtlSourcePath?: string | null;
  extraTexturePaths?: string[];
  display?: ModelDisplayTransforms | null;
}

export interface ModElementEntry {
  kind: ModElementKind;
  id: string;
  nameJa: string;
  nameEn: string;
  creativeTab: CreativeTabId;
  managed: boolean;
  codeFilePath: string;
  modelPath: string;
  texturePath: string;
  textureDataUrl: string | null;
  maxStackSize: number | null;
  food: FoodSpec | null;
  tool: ToolSpec | null;
  strength: number | null;
  resistance: number | null;
  requiresTool: boolean | null;
  modelFormat: ModelFormat;
  holdPose: HoldPose | null;
  display: ModelDisplayTransforms | null;
  objModelPath: string | null;
  mtlModelPath: string | null;
  faceTextureUrls: Partial<Record<FaceDir, string>> | null;
}

export interface ModElementsResult {
  modId: string;
  mainFile: string;
  items: ModElementEntry[];
  blocks: ModElementEntry[];
}

export interface UpsertElementResult {
  id: string;
  kind: ModElementKind;
  mainFile: string;
  writtenFiles: string[];
}

export type RecipeType =
  | 'minecraft:crafting_shaped'
  | 'minecraft:crafting_shapeless';

export type RecipeCategory = 'misc' | 'building' | 'equipment' | 'redstone';

export interface RecipeSpec {
  id: string;
  type: RecipeType;
  category: RecipeCategory;
  group?: string | null;
  grid: (string | null)[];
  resultItem: string;
  resultCount: number;
}

export interface ModRecipeEntry {
  id: string;
  filePath: string;
  type: string;
  managed: boolean;
  category: RecipeCategory;
  group: string | null;
  grid: (string | null)[];
  resultItem: string;
  resultCount: number;
  rawJson: string;
}

export interface ModRecipesResult {
  modId: string;
  recipesDir: string;
  recipes: ModRecipeEntry[];
}

export interface UpsertRecipeResult {
  id: string;
  filePath: string;
  json: string;
}

export interface RecipeDraft {
  id: string;
  type: RecipeType;
  category: RecipeCategory;
  group: string;
  grid: (string | null)[];
  resultItem: string;
  resultCount: number;
}

export type PaletteItem = {
  id: string;
  label: string;
  source: 'mod' | 'vanilla' | 'custom';
  textureUrl: string | null;
  kind?: ModElementKind;
};

export type ScreenWidgetType =
  | 'slot'
  | 'button'
  | 'label'
  | 'progress'
  | 'player_inventory';

export interface ScreenWidget {
  id: string;
  type: ScreenWidgetType;
  x: number;
  y: number;
  w: number;
  h: number;
  slotIndex?: number | null;
  label?: string | null;
  eventHook?: string | null;
}

export interface ScreenSpec {
  id: string;
  title: string;
  width: number;
  height: number;
  widgets: ScreenWidget[];
}

export type ScreenViewMode = 'gui' | 'split' | 'code';
export type ScreenJavaTab = 'screen' | 'menu';

export interface ModScreenEntry {
  id: string;
  title: string;
  width: number;
  height: number;
  widgets: ScreenWidget[];
  filePath: string;
  texturePath: string;
  textureDataUrl: string | null;
  className: string;
  modMenusPath: string;
  menuClassPath: string;
  screenClassPath: string;
  managed: boolean;
  rawJson: string;
}

export interface ModScreensResult {
  modId: string;
  layoutsDir: string;
  texturesDir: string;
  screens: ModScreenEntry[];
}

export interface UpsertScreenResult {
  id: string;
  filePath: string;
  texturePath: string;
  textureDataUrl: string;
  json: string;
  className: string;
  modMenusPath: string;
  menuClassPath: string;
  screenClassPath: string;
  writtenFiles: string[];
}

export interface ScreenDraft {
  id: string;
  title: string;
  width: number;
  height: number;
  widgets: ScreenWidget[];
}

export type ProjectileMode = 'throwable' | 'ranged';
export type WeaponHoldPose = 'one_hand' | 'two_hand';
export type WeaponModelSource = '2d' | 'blockbench' | 'blender_obj';

export interface ProjectileSpec {
  id: string;
  nameJa: string;
  nameEn: string;
  mode: ProjectileMode;
  holdPose: WeaponHoldPose;
  modelSource: WeaponModelSource;
  muzzleOffset: [number, number, number];
  damage: number;
  maxRange: number;
  velocity: number;
  spreadDegrees: number;
  gravity: boolean;
  cooldownTicks: number;
  pelletCount: number;
  consumeOnUse: boolean;
  ammoItemId?: string | null;
  explosionPower: number;
  textureSourcePath?: string | null;
  textureBase64?: string | null;
}

export interface ModProjectileEntry {
  id: string;
  nameJa: string;
  nameEn: string;
  mode: ProjectileMode;
  holdPose: WeaponHoldPose;
  modelSource: WeaponModelSource;
  muzzleOffset: [number, number, number];
  damage: number;
  maxRange: number;
  velocity: number;
  spreadDegrees: number;
  gravity: boolean;
  cooldownTicks: number;
  pelletCount: number;
  consumeOnUse: boolean;
  ammoItemId: string | null;
  explosionPower: number;
  filePath: string;
  modelPath: string;
  texturePath: string;
  textureDataUrl: string | null;
  className: string;
  modEntitiesPath: string;
  modItemsPath: string;
  entityClassPath: string;
  weaponClassPath: string;
  managed: boolean;
  rawJson: string;
}

export interface ModProjectilesResult {
  modId: string;
  specsDir: string;
  projectiles: ModProjectileEntry[];
}

export interface UpsertProjectileResult {
  id: string;
  filePath: string;
  modelPath: string;
  texturePath: string;
  textureDataUrl: string | null;
  json: string;
  className: string;
  modEntitiesPath: string;
  modItemsPath: string;
  entityClassPath: string;
  weaponClassPath: string;
  writtenFiles: string[];
}

export interface ProjectileDraft {
  id: string;
  nameJa: string;
  nameEn: string;
  mode: ProjectileMode;
  holdPose: WeaponHoldPose;
  modelSource: WeaponModelSource;
  muzzleOffset: [number, number, number];
  damage: number;
  maxRange: number;
  velocity: number;
  spreadDegrees: number;
  gravity: boolean;
  cooldownTicks: number;
  pelletCount: number;
  consumeOnUse: boolean;
  ammoItemId: string;
  explosionPower: number;
  textureSourcePath: string | null;
  textureBase64: string | null;
}

export interface BallisticsOverlayParams {
  visible: boolean;
  muzzleOffset: [number, number, number];
  velocity: number;
  spreadDegrees: number;
  gravity: boolean;
  maxRange: number;
  pelletCount: number;
}

export type GitRepoState =
  | 'ready'
  | 'noWorkspace'
  | 'gitNotInstalled'
  | 'notARepository';

export type GitChangeStatus =
  | 'modified'
  | 'added'
  | 'deleted'
  | 'renamed'
  | 'copied'
  | 'unmerged'
  | 'untracked';

export interface GitChange {
  path: string;
  fullPath: string;
  staged: boolean;
  status: GitChangeStatus;
}

export interface GitStatus {
  state: GitRepoState;
  branch: string | null;
  remoteUrl: string | null;
  ahead: number;
  behind: number;
  changes: GitChange[];
}

export interface GitBranch {
  name: string;
  current: boolean;
}

export interface GitFileDiff {
  path: string;
  staged: boolean;
  before: string;
  after: string;
  isBinary: boolean;
  status: string;
}

export type PrRepoState =
  | 'ready'
  | 'notAuthenticated'
  | 'noWorkspace'
  | 'notARepository'
  | 'notGitHubRemote';

export interface GitHubPullRequest {
  number: number;
  title: string;
  body: string;
  state: 'open' | 'merged' | 'closed' | string;
  headRef: string;
  baseRef: string;
  author: string;
  draft: boolean;
  mergedAt: string | null;
  htmlUrl: string;
  updatedAt: string;
}

export interface GitHubPrListResult {
  state: PrRepoState;
  owner: string | null;
  repo: string | null;
  defaultBranch: string | null;
  branches: string[];
  authSource: string | null;
  setupHint: string | null;
  pullRequests: GitHubPullRequest[];
}

export interface GitHubPrDiffFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch: string | null;
}

export interface GitHubPrDiff {
  number: number;
  rawDiff: string;
  files: GitHubPrDiffFile[];
}

export type DiffTarget =
  | { kind: 'file'; path: string; staged: boolean; status: string }
  | { kind: 'pr'; pr: GitHubPullRequest };

export interface GitHubUser {
  login: string;
  avatarUrl: string;
  name: string | null;
}

export interface GitHubAuthStatus {
  authenticated: boolean;
  user: GitHubUser | null;
  authSource: string | null;
}

export interface GitHubDeviceFlowStart {
  userCode: string;
  verificationUri: string;
  expiresIn: number;
  interval: number;
}

export type GitHubDevicePollResult =
  | { status: 'pending' }
  | { status: 'slowDown'; interval: number }
  | { status: 'authorized'; user: GitHubUser }
  | { status: 'expired' }
  | { status: 'denied' };

export interface GitHubRepoItem {
  name: string;
  fullName: string;
  private: boolean;
  updatedAt: string;
  cloneUrl: string;
  defaultBranch: string;
  description: string | null;
  alreadyCloned: boolean;
  localPath: string | null;
}

export interface GitHubCloneResult {
  projectDir: string;
  repoName: string;
  alreadyExisted: boolean;
}

export interface GitHubCreateRepoResult {
  name: string;
  fullName: string;
  cloneUrl: string;
  htmlUrl: string;
  private: boolean;
  originConnected: boolean;
  pushed: boolean;
  pushError: string | null;
}

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'upToDate'
  | 'available'
  | 'downloading'
  | 'installing'
  | 'error';

export interface UpdaterState {
  status: UpdateStatus;
  availableVersion?: string;
  downloadedBytes?: number;
  totalBytes?: number;
  errorMessage?: string;
  autoUpdateSupported: boolean;
}

