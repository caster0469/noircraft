import { useState } from 'react';
import type { Locale, Translations } from '../i18n';
import {
  deleteModElement,
  upsertModBlock,
  upsertModItem,
} from '../lib/tauri';
import type {
  BlockSpec,
  ExtensionInfo,
  ItemSpec,
  ModElementEntry,
  ModElementKind,
  ModElementsResult,
  ProjectMeta,
  WorkshopSection,
} from '../types';
import { BlockEditorForm } from './BlockEditorForm';
import { CloseIcon, PlusIcon, RefreshIcon } from './Icons';
import { ItemEditorForm } from './ItemEditorForm';

interface GuiDashboardProps {
  t: Translations;
  locale: Locale;
  projectDir: string;
  projectMeta: ProjectMeta | null;
  activeExtension: ExtensionInfo | null;
  elements: ModElementsResult | null;
  loading: boolean;
  externalError: string | null;
  activeSection: WorkshopSection;
  onSelectSection: (section: WorkshopSection) => void;
  editing: { kind: ModElementKind; entry: ModElementEntry | null } | null;
  onSetEditing: (
    next: { kind: ModElementKind; entry: ModElementEntry | null } | null,
  ) => void;
  onReloadElements: () => Promise<void>;
  onOpenCodeFile: (filePath: string) => void;
  onElementsChanged: () => void;
  onLog: (stream: 'stdout' | 'stderr' | 'system', line: string) => void;
}

export function GuiDashboard({
  t,
  locale,
  projectDir,
  projectMeta,
  activeExtension,
  elements,
  loading,
  externalError,
  activeSection,
  onSelectSection,
  editing,
  onSetEditing,
  onReloadElements,
  onOpenCodeFile,
  onElementsChanged,
  onLog,
}: GuiDashboardProps) {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const targetLabel = activeExtension
    ? `${activeExtension.name} (${activeExtension.loader} ${activeExtension.loaderVersion})`
    : 'Forge 1.20.1';

  const templateLabel =
    projectMeta?.templateId === 'starter-item'
      ? t.templateStarterItemTitle
      : t.templateBlankTitle;

  const items = elements?.items ?? [];
  const blocks = elements?.blocks ?? [];
  const modId = elements?.modId ?? projectMeta?.modId ?? '';
  const visibleEntries = activeSection === 'items' ? items : blocks;
  const shownError = error ?? externalError;

  const handleSelectSection = (section: WorkshopSection) => {
    onSelectSection(section);
    onSetEditing(null);
    setNotice(null);
  };

  const handleSaveItem = async (spec: ItemSpec) => {
    const res = await upsertModItem(projectDir, spec);
    onSetEditing(null);
    setNotice(t.workshopSavedHint);
    onLog(
      'system',
      `[M1-1] Saved item '${modId}:${res.id}' (${res.writtenFiles.length} files updated)`,
    );
    onElementsChanged();
    await onReloadElements();
  };

  const handleSaveBlock = async (spec: BlockSpec) => {
    const res = await upsertModBlock(projectDir, spec);
    onSetEditing(null);
    setNotice(t.workshopSavedHint);
    onLog(
      'system',
      `[M1-1] Saved block '${modId}:${res.id}' (${res.writtenFiles.length} files updated)`,
    );
    onElementsChanged();
    await onReloadElements();
  };

  const handleDelete = async (entry: ModElementEntry) => {
    const label = entry.nameJa || entry.nameEn || entry.id;
    const msg = t.workshopConfirmDelete
      .replace('{name}', label)
      .replace('{id}', `${modId}:${entry.id}`);
    if (!window.confirm(msg)) return;

    setError(null);
    try {
      await deleteModElement(projectDir, entry.kind, entry.id);
      setNotice(null);
      onLog('system', `[M1-1] Deleted ${entry.kind} '${modId}:${entry.id}'`);
      onElementsChanged();
      await onReloadElements();
    } catch (err) {
      setError(String(err));
    }
  };

  const renderElementSubtitle = (entry: ModElementEntry) => {
    if (entry.kind === 'item') {
      if (entry.tool) {
        return `${entry.tool.toolType} / ${entry.tool.tier}`;
      }
      if (entry.food) {
        return `food (${entry.food.nutrition} / ${entry.food.saturation})`;
      }
      return `stack: ${entry.maxStackSize ?? 64}`;
    }
    const strengthStr = entry.strength ?? 1.5;
    const toolFlag = entry.requiresTool ? ' · tool' : '';
    return `strength: ${strengthStr}${toolFlag}`;
  };

  return (
    <div className="gui-panel">
      {/* Flat 1px-divided Mod Overview (no nested cards, no duplicate Run Client button) */}
      <section className="gui-section">
        <div className="gui-overview-header">
          <div className="gui-overview-title">
            <h2>{projectMeta?.modName || t.guiOverviewHeading}</h2>
            {modId && <code className="inline-code">{modId}</code>}
          </div>
          <span className="gui-overview-desc">{targetLabel}</span>
        </div>

        <div className="gui-meta-strip">
          {projectMeta && (
            <>
              <div className="gui-meta-cell">
                <div className="gui-meta-label">{t.guiModNameLabel}</div>
                <div className="gui-meta-value">{projectMeta.modName}</div>
              </div>
              <div className="gui-meta-cell">
                <div className="gui-meta-label">{t.guiModIdLabel}</div>
                <div className="gui-meta-value">{modId}</div>
              </div>
              <div className="gui-meta-cell">
                <div className="gui-meta-label">{t.guiVersionLabel}</div>
                <div className="gui-meta-value">{projectMeta.modVersion}</div>
              </div>
              <div className="gui-meta-cell">
                <div className="gui-meta-label">{t.guiTemplateLabel}</div>
                <div className="gui-meta-value">{templateLabel}</div>
              </div>
            </>
          )}
          <div className="gui-meta-cell gui-meta-cell-wide">
            <div className="gui-meta-label">{t.guiModDirLabel}</div>
            <div className="gui-meta-value" title={projectDir}>
              {projectDir}
            </div>
          </div>
        </div>
      </section>

      {/* Flat Mod Content Tab Strip */}
      <div className="gui-subtabs">
        <div className="gui-subtab-list" role="tablist" aria-label={t.guiEntriesTitle}>
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'items'}
            className={`gui-subtab ${activeSection === 'items' ? 'active' : ''}`}
            onClick={() => handleSelectSection('items')}
          >
            <span>{t.guiItemsTitle}</span>
            <span className="gui-count-badge">{items.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === 'blocks'}
            className={`gui-subtab ${activeSection === 'blocks' ? 'active' : ''}`}
            onClick={() => handleSelectSection('blocks')}
          >
            <span>{t.guiBlocksTitle}</span>
            <span className="gui-count-badge">{blocks.length}</span>
          </button>
          <button type="button" className="gui-subtab" disabled>
            <span>{t.guiRecipesTitle}</span>
            <span className="gui-count-badge">{t.guiEntryM12Badge}</span>
          </button>
        </div>

        {!editing && (
          <div className="gui-subtab-actions">
            <button
              type="button"
              className="icon-button"
              disabled={loading}
              title={t.workshopRefresh}
              aria-label={t.workshopRefresh}
              onClick={() => {
                void onReloadElements();
              }}
            >
              <RefreshIcon size={13} />
            </button>
            <button
              type="button"
              className="btn btn-primary btn-compact"
              onClick={() => {
                setNotice(null);
                onSetEditing({
                  kind: activeSection === 'items' ? 'item' : 'block',
                  entry: null,
                });
              }}
            >
              <PlusIcon size={12} />
              <span>
                {activeSection === 'items' ? t.workshopNewItem : t.workshopNewBlock}
              </span>
            </button>
          </div>
        )}
      </div>

      {notice && (
        <div className="workshop-notice">
          <span>{notice}</span>
          <button
            type="button"
            className="icon-button"
            onClick={() => setNotice(null)}
            aria-label={t.dismiss}
            title={t.dismiss}
          >
            <CloseIcon size={12} />
          </button>
        </div>
      )}

      {shownError && <div className="form-error">{shownError}</div>}

      {editing ? (
        editing.kind === 'item' ? (
          <ItemEditorForm
            t={t}
            locale={locale}
            initial={editing.entry}
            onCancel={() => onSetEditing(null)}
            onSave={handleSaveItem}
          />
        ) : (
          <BlockEditorForm
            t={t}
            locale={locale}
            initial={editing.entry}
            onCancel={() => onSetEditing(null)}
            onSave={handleSaveBlock}
          />
        )
      ) : loading && !elements ? (
        <div className="workshop-empty">{t.workshopLoading}</div>
      ) : visibleEntries.length === 0 ? (
        <div className="workshop-empty">
          {activeSection === 'items' ? t.workshopNoItems : t.workshopNoBlocks}
        </div>
      ) : (
        <div className="workshop-list">
          {visibleEntries.map((entry) => (
            <div key={`${entry.kind}:${entry.id}`} className="workshop-row">
              <div className="workshop-thumb">
                {entry.textureDataUrl ? (
                  <img
                    src={entry.textureDataUrl}
                    alt={entry.id}
                    className="workshop-thumb-img"
                  />
                ) : (
                  <span className="workshop-thumb-fallback">
                    {entry.kind === 'block' ? 'BLK' : 'ITM'}
                  </span>
                )}
              </div>

              <div className="workshop-row-main">
                <div className="workshop-row-title">
                  <span>{entry.nameJa || entry.nameEn || entry.id}</span>
                  {entry.nameJa && entry.nameEn && entry.nameJa !== entry.nameEn && (
                    <span className="workshop-row-en">{entry.nameEn}</span>
                  )}
                  {!entry.managed && (
                    <span className="flat-tag">{t.workshopCustomBadge}</span>
                  )}
                </div>
                <div className="workshop-row-meta">
                  <code className="inline-code">
                    {modId ? `${modId}:${entry.id}` : entry.id}
                  </code>
                  <span>{renderElementSubtitle(entry)}</span>
                  {entry.creativeTab !== 'NONE' && <span>{entry.creativeTab}</span>}
                </div>
              </div>

              <div className="workshop-row-actions">
                <button
                  type="button"
                  className="btn btn-compact"
                  disabled={!entry.managed}
                  onClick={() => {
                    setNotice(null);
                    onSetEditing({ kind: entry.kind, entry });
                  }}
                >
                  {t.workshopEdit}
                </button>
                <button
                  type="button"
                  className="btn btn-compact"
                  onClick={() => onOpenCodeFile(entry.codeFilePath)}
                >
                  {t.openInCode}
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-compact"
                  disabled={!entry.managed}
                  onClick={() => {
                    void handleDelete(entry);
                  }}
                >
                  {t.workshopDelete}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
