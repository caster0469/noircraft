import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { open } from '@tauri-apps/plugin-dialog';
import type {
  BlockSpec,
  ExtensionInfo,
  ExtensionRegistryResult,
  FileTreeNode,
  GitBranch,
  GitFileDiff,
  GitHubAuthStatus,
  GitHubCloneResult,
  GitHubCreateRepoResult,
  GitHubDeviceFlowStart,
  GitHubDevicePollResult,
  GitHubPrDiff,
  GitHubPrListResult,
  GitHubPullRequest,
  GitHubRepoItem,
  GitStatus,
  GradleExitEvent,
  GradleLogEvent,
  GradleTaskResult,
  ItemSpec,
  JdkInfo,
  JdkInstallProgressEvent,
  ModElementKind,
  ModElementsResult,
  ModProjectilesResult,
  ModRecipesResult,
  ModScreensResult,
  ObjAssetBundle,
  ProjectFilesChangedEvent,
  ProjectileSpec,
  ProjectCreatedResult,
  RecipeSpec,
  ScreenSpec,
  TemplateId,
  UpsertElementResult,
  UpsertProjectileResult,
  UpsertRecipeResult,
  UpsertScreenResult,
} from '../types';

export function listTargetExtensions(): Promise<ExtensionInfo[]> {
  return invoke<ExtensionInfo[]>('list_target_extensions');
}

export function fetchExtensionRegistry(
  registryUrl?: string | null,
): Promise<ExtensionRegistryResult> {
  return invoke<ExtensionRegistryResult>('fetch_extension_registry', {
    registryUrl: registryUrl ?? null,
  });
}

export function installExtensionFromZip(
  zipPath: string,
): Promise<ExtensionInfo> {
  return invoke<ExtensionInfo>('install_extension_from_zip', { zipPath });
}

export function installExtensionFromUrl(
  url: string,
  tier?: string | null,
): Promise<ExtensionInfo> {
  return invoke<ExtensionInfo>('install_extension_from_url', {
    url,
    tier: tier ?? null,
  });
}

export function uninstallExtension(extensionId: string): Promise<void> {
  return invoke<void>('uninstall_extension', { extensionId });
}

export function getDefaultProjectsDir(): Promise<string> {
  return invoke<string>('get_default_projects_dir');
}

export function createModProject(params: {
  targetDir: string;
  extensionId: string;
  modId: string;
  modName: string;
  packageName: string;
  modVersion?: string;
  templateId?: TemplateId;
  initGit?: boolean;
}): Promise<ProjectCreatedResult> {
  return invoke<ProjectCreatedResult>('create_mod_project', params);
}

export function listModElements(projectDir: string): Promise<ModElementsResult> {
  return invoke<ModElementsResult>('list_mod_elements', { projectDir });
}

export function upsertModItem(
  projectDir: string,
  itemSpec: ItemSpec,
): Promise<UpsertElementResult> {
  return invoke<UpsertElementResult>('upsert_mod_item', { projectDir, itemSpec });
}

export function upsertModBlock(
  projectDir: string,
  blockSpec: BlockSpec,
): Promise<UpsertElementResult> {
  return invoke<UpsertElementResult>('upsert_mod_block', { projectDir, blockSpec });
}

export function deleteModElement(
  projectDir: string,
  kind: ModElementKind,
  id: string,
): Promise<void> {
  return invoke<void>('delete_mod_element', { projectDir, kind, id });
}

export function listModRecipes(projectDir: string): Promise<ModRecipesResult> {
  return invoke<ModRecipesResult>('list_mod_recipes', { projectDir });
}

export function upsertModRecipe(
  projectDir: string,
  recipeSpec: RecipeSpec,
): Promise<UpsertRecipeResult> {
  return invoke<UpsertRecipeResult>('upsert_mod_recipe', { projectDir, recipeSpec });
}

export function deleteModRecipe(projectDir: string, id: string): Promise<void> {
  return invoke<void>('delete_mod_recipe', { projectDir, id });
}

export function listModScreens(projectDir: string): Promise<ModScreensResult> {
  return invoke<ModScreensResult>('list_mod_screens', { projectDir });
}

export function upsertModScreen(
  projectDir: string,
  screenSpec: ScreenSpec,
): Promise<UpsertScreenResult> {
  return invoke<UpsertScreenResult>('upsert_mod_screen', {
    projectDir,
    screenSpec,
  });
}

export function deleteModScreen(projectDir: string, id: string): Promise<void> {
  return invoke<void>('delete_mod_screen', { projectDir, id });
}

export function listModProjectiles(
  projectDir: string,
): Promise<ModProjectilesResult> {
  return invoke<ModProjectilesResult>('list_mod_projectiles', { projectDir });
}

export function upsertModProjectile(
  projectDir: string,
  spec: ProjectileSpec,
): Promise<UpsertProjectileResult> {
  return invoke<UpsertProjectileResult>('upsert_mod_projectile', {
    projectDir,
    spec,
  });
}

export function deleteModProjectile(
  projectDir: string,
  id: string,
): Promise<void> {
  return invoke<void>('delete_mod_projectile', { projectDir, id });
}

export function detectJdk(requiredMajor: number): Promise<JdkInfo> {
  return invoke<JdkInfo>('detect_jdk', { requiredMajor });
}

export function installJdk(requiredMajor: number): Promise<JdkInfo> {
  return invoke<JdkInfo>('install_jdk', { requiredMajor });
}

export function runGradleTask(params: {
  projectDir: string;
  task: string;
  javaHome: string | null;
}): Promise<GradleTaskResult> {
  return invoke<GradleTaskResult>('run_gradle_task', params);
}

export function stopGradleTask(): Promise<boolean> {
  return invoke<boolean>('stop_gradle_task');
}

export function startProjectWatcher(projectDir: string): Promise<void> {
  return invoke<void>('start_project_watcher', { projectDir });
}

export function stopProjectWatcher(): Promise<void> {
  return invoke<void>('stop_project_watcher');
}

export function readDirTree(rootDir: string): Promise<FileTreeNode> {
  return invoke<FileTreeNode>('read_dir_tree', { rootDir });
}

export function readFile(path: string): Promise<string> {
  return invoke<string>('read_file', { path });
}

export function writeFile(path: string, content: string): Promise<void> {
  return invoke<void>('write_file', { path, content });
}

export function readBinaryPngDataUrl(path: string): Promise<string> {
  return invoke<string>('read_binary_png_data_url', { path });
}

export function loadObjAssetBundle(params: {
  objPath: string;
  mtlPath?: string | null;
  extraTexturePaths?: string[];
}): Promise<ObjAssetBundle> {
  return invoke<ObjAssetBundle>('load_obj_asset_bundle', params);
}

export function inspectModelTextures(params: {
  modelJsonPath: string;
  extraTexturePaths?: string[];
}): Promise<Record<string, string>> {
  return invoke<Record<string, string>>('inspect_model_textures', params);
}

export async function pickDirectory(): Promise<string | null> {
  const selected = await open({ directory: true, multiple: false });
  return typeof selected === 'string' ? selected : null;
}

export async function pickTexturePng(): Promise<string | null> {
  const selected = await open({
    directory: false,
    multiple: false,
    filters: [{ name: 'PNG Image', extensions: ['png'] }],
  });
  return typeof selected === 'string' ? selected : null;
}

export async function pickTexturePngMultiple(): Promise<string[]> {
  const selected = await open({
    directory: false,
    multiple: true,
    filters: [{ name: 'PNG Images', extensions: ['png'] }],
  });
  if (Array.isArray(selected)) return selected;
  if (typeof selected === 'string') return [selected];
  return [];
}

export async function pickModelJson(): Promise<string | null> {
  const selected = await open({
    directory: false,
    multiple: false,
    filters: [{ name: 'Blockbench Model JSON', extensions: ['json'] }],
  });
  return typeof selected === 'string' ? selected : null;
}

export async function pickObjFile(): Promise<string | null> {
  const selected = await open({
    directory: false,
    multiple: false,
    filters: [{ name: 'Wavefront OBJ', extensions: ['obj'] }],
  });
  return typeof selected === 'string' ? selected : null;
}

export async function pickMtlFile(): Promise<string | null> {
  const selected = await open({
    directory: false,
    multiple: false,
    filters: [{ name: 'Wavefront MTL', extensions: ['mtl'] }],
  });
  return typeof selected === 'string' ? selected : null;
}

export async function pickExtensionZip(): Promise<string | null> {
  const selected = await open({
    directory: false,
    multiple: false,
    filters: [{ name: 'Extension ZIP', extensions: ['zip'] }],
  });
  return typeof selected === 'string' ? selected : null;
}

export function listenGradleLog(
  handler: (event: GradleLogEvent) => void,
): Promise<UnlistenFn> {
  return listen<GradleLogEvent>('gradle-log', (e) => handler(e.payload));
}

export function listenGradleExit(
  handler: (event: GradleExitEvent) => void,
): Promise<UnlistenFn> {
  return listen<GradleExitEvent>('gradle-exit', (e) => handler(e.payload));
}

export function listenJdkInstallProgress(
  handler: (event: JdkInstallProgressEvent) => void,
): Promise<UnlistenFn> {
  return listen<JdkInstallProgressEvent>('jdk-install-progress', (e) =>
    handler(e.payload),
  );
}

export function listenProjectFilesChanged(
  handler: (event: ProjectFilesChangedEvent) => void,
): Promise<UnlistenFn> {
  return listen<ProjectFilesChangedEvent>('project-files-changed', (e) =>
    handler(e.payload),
  );
}

export function gitStatus(projectDir: string | null): Promise<GitStatus> {
  return invoke<GitStatus>('git_status', { projectDir });
}

export function gitBranches(projectDir: string): Promise<GitBranch[]> {
  return invoke<GitBranch[]>('git_branches', { projectDir });
}

export function gitCheckout(
  projectDir: string,
  branch: string,
  create: boolean,
): Promise<void> {
  return invoke<void>('git_checkout', { projectDir, branch, create });
}

export function gitDiff(
  projectDir: string,
  path: string,
  staged: boolean,
): Promise<GitFileDiff> {
  return invoke<GitFileDiff>('git_diff', { projectDir, path, staged });
}

export function gitStage(projectDir: string, path: string | null): Promise<void> {
  return invoke<void>('git_stage', { projectDir, path });
}

export function gitUnstage(
  projectDir: string,
  path: string | null,
): Promise<void> {
  return invoke<void>('git_unstage', { projectDir, path });
}

export function gitCommit(projectDir: string, message: string): Promise<void> {
  return invoke<void>('git_commit', { projectDir, message });
}

export function gitPull(projectDir: string): Promise<string> {
  return invoke<string>('git_pull', { projectDir });
}

export function gitPush(projectDir: string): Promise<string> {
  return invoke<string>('git_push', { projectDir });
}

export function gitInitRepo(projectDir: string): Promise<void> {
  return invoke<void>('git_init_repo', { projectDir });
}

export function githubListPrs(
  projectDir: string | null,
  state?: 'all' | 'open' | 'merged',
): Promise<GitHubPrListResult> {
  return invoke<GitHubPrListResult>('github_list_prs', {
    projectDir,
    state: state ?? 'all',
  });
}

export function githubCreatePr(params: {
  projectDir: string;
  title: string;
  body: string;
  base: string;
  draft: boolean;
}): Promise<GitHubPullRequest> {
  return invoke<GitHubPullRequest>('github_create_pr', params);
}

export function githubGetPrDiff(
  projectDir: string,
  prNumber: number,
): Promise<GitHubPrDiff> {
  return invoke<GitHubPrDiff>('github_get_pr_diff', { projectDir, prNumber });
}

export function githubStartDeviceAuth(): Promise<GitHubDeviceFlowStart> {
  return invoke<GitHubDeviceFlowStart>('github_start_device_auth');
}

export function githubPollDeviceAuth(): Promise<GitHubDevicePollResult> {
  return invoke<GitHubDevicePollResult>('github_poll_device_auth');
}

export function githubCancelDeviceAuth(): Promise<void> {
  return invoke<void>('github_cancel_device_auth');
}

export function githubGetUser(): Promise<GitHubAuthStatus> {
  return invoke<GitHubAuthStatus>('github_get_user');
}

export function githubLogout(): Promise<GitHubAuthStatus> {
  return invoke<GitHubAuthStatus>('github_logout');
}

export function githubOpenUrl(url: string): Promise<void> {
  return invoke<void>('github_open_url', { url });
}

export function githubListRepos(query?: string): Promise<GitHubRepoItem[]> {
  return invoke<GitHubRepoItem[]>('github_list_repos', {
    query: query ?? null,
  });
}

export function githubCloneRepo(params: {
  cloneUrl: string;
  targetDir?: string | null;
}): Promise<GitHubCloneResult> {
  return invoke<GitHubCloneResult>('github_clone_repo', {
    cloneUrl: params.cloneUrl,
    targetDir: params.targetDir ?? null,
  });
}

export function githubCreateRepo(params: {
  projectDir?: string | null;
  name: string;
  isPrivate: boolean;
  description?: string | null;
}): Promise<GitHubCreateRepoResult> {
  return invoke<GitHubCreateRepoResult>('github_create_repo', {
    projectDir: params.projectDir ?? null,
    name: params.name,
    isPrivate: params.isPrivate,
    description: params.description ?? null,
  });
}

export async function isAutoUpdateSupported(): Promise<boolean> {
  try {
    return await invoke<boolean>('is_auto_update_supported');
  } catch {
    return false;
  }
}


