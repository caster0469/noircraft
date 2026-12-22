import type { Translations } from '../i18n';
import type { ModElementEntry, WorkshopSection } from '../types';
import { ElementsIcon, PlusIcon, RefreshIcon } from './Icons';

interface ModElementsSidebarProps {
  t: Translations;
  hasProject: boolean;
  items: ModElementEntry[];
  blocks: ModElementEntry[];
  activeSection: WorkshopSection;
  onSelectSection: (section: WorkshopSection) => void;
  onCreateElement: (kind: 'item' | 'block') => void;
  onSelectElement: (entry: ModElementEntry) => void;
  onRefresh: () => void;
}

export function ModElementsSidebar({
  t,
  hasProject,
  items,
  blocks,
  activeSection,
  onSelectSection,
  onCreateElement,
  onSelectElement,
  onRefresh,
}: ModElementsSidebarProps) {
  return (
    <aside className="sidebar">
      <div className="sidebar-heading">
        <h2>{t.activityElements}</h2>
        {hasProject && (
          <div className="sidebar-tools">
            <button
              type="button"
              className="icon-button"
              title={activeSection === 'items' ? t.workshopNewItem : t.workshopNewBlock}
              aria-label={activeSection === 'items' ? t.workshopNewItem : t.workshopNewBlock}
              onClick={() => onCreateElement(activeSection === 'items' ? 'item' : 'block')}
            >
              <PlusIcon size={14} />
            </button>
            <button
              type="button"
              className="icon-button"
              title={t.workshopRefresh}
              aria-label={t.workshopRefresh}
              onClick={onRefresh}
            >
              <RefreshIcon size={13} />
            </button>
          </div>
        )}
      </div>

      {!hasProject ? (
        <div className="sidebar-empty">
          <p>{t.elementsSidebarEmpty}</p>
        </div>
      ) : (
        <div className="sidebar-body">
          <div className="sidebar-list">
            <button
              type="button"
              className={`sidebar-row ${activeSection === 'items' ? 'active' : ''}`}
              onClick={() => onSelectSection('items')}
            >
              <span className="sidebar-row-left">
                <ElementsIcon size={13} />
                <span className="sidebar-row-label">{t.guiItemsTitle}</span>
              </span>
              <span className="sidebar-row-count">{items.length}</span>
            </button>
            {activeSection === 'items' &&
              items.map((item) => (
                <button
                  key={`item:${item.id}`}
                  type="button"
                  className="sidebar-subrow"
                  onClick={() => onSelectElement(item)}
                  title={item.id}
                >
                  {item.textureDataUrl && (
                    <img
                      src={item.textureDataUrl}
                      alt=""
                      className="sidebar-subrow-thumb"
                    />
                  )}
                  <span className="tree-label">
                    {item.nameJa || item.nameEn || item.id}
                  </span>
                  <span className="sidebar-subrow-id">{item.id}</span>
                </button>
              ))}

            <button
              type="button"
              className={`sidebar-row ${activeSection === 'blocks' ? 'active' : ''}`}
              onClick={() => onSelectSection('blocks')}
            >
              <span className="sidebar-row-left">
                <ElementsIcon size={13} />
                <span className="sidebar-row-label">{t.guiBlocksTitle}</span>
              </span>
              <span className="sidebar-row-count">{blocks.length}</span>
            </button>
            {activeSection === 'blocks' &&
              blocks.map((block) => (
                <button
                  key={`block:${block.id}`}
                  type="button"
                  className="sidebar-subrow"
                  onClick={() => onSelectElement(block)}
                  title={block.id}
                >
                  {block.textureDataUrl && (
                    <img
                      src={block.textureDataUrl}
                      alt=""
                      className="sidebar-subrow-thumb"
                    />
                  )}
                  <span className="tree-label">
                    {block.nameJa || block.nameEn || block.id}
                  </span>
                  <span className="sidebar-subrow-id">{block.id}</span>
                </button>
              ))}

            <button type="button" className="sidebar-row" disabled>
              <span className="sidebar-row-left">
                <ElementsIcon size={13} />
                <span className="sidebar-row-label">{t.guiRecipesTitle}</span>
              </span>
              <span className="sidebar-row-count">M1-2</span>
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
