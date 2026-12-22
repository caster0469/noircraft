import { useEffect, useState } from 'react';
import type { Locale, Translations } from '../i18n';
import {
  deleteModElement,
  upsertModBlock,
  upsertModItem,
} from '../lib/tauri';
import type {
  BlockSpec,
  ItemSpec,
  ModElementEntry,
  ModElementKind,
  ModElementsResult,
  ProjectMeta,
} from '../types';
import { ElementViewport } from './ElementViewport';
import { PropertiesInspector } from './PropertiesInspector';

interface GuiDashboardProps {
  t: Translations;
  locale: Locale;
  projectDir: string;
  projectMeta: ProjectMeta | null;
  elements: ModElementsResult | null;
  loading: boolean;
  externalError: string | null;
  editing: { kind: ModElementKind; entry: ModElementEntry | null } | null;
  onSetEditing: (
    next: { kind: ModElementKind; entry: ModElementEntry | null } | null,
  ) => void;
  onReloadElements: () => Promise<ModElementsResult | null>;
  onOpenCodeFile: (filePath: string) => void;
  onElementsChanged: () => void;
  onLog: (stream: 'stdout' | 'stderr' | 'system', line: string) => void;
}

export function GuiDashboard({
  t,
  locale,
  projectDir,
  projectMeta,
  elements,
  loading,
  externalError,
  editing,
  onSetEditing,
  onReloadElements,
  onOpenCodeFile,
  onElementsChanged,
  onLog,
}: GuiDashboardProps) {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [draftTextureUrl, setDraftTextureUrl] = useState<string | null>(null);

  const selectionKey = editing
    ? `${editing.kind}:${editing.entry?.id ?? '__new__'}`
    : '__none__';

  useEffect(() => {
    setDraftTextureUrl(null);
    setError(null);
  }, [selectionKey]);

  const modId = elements?.modId ?? projectMeta?.modId ?? '';
  const shownError = error ?? externalError;

  const findEntry = (
    result: ModElementsResult | null,
    kind: ModElementKind,
    id: string,
  ): ModElementEntry | null => {
    if (!result) return null;
    const pool = kind === 'item' ? result.items : result.blocks;
    return pool.find((item) => item.id === id) ?? null;
  };

  const handleSaveItem = async (spec: ItemSpec) => {
    setError(null);
    const res = await upsertModItem(projectDir, spec);
    setNotice(t.workshopSavedHint);
    onLog(
      'system',
      `[M1-1] Saved item '${modId}:${res.id}' (${res.writtenFiles.length} files updated)`,
    );
    onElementsChanged();
    const updated = await onReloadElements();
    const savedEntry = findEntry(updated, 'item', res.id);
    if (savedEntry) {
      onSetEditing({ kind: 'item', entry: savedEntry });
    }
    setDraftTextureUrl(null);
  };

  const handleSaveBlock = async (spec: BlockSpec) => {
    setError(null);
    const res = await upsertModBlock(projectDir, spec);
    setNotice(t.workshopSavedHint);
    onLog(
      'system',
      `[M1-1] Saved block '${modId}:${res.id}' (${res.writtenFiles.length} files updated)`,
    );
    onElementsChanged();
    const updated = await onReloadElements();
    const savedEntry = findEntry(updated, 'block', res.id);
    if (savedEntry) {
      onSetEditing({ kind: 'block', entry: savedEntry });
    }
    setDraftTextureUrl(null);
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
      setDraftTextureUrl(null);
      onLog('system', `[M1-1] Deleted ${entry.kind} '${modId}:${entry.id}'`);
      onElementsChanged();
      const updated = await onReloadElements();
      const fallback = updated?.items[0] ?? updated?.blocks[0] ?? null;
      onSetEditing(fallback ? { kind: fallback.kind, entry: fallback } : null);
    } catch (err) {
      setError(String(err));
    }
  };

  const handleCancelCreate = () => {
    const fallback = elements?.items[0] ?? elements?.blocks[0] ?? null;
    onSetEditing(fallback ? { kind: fallback.kind, entry: fallback } : null);
    setDraftTextureUrl(null);
  };

  const handleCreateElement = (kind: ModElementKind) => {
    setNotice(null);
    setError(null);
    setDraftTextureUrl(null);
    onSetEditing({ kind, entry: null });
  };

  return (
    <div className="gui-workspace">
      <ElementViewport
        t={t}
        modId={modId}
        editing={editing}
        draftTextureUrl={draftTextureUrl}
        loading={loading}
        onOpenCodeFile={onOpenCodeFile}
        onCreateElement={handleCreateElement}
      />

      <PropertiesInspector
        t={t}
        locale={locale}
        modId={modId}
        editing={editing}
        notice={notice}
        error={shownError}
        onDismissNotice={() => setNotice(null)}
        onCancelCreate={handleCancelCreate}
        onCreateElement={handleCreateElement}
        onSaveItem={handleSaveItem}
        onSaveBlock={handleSaveBlock}
        onDelete={handleDelete}
        onOpenCodeFile={onOpenCodeFile}
        onTexturePreviewChange={setDraftTextureUrl}
      />
    </div>
  );
}
