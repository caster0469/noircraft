export type EditorMode = 'gui' | 'code';
export type ThemeMode = 'dark' | 'light';
export type TemplateId = 'blank' | 'starter-item';
export type NewProjectTab = 'beginner' | 'pro';

export interface ExtensionTask {
  id: string;
  label: string;
  gradleTask: string;
}

export interface ExtensionPaths {
  modsToml: string;
  recipesDir: string;
  modelsDir: string;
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

export interface FileTreeNode {
  name: string;
  path: string;
  isDir: boolean;
  children: FileTreeNode[];
}
