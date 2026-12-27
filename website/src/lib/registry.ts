import bundledRegistryJson from '../../../registry/registry.json';
import type {
  ExtensionTier,
  RegistryExtensionEntry,
  RegistrySource,
} from '../types';

export const RAW_REGISTRY_URL =
  'https://raw.githubusercontent.com/caster0469/noircraft/main/registry/registry.json';

function normalizeTier(value: unknown): ExtensionTier {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower === 'official') return 'official';
    if (lower === 'verified') return 'verified';
  }
  return 'community';
}

function normalizeEntries(raw: unknown): RegistryExtensionEntry[] {
  if (!Array.isArray(raw)) {
    throw new Error('Invalid registry format: expected an array');
  }

  return raw
    .filter((item): item is Record<string, unknown> => {
      return (
        item !== null &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).id === 'string' &&
        typeof (item as Record<string, unknown>).name === 'string'
      );
    })
    .map((item) => ({
      id: String(item.id),
      name: String(item.name),
      description: typeof item.description === 'string' ? item.description : '',
      loader: typeof item.loader === 'string' ? item.loader : 'forge',
      mcVersion: typeof item.mcVersion === 'string' ? item.mcVersion : '-',
      javaVersion:
        typeof item.javaVersion === 'number' && Number.isFinite(item.javaVersion)
          ? item.javaVersion
          : 17,
      tier: normalizeTier(item.tier),
      author: typeof item.author === 'string' ? item.author : 'Community',
      repoUrl:
        typeof item.repoUrl === 'string'
          ? item.repoUrl
          : 'https://github.com/caster0469/noircraft',
      downloadUrl: typeof item.downloadUrl === 'string' ? item.downloadUrl : '',
      version: typeof item.version === 'string' ? item.version : '0.0.0',
      status: item.status === 'coming_soon' ? 'coming_soon' : 'available',
    }));
}

export function getBundledRegistry(): RegistryExtensionEntry[] {
  return normalizeEntries(bundledRegistryJson);
}

export async function fetchRegistryWithFallback(
  timeoutMs = 8000,
): Promise<{ entries: RegistryExtensionEntry[]; source: RegistrySource }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(RAW_REGISTRY_URL, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json: unknown = await res.json();
    const entries = normalizeEntries(json);
    if (entries.length === 0) {
      throw new Error('Registry is empty');
    }
    return { entries, source: 'live' };
  } catch {
    return { entries: getBundledRegistry(), source: 'bundled' };
  } finally {
    window.clearTimeout(timer);
  }
}
