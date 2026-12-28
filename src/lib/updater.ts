import { useSyncExternalStore } from 'react';
import { relaunch } from '@tauri-apps/plugin-process';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { translations, type Locale, type Translations } from '../i18n';
import type { UpdaterState } from '../types';
import { githubOpenUrl, isAutoUpdateSupported } from './tauri';

export const RELEASES_LATEST_URL =
  'https://github.com/caster0469/noircraft/releases/latest';

export interface UpdaterSnapshot {
  updater: UpdaterState;
  showUpdatePrompt: boolean;
}

let snapshot: UpdaterSnapshot = {
  updater: { status: 'idle', autoUpdateSupported: false },
  showUpdatePrompt: false,
};

let activeLocale: Locale = 'ja';
let pendingUpdate: Update | null = null;
let startupCheckStarted = false;
let startupPromptShown = false;
let inFlightCheck: Promise<void> | null = null;
let manualCheckRequested = false;

const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function updateSnapshot(
  updater:
    | Partial<UpdaterSnapshot>
    | ((prev: UpdaterSnapshot) => Partial<UpdaterSnapshot>),
): void {
  const patch = typeof updater === 'function' ? updater(snapshot) : updater;
  snapshot = { ...snapshot, ...patch };
  emit();
}

export function setUpdaterLocale(locale: Locale): void {
  activeLocale = locale;
}

export function getUpdaterSnapshot(): UpdaterSnapshot {
  return snapshot;
}

export function subscribeUpdater(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useUpdater(): UpdaterSnapshot {
  return useSyncExternalStore(
    subscribeUpdater,
    getUpdaterSnapshot,
    getUpdaterSnapshot,
  );
}

export function dismissUpdatePrompt(): void {
  updateSnapshot({ showUpdatePrompt: false });
}

function getTranslations(): Translations {
  return translations[activeLocale];
}

function formatUpdaterError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  const t = getTranslations();

  if (
    lower.includes('latest.json') ||
    lower.includes('404') ||
    lower.includes('not found') ||
    lower.includes('valid release json')
  ) {
    return t.updatesErrorNotPublished;
  }

  if (
    lower.includes('signature') ||
    lower.includes('pubkey') ||
    lower.includes('minisign') ||
    lower.includes('verify')
  ) {
    return t.updatesErrorSignature;
  }

  if (
    lower.includes('network') ||
    lower.includes('timed out') ||
    lower.includes('timeout') ||
    lower.includes('dns') ||
    lower.includes('connect') ||
    lower.includes('error sending request') ||
    lower.includes('econnrefused') ||
    lower.includes('enotfound')
  ) {
    return t.updatesErrorNetwork;
  }

  const firstLine = raw.split(/\r?\n/)[0]?.trim() ?? '';
  const summary =
    firstLine.length > 120 ? `${firstLine.slice(0, 117)}...` : firstLine;
  return summary
    ? t.updatesErrorGeneric.replace('{message}', summary)
    : t.updatesErrorUnknown;
}

export async function checkForUpdates(options?: {
  silent?: boolean;
}): Promise<void> {
  const silent = options?.silent ?? false;
  const current = snapshot.updater;

  if (current.status === 'downloading' || current.status === 'installing') {
    return;
  }

  if (silent) {
    if (startupCheckStarted || inFlightCheck) return;
    startupCheckStarted = true;
  } else {
    manualCheckRequested = true;
    if (inFlightCheck) {
      updateSnapshot((state) => ({
        updater: {
          ...state.updater,
          status: 'checking',
          errorMessage: undefined,
        },
      }));
      return inFlightCheck;
    }
    updateSnapshot((state) => ({
      updater: {
        ...state.updater,
        status: 'checking',
        errorMessage: undefined,
      },
    }));
  }

  const isStartupCheck = silent && !manualCheckRequested;

  inFlightCheck = (async () => {
    let autoUpdateSupported = snapshot.updater.autoUpdateSupported;
    try {
      autoUpdateSupported = await isAutoUpdateSupported();
      const update = await check();
      if (update) {
        pendingUpdate = update;
        const shouldPrompt = isStartupCheck && !startupPromptShown;
        if (shouldPrompt) {
          startupPromptShown = true;
        }
        updateSnapshot({
          updater: {
            status: 'available',
            availableVersion: update.version,
            autoUpdateSupported,
          },
          ...(shouldPrompt ? { showUpdatePrompt: true } : {}),
        });
      } else {
        pendingUpdate = null;
        updateSnapshot({
          updater: {
            status: manualCheckRequested ? 'upToDate' : 'idle',
            autoUpdateSupported,
          },
        });
      }
    } catch (error) {
      if (!manualCheckRequested) {
        updateSnapshot((state) => ({
          updater: {
            ...state.updater,
            autoUpdateSupported,
          },
        }));
        return;
      }
      updateSnapshot({
        updater: {
          status: 'error',
          errorMessage: formatUpdaterError(error),
          autoUpdateSupported,
        },
      });
    }
  })().finally(() => {
    inFlightCheck = null;
    manualCheckRequested = false;
  });

  return inFlightCheck;
}

export async function downloadAndInstallUpdate(): Promise<void> {
  const current = snapshot.updater;
  if (
    !pendingUpdate ||
    !current.autoUpdateSupported ||
    current.status === 'downloading' ||
    current.status === 'installing'
  ) {
    return;
  }

  let downloaded = 0;
  let total: number | undefined;

  updateSnapshot({
    updater: {
      ...current,
      status: 'downloading',
      downloadedBytes: 0,
      totalBytes: undefined,
      errorMessage: undefined,
    },
  });

  try {
    await pendingUpdate.downloadAndInstall((event) => {
      if (event.event === 'Started') {
        total = event.data.contentLength ?? undefined;
        downloaded = 0;
        updateSnapshot((state) => ({
          updater: {
            ...state.updater,
            status: 'downloading',
            downloadedBytes: 0,
            totalBytes: total,
          },
        }));
      } else if (event.event === 'Progress') {
        downloaded += event.data.chunkLength;
        updateSnapshot((state) => ({
          updater: {
            ...state.updater,
            status: 'downloading',
            downloadedBytes: downloaded,
            totalBytes: total,
          },
        }));
      } else if (event.event === 'Finished') {
        updateSnapshot((state) => ({
          updater: {
            ...state.updater,
            status: 'installing',
          },
        }));
      }
    });
    updateSnapshot((state) => ({
      updater: {
        ...state.updater,
        status: 'installing',
      },
    }));
    await relaunch();
  } catch (error) {
    updateSnapshot((state) => ({
      updater: {
        ...state.updater,
        status: 'error',
        errorMessage: formatUpdaterError(error),
      },
    }));
  }
}

export function openReleaseDownloadPage(): void {
  void githubOpenUrl(RELEASES_LATEST_URL).catch(() => {});
}
