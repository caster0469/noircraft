export type Locale = 'ja' | 'en';
export type ThemeMode = 'dark' | 'light';
export type ExtensionTier = 'official' | 'verified' | 'community';
export type ExtensionFilter = 'all' | 'official' | 'verified';

export interface RegistryExtensionEntry {
  id: string;
  name: string;
  description: string;
  loader: string;
  mcVersion: string;
  javaVersion: number;
  tier: ExtensionTier;
  author: string;
  repoUrl: string;
  downloadUrl: string;
  version: string;
  status: 'available' | 'coming_soon';
}

export type RegistrySource = 'live' | 'bundled';

export interface ReleaseAssetLink {
  url: string;
  size: string | null;
}

export interface ReleaseInfo {
  loaded: boolean;
  hasRelease: boolean;
  version: string | null;
  windows: ReleaseAssetLink;
  macos: ReleaseAssetLink;
  linux: ReleaseAssetLink;
}
