import { useMemo, useState, type FormEvent } from 'react';
import type { Locale, Translations } from '../i18n';
import { getCreativeTabSelectOptions, slugifyRegistryId } from '../lib/modElements';
import type { BlockSpec, CreativeTabId, ModElementEntry } from '../types';
import { TrashIcon } from './Icons';
import { TexturePicker, type TextureSelection } from './TexturePicker';
import { ThemedSelect } from './ThemedSelect';

interface BlockEditorFormProps {
  t: Translations;
  locale: Locale;
  initial?: ModElementEntry | null;
  onCancel: () => void;
  onSave: (spec: BlockSpec) => Promise<void>;
  onDelete?: () => Promise<void>;
  onTexturePreviewChange?: (url: string | null) => void;
}

const EMPTY_TEXTURE: TextureSelection = {
  sourcePath: null,
  base64Data: null,
  previewUrl: null,
  label: null,
};

export function BlockEditorForm({
  t,
  locale,
  initial,
  onCancel,
  onSave,
  onDelete,
  onTexturePreviewChange,
}: BlockEditorFormProps) {
  const isEditing = Boolean(initial);

  const [nameJa, setNameJa] = useState(initial?.nameJa ?? '');
  const [nameEn, setNameEn] = useState(initial?.nameEn ?? '');
  const [registryId, setRegistryId] = useState(initial?.id ?? '');
  const [idEdited, setIdEdited] = useState(isEditing);
  const [strength, setStrength] = useState<string>(
    String(initial?.strength ?? 1.5),
  );
  const [resistance, setResistance] = useState<string>(
    initial?.resistance !== null && initial?.resistance !== undefined
      ? String(initial.resistance)
      : '',
  );
  const [requiresTool, setRequiresTool] = useState<boolean>(
    initial?.requiresTool ?? true,
  );
  const [creativeTab, setCreativeTab] = useState<CreativeTabId>(
    initial?.creativeTab ?? 'BUILDING_BLOCKS',
  );
  const [texture, setTexture] = useState<TextureSelection>(EMPTY_TEXTURE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const creativeOptions = useMemo(
    () => getCreativeTabSelectOptions(locale),
    [locale],
  );

  const handleNameEnChange = (value: string) => {
    setNameEn(value);
    if (!idEdited && !isEditing) {
      setRegistryId(slugifyRegistryId(value, ''));
    }
  };

  const handleTextureChange = (next: TextureSelection) => {
    setTexture(next);
    onTexturePreviewChange?.(next.previewUrl ?? null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const parsedStrength = Number(strength);
      const spec: BlockSpec = {
        id: registryId.trim(),
        nameJa: nameJa.trim(),
        nameEn: nameEn.trim(),
        strength: Number.isFinite(parsedStrength) ? parsedStrength : 1.5,
        resistance: resistance.trim()
          ? Math.max(0, Number(resistance) || 0)
          : null,
        requiresTool,
        creativeTab,
        textureSourcePath: texture.sourcePath,
        textureBase64: texture.base64Data,
      };
      await onSave(spec);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="inspector-form" onSubmit={handleSubmit}>
      <div className="inspector-scroll">
        <div className="inspector-section">
          <div className="field">
            <label>{t.fieldDisplayNameJa}</label>
            <input
              className="input"
              value={nameJa}
              onChange={(e) => setNameJa(e.target.value)}
              placeholder="例: ルビーブロック"
            />
          </div>
          <div className="field">
            <label>{t.fieldDisplayNameEn}</label>
            <input
              className="input"
              value={nameEn}
              onChange={(e) => handleNameEnChange(e.target.value)}
              placeholder="e.g. Ruby Block"
              required
            />
          </div>
          <div className="field">
            <label>{t.fieldRegistryId}</label>
            <input
              className="input mono-input"
              value={registryId}
              disabled={isEditing}
              onChange={(e) => {
                setIdEdited(true);
                setRegistryId(e.target.value);
              }}
              placeholder="ruby_block"
              required
            />
            {!isEditing && (
              <span className="field-hint">{t.fieldRegistryIdHint}</span>
            )}
          </div>
        </div>

        <div className="inspector-section">
          <div className="field">
            <label>{t.fieldCreativeTab}</label>
            <ThemedSelect
              options={creativeOptions}
              value={creativeTab}
              onChange={(v) => setCreativeTab(v as CreativeTabId)}
              ariaLabel={t.fieldCreativeTab}
            />
          </div>

          <TexturePicker
            t={t}
            existingPreviewUrl={initial?.textureDataUrl ?? null}
            value={texture}
            onChange={handleTextureChange}
          />
        </div>

        <div className="inspector-section">
          <div className="form-grid-2">
            <div className="field">
              <label>{t.fieldBlockStrength}</label>
              <input
                className="input"
                type="number"
                step={0.5}
                min={-1}
                value={strength}
                onChange={(e) => setStrength(e.target.value)}
              />
            </div>
            <div className="field">
              <label>{t.fieldBlockResistance}</label>
              <input
                className="input"
                type="number"
                step={0.5}
                min={0}
                value={resistance}
                placeholder={t.fieldBlockResistanceHint}
                onChange={(e) => setResistance(e.target.value)}
              />
            </div>
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={requiresTool}
              onChange={(e) => setRequiresTool(e.target.checked)}
            />
            <span>{t.fieldRequiresTool}</span>
          </label>
        </div>

        {error && <div className="inspector-error">{error}</div>}
      </div>

      <div className="inspector-footer">
        {isEditing && onDelete ? (
          <button
            type="button"
            className="btn btn-danger btn-compact"
            onClick={() => {
              void onDelete();
            }}
          >
            <TrashIcon size={12} />
            <span>{t.workshopDelete}</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-compact"
            onClick={onCancel}
          >
            {t.cancel}
          </button>
        )}
        <button
          type="submit"
          className="btn btn-primary btn-compact"
          disabled={saving}
        >
          {saving ? t.saving : t.saveShort}
        </button>
      </div>
    </form>
  );
}
