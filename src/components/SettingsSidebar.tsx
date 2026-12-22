import type { Locale, Translations } from '../i18n';
import type { JdkInfo, ThemeMode } from '../types';

interface SettingsSidebarProps {
  t: Translations;
  theme: ThemeMode;
  onSetTheme: (theme: ThemeMode) => void;
  locale: Locale;
  onSetLocale: (locale: Locale) => void;
  jdkInfo: JdkInfo | null;
  onRecheckJdk: () => void;
  jdkChecking: boolean;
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
}: SettingsSidebarProps) {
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
      </div>
    </aside>
  );
}
