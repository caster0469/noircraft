import { useCallback, useEffect, useState } from 'react';
import type { Locale, Translations } from '../i18n';
import {
  deleteModElement,
  listModElements,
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
} from '../types';
import { BlockEditorForm } from './BlockEditorForm';
import { ItemEditorForm } from './ItemEditorForm';

interface GuiDashboardProps {
  t: Translations;
  locale: Locale;
  projectDir: string;
  projectMeta: ProjectMeta | null;
  activeExtension: ExtensionInfo | null;
  isRunning: boolean;
  onRunClient: () => void;
  onStopClient: () => void;
  onSwitchToCode: () => void;
  onOpenCodeFile: (filePath: string) => void;
  onElementsChanged: () => void;
  onLog: (stream: 'stdout' | 'stderr' | 'system', line: string) => void;
}

type WorkshopSection = 'items' | 'blocks';

interface EditingState {
  kind: ModElementKind;
  entry: ModElementEntry | null;
}

export function GuiDashboard({
  t,
  locale,
  projectDir,
  projectMeta,
  activeExtension,
  isRunning,
  onRunClient,
  onStopClient,
  onSwitchToCode,
  onOpenCodeFile,
  onElementsChanged,
  onLog,
}: GuiDashboardProps) {
  const [activeSection, setActiveSection] = useState<WorkshopSection>('items');
  const [editing, setEditing] = useState<EditingState | null>(null);
  const [elements, setElements] = useState<ModElementsResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadElements = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listModElements(projectDir);
      setElements(result);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, [projectDir]);

  useEffect(() => {
    setEditing(null);
    setNotice(null);
    void loadElements();
  }, [loadElements]);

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

  const handleSelectSection = (section: WorkshopSection) => {
    setActiveSection(section);
    setEditing(null);
    setNotice(null);
  };

  const handleSaveItem = async (spec: ItemSpec) => {
    const res = await upsertModItem(projectDir, spec);
    setEditing(null);
    setNotice(t.workshopSavedHint);
    onLog('system', `[M1-1] Saved item '${modId}:${res.id}' (${res.writtenFiles.length} files updated)`);
    onElementsChanged();
    await loadElements();
  };

  const handleSaveBlock = async (spec: BlockSpec) => {
    const res = await upsertModBlock(projectDir, spec);
    setEditing(null);
    setNotice(t.workshopSavedHint);
    onLog('system', `[M1-1] Saved block '${modId}:${res.id}' (${res.writtenFiles.length} files updated)`);
    onElementsChanged();
    await loadElements();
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
      await loadElements();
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
    <main className="editor-area">
      <div className="gui-panel">
        <div className="gui-card">
          <div className="gui-dashboard-header">
            <div>
              <h3>{t.guiDashboardTitle}</h3>
              <p className="gui-dashboard-desc">{t.guiDashboardDesc}</p>
            </div>
            <div className="gui-dashboard-actions">
              {isRunning && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={onStopClient}
                >
                  {t.stopRun}
                </button>
              )}
              <button
                type="button"
                className="btn btn-accent"
                disabled={isRunning}
                onClick={onRunClient}
              >
                {isRunning ? t.running : t.guiTestRunClient}
              </button>
              <button
                type="button"
                className="btn"
                onClick={onSwitchToCode}
              >
                {t.openInCode}
              </button>
            </div>
          </div>

          <div className="gui-meta-grid">
            {projectMeta && (
              <>
                <div className="gui-meta-item">
                  <div className="gui-meta-label">{t.guiModNameLabel}</div>
                  <div className="gui-meta-value">{projectMeta.modName}</div>
                </div>
                <div className="gui-meta-item">
                  <div className="gui-meta-label">{t.guiModIdLabel}</div>
                  <div className="gui-meta-value">{modId}</div>
                </div>
                <div className="gui-meta-item">
                  <div className="gui-meta-label">{t.guiVersionLabel}</div>
                  <div className="gui-meta-value">{projectMeta.modVersion}</div>
                </div>
                <div className="gui-meta-item">
                  <div className="gui-meta-label">{t.guiTemplateLabel}</div>
                  <div className="gui-meta-value">{templateLabel}</div>
                </div>
              </>
            )}
            <div className="gui-meta-item">
              <div className="gui-meta-label">{t.guiTargetLabel}</div>
              <div className="gui-meta-value">{targetLabel}</div>
            </div>
            <div className="gui-meta-item gui-meta-item-wide">
              <div className="gui-meta-label">{t.guiModDirLabel}</div>
              <div className="gui-meta-value" title={projectDir}>
                {projectDir}
              </div>
            </div>
          </div>
        </div>

        <div className="gui-card">
          <h3>{t.guiEntriesTitle}</h3>
          <div className="gui-entry-grid">
            <button
              type="button"
              className={`gui-entry-card gui-entry-card-interactive ${activeSection === 'items' ? 'active' : ''}`}
              onClick={() => handleSelectSection('items')}
            >
              <div className="gui-entry-head">
                <span className="gui-entry-title">{t.guiItemsTitle}</span>
                <span className="milestone-badge">
                  {items.length} {t.guiItemCount}
                </span>
              </div>
              <p className="gui-entry-desc">{t.guiItemsDesc}</p>
            </button>

            <button
              type="button"
              className={`gui-entry-card gui-entry-card-interactive ${activeSection === 'blocks' ? 'active' : ''}`}
              onClick={() => handleSelectSection('blocks')}
            >
              <div className="gui-entry-head">
                <span className="gui-entry-title">{t.guiBlocksTitle}</span>
                <span className="milestone-badge">
                  {blocks.length} {t.guiBlockCount}
                </span>
              </div>
              <p className="gui-entry-desc">{t.guiBlocksDesc}</p>
            </button>

            <div className="gui-entry-card" aria-disabled="true">
              <div className="gui-entry-head">
                <span className="gui-entry-title">{t.guiRecipesTitle}</span>
                <span className="milestone-badge milestone-badge-muted">
                  {t.guiEntryM12Badge}
                </span>
              </div>
              <p className="gui-entry-desc">{t.guiRecipesDesc}</p>
            </div>
          </div>
        </div>

        {notice && (
          <div className="workshop-notice">
            <span>{notice}</span>
            <button
              type="button"
              className="btn btn-ghost btn-compact"
              onClick={() => setNotice(null)}
            >
              {t.dismiss}
            </button>
          </div>
        )}

        {error && <div className="form-error">{error}</div>}

        {editing ? (
          editing.kind === 'item' ? (
            <ItemEditorForm
              t={t}
              locale={locale}
              initial={editing.entry}
              onCancel={() => setEditing(null)}
              onSave={handleSaveItem}
            />
          ) : (
            <BlockEditorForm
              t={t}
              locale={locale}
              initial={editing.entry}
              onCancel={() => setEditing(null)}
              onSave={handleSaveBlock}
            />
          )
        ) : (
          <div className="gui-card">
            <div className="workshop-list-header">
              <h3>
                {activeSection === 'items'
                  ? t.workshopItemsHeading
                  : t.workshopBlocksHeading}
              </h3>
              <div className="workshop-list-actions">
                <button
                  type="button"
                  className="btn btn-compact"
                  disabled={loading}
                  onClick={() => {
                    void loadElements();
                  }}
                >
                  {t.workshopRefresh}
                </button>
                <button
                  type="button"
                  className="btn btn-accent btn-compact"
                  onClick={() => {
                    setNotice(null);
                    setEditing({ kind: activeSection === 'items' ? 'item' : 'block', entry: null });
                  }}
                >
                  + {activeSection === 'items' ? t.workshopNewItem : t.workshopNewBlock}
                </button>
              </div>
            </div>

            {loading && !elements ? (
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
                          <span className="workshop-row-en">/ {entry.nameEn}</span>
                        )}
                        {!entry.managed && (
                          <span className="milestone-badge milestone-badge-muted">
                            {t.workshopCustomBadge}
                          </span>
                        )}
                      </div>
                      <div className="workshop-row-meta">
                        <code className="inline-code">
                          {modId ? `${modId}:${entry.id}` : entry.id}
                        </code>
                        <span>{renderElementSubtitle(entry)}</span>
                        {entry.creativeTab !== 'NONE' && (
                          <span>{entry.creativeTab}</span>
                        )}
                      </div>
                    </div>

                    <div className="workshop-row-actions">
                      <button
                        type="button"
                        className="btn btn-compact"
                        disabled={!entry.managed}
                        onClick={() => {
                          setNotice(null);
                          setEditing({ kind: entry.kind, entry });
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
        )}
      </div>
    </main>
  );
}
