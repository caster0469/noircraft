import { useMemo } from 'react';
import type { Translations } from '../i18n';
import { githubOpenUrl } from '../lib/tauri';
import type {
  ExtensionFilter,
  ExtensionInfo,
  ExtensionRegistryResult,
  ExtensionTier,
  RegistryExtensionEntry,
} from '../types';
import {
  CloseIcon,
  ExternalLinkIcon,
  RefreshIcon,
  SearchIcon,
  UploadIcon,
} from './Icons';

interface UnifiedExtensionItem {
  key: string;
  id: string;
  name: string;
  loader: string;
  mcVersion: string;
  loaderVersion: string | null;
  javaVersion: number;
  tier: ExtensionTier;
  version: string;
  author: string;
  description: string;
  repoUrl: string;
  downloadUrl: string;
  status: 'available' | 'coming_soon';
  installed: boolean;
  bundled: boolean;
  paths: ExtensionInfo['paths'] | null;
  section: 'installed' | 'registry';
}

interface ExtensionsViewProps {
  t: Translations;
  extensions: ExtensionInfo[];
  registry: ExtensionRegistryResult | null;
  registryLoading: boolean;
  searchQuery: string;
  activeFilter: ExtensionFilter;
  selectedId: string | null;
  busyExtId: string | null;
  banner: { kind: 'info' | 'error'; text: string } | null;
  onSearchChange: (q: string) => void;
  onSelectExt: (id: string) => void;
  onInstallRegistryEntry: (entry: RegistryExtensionEntry) => void;
  onUninstallExtension: (ext: ExtensionInfo) => void;
  onRefresh: () => void;
  onOpenInstallModal: () => void;
  onDismissBanner: () => void;
  onClose?: () => void;
}

function toTier(raw: string | null | undefined): ExtensionTier {
  const lower = (raw ?? '').trim().toLowerCase();
  if (lower === 'official') return 'official';
  if (lower === 'verified') return 'verified';
  return 'community';
}

function tierLabel(t: Translations, tier: ExtensionTier): string {
  if (tier === 'official') return t.extTierOfficial;
  if (tier === 'verified') return t.extTierVerified;
  return t.extTierCommunity;
}

export function ExtensionsView({
  t,
  extensions,
  registry,
  registryLoading,
  searchQuery,
  activeFilter,
  selectedId,
  busyExtId,
  banner,
  onSearchChange,
  onSelectExt,
  onInstallRegistryEntry,
  onUninstallExtension,
  onRefresh,
  onOpenInstallModal,
  onDismissBanner,
  onClose,
}: ExtensionsViewProps) {
  const registryById = useMemo(() => {
    const map = new Map<string, RegistryExtensionEntry>();
    for (const entry of registry?.entries ?? []) {
      map.set(entry.id, entry);
    }
    return map;
  }, [registry]);

  const installedItems = useMemo<UnifiedExtensionItem[]>(() => {
    return extensions.map((ext) => {
      const reg = registryById.get(ext.id);
      const bundled = ext.source === 'bundled' || ext.id === 'forge-1.20.1';
      return {
        key: `installed:${ext.id}`,
        id: ext.id,
        name: ext.name,
        loader: ext.loader,
        mcVersion: ext.mcVersion,
        loaderVersion: ext.loaderVersion,
        javaVersion: ext.javaVersion,
        tier: toTier(ext.tier ?? reg?.tier ?? (bundled ? 'official' : 'community')),
        version: ext.version || reg?.version || '-',
        author: ext.author || reg?.author || '-',
        description: ext.description || reg?.description || '',
        repoUrl: ext.repoUrl || reg?.repoUrl || '',
        downloadUrl: reg?.downloadUrl || '',
        status: 'available',
        installed: true,
        bundled,
        paths: ext.paths ?? null,
        section: 'installed',
      };
    });
  }, [extensions, registryById]);

  const installedIds = useMemo(
    () => new Set(extensions.map((ext) => ext.id)),
    [extensions],
  );

  const registryItems = useMemo<UnifiedExtensionItem[]>(() => {
    return (registry?.entries ?? [])
      .filter((entry) => !installedIds.has(entry.id))
      .map((entry) => ({
        key: `registry:${entry.id}`,
        id: entry.id,
        name: entry.name,
        loader: entry.loader,
        mcVersion: entry.mcVersion,
        loaderVersion: null,
        javaVersion: entry.javaVersion,
        tier: toTier(entry.tier),
        version: entry.version || '-',
        author: entry.author || '-',
        description: entry.description || '',
        repoUrl: entry.repoUrl || '',
        downloadUrl: entry.downloadUrl || '',
        status: entry.status === 'available' ? 'available' : 'coming_soon',
        installed: false,
        bundled: false,
        paths: null,
        section: 'registry',
      }));
  }, [registry, installedIds]);

  const matchesFilter = (item: UnifiedExtensionItem): boolean => {
    if (activeFilter === 'installed' && item.section !== 'installed') return false;
    if (activeFilter === 'registry' && item.section !== 'registry') return false;
    if (
      (activeFilter === 'official' ||
        activeFilter === 'verified' ||
        activeFilter === 'community') &&
      item.tier !== activeFilter
    ) {
      return false;
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.id.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q) ||
      item.loader.toLowerCase().includes(q) ||
      item.mcVersion.toLowerCase().includes(q) ||
      item.author.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.tier.toLowerCase().includes(q)
    );
  };

  const filteredInstalled = useMemo(
    () => installedItems.filter(matchesFilter),
    [installedItems, activeFilter, searchQuery],
  );
  const filteredRegistry = useMemo(
    () => registryItems.filter(matchesFilter),
    [registryItems, activeFilter, searchQuery],
  );

  const selectedItem = useMemo<UnifiedExtensionItem | null>(() => {
    const all = [...installedItems, ...registryItems];
    if (selectedId) {
      const found = all.find((item) => item.id === selectedId);
      if (found) return found;
    }
    return filteredInstalled[0] ?? filteredRegistry[0] ?? all[0] ?? null;
  }, [installedItems, registryItems, filteredInstalled, filteredRegistry, selectedId]);

  const showInstalledSection = activeFilter !== 'registry';
  const showRegistrySection = activeFilter !== 'installed';

  const handleOpenRepo = (url: string) => {
    if (!url.startsWith('https://github.com/')) return;
    void githubOpenUrl(url).catch(() => {
      // Ignore shell open failures silently in sandboxed environments
    });
  };

  const renderRow = (item: UnifiedExtensionItem) => {
    const isSelected = selectedItem?.id === item.id;
    const isBusy = busyExtId === item.id;
    const regEntry = registryById.get(item.id);
    const installedExt = extensions.find((e) => e.id === item.id);

    return (
      <div
        key={item.key}
        className={`ext-row ${isSelected ? 'selected' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => onSelectExt(item.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectExt(item.id);
          }
        }}
      >
        <div className="ext-row-main">
          <div className="ext-row-head">
            <span className="ext-row-name">{item.name}</span>
            <span className="ext-row-id">{item.id}</span>
            <span className={`ext-badge ext-badge-tier ext-tier-${item.tier}`}>
              {tierLabel(t, item.tier)}
            </span>
            {item.bundled && (
              <span className="ext-badge">{t.extBundledBadge}</span>
            )}
          </div>
          {item.description && (
            <div className="ext-row-desc">{item.description}</div>
          )}
          <div className="ext-row-meta">
            <span className="ext-meta-chip">MC {item.mcVersion}</span>
            <span className="ext-meta-chip">JDK {item.javaVersion}</span>
            <span className="ext-meta-chip">v{item.version}</span>
            <span className="ext-meta-author">{item.author}</span>
          </div>
        </div>

        <div
          className="ext-row-actions"
          onClick={(e) => e.stopPropagation()}
        >
          {item.installed ? (
            item.bundled ? (
              <span className="ext-status-label">{t.extInstalledBadge}</span>
            ) : (
              <button
                type="button"
                className="btn btn-compact"
                disabled={isBusy || !installedExt}
                onClick={() => installedExt && onUninstallExtension(installedExt)}
              >
                {isBusy ? t.extUninstallingBtn : t.extUninstallBtn}
              </button>
            )
          ) : item.status === 'coming_soon' ? (
            <button
              type="button"
              className="btn btn-compact"
              disabled
            >
              {t.extComingSoon}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-compact ext-btn-primary"
              disabled={isBusy || !regEntry || !regEntry.downloadUrl}
              onClick={() => regEntry && onInstallRegistryEntry(regEntry)}
            >
              {isBusy ? t.extInstallingBtn : t.extInstallBtn}
            </button>
          )}
        </div>
      </div>
    );
  };

  const selectedPaths = selectedItem?.paths;
  const selectedPathRows = selectedPaths
    ? [
        ['modsToml', selectedPaths.modsToml],
        ['javaDir', selectedPaths.javaDir],
        ['recipesDir', selectedPaths.recipesDir],
        ['modelsDir', selectedPaths.modelsDir],
        ...(selectedPaths.blockstatesDir
          ? [['blockstatesDir', selectedPaths.blockstatesDir]]
          : []),
        ...(selectedPaths.texturesDir
          ? [['texturesDir', selectedPaths.texturesDir]]
          : []),
        ['langDir', selectedPaths.langDir],
      ]
    : [];

  return (
    <div className="ext-workspace">
      <div className="ext-main-pane">
        <header className="ext-header">
          <div className="ext-header-title-row">
            <h2>{t.extTitle}</h2>
            {registry && (
              <span
                className="ext-badge"
                title={registry.fallbackReason ?? registry.registryUrl}
              >
                {registry.source === 'remote'
                  ? t.extRegistryRemote
                  : t.extRegistryBundled}
              </span>
            )}
            <div className="ext-header-right">
              <button
                type="button"
                className="btn btn-compact"
                disabled={registryLoading}
                onClick={onRefresh}
                title={t.refresh}
              >
                <RefreshIcon size={12} />
                <span>{t.refresh}</span>
              </button>
              <button
                type="button"
                className="btn btn-compact ext-btn-primary"
                onClick={onOpenInstallModal}
              >
                <UploadIcon size={12} />
                <span>{t.extInstallCustomBtn}</span>
              </button>
              {onClose && (
                <button
                  type="button"
                  className="icon-button"
                  onClick={onClose}
                  aria-label={t.dismiss}
                  title={t.dismiss}
                >
                  <CloseIcon size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="ext-search-row">
            <SearchIcon size={13} className="ext-search-icon" />
            <input
              type="text"
              className="ext-search-input"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.extSearchPlaceholder}
            />
            {searchQuery && (
              <button
                type="button"
                className="icon-button"
                aria-label={t.dismiss}
                onClick={() => onSearchChange('')}
              >
                <CloseIcon size={12} />
              </button>
            )}
          </div>
        </header>

        {banner && (
          <div
            className={`ext-banner ${banner.kind === 'error' ? 'error' : ''}`}
            role="status"
          >
            <span>{banner.text}</span>
            <button
              type="button"
              className="icon-button"
              aria-label={t.dismiss}
              onClick={onDismissBanner}
            >
              <CloseIcon size={12} />
            </button>
          </div>
        )}

        {registry?.source === 'bundled' && registry.fallbackReason && (
          <div className="ext-fallback-note" title={registry.fallbackReason}>
            {t.extRegistryFallbackHint}
          </div>
        )}

        <div className="ext-scroll">
          {showInstalledSection && (
            <section className="ext-section">
              <div className="ext-section-header">
                <span>{t.extSectionInstalled}</span>
                <span className="ext-section-count">{filteredInstalled.length}</span>
              </div>
              {filteredInstalled.length === 0 ? (
                <div className="ext-empty-row">{t.extEmptyInstalled}</div>
              ) : (
                <div className="ext-list">{filteredInstalled.map(renderRow)}</div>
              )}
            </section>
          )}

          {showRegistrySection && (
            <section className="ext-section">
              <div className="ext-section-header">
                <span>{t.extSectionRegistry}</span>
                <span className="ext-section-count">
                  {registryLoading ? '...' : filteredRegistry.length}
                </span>
              </div>
              {registryLoading && !registry ? (
                <div className="ext-empty-row">{t.extRegistryLoading}</div>
              ) : filteredRegistry.length === 0 ? (
                <div className="ext-empty-row">{t.extEmptyRegistry}</div>
              ) : (
                <div className="ext-list">{filteredRegistry.map(renderRow)}</div>
              )}
            </section>
          )}
        </div>
      </div>

      <aside className="inspector-pane ext-details-pane">
        <div className="inspector-header">
          <h2>{t.extDetailsTitle}</h2>
        </div>

        {!selectedItem ? (
          <div className="inspector-empty">
            <p>{t.extDetailsEmpty}</p>
          </div>
        ) : (
          <div className="inspector-scroll ext-details-scroll">
            <div className="inspector-section ext-details-head">
              <div className="ext-details-title">{selectedItem.name}</div>
              <div className="ext-details-id-row">
                <span className="ext-row-id">{selectedItem.id}</span>
                <span
                  className={`ext-badge ext-badge-tier ext-tier-${selectedItem.tier}`}
                >
                  {tierLabel(t, selectedItem.tier)}
                </span>
              </div>
              <div className="ext-details-action-row">
                {selectedItem.installed ? (
                  selectedItem.bundled ? (
                    <span className="ext-status-label">{t.extBundledBadge}</span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-compact"
                      disabled={busyExtId === selectedItem.id}
                      onClick={() => {
                        const found = extensions.find(
                          (e) => e.id === selectedItem.id,
                        );
                        if (found) onUninstallExtension(found);
                      }}
                    >
                      {busyExtId === selectedItem.id
                        ? t.extUninstallingBtn
                        : t.extUninstallBtn}
                    </button>
                  )
                ) : selectedItem.status === 'coming_soon' ? (
                  <button type="button" className="btn btn-compact" disabled>
                    {t.extComingSoon}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-compact ext-btn-primary"
                    disabled={
                      busyExtId === selectedItem.id ||
                      !selectedItem.downloadUrl
                    }
                    onClick={() => {
                      const entry = registryById.get(selectedItem.id);
                      if (entry) onInstallRegistryEntry(entry);
                    }}
                  >
                    {busyExtId === selectedItem.id
                      ? t.extInstallingBtn
                      : t.extInstallBtn}
                  </button>
                )}

                {selectedItem.repoUrl.startsWith('https://github.com/') && (
                  <button
                    type="button"
                    className="btn btn-compact"
                    onClick={() => handleOpenRepo(selectedItem.repoUrl)}
                  >
                    <ExternalLinkIcon size={12} />
                    <span>{t.extOpenGitHub}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="inspector-section">
              <dl className="ext-details-dl">
                <dt>{t.extDetailsJdkLabel}</dt>
                <dd>JDK {selectedItem.javaVersion}</dd>
                <dt>{t.extDetailsMcLabel}</dt>
                <dd>{selectedItem.mcVersion}</dd>
                <dt>{t.extDetailsLoaderLabel}</dt>
                <dd>
                  {selectedItem.loader}
                  {selectedItem.loaderVersion
                    ? ` ${selectedItem.loaderVersion}`
                    : ''}
                </dd>
                <dt>{t.extDetailsVersionLabel}</dt>
                <dd>{selectedItem.version}</dd>
                <dt>{t.extDetailsAuthorLabel}</dt>
                <dd>{selectedItem.author}</dd>
                <dt>{t.extDetailsTierLabel}</dt>
                <dd>{tierLabel(t, selectedItem.tier)}</dd>
                <dt>{t.extDetailsSourceLabel}</dt>
                <dd>
                  {selectedItem.bundled
                    ? t.extDetailsSourceBundled
                    : selectedItem.installed
                      ? t.extDetailsSourceUser
                      : t.extDetailsSourceRegistry}
                </dd>
                {selectedItem.repoUrl && (
                  <>
                    <dt>{t.extDetailsRepoLabel}</dt>
                    <dd className="ext-repo-text">{selectedItem.repoUrl}</dd>
                  </>
                )}
              </dl>
            </div>

            {selectedItem.description && (
              <div className="inspector-section">
                <div className="ext-details-subtitle">
                  {t.extDetailsDescriptionLabel}
                </div>
                <p className="ext-details-desc">{selectedItem.description}</p>
              </div>
            )}

            {selectedPathRows.length > 0 && (
              <div className="inspector-section">
                <div className="ext-details-subtitle">
                  {t.extDetailsPathsLabel}
                </div>
                <ul className="ext-paths-list">
                  {selectedPathRows.map(([key, value]) => (
                    <li key={key} className="ext-path-row">
                      <span className="ext-path-key">{key}</span>
                      <span className="ext-path-val">{value}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
