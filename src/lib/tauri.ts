import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { open } from '@tauri-apps/plugin-dialog';
import type {
  ExtensionInfo,
  FileTreeNode,
  GradleExitEvent,
  GradleLogEvent,
  GradleTaskResult,
  JdkInfo,
  JdkInstallProgressEvent,
  ProjectCreatedResult,
  TemplateId,
} from '../types';

export function listTargetExtensions(): Promise<ExtensionInfo[]> {
  return invoke<ExtensionInfo[]>('list_target_extensions');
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

export function readDirTree(rootDir: string): Promise<FileTreeNode> {
  return invoke<FileTreeNode>('read_dir_tree', { rootDir });
}

export function readFile(path: string): Promise<string> {
  return invoke<string>('read_file', { path });
}

export function writeFile(path: string, content: string): Promise<void> {
  return invoke<void>('write_file', { path, content });
}

export async function pickDirectory(): Promise<string | null> {
  const selected = await open({ directory: true, multiple: false });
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
