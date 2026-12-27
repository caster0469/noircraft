import { REPO_URL, type WebsiteCopy } from '../i18n';
import type { Locale, ThemeMode } from '../types';
import { BrandMarkIcon, MoonIcon, SunIcon } from './Icons';

interface HeaderProps {
  t: WebsiteCopy;
  locale: Locale;
  theme: ThemeMode;
  onLocaleChange: (locale: Locale) => void;
  onToggleTheme: () => void;
}

export function Header({
  t,
  locale,
  theme,
  onLocaleChange,
  onToggleTheme,
}: HeaderProps) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <a href="#top" className="brand" aria-label="NoirCraft Home">
          <span className="brand-mark">
            <BrandMarkIcon size={13} />
          </span>
          <span className="brand-name">NoirCraft</span>
        </a>

        <nav className="header-nav" aria-label="Primary">
          <a href="#features" className="nav-hide-mobile">
            {t.navFeatures}
          </a>
          <a href="#extensions">{t.navExtensions}</a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="nav-hide-mobile"
          >
            {t.navGithub}
          </a>

          <div className="header-controls">
            <div
              className="segmented-toggle"
              role="group"
              aria-label="Language switcher"
            >
              <button
                type="button"
                className={`toggle-btn${locale === 'ja' ? ' active' : ''}`}
                aria-pressed={locale === 'ja'}
                onClick={() => onLocaleChange('ja')}
              >
                JA
              </button>
              <span className="toggle-sep" aria-hidden="true">
                /
              </span>
              <button
                type="button"
                className={`toggle-btn${locale === 'en' ? ' active' : ''}`}
                aria-pressed={locale === 'en'}
                onClick={() => onLocaleChange('en')}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              id="theme-toggle-btn"
              className="icon-toggle-btn"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t.themeToLight : t.themeToDark}
              title={theme === 'dark' ? t.themeToLight : t.themeToDark}
            >
              {theme === 'dark' ? <SunIcon size={14} /> : <MoonIcon size={14} />}
            </button>
          </div>
        </nav>
      </div>
    </header>
  );
}
