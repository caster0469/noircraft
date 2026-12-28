import { useEffect, useRef } from 'react';
import { version as appVersion } from '../../package.json';
import type { Locale, Translations } from '../i18n';
import {
  checkForUpdates,
  downloadAndInstallUpdate,
  openReleaseDownloadPage,
} from '../lib/updater';
import type { JdkInfo, ThemeMode, UpdaterState } from '../types';
import { DownloadIcon, ExternalLinkIcon, RefreshIcon } from './Icons';

interface SettingsSidebarProps {
  t: Translations;
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode) => void;
  locale: Locale;
  onSetLocale: (locale: Locale) => void;
  jdkInfo: JdkInfo | null;
  onRecheckJdk: () => void;
  jdkChecking: boolean;
  updater: UpdaterState;
  focusUpdatesTick?: number;
}

export function SettingsSidebar({
  t,
  theme,
  onSetTheme,
  locale,
  onSetLocale,
  jdkInfo,
  onRecheckJdk,
  jdkChecking,
  updater,
  focusUpdatesTick = 0,
}: SettingsSidebarProps) {
  const updateSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusUpdatesTick <= 0) return;
    updateSectionRef.current?.scrollIntoView({ block: 'nearest' });
  }, [focusUpdatesTick]);

  const progress =
    updater.totalBytes !== undefined && updater.totalBytes > 0
      ? Math.min(
          100,
          Math.round(((updater.downloadedBytes ?? 0) / updater.totalBytes) * 100),
        )
      : undefined;

  const isUpdateBusy =
    updater.status === 'downloading' || updater.status === 'installing';

  return (
    <aside className="sidebar">
      <div className="sidebar-heading">
        <h2>{t.settingsTitle}</h2>
      </div>

      <div className="sidebar-body">
        <div className="sidebar-section">
          <div className="settings-row">
            <label>{t.settingsThemeLabel}</label>
            <div className="settings-segment" role="group" aria-label={t.settingsThemeLabel}>
              <button
                type="button"
                aria-pressed={theme === 'dark'}
                onClick={() => onSetTheme('dark')}
              >
                {t.themeDark}
              </button>
              <button
                type="button"
                aria-pressed={theme === 'light'}
                onClick={() => onSetTheme('light')}
              >
                {t.themeLight}
              </button>
            </div>
          </div>

          <div className="settings-row">
            <label>{t.settingsLocaleLabel}</label>
            <div className="settings-segment" role="group" aria-label={t.settingsLocaleLabel}>
              <button
                type="button"
                aria-pressed={locale === 'ja'}
                onClick={() => onSetLocale('ja')}
              >
                日本語
              </button>
              <button
                type="button"
                aria-pressed={locale === 'en'}
                onClick={() => onSetLocale('en')}
              >
                English
              </button>
            </div>
          </div>
        </div>

        <div className="sidebar-section">
          <dl className="run-dl">
            <dt>{t.settingsJdkPathLabel}</dt>
            <dd>{jdkInfo?.path ?? t.settingsNotDetected}</dd>
          </dl>
          <button
            type="button"
            className="btn btn-compact"
            disabled={jdkChecking}
            onClick={onRecheckJdk}
            style={{ marginTop: 8, width: '100%' }}
          >
            {t.recheckJdk}
          </button>
        </div>

        <div
          ref={updateSectionRef}
          className="sidebar-section"
          aria-labelledby="update-settings-title"
        >
          <div className="sidebar-section-label">
            <span id="update-settings-title">{t.updatesTitle}</span>
          </div>
          <p className="settings-update-desc">
            {t.updatesCurrentVersion.replace('{version}', appVersion)}
          </p>
          <button
            type="button"
            className="btn btn-compact settings-update-btn"
            disabled={updater.status === 'checking' || isUpdateBusy}
            onClick={() => void checkForUpdates({ silent: false })}
          >
            <RefreshIcon size={12} />
            <span>
              {updater.status === 'checking'
                ? t.updatesChecking
                : t.updatesCheck}
            </span>
          </button>
          {updater.status === 'upToDate' && (
            <p className="settings-update-status" role="status">
              {t.updatesUpToDate}
            </p>
          )}
          {updater.status === 'error' && updater.errorMessage && (
            <div className="settings-update-feedback" role="status">
              {updater.errorMessage}
            </div>
          )}
          {(updater.status === 'available' ||
            updater.status === 'downloading' ||
            updater.status === 'installing') && (
            <div className="settings-update-available">
              <p className="settings-update-status" role="status">
                {t.updatesAvailable.replace(
                  '{version}',
                  updater.availableVersion ?? '',
                )}
              </p>
              <div className="settings-update-actions">
                {updater.autoUpdateSupported ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-compact settings-update-btn"
                    disabled={isUpdateBusy}
                    onClick={() => void downloadAndInstallUpdate()}
                  >
                    <DownloadIcon size={12} />
                    <span>
                      {updater.status === 'installing'
                        ? t.updatesInstalling
                        : updater.status === 'downloading'
                          ? progress !== undefined
                            ? t.updatesDownloading.replace(
                                '{progress}',
                                String(progress),
                              )
                            : t.updatesDownloadingUnknown
                          : t.updatesDownloadAndRestart}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-compact settings-update-btn"
                    onClick={openReleaseDownloadPage}
                  >
                    <ExternalLinkIcon size={12} />
                    <span>{t.updatesDownloadLatest}</span>
                  </button>
                )}
              </div>
              {!updater.autoUpdateSupported && (
                <p className="settings-update-desc">{t.updatesLinuxDebNote}</p>
              )}
              {updater.status === 'downloading' && progress !== undefined && (
                <div className="settings-update-progress" aria-hidden="true">
                  <div
                    className="settings-update-progress-bar"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
