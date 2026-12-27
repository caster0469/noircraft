import { RELEASES_URL } from '../i18n';
import type { ReleaseInfo } from '../types';

const RELEASE_API_URL =
  'https://api.github.com/repos/caster0469/noircraft/releases/latest';

function formatBytes(bytes: unknown): string | null {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return null;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export function getDefaultReleaseInfo(): ReleaseInfo {
  return {
    loaded: false,
    hasRelease: false,
    version: null,
    windows: { url: RELEASES_URL, size: null },
    macos: { url: RELEASES_URL, size: null },
    linux: { url: RELEASES_URL, size: null },
  };
}

interface GitHubAsset {
  name?: unknown;
  browser_download_url?: unknown;
  size?: unknown;
}

function findAsset(
  assets: GitHubAsset[],
  matchers: Array<(name: string) => boolean>,
  fallbackUrl: string,
) {
  for (const match of matchers) {
    const found = assets.find(
      (asset) =>
        typeof asset.name === 'string' && match(asset.name.toLowerCase()),
    );
    if (found && typeof found.browser_download_url === 'string') {
      return {
        url: found.browser_download_url,
        size: formatBytes(found.size),
      };
    }
  }
  return { url: fallbackUrl, size: null };
}

export async function fetchLatestRelease(
  timeoutMs = 6000,
): Promise<ReleaseInfo> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(RELEASE_API_URL, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ...getDefaultReleaseInfo(), loaded: true };
    }
    const data = (await res.json()) as {
      tag_name?: unknown;
      name?: unknown;
      html_url?: unknown;
      assets?: unknown;
    };
    const fallbackUrl =
      typeof data.html_url === 'string' ? data.html_url : RELEASES_URL;
    const version =
      typeof data.tag_name === 'string'
        ? data.tag_name
        : typeof data.name === 'string'
          ? data.name
          : null;
    const assets = Array.isArray(data.assets)
      ? (data.assets as GitHubAsset[])
      : [];

    return {
      loaded: true,
      hasRelease: Boolean(version),
      version,
      windows: findAsset(
        assets,
        [
          (n) => n.endsWith('-setup.exe'),
          (n) => n.endsWith('.msi'),
          (n) => n.endsWith('.exe'),
        ],
        fallbackUrl,
      ),
      macos: findAsset(
        assets,
        [
          (n) => n.endsWith('aarch64.dmg'),
          (n) => n.endsWith('.dmg'),
        ],
        fallbackUrl,
      ),
      linux: findAsset(
        assets,
        [
          (n) => n.endsWith('amd64.deb'),
          (n) => n.endsWith('.appimage'),
          (n) => n.endsWith('.deb'),
        ],
        fallbackUrl,
      ),
    };
  } catch {
    return { ...getDefaultReleaseInfo(), loaded: true };
  } finally {
    window.clearTimeout(timer);
  }
}
