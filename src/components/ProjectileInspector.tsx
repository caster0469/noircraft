import { useMemo, useState, type FormEvent } from 'react';
import type { Locale, Translations } from '../i18n';
import {
  getHoldPoseOptions,
  getModelSourceOptions,
} from '../lib/projectiles';
import { resolveItemVisual, VANILLA_ITEMS } from '../lib/vanillaItems';
import type {
  ModProjectileEntry,
  PaletteItem,
  ProjectileDraft,
  ProjectileMode,
  WeaponHoldPose,
  WeaponModelSource,
} from '../types';
import { CloseIcon, CodeIcon, TrashIcon } from './Icons';
import { TexturePicker } from './TexturePicker';
import { ThemedSelect } from './ThemedSelect';

interface ProjectileInspectorProps {
  t: Translations;
  locale: Locale;
  modId: string;
  entry: ModProjectileEntry | null;
  draft: ProjectileDraft;
  draftTextureUrl: string | null;
  modItems: PaletteItem[];
  modPaletteMap: Map<string, PaletteItem>;
  saving: boolean;
  notice: string | null;
  error: string | null;
  onChangeDraft: (updater: (prev: ProjectileDraft) => ProjectileDraft) => void;
  onTexturePreviewChange: (url: string | null) => void;
  onDismissNotice: () => void;
  onCancelCreate: () => void;
  onSave: () => Promise<void>;
  onDelete: () => Promise<void>;
  onOpenCodeFile: (filePath: string) => void;
}

export function ProjectileInspector({
  t,
  locale,
  modId,
  entry,
  draft,
  draftTextureUrl,
  modItems,
  modPaletteMap,
  saving,
  notice,
  error,
  onChangeDraft,
  onTexturePreviewChange,
  onDismissNotice,
  onCancelCreate,
  onSave,
  onDelete,
  onOpenCodeFile,
}: ProjectileInspectorProps) {
  const isNew = entry === null;
  const isUnmanaged = Boolean(entry && !entry.managed);
  const [ammoPickerOpen, setAmmoPickerOpen] = useState(false);
  const [ammoQuery, setAmmoQuery] = useState('');
  const [textureLabel, setTextureLabel] = useState<string | null>(null);

  const holdPoseOptions = useMemo(() => getHoldPoseOptions(locale), [locale]);
  const modelSourceOptions = useMemo(
    () => getModelSourceOptions(locale),
    [locale],
  );

  const ammoCandidates = useMemo(() => {
    const vanillaPalette: PaletteItem[] = VANILLA_ITEMS.map((v) => ({
      id: v.id,
      label: locale === 'ja' ? v.labelJa : v.labelEn,
      source: 'vanilla',
      textureUrl: v.textureUrl,
    }));
    const all: PaletteItem[] = [...modItems, ...vanillaPalette];
    const q = ammoQuery.trim().toLowerCase();
    if (!q) return all.slice(0, 40);
    return all
      .filter(
        (item) =>
          item.id.toLowerCase().includes(q) ||
          item.label.toLowerCase().includes(q),
      )
      .slice(0, 40);
  }, [modItems, ammoQuery, locale]);

  const currentAmmoVisual = draft.ammoItemId.trim()
    ? resolveItemVisual(draft.ammoItemId.trim(), modPaletteMap, locale)
    : null;

  const updateMuzzle = (axis: 0 | 1 | 2, raw: string) => {
    const val = Number.parseFloat(raw);
    const nextVal = Number.isFinite(val) ? Math.max(-8, Math.min(8, val)) : 0;
    onChangeDraft((prev) => {
      const next: [number, number, number] = [...prev.muzzleOffset];
      next[axis] = nextVal;
      return { ...prev, muzzleOffset: next };
    });
  };

  const setMode = (mode: ProjectileMode) => {
    onChangeDraft((prev) => ({ ...prev, mode }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void onSave();
  };

  const displayId = (entry?.id || draft.id).trim();

  return (
    <aside className="inspector-pane" aria-label={t.projectileInspectorTitle}>
      <div className="inspector-header">
        <h2>{isNew ? t.projectileNewTitle : t.projectileInspectorTitle}</h2>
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
              <div className="inspector-custom-note">
                {t.projectileUnmanagedNotice}
              </div>
              <dl className="run-dl">
                <dt>{t.projectileIdLabel}</dt>
                <dd>{modId ? `${modId}:${entry.id}` : entry.id}</dd>
              </dl>
            </div>
          ) : (
            <>
              {/* Mode Toggle */}
              <div className="inspector-section">
                <div className="screen-inspector-subheading">
                  {t.projectileModeLabel}
                </div>
                <div
                  className="projectile-mode-toggle"
                  role="group"
                  aria-label={t.projectileModeLabel}
                >
                  <button
                    type="button"
                    className={`projectile-mode-btn ${draft.mode === 'throwable' ? 'active' : ''}`}
                    aria-pressed={draft.mode === 'throwable'}
                    onClick={() => setMode('throwable')}
                  >
                    {t.projectileModeThrowable}
                  </button>
                  <button
                    type="button"
                    className={`projectile-mode-btn ${draft.mode === 'ranged' ? 'active' : ''}`}
                    aria-pressed={draft.mode === 'ranged'}
                    onClick={() => setMode('ranged')}
                  >
                    {t.projectileModeRanged}
                  </button>
                </div>
              </div>

              {/* Identity & Model / Pose */}
              <div className="inspector-section">
                <div className="field">
                  <label htmlFor="proj-id-input">{t.projectileIdLabel}</label>
                  <input
                    id="proj-id-input"
                    type="text"
                    className="input mono-input"
                    value={draft.id}
                    disabled={!isNew}
                    onChange={(e) =>
                      onChangeDraft((prev) => ({ ...prev, id: e.target.value }))
                    }
                    placeholder={t.projectileIdPlaceholder}
                  />
                  {modId && displayId && (
                    <span className="field-hint">
                      assets/{modId}/projectiles/{displayId}.json
                    </span>
                  )}
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="proj-name-ja">{t.fieldDisplayNameJa}</label>
                    <input
                      id="proj-name-ja"
                      type="text"
                      className="input"
                      value={draft.nameJa}
                      onChange={(e) =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          nameJa: e.target.value,
                        }))
                      }
                      placeholder={t.projectileNameJaPlaceholder}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="proj-name-en">{t.fieldDisplayNameEn}</label>
                    <input
                      id="proj-name-en"
                      type="text"
                      className="input"
                      value={draft.nameEn}
                      onChange={(e) =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          nameEn: e.target.value,
                        }))
                      }
                      placeholder={t.projectileNameEnPlaceholder}
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label>{t.projectileHoldPoseLabel}</label>
                    <ThemedSelect
                      ariaLabel={t.projectileHoldPoseLabel}
                      options={holdPoseOptions}
                      value={draft.holdPose}
                      onChange={(val) =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          holdPose: val as WeaponHoldPose,
                        }))
                      }
                    />
                  </div>
                  <div className="field">
                    <label>{t.projectileModelSourceLabel}</label>
                    <ThemedSelect
                      ariaLabel={t.projectileModelSourceLabel}
                      options={modelSourceOptions}
                      value={draft.modelSource}
                      onChange={(val) =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          modelSource: val as WeaponModelSource,
                        }))
                      }
                    />
                  </div>
                </div>

                <TexturePicker
                  t={t}
                  existingPreviewUrl={entry?.textureDataUrl ?? null}
                  value={{
                    sourcePath: draft.textureSourcePath,
                    base64Data: draft.textureBase64,
                    previewUrl: draftTextureUrl,
                    label: textureLabel,
                  }}
                  onChange={({ sourcePath, base64Data, previewUrl, label }) => {
                    onChangeDraft((prev) => ({
                      ...prev,
                      textureSourcePath: sourcePath,
                      textureBase64: base64Data,
                    }));
                    setTextureLabel(label);
                    onTexturePreviewChange(previewUrl);
                  }}
                />
              </div>

              {/* Muzzle Offset (X/Y/Z) */}
              <div className="inspector-section">
                <div className="screen-inspector-subheading">
                  {t.projectileMuzzleOffsetLabel}
                </div>
                <div className="form-grid-3">
                  <div className="field">
                    <label htmlFor="muzzle-x">X (Right)</label>
                    <input
                      id="muzzle-x"
                      type="number"
                      step={0.05}
                      min={-8}
                      max={8}
                      className="input mono-input"
                      value={draft.muzzleOffset[0]}
                      onChange={(e) => updateMuzzle(0, e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="muzzle-y">Y (Up)</label>
                    <input
                      id="muzzle-y"
                      type="number"
                      step={0.05}
                      min={-8}
                      max={8}
                      className="input mono-input"
                      value={draft.muzzleOffset[1]}
                      onChange={(e) => updateMuzzle(1, e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="muzzle-z">Z (Fwd)</label>
                    <input
                      id="muzzle-z"
                      type="number"
                      step={0.05}
                      min={-8}
                      max={8}
                      className="input mono-input"
                      value={draft.muzzleOffset[2]}
                      onChange={(e) => updateMuzzle(2, e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Ballistics Parameters */}
              <div className="inspector-section">
                <div className="screen-inspector-subheading">
                  {t.projectileBallisticsSection}
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="proj-damage">{t.projectileDamageLabel}</label>
                    <input
                      id="proj-damage"
                      type="number"
                      step={0.5}
                      min={0}
                      max={1000}
                      className="input mono-input"
                      value={draft.damage}
                      onChange={(e) => {
                        const v = Number.parseFloat(e.target.value);
                        onChangeDraft((prev) => ({
                          ...prev,
                          damage: Number.isFinite(v) ? Math.max(0, v) : 0,
                        }));
                      }}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="proj-range">{t.projectileMaxRangeLabel}</label>
                    <input
                      id="proj-range"
                      type="number"
                      step={1}
                      min={1}
                      max={512}
                      className="input mono-input"
                      value={draft.maxRange}
                      onChange={(e) => {
                        const v = Number.parseFloat(e.target.value);
                        onChangeDraft((prev) => ({
                          ...prev,
                          maxRange: Number.isFinite(v)
                            ? Math.max(1, Math.min(512, v))
                            : 48,
                        }));
                      }}
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="proj-velocity">{t.projectileVelocityLabel}</label>
                    <input
                      id="proj-velocity"
                      type="number"
                      step={0.1}
                      min={0.1}
                      max={10}
                      className="input mono-input"
                      value={draft.velocity}
                      onChange={(e) => {
                        const v = Number.parseFloat(e.target.value);
                        onChangeDraft((prev) => ({
                          ...prev,
                          velocity: Number.isFinite(v)
                            ? Math.max(0.1, Math.min(10, v))
                            : 1.8,
                        }));
                      }}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="proj-spread">{t.projectileSpreadLabel}</label>
                    <input
                      id="proj-spread"
                      type="number"
                      step={0.5}
                      min={0}
                      max={60}
                      className="input mono-input"
                      value={draft.spreadDegrees}
                      onChange={(e) => {
                        const v = Number.parseFloat(e.target.value);
                        onChangeDraft((prev) => ({
                          ...prev,
                          spreadDegrees: Number.isFinite(v)
                            ? Math.max(0, Math.min(60, v))
                            : 0,
                        }));
                      }}
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label htmlFor="proj-cooldown">{t.projectileCooldownLabel}</label>
                    <input
                      id="proj-cooldown"
                      type="number"
                      step={1}
                      min={0}
                      max={1200}
                      className="input mono-input"
                      value={draft.cooldownTicks}
                      onChange={(e) => {
                        const v = Number.parseInt(e.target.value, 10);
                        onChangeDraft((prev) => ({
                          ...prev,
                          cooldownTicks: Number.isFinite(v)
                            ? Math.max(0, Math.min(1200, v))
                            : 0,
                        }));
                      }}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="proj-pellets">{t.projectilePelletLabel}</label>
                    <input
                      id="proj-pellets"
                      type="number"
                      step={1}
                      min={1}
                      max={32}
                      disabled={draft.mode === 'throwable'}
                      className="input mono-input"
                      value={draft.mode === 'throwable' ? 1 : draft.pelletCount}
                      onChange={(e) => {
                        const v = Number.parseInt(e.target.value, 10);
                        onChangeDraft((prev) => ({
                          ...prev,
                          pelletCount: Number.isFinite(v)
                            ? Math.max(1, Math.min(32, v))
                            : 1,
                        }));
                      }}
                    />
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="proj-explosion">
                    {t.projectileExplosionLabel}
                  </label>
                  <input
                    id="proj-explosion"
                    type="number"
                    step={0.5}
                    min={0}
                    max={16}
                    className="input mono-input"
                    value={draft.explosionPower}
                    onChange={(e) => {
                      const v = Number.parseFloat(e.target.value);
                      onChangeDraft((prev) => ({
                        ...prev,
                        explosionPower: Number.isFinite(v)
                          ? Math.max(0, Math.min(16, v))
                          : 0,
                      }));
                    }}
                  />
                </div>

                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={draft.gravity}
                    onChange={(e) =>
                      onChangeDraft((prev) => ({
                        ...prev,
                        gravity: e.target.checked,
                      }))
                    }
                  />
                  <span>{t.projectileGravityLabel}</span>
                </label>

                {draft.mode === 'throwable' && (
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={draft.consumeOnUse}
                      onChange={(e) =>
                        onChangeDraft((prev) => ({
                          ...prev,
                          consumeOnUse: e.target.checked,
                        }))
                      }
                    />
                    <span>{t.projectileConsumeOnUseLabel}</span>
                  </label>
                )}
              </div>

              {/* Ammo Item Picker (for Ranged mode) */}
              {draft.mode === 'ranged' && (
                <div className="inspector-section">
                  <div className="screen-inspector-subheading">
                    {t.projectileAmmoLabel}
                  </div>
                  <div className="projectile-ammo-row">
                    <button
                      type="button"
                      className="projectile-ammo-trigger"
                      onClick={() => setAmmoPickerOpen((prev) => !prev)}
                    >
                      {currentAmmoVisual?.textureUrl ? (
                        <img
                          src={currentAmmoVisual.textureUrl}
                          alt=""
                          className="element-thumb"
                        />
                      ) : (
                        <span className="element-thumb-fallback" aria-hidden="true">
                          ∞
                        </span>
                      )}
                      <span className="projectile-ammo-text">
                        {draft.ammoItemId.trim() || t.projectileAmmoInfinite}
                      </span>
                    </button>
                    {draft.ammoItemId.trim() && (
                      <button
                        type="button"
                        className="btn btn-compact"
                        onClick={() =>
                          onChangeDraft((prev) => ({ ...prev, ammoItemId: '' }))
                        }
                      >
                        ∞
                      </button>
                    )}
                  </div>

                  {ammoPickerOpen && (
                    <div className="projectile-ammo-popover">
                      <input
                        type="text"
                        className="input mono-input"
                        value={ammoQuery}
                        onChange={(e) => setAmmoQuery(e.target.value)}
                        placeholder={t.recipePaletteSearchPlaceholder}
                      />
                      <div className="projectile-ammo-list">
                        <button
                          type="button"
                          className={`projectile-ammo-option ${!draft.ammoItemId.trim() ? 'active' : ''}`}
                          onClick={() => {
                            onChangeDraft((prev) => ({ ...prev, ammoItemId: '' }));
                            setAmmoPickerOpen(false);
                          }}
                        >
                          <span className="element-thumb-fallback" aria-hidden="true">
                            ∞
                          </span>
                          <span>{t.projectileAmmoInfinite}</span>
                        </button>
                        {ammoCandidates.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className={`projectile-ammo-option ${draft.ammoItemId === item.id ? 'active' : ''}`}
                            onClick={() => {
                              onChangeDraft((prev) => ({
                                ...prev,
                                ammoItemId: item.id,
                              }));
                              setAmmoPickerOpen(false);
                            }}
                          >
                            {item.textureUrl ? (
                              <img
                                src={item.textureUrl}
                                alt=""
                                className="element-thumb"
                              />
                            ) : (
                              <span
                                className="element-thumb-fallback"
                                aria-hidden="true"
                              >
                                I
                              </span>
                            )}
                            <span className="projectile-ammo-opt-label">
                              {item.label}
                            </span>
                            <code className="element-row-id">{item.id}</code>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Quick Java Openers */}
              {entry && (
                <div className="inspector-section">
                  <div className="projectile-java-links">
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => onOpenCodeFile(entry.entityClassPath)}
                      title={entry.entityClassPath}
                    >
                      <CodeIcon size={12} />
                      <span>{t.projectileOpenEntityJava}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => onOpenCodeFile(entry.weaponClassPath)}
                      title={entry.weaponClassPath}
                    >
                      <CodeIcon size={12} />
                      <span>{t.projectileOpenWeaponJava}</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="inspector-footer">
          {!isNew && (
            <button
              type="button"
              className="btn btn-compact btn-danger"
              onClick={() => void onDelete()}
              disabled={saving}
            >
              <TrashIcon size={12} />
              <span>{t.workshopDelete}</span>
            </button>
          )}
          <div className="inspector-footer-right">
            {isNew && (
              <button
                type="button"
                className="btn btn-compact"
                onClick={onCancelCreate}
                disabled={saving}
              >
                {t.cancel}
              </button>
            )}
            <button
              type="submit"
              className="btn btn-compact btn-primary"
              disabled={saving || isUnmanaged}
            >
              {saving ? t.saving : t.save}
            </button>
          </div>
        </div>
      </form>
    </aside>
  );
}
