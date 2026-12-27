import type { FormEvent } from 'react';
import type { Locale, Translations } from '../i18n';
import {
  clampScreenDim,
  clampWidgetCoord,
  getWidgetTypeLabel,
  MAX_SCREEN_DIM,
  MIN_SCREEN_DIM,
} from '../lib/screens';
import type { ModScreenEntry, ScreenDraft, ScreenWidget } from '../types';
import { CloseIcon, FileTextIcon, TrashIcon } from './Icons';

interface ScreenInspectorProps {
  t: Translations;
  locale: Locale;
  modId: string;
  entry: ModScreenEntry | null;
  draft: ScreenDraft;
  selectedWidgetId: string | null;
  saving: boolean;
  notice: string | null;
  error: string | null;
  onSelectWidget: (id: string | null) => void;
  onChangeDraft: (updater: (prev: ScreenDraft) => ScreenDraft) => void;
  onDismissNotice: () => void;
  onCancelCreate: () => void;
  onSave: () => Promise<void>;
  onDelete: () => Promise<void>;
  onOpenJson: (filePath: string) => void;
}

export function ScreenInspector({
  t,
  locale,
  modId,
  entry,
  draft,
  selectedWidgetId,
  saving,
  notice,
  error,
  onSelectWidget,
  onChangeDraft,
  onDismissNotice,
  onCancelCreate,
  onSave,
  onDelete,
  onOpenJson,
}: ScreenInspectorProps) {
  const isNew = entry === null;
  const isUnmanaged = Boolean(entry && !entry.managed);
  const selectedWidget = selectedWidgetId
    ? draft.widgets.find((w) => w.id === selectedWidgetId) ?? null
    : null;

  const updateWidget = (
    widgetId: string,
    patch: Partial<ScreenWidget>,
  ) => {
    onChangeDraft((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) =>
        w.id === widgetId ? { ...w, ...patch } : w,
      ),
    }));
  };

  const handleDeleteWidget = (widgetId: string) => {
    onChangeDraft((prev) => ({
      ...prev,
      widgets: prev.widgets.filter((w) => w.id !== widgetId),
    }));
    if (selectedWidgetId === widgetId) {
      onSelectWidget(null);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void onSave();
  };

  const displayId = (entry?.id || draft.id).trim();
  const isFixedSize =
    selectedWidget?.type === 'slot' ||
    selectedWidget?.type === 'player_inventory';

  return (
    <aside className="inspector-pane" aria-label={t.screenInspectorTitle}>
      <div className="inspector-header">
        <h2>{isNew ? t.screenNewTitle : t.screenInspectorTitle}</h2>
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
              <div className="inspector-custom-note">{t.screenUnmanagedNotice}</div>
              <dl className="run-dl">
                <dt>{t.screenIdLabel}</dt>
                <dd>{modId ? `${modId}:${entry.id}` : entry.id}</dd>
              </dl>
            </div>
          ) : (
            <>
              {/* Screen Settings */}
              <div className="inspector-section">
                <div className="screen-inspector-subheading">
                  {t.screenSettingsTitle}
                </div>

                <div className="field">
                  <label htmlFor="screen-id-input">{t.screenIdLabel}</label>
                  <input
                    id="screen-id-input"
                    type="text"
                    className="input mono-input"
                    value={draft.id}
                    disabled={!isNew}
                    onChange={(e) =>
                      onChangeDraft((prev) => ({ ...prev, id: e.target.value }))
                    }
                    placeholder={t.screenIdPlaceholder}
                  />
                  {modId && displayId && (
                    <span className="field-hint">
                      assets/{modId}/gui_layouts/{displayId}.json
                    </span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="screen-title-input">{t.screenTitleLabel}</label>
                  <input
                    id="screen-title-input"
                    type="text"
                    className="input"
                    value={draft.title}
                    onChange={(e) =>
                      onChangeDraft((prev) => ({ ...prev, title: e.target.value }))
                    }
                    placeholder={t.screenTitlePlaceholder}
                  />
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="screen-width-input">{t.screenWidthLabel}</label>
                    <input
                      id="screen-width-input"
                      type="number"
                      min={MIN_SCREEN_DIM}
                      max={MAX_SCREEN_DIM}
                      className="input mono-input"
                      value={draft.width}
                      onChange={(e) => {
                        const next = clampScreenDim(
                          Number.parseInt(e.target.value, 10),
                          draft.width,
                        );
                        onChangeDraft((prev) => ({
                          ...prev,
                          width: next,
                          widgets: prev.widgets.map((w) => ({
                            ...w,
                            x: clampWidgetCoord(w.x, next, w.w),
                          })),
                        }));
                      }}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="screen-height-input">{t.screenHeightLabel}</label>
                    <input
                      id="screen-height-input"
                      type="number"
                      min={MIN_SCREEN_DIM}
                      max={MAX_SCREEN_DIM}
                      className="input mono-input"
                      value={draft.height}
                      onChange={(e) => {
                        const next = clampScreenDim(
                          Number.parseInt(e.target.value, 10),
                          draft.height,
                        );
                        onChangeDraft((prev) => ({
                          ...prev,
                          height: next,
                          widgets: prev.widgets.map((w) => ({
                            ...w,
                            y: clampWidgetCoord(w.y, next, w.h),
                          })),
                        }));
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Selected Widget Properties */}
              <div className="inspector-section">
                <div className="screen-inspector-subheading">
                  <span>{t.screenWidgetSectionTitle}</span>
                  {selectedWidget && (
                    <button
                      type="button"
                      className="icon-button"
                      title={t.screenDeleteWidget}
                      aria-label={t.screenDeleteWidget}
                      onClick={() => handleDeleteWidget(selectedWidget.id)}
                    >
                      <TrashIcon size={12} />
                    </button>
                  )}
                </div>

                {!selectedWidget ? (
                  <p className="field-hint">{t.screenNoWidgetSelected}</p>
                ) : (
                  <>
                    <div className="form-grid-2">
                      <div className="field">
                        <label>{t.screenWidgetTypeLabel}</label>
                        <div className="screen-readonly-chip">
                          {getWidgetTypeLabel(selectedWidget.type, locale)}
                        </div>
                      </div>
                      <div className="field">
                        <label htmlFor="widget-id-input">
                          {t.screenWidgetIdLabel}
                        </label>
                        <input
                          id="widget-id-input"
                          type="text"
                          className="input mono-input"
                          value={selectedWidget.id}
                          onChange={(e) => {
                            const nextId = e.target.value;
                            updateWidget(selectedWidget.id, { id: nextId });
                            onSelectWidget(nextId);
                          }}
                        />
                      </div>
                    </div>

                    {(selectedWidget.type === 'slot' ||
                      selectedWidget.type === 'player_inventory') && (
                      <div className="field">
                        <label htmlFor="widget-slot-index">
                          {t.screenSlotIndexLabel}
                        </label>
                        <input
                          id="widget-slot-index"
                          type="number"
                          min={0}
                          max={255}
                          className="input mono-input"
                          value={selectedWidget.slotIndex ?? 0}
                          onChange={(e) => {
                            const val = Number.parseInt(e.target.value, 10);
                            updateWidget(selectedWidget.id, {
                              slotIndex: Number.isFinite(val)
                                ? Math.max(0, val)
                                : 0,
                            });
                          }}
                        />
                      </div>
                    )}

                    {(selectedWidget.type === 'label' ||
                      selectedWidget.type === 'button') && (
                      <div className="field">
                        <label htmlFor="widget-label-text">
                          {t.screenLabelTextLabel}
                        </label>
                        <input
                          id="widget-label-text"
                          type="text"
                          className="input"
                          value={selectedWidget.label ?? ''}
                          onChange={(e) =>
                            updateWidget(selectedWidget.id, {
                              label: e.target.value,
                            })
                          }
                        />
                      </div>
                    )}

                    <div className="form-grid-2">
                      <div className="field">
                        <label htmlFor="widget-x">X</label>
                        <input
                          id="widget-x"
                          type="number"
                          min={0}
                          max={draft.width}
                          className="input mono-input"
                          value={selectedWidget.x}
                          onChange={(e) =>
                            updateWidget(selectedWidget.id, {
                              x: clampWidgetCoord(
                                Number.parseInt(e.target.value, 10),
                                draft.width,
                                selectedWidget.w,
                              ),
                            })
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="widget-y">Y</label>
                        <input
                          id="widget-y"
                          type="number"
                          min={0}
                          max={draft.height}
                          className="input mono-input"
                          value={selectedWidget.y}
                          onChange={(e) =>
                            updateWidget(selectedWidget.id, {
                              y: clampWidgetCoord(
                                Number.parseInt(e.target.value, 10),
                                draft.height,
                                selectedWidget.h,
                              ),
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="form-grid-2">
                      <div className="field">
                        <label htmlFor="widget-w">W</label>
                        <input
                          id="widget-w"
                          type="number"
                          min={4}
                          max={draft.width}
                          disabled={isFixedSize}
                          className="input mono-input"
                          value={selectedWidget.w}
                          onChange={(e) => {
                            const raw = Number.parseInt(e.target.value, 10);
                            const w = Number.isFinite(raw)
                              ? Math.max(4, Math.min(draft.width, raw))
                              : selectedWidget.w;
                            updateWidget(selectedWidget.id, {
                              w,
                              x: clampWidgetCoord(selectedWidget.x, draft.width, w),
                            });
                          }}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="widget-h">H</label>
                        <input
                          id="widget-h"
                          type="number"
                          min={4}
                          max={draft.height}
                          disabled={isFixedSize}
                          className="input mono-input"
                          value={selectedWidget.h}
                          onChange={(e) => {
                            const raw = Number.parseInt(e.target.value, 10);
                            const h = Number.isFinite(raw)
                              ? Math.max(4, Math.min(draft.height, raw))
                              : selectedWidget.h;
                            updateWidget(selectedWidget.id, {
                              h,
                              y: clampWidgetCoord(selectedWidget.y, draft.height, h),
                            });
                          }}
                        />
                      </div>
                    </div>

                    <div className="field">
                      <label htmlFor="widget-event-hook">
                        {t.screenEventHookLabel}
                      </label>
                      <input
                        id="widget-event-hook"
                        type="text"
                        className="input mono-input"
                        value={selectedWidget.eventHook ?? ''}
                        onChange={(e) =>
                          updateWidget(selectedWidget.id, {
                            eventHook: e.target.value,
                          })
                        }
                        placeholder={t.screenEventHookPlaceholder}
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Compact Widget Hierarchy List */}
              <div className="inspector-section">
                <div className="screen-inspector-subheading">
                  <span>{t.screenWidgetsListTitle}</span>
                  <span className="element-section-count">
                    {draft.widgets.length}
                  </span>
                </div>
                {draft.widgets.length === 0 ? (
                  <p className="field-hint">{t.modElementsEmptySection}</p>
                ) : (
                  <div className="screen-widget-list">
                    {draft.widgets.map((w, idx) => {
                      const active = w.id === selectedWidgetId;
                      return (
                        <button
                          key={idx}
                          type="button"
                          className={`screen-widget-row ${active ? 'active' : ''}`}
                          onClick={() => onSelectWidget(w.id)}
                        >
                          <span className="screen-widget-row-type">
                            {w.type === 'player_inventory' ? 'inv' : w.type}
                          </span>
                          <span className="screen-widget-row-id">{w.id}</span>
                          <span className="screen-widget-row-pos">
                            {w.x},{w.y}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          <div className="inspector-section inspector-action-stack">
            <button
              type="button"
              className="btn"
              disabled={!entry}
              onClick={() => entry && onOpenJson(entry.filePath)}
            >
              <FileTextIcon size={13} />
              <span>{t.openJson}</span>
            </button>
            {entry && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => void onDelete()}
              >
                <TrashIcon size={13} />
                <span>{t.screenDeleteScreen}</span>
              </button>
            )}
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
              {saving ? t.saving : t.screenSaveScreen}
            </button>
          </div>
        )}
      </form>
    </aside>
  );
}
