import type { Translations } from '../i18n';
import type { ExtensionFilter } from '../types';
import { RefreshIcon, UploadIcon } from './Icons';

interface ExtensionsSidebarProps {
  t: Translations;
  activeFilter: ExtensionFilter;
  installedCount: number;
  registryCount: number;
  officialCount: number;
  verifiedCount: number;
  communityCount: number;
  registryLoading: boolean;
  onSelectFilter: (filter: ExtensionFilter) => void;
  onRefresh: () => void;
  onOpenInstallModal: () => void;
}

export function ExtensionsSidebar({
  t,
  activeFilter,
  installedCount,
  registryCount,
  officialCount,
  verifiedCount,
  communityCount,
  registryLoading,
  onSelectFilter,
  onRefresh,
  onOpenInstallModal,
}: ExtensionsSidebarProps) {
  const filters: { id: ExtensionFilter; label: string; count: number }[] = [
    { id: 'all', label: t.extFilterAll, count: installedCount + registryCount },
    { id: 'installed', label: t.extFilterInstalled, count: installedCount },
    { id: 'registry', label: t.extFilterRegistry, count: registryCount },
    { id: 'official', label: t.extTierOfficial, count: officialCount },
    { id: 'verified', label: t.extTierVerified, count: verifiedCount },
    { id: 'community', label: t.extTierCommunity, count: communityCount },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-heading">
        <h2>{t.activityExtensions}</h2>
        <div className="sidebar-tools">
          <button
            type="button"
            className="icon-button"
            disabled={registryLoading}
            title={t.refresh}
            aria-label={t.refresh}
            onClick={onRefresh}
          >
            <RefreshIcon size={13} />
          </button>
        </div>
      </div>

      <div className="sidebar-body ext-sidebar-body">
        <div className="ext-sidebar-action">
          <button
            type="button"
            className="btn btn-compact ext-sidebar-install-btn"
            onClick={onOpenInstallModal}
          >
            <UploadIcon size={12} />
            <span>{t.extInstallCustomBtn}</span>
          </button>
        </div>

        <div className="ext-filter-list" role="list">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`ext-filter-row ${activeFilter === item.id ? 'active' : ''}`}
              aria-pressed={activeFilter === item.id}
              onClick={() => onSelectFilter(item.id)}
            >
              <span className="ext-filter-label">{item.label}</span>
              <span className="ext-filter-count">{item.count}</span>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
