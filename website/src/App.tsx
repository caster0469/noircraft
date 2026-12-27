import { useCallback, useEffect, useState } from 'react';
import { ExtensionsSection } from './components/ExtensionsSection';
import { FeaturesSection } from './components/FeaturesSection';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { translations } from './i18n';
import {
  fetchRegistryWithFallback,
  getBundledRegistry,
} from './lib/registry';
import { fetchLatestRelease, getDefaultReleaseInfo } from './lib/releases';
import type {
  Locale,
  RegistryExtensionEntry,
  RegistrySource,
  ReleaseInfo,
  ThemeMode,
} from './types';

function getInitialLocale(): Locale {
  try {
    return localStorage.getItem('noircraft-lang') === 'en' ? 'en' : 'ja';
  } catch {
    return 'ja';
  }
}

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem('noircraft-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

export function App() {
  const [locale, setLocale] = useState<Locale>(getInitialLocale);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [entries, setEntries] = useState<RegistryExtensionEntry[]>(() =>
    getBundledRegistry(),
  );
  const [registrySource, setRegistrySource] =
    useState<RegistrySource>('bundled');
  const [registryLoading, setRegistryLoading] = useState(false);
  const [release, setRelease] = useState<ReleaseInfo>(() =>
    getDefaultReleaseInfo(),
  );

  const t = translations[locale];

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t.pageTitle;
    try {
      localStorage.setItem('noircraft-lang', locale);
    } catch {
      // ignore storage errors
    }
  }, [locale, t.pageTitle]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'dark' ? '#141414' : '#f7f7f5',
      );
    }
    try {
      localStorage.setItem('noircraft-theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const loadRegistry = useCallback(async () => {
    setRegistryLoading(true);
    const result = await fetchRegistryWithFallback();
    setEntries(result.entries);
    setRegistrySource(result.source);
    setRegistryLoading(false);
  }, []);

  useEffect(() => {
    void loadRegistry();
  }, [loadRegistry]);

  useEffect(() => {
    let active = true;
    void fetchLatestRelease().then((info) => {
      if (active) setRelease(info);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <Header
        t={t}
        locale={locale}
        theme={theme}
        onLocaleChange={setLocale}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
      />

      <main>
        <Hero t={t} release={release} />
        <FeaturesSection t={t} />
        <ExtensionsSection
          t={t}
          entries={entries}
          source={registrySource}
          loading={registryLoading}
          onRefresh={() => {
            void loadRegistry();
          }}
        />
      </main>

      <Footer t={t} />
    </>
  );
}
