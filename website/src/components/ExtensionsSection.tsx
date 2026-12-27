import { useMemo, useState } from 'react';
import { EXTENSION_SPEC_URL, type WebsiteCopy } from '../i18n';
import type {
  ExtensionFilter,
  ExtensionTier,
  RegistryExtensionEntry,
  RegistrySource,
} from '../types';
import {
  BookIcon,
  ExternalLinkIcon,
  RefreshIcon,
  SearchIcon,
} from './Icons';

interface ExtensionsSectionProps {
  t: WebsiteCopy;
  entries: RegistryExtensionEntry[];
  source: RegistrySource;
  loading: boolean;
  onRefresh: () => void;
}

function tierLabel(t: WebsiteCopy, tier: ExtensionTier): string {
  if (tier === 'official') return t.extTierOfficial;
  if (tier === 'verified') return t.extTierVerified;
  return t.extTierCommunity;
}

function formatLoader(loader: string): string {
  const lower = loader.toLowerCase();
  if (lower === 'neoforge') return 'NeoForge';
  if (lower === 'fabric') return 'Fabric';
  if (lower === 'forge') return 'Forge';
  if (lower === 'quilt') return 'Quilt';
  return loader;
}

export function ExtensionsSection({
  t,
  entries,
  source,
  loading,
  onRefresh,
}: ExtensionsSectionProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ExtensionFilter>('all');

  const counts = useMemo(() => {
    let official = 0;
    let verified = 0;
    for (const entry of entries) {
      if (entry.tier === 'official') official += 1;
      if (entry.tier === 'verified') verified += 1;
    }
    return { all: entries.length, official, verified };
  }, [entries]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (filter !== 'all' && entry.tier !== filter) {
        return false;
      }
      if (!q) return true;
      const localizedDesc = (
        t.registryDescOverrides[entry.id] ?? entry.description
      ).toLowerCase();
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.id.toLowerCase().includes(q) ||
        entry.loader.toLowerCase().includes(q) ||
        entry.mcVersion.toLowerCase().includes(q) ||
        entry.author.toLowerCase().includes(q) ||
        localizedDesc.includes(q)
      );
    });
  }, [entries, filter, query, t.registryDescOverrides]);

  return (
    <section id="extensions" className="section">
      <div className="container">
        <div className="section-head">
          <h2 className="section-title">{t.extensionsHeading}</h2>
          <p className="section-desc">{t.extensionsSubheading}</p>
        </div>

        <div className="ext-toolbar">
          <div className="ext-search-wrap">
            <label htmlFor="ext-search-input" className="sr-only">
              {t.extSearchLabel}
            </label>
            <span className="ext-search-icon" aria-hidden="true">
              <SearchIcon size={15} />
            </span>
            <input
              id="ext-search-input"
              type="search"
              className="ext-search-input"
              placeholder={t.extSearchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div
            className="ext-filter-group"
            role="group"
            aria-label="Filter extensions by trust tier"
          >
            {(
              [
                { id: 'all', label: t.extFilterAll, count: counts.all },
                {
                  id: 'official',
                  label: t.extFilterOfficial,
                  count: counts.official,
                },
                {
                  id: 'verified',
                  label: t.extFilterVerified,
                  count: counts.verified,
                },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                id={`ext-filter-${option.id}`}
                className={`ext-filter-btn${filter === option.id ? ' active' : ''}`}
                aria-pressed={filter === option.id}
                onClick={() => setFilter(option.id)}
              >
                <span>{option.label}</span>
                <span className="ext-filter-count">{option.count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="ext-registry-bar">
          <span>
            {source === 'live' ? t.extSourceLive : t.extSourceBundled}
          </span>
          <button
            type="button"
            id="ext-refresh-btn"
            className="ext-refresh-btn"
            onClick={onRefresh}
            disabled={loading}
          >
            <RefreshIcon size={12} />
            <span>{loading ? t.extRefreshing : t.extRefresh}</span>
          </button>
        </div>

        {filtered.length === 0 ? (
          <div className="ext-empty">{t.extEmpty}</div>
        ) : (
          <div className="extensions-grid">
            {filtered.map((entry) => {
              const description =
                t.registryDescOverrides[entry.id] ?? entry.description;
              return (
                <article key={entry.id} className="card ext-card">
                  <div>
                    <div className="ext-card-head">
                      <div className="ext-card-title-group">
                        <h3 className="ext-card-name">{entry.name}</h3>
                        <span className="ext-card-id">
                          {entry.id} · v{entry.version}
                        </span>
                      </div>

                      <div className="ext-badges">
                        <span
                          className={`ext-badge ext-tier-${entry.tier}`}
                        >
                          {tierLabel(t, entry.tier)}
                        </span>
                      </div>
                    </div>

                    <p className="ext-card-desc" style={{ marginTop: 12 }}>
                      {description}
                    </p>
                  </div>

                  <div>
                    <div className="ext-tags" style={{ marginBottom: 14 }}>
                      <span className="ext-tag">MC {entry.mcVersion}</span>
                      <span className="ext-tag">
                        {formatLoader(entry.loader)}
                      </span>
                      <span className="ext-tag">JDK {entry.javaVersion}</span>
                      <span
                        className={`ext-status-badge${
                          entry.status === 'coming_soon'
                            ? ' ext-status-coming'
                            : ''
                        }`}
                      >
                        {entry.status === 'available'
                          ? t.extStatusAvailable
                          : t.extStatusComingSoon}
                      </span>
                    </div>

                    <div className="ext-card-foot">
                      <span className="ext-author">{entry.author}</span>
                      <a
                        className="ext-repo-link"
                        href={entry.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <span>{t.extGithubLink}</span>
                        <ExternalLinkIcon size={12} />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className="ext-cta-panel">
          <div>
            <h3 className="ext-cta-title">{t.extCtaTitle}</h3>
            <p className="ext-cta-desc">{t.extCtaDesc}</p>
          </div>
          <a
            id="build-extension-cta"
            className="btn btn-secondary"
            href={EXTENSION_SPEC_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <BookIcon size={15} />
            <span>{t.extCtaButton}</span>
            <ExternalLinkIcon size={13} />
          </a>
        </div>
      </div>
    </section>
  );
}
