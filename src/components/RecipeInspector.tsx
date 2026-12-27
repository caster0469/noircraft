import { useMemo, type FormEvent } from 'react';
import type { Locale, Translations } from '../i18n';
import {
  buildRecipePreviewJson,
  getRecipeCategoryOptions,
} from '../lib/recipes';
import type { ModRecipeEntry, RecipeCategory, RecipeDraft } from '../types';
import { CloseIcon, FileTextIcon, TrashIcon } from './Icons';
import { ThemedSelect } from './ThemedSelect';

interface RecipeInspectorProps {
  t: Translations;
  locale: Locale;
  modId: string;
  entry: ModRecipeEntry | null;
  draft: RecipeDraft;
  saving: boolean;
  notice: string | null;
  error: string | null;
  onChangeDraft: (updater: (prev: RecipeDraft) => RecipeDraft) => void;
  onDismissNotice: () => void;
  onCancelCreate: () => void;
  onSave: () => Promise<void>;
  onDelete: () => Promise<void>;
  onOpenJson: (filePath: string) => void;
}

export function RecipeInspector({
  t,
  locale,
  modId,
  entry,
  draft,
  saving,
  notice,
  error,
  onChangeDraft,
  onDismissNotice,
  onCancelCreate,
  onSave,
  onDelete,
  onOpenJson,
}: RecipeInspectorProps) {
  const isNew = entry === null;
  const isUnmanaged = Boolean(entry && !entry.managed);

  const categoryOptions = useMemo(
    () => getRecipeCategoryOptions(locale),
    [locale],
  );

  const jsonPreview = useMemo(() => {
    if (isUnmanaged && entry) {
      return entry.rawJson;
    }
    return buildRecipePreviewJson(draft);
  }, [isUnmanaged, entry, draft]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void onSave();
  };

  return (
    <aside className="inspector-pane" aria-label={t.recipeInspectorTitle}>
      <div className="inspector-header">
        <h2>{isNew ? t.recipeNewTitle : t.recipeInspectorTitle}</h2>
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

      <form className="inspector-form" onSubmit={handleSubmit}>
        <div className="inspector-scroll">
          {isUnmanaged && entry ? (
            <div className="inspector-section">
              <div className="inspector-custom-note">{t.recipeUnmanagedNotice}</div>
              <dl className="run-dl">
                <dt>{t.recipeIdLabel}</dt>
                <dd>{modId ? `${modId}:${entry.id}` : entry.id}</dd>
                <dt>type</dt>
                <dd>{entry.type}</dd>
              </dl>
            </div>
          ) : (
            <div className="inspector-section">
              <div className="field">
                <label htmlFor="recipe-id-input">{t.recipeIdLabel}</label>
                <input
                  id="recipe-id-input"
                  type="text"
                  className="input mono-input"
                  value={draft.id}
                  disabled={!isNew}
                  onChange={(e) =>
                    onChangeDraft((prev) => ({ ...prev, id: e.target.value }))
                  }
                  placeholder={t.recipeIdPlaceholder}
                />
                {modId && draft.id.trim() && (
                  <span className="field-hint">
                    data/{modId}/recipes/{draft.id.trim()}.json
                  </span>
                )}
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="recipe-count-input">
                    {t.recipeOutputCountLabel}
                  </label>
                  <input
                    id="recipe-count-input"
                    type="number"
                    min={1}
                    max={64}
                    className="input mono-input"
                    value={draft.resultCount}
                    onChange={(e) => {
                      const next = Number.parseInt(e.target.value, 10);
                      onChangeDraft((prev) => ({
                        ...prev,
                        resultCount: Number.isFinite(next)
                          ? Math.max(1, Math.min(64, next))
                          : 1,
                      }));
                    }}
                  />
                </div>

                <div className="field">
                  <label>{t.recipeCategoryLabel}</label>
                  <ThemedSelect
                    ariaLabel={t.recipeCategoryLabel}
                    options={categoryOptions}
                    value={draft.category}
                    onChange={(val) =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        category: val as RecipeCategory,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field">
                <label htmlFor="recipe-group-input">{t.recipeGroupLabel}</label>
                <input
                  id="recipe-group-input"
                  type="text"
                  className="input mono-input"
                  value={draft.group}
                  onChange={(e) =>
                    onChangeDraft((prev) => ({ ...prev, group: e.target.value }))
                  }
                  placeholder={t.recipeGroupPlaceholder}
                />
              </div>
            </div>
          )}

          <div className="inspector-section inspector-action-stack">
            <button
              type="button"
              className="btn"
              disabled={!entry}
              onClick={() => entry && onOpenJson(entry.filePath)}
            >
              <FileTextIcon size={13} />
              <span>{t.recipeOpenJson}</span>
            </button>
            {entry && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => void onDelete()}
              >
                <TrashIcon size={13} />
                <span>{t.workshopDelete}</span>
              </button>
            )}
          </div>

          <div className="inspector-section">
            <div className="recipe-json-header">
              <span>{t.recipeJsonPreview}</span>
              <span className="recipe-json-tag">1.20.1</span>
            </div>
            <pre className="recipe-json-preview" aria-label={t.recipeJsonPreview}>
              <code>{jsonPreview}</code>
            </pre>
          </div>
        </div>

        {!isUnmanaged && (
          <div className="inspector-footer">
            {isNew ? (
              <button
                type="button"
                className="btn btn-compact"
                onClick={onCancelCreate}
              >
                {t.cancel}
              </button>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="btn btn-primary btn-compact"
              disabled={saving}
            >
              {saving ? t.saving : t.saveShort}
            </button>
          </div>
        )}
      </form>
    </aside>
  );
}
