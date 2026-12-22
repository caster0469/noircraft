import { useMemo, useState, type FormEvent } from 'react';
import type { Locale, Translations } from '../i18n';
import {
  getCreativeTabSelectOptions,
  slugifyRegistryId,
  TOOL_TIER_OPTIONS,
  TOOL_TYPE_OPTIONS,
} from '../lib/modElements';
import type {
  CreativeTabId,
  ItemSpec,
  ModElementEntry,
  ToolTier,
  ToolType,
} from '../types';
import { TrashIcon } from './Icons';
import { TexturePicker, type TextureSelection } from './TexturePicker';
import { ThemedSelect } from './ThemedSelect';

type ItemCategory = 'standard' | 'food' | 'tool';

interface ItemEditorFormProps {
  t: Translations;
  locale: Locale;
  initial?: ModElementEntry | null;
  onCancel: () => void;
  onSave: (spec: ItemSpec) => Promise<void>;
  onDelete?: () => Promise<void>;
  onTexturePreviewChange?: (url: string | null) => void;
}

const EMPTY_TEXTURE: TextureSelection = {
  sourcePath: null,
  base64Data: null,
  previewUrl: null,
  label: null,
};

export function ItemEditorForm({
  t,
  locale,
  initial,
  onCancel,
  onSave,
  onDelete,
  onTexturePreviewChange,
}: ItemEditorFormProps) {
  const isEditing = Boolean(initial);
  const initialCategory: ItemCategory = initial?.tool
    ? 'tool'
    : initial?.food
      ? 'food'
      : 'standard';

  const [nameJa, setNameJa] = useState(initial?.nameJa ?? '');
  const [nameEn, setNameEn] = useState(initial?.nameEn ?? '');
  const [registryId, setRegistryId] = useState(initial?.id ?? '');
  const [idEdited, setIdEdited] = useState(isEditing);
  const [maxStackSize, setMaxStackSize] = useState<string>(
    String(initial?.maxStackSize ?? 64),
  );
  const [creativeTab, setCreativeTab] = useState<CreativeTabId>(
    initial?.creativeTab ?? 'INGREDIENTS',
  );
  const [category, setCategory] = useState<ItemCategory>(initialCategory);

  const [nutrition, setNutrition] = useState<string>(
    String(initial?.food?.nutrition ?? 4),
  );
  const [saturation, setSaturation] = useState<string>(
    String(initial?.food?.saturation ?? 0.3),
  );
  const [alwaysEat, setAlwaysEat] = useState<boolean>(
    initial?.food?.alwaysEat ?? false,
  );

  const [toolType, setToolType] = useState<ToolType>(
    initial?.tool?.toolType ?? 'pickaxe',
  );
  const [toolTier, setToolTier] = useState<ToolTier>(
    initial?.tool?.tier ?? 'iron',
  );
  const [attackDamage, setAttackDamage] = useState<string>(
    String(initial?.tool?.attackDamage ?? 1),
  );
  const [attackSpeed, setAttackSpeed] = useState<string>(
    String(initial?.tool?.attackSpeed ?? -2.8),
  );
  const [durability, setDurability] = useState<string>(
    initial?.tool?.durability ? String(initial.tool.durability) : '',
  );

  const [texture, setTexture] = useState<TextureSelection>(EMPTY_TEXTURE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const creativeOptions = useMemo(
    () => getCreativeTabSelectOptions(locale),
    [locale],
  );
  const toolTypeOptions = useMemo(
    () =>
      TOOL_TYPE_OPTIONS.map((opt) => ({
        value: opt.value,
        label: locale === 'ja' ? opt.labelJa : opt.labelEn,
      })),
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

  const handleToolTypeChange = (value: string) => {
    const next = value as ToolType;
    setToolType(next);
    const meta = TOOL_TYPE_OPTIONS.find((opt) => opt.value === next);
    if (meta && !initial?.tool) {
      setAttackDamage(String(meta.defaultDmg));
      setAttackSpeed(String(meta.defaultSpeed));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const stack = Math.max(1, Math.min(64, Number(maxStackSize) || 64));
      const spec: ItemSpec = {
        id: registryId.trim(),
        nameJa: nameJa.trim(),
        nameEn: nameEn.trim(),
        maxStackSize: category === 'tool' ? 1 : stack,
        creativeTab,
        food:
          category === 'food'
            ? {
                nutrition: Math.max(0, Math.round(Number(nutrition) || 0)),
                saturation: Math.max(0, Number(saturation) || 0),
                alwaysEat,
              }
            : null,
        tool:
          category === 'tool'
            ? {
                toolType,
                tier: toolTier,
                attackDamage: Number(attackDamage) || 0,
                attackSpeed: Number(attackSpeed) || -2.8,
                durability: durability.trim()
                  ? Math.max(1, Math.round(Number(durability) || 1))
                  : null,
              }
            : null,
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
              placeholder="例: ルビーの原石"
            />
          </div>
          <div className="field">
            <label>{t.fieldDisplayNameEn}</label>
            <input
              className="input"
              value={nameEn}
              onChange={(e) => handleNameEnChange(e.target.value)}
              placeholder="e.g. Ruby Gem"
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
              placeholder="ruby_gem"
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
          <div className="field">
            <label>{t.fieldItemKind}</label>
            <div className="segmented">
              {(['standard', 'food', 'tool'] as ItemCategory[]).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className={`segmented-btn ${category === kind ? 'active' : ''}`}
                  onClick={() => setCategory(kind)}
                >
                  {kind === 'standard'
                    ? t.itemKindStandard
                    : kind === 'food'
                      ? t.itemKindFood
                      : t.itemKindTool}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>{t.fieldMaxStackSize}</label>
            <input
              className="input"
              type="number"
              min={1}
              max={64}
              disabled={category === 'tool'}
              value={category === 'tool' ? '1' : maxStackSize}
              onChange={(e) => setMaxStackSize(e.target.value)}
            />
          </div>

          {category === 'food' && (
            <div className="inspector-subsection">
              <div className="form-grid-2">
                <div className="field">
                  <label>{t.fieldFoodNutrition}</label>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    max={40}
                    value={nutrition}
                    onChange={(e) => setNutrition(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>{t.fieldFoodSaturation}</label>
                  <input
                    className="input"
                    type="number"
                    step={0.1}
                    min={0}
                    max={10}
                    value={saturation}
                    onChange={(e) => setSaturation(e.target.value)}
                  />
                </div>
              </div>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={alwaysEat}
                  onChange={(e) => setAlwaysEat(e.target.checked)}
                />
                <span>{t.fieldFoodAlwaysEat}</span>
              </label>
            </div>
          )}

          {category === 'tool' && (
            <div className="inspector-subsection">
              <div className="field">
                <label>{t.fieldToolType}</label>
                <ThemedSelect
                  options={toolTypeOptions}
                  value={toolType}
                  onChange={handleToolTypeChange}
                  ariaLabel={t.fieldToolType}
                />
              </div>
              <div className="field">
                <label>{t.fieldToolTier}</label>
                <ThemedSelect
                  options={TOOL_TIER_OPTIONS}
                  value={toolTier}
                  onChange={(v) => setToolTier(v as ToolTier)}
                  ariaLabel={t.fieldToolTier}
                />
              </div>
              <div className="form-grid-2">
                <div className="field">
                  <label>{t.fieldToolDamage}</label>
                  <input
                    className="input"
                    type="number"
                    step={0.5}
                    value={attackDamage}
                    onChange={(e) => setAttackDamage(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>{t.fieldToolSpeed}</label>
                  <input
                    className="input"
                    type="number"
                    step={0.1}
                    value={attackSpeed}
                    onChange={(e) => setAttackSpeed(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label>{t.fieldToolDurability}</label>
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={durability}
                  placeholder={t.fieldToolDurabilityHint}
                  onChange={(e) => setDurability(e.target.value)}
                />
              </div>
            </div>
          )}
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
