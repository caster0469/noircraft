import type { Locale, Translations } from '../i18n';
import type {
  BlockSpec,
  DisplayTransformSlot,
  ElementDraftPreview,
  ItemSpec,
  ModElementEntry,
  ModElementKind,
} from '../types';
import { BlockEditorForm } from './BlockEditorForm';
import { CloseIcon, CodeIcon, FileTextIcon, PlusIcon } from './Icons';
import { ItemEditorForm } from './ItemEditorForm';

interface PropertiesInspectorProps {
  t: Translations;
  locale: Locale;
  modId: string;
  editing: { kind: ModElementKind; entry: ModElementEntry | null } | null;
  activeDisplaySlot?: DisplayTransformSlot;
  onActiveDisplaySlotChange?: (slot: DisplayTransformSlot) => void;
  notice: string | null;
  error: string | null;
  onDismissNotice: () => void;
  onCancelCreate: () => void;
  onCreateElement: (kind: ModElementKind) => void;
  onSaveItem: (spec: ItemSpec) => Promise<void>;
  onSaveBlock: (spec: BlockSpec) => Promise<void>;
  onDelete: (entry: ModElementEntry) => Promise<void>;
  onOpenCodeFile: (filePath: string) => void;
  onTexturePreviewChange: (url: string | null) => void;
  onDraftPreviewChange?: (preview: ElementDraftPreview) => void;
}

export function PropertiesInspector({
  t,
  locale,
  modId,
  editing,
  activeDisplaySlot,
  onActiveDisplaySlotChange,
  notice,
  error,
  onDismissNotice,
  onCancelCreate,
  onCreateElement,
  onSaveItem,
  onSaveBlock,
  onDelete,
  onOpenCodeFile,
  onTexturePreviewChange,
  onDraftPreviewChange,
}: PropertiesInspectorProps) {
  const entry = editing?.entry ?? null;
  const isNew = editing !== null && entry === null;
  const formKey = editing
    ? `${editing.kind}:${entry?.id ?? '__new__'}`
    : '__none__';

  const headingLabel = editing
    ? editing.kind === 'item'
      ? entry
        ? t.editorEditItemTitle
        : t.editorNewItemTitle
      : entry
        ? t.editorEditBlockTitle
        : t.editorNewBlockTitle
    : t.inspectorTitle;

  return (
    <aside className="inspector-pane" aria-label={t.inspectorTitle}>
      <div className="inspector-header">
        <h2>{headingLabel}</h2>
        {isNew && (
          <button
            type="button"
            className="icon-button"
            title={t.cancel}
            aria-label={t.cancel}
            onClick={onCancelCreate}
          >
            <CloseIcon size={13} />
          </button>
        )}
      </div>

      {notice && (
        <div className="inspector-notice">
          <span>{notice}</span>
          <button
            type="button"
            className="icon-button"
            onClick={onDismissNotice}
            aria-label={t.dismiss}
            title={t.dismiss}
          >
            <CloseIcon size={11} />
          </button>
        </div>
      )}

      {error && <div className="inspector-error">{error}</div>}

      {!editing ? (
        <div className="inspector-empty">
          <p>{t.inspectorEmpty}</p>
          <div className="inspector-empty-actions">
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => onCreateElement('item')}
            >
              <PlusIcon size={12} />
              <span>{t.workshopNewItem}</span>
            </button>
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => onCreateElement('block')}
            >
              <PlusIcon size={12} />
              <span>{t.workshopNewBlock}</span>
            </button>
          </div>
        </div>
      ) : entry && !entry.managed ? (
        <div className="inspector-scroll">
          <div className="inspector-section">
            <div className="inspector-custom-note">{t.inspectorCustomNotice}</div>
          </div>
          <div className="inspector-section">
            <dl className="run-dl">
              <dt>{t.fieldDisplayNameJa}</dt>
              <dd>{entry.nameJa || '—'}</dd>
              <dt>{t.fieldDisplayNameEn}</dt>
              <dd>{entry.nameEn || '—'}</dd>
              <dt>{t.fieldRegistryId}</dt>
              <dd>{modId ? `${modId}:${entry.id}` : entry.id}</dd>
              <dt>{t.fieldCreativeTab}</dt>
              <dd>{entry.creativeTab}</dd>
            </dl>
          </div>
          <div className="inspector-section inspector-action-stack">
            <button
              type="button"
              className="btn"
              onClick={() => onOpenCodeFile(entry.codeFilePath)}
            >
              <CodeIcon size={13} />
              <span>{t.openJava}</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => onOpenCodeFile(entry.modelPath)}
            >
              <FileTextIcon size={13} />
              <span>{t.openJson}</span>
            </button>
          </div>
        </div>
      ) : editing.kind === 'item' ? (
        <ItemEditorForm
          key={formKey}
          t={t}
          locale={locale}
          initial={entry}
          activeDisplaySlot={activeDisplaySlot}
          onActiveDisplaySlotChange={onActiveDisplaySlotChange}
          onCancel={onCancelCreate}
          onSave={onSaveItem}
          onDelete={entry ? () => onDelete(entry) : undefined}
          onTexturePreviewChange={onTexturePreviewChange}
          onDraftPreviewChange={onDraftPreviewChange}
        />
      ) : (
        <BlockEditorForm
          key={formKey}
          t={t}
          locale={locale}
          initial={entry}
          activeDisplaySlot={activeDisplaySlot}
          onActiveDisplaySlotChange={onActiveDisplaySlotChange}
          onCancel={onCancelCreate}
          onSave={onSaveBlock}
          onDelete={entry ? () => onDelete(entry) : undefined}
          onTexturePreviewChange={onTexturePreviewChange}
          onDraftPreviewChange={onDraftPreviewChange}
        />
      )}
    </aside>
  );
}
