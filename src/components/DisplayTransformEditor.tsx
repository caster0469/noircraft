import { useState } from 'react';
import type { Locale, Translations } from '../i18n';
import {
  cloneDisplayTransforms,
  DISPLAY_SLOTS,
  DISPLAY_TRANSFORM_PRESETS,
  getDisplayTransformOrDefault,
  type DisplayPresetId,
} from '../lib/modelAssets';
import type {
  DisplayTransform,
  DisplayTransformSlot,
  ModelDisplayTransforms,
} from '../types';

interface DisplayTransformEditorProps {
  t: Translations;
  locale: Locale;
  value: ModelDisplayTransforms;
  activeSlot?: DisplayTransformSlot;
  onActiveSlotChange?: (slot: DisplayTransformSlot) => void;
  onChange: (next: ModelDisplayTransforms) => void;
}

const AXES: ['X', 'Y', 'Z'] = ['X', 'Y', 'Z'];

export function DisplayTransformEditor({
  t,
  locale,
  value,
  activeSlot: controlledSlot,
  onActiveSlotChange,
  onChange,
}: DisplayTransformEditorProps) {
  const [internalSlot, setInternalSlot] = useState<DisplayTransformSlot>(
    'firstperson_righthand',
  );
  const slot = controlledSlot ?? internalSlot;
  const setSlot = (next: DisplayTransformSlot) => {
    setInternalSlot(next);
    onActiveSlotChange?.(next);
  };

  const current: DisplayTransform = getDisplayTransformOrDefault(value, slot);

  const updateVec = (
    prop: 'rotation' | 'translation' | 'scale',
    axisIdx: 0 | 1 | 2,
    raw: number,
  ) => {
    if (!Number.isFinite(raw)) return;
    const nextSlotTransform: DisplayTransform = {
      rotation: [...current.rotation] as [number, number, number],
      translation: [...current.translation] as [number, number, number],
      scale: [...current.scale] as [number, number, number],
    };
    nextSlotTransform[prop][axisIdx] = Number(raw.toFixed(3));
    onChange({
      ...value,
      [slot]: nextSlotTransform,
    });
  };

  const applyPreset = (presetId: DisplayPresetId) => {
    onChange(cloneDisplayTransforms(DISPLAY_TRANSFORM_PRESETS[presetId]));
  };

  return (
    <div className="inspector-section">
      <div className="screen-inspector-subheading">{t.displayTransformTitle}</div>

      <div className="display-preset-row" role="group" aria-label="Display Presets">
        <button
          type="button"
          className="btn btn-compact"
          onClick={() => applyPreset('rifle')}
        >
          {t.displayPresetRifle}
        </button>
        <button
          type="button"
          className="btn btn-compact"
          onClick={() => applyPreset('sword')}
        >
          {t.displayPresetSword}
        </button>
        <button
          type="button"
          className="btn btn-compact"
          onClick={() => applyPreset('standard')}
        >
          {t.displayPresetStandard}
        </button>
      </div>

      <div className="display-slot-tabs" role="tablist" aria-label="Display Slot">
        {DISPLAY_SLOTS.map((item) => (
          <button
            key={item.slot}
            type="button"
            role="tab"
            aria-selected={slot === item.slot}
            className={`display-slot-btn ${slot === item.slot ? 'active' : ''}`}
            onClick={() => setSlot(item.slot)}
          >
            {locale === 'ja' ? item.labelJa : item.labelEn}
          </button>
        ))}
      </div>

      <div className="display-vec-group">
        <div className="display-vec-label">{t.displayRotation}</div>
        {AXES.map((axis, idx) => (
          <div key={`rot-${axis}`} className="display-slider-row">
            <span className="display-axis">{axis}</span>
            <input
              type="range"
              className="noir-slider"
              min={-180}
              max={180}
              step={1}
              value={current.rotation[idx]}
              onChange={(e) =>
                updateVec('rotation', idx as 0 | 1 | 2, Number(e.target.value))
              }
            />
            <input
              type="number"
              className="display-num-input"
              min={-180}
              max={180}
              step={1}
              value={current.rotation[idx]}
              onChange={(e) =>
                updateVec('rotation', idx as 0 | 1 | 2, Number(e.target.value))
              }
            />
          </div>
        ))}
      </div>

      <div className="display-vec-group">
        <div className="display-vec-label">{t.displayTranslation}</div>
        {AXES.map((axis, idx) => (
          <div key={`tr-${axis}`} className="display-slider-row">
            <span className="display-axis">{axis}</span>
            <input
              type="range"
              className="noir-slider"
              min={-16}
              max={16}
              step={0.25}
              value={current.translation[idx]}
              onChange={(e) =>
                updateVec('translation', idx as 0 | 1 | 2, Number(e.target.value))
              }
            />
            <input
              type="number"
              className="display-num-input"
              min={-80}
              max={80}
              step={0.25}
              value={current.translation[idx]}
              onChange={(e) =>
                updateVec('translation', idx as 0 | 1 | 2, Number(e.target.value))
              }
            />
          </div>
        ))}
      </div>

      <div className="display-vec-group">
        <div className="display-vec-label">{t.displayScale}</div>
        {AXES.map((axis, idx) => (
          <div key={`sc-${axis}`} className="display-slider-row">
            <span className="display-axis">{axis}</span>
            <input
              type="range"
              className="noir-slider"
              min={0.1}
              max={4}
              step={0.05}
              value={current.scale[idx]}
              onChange={(e) =>
                updateVec('scale', idx as 0 | 1 | 2, Number(e.target.value))
              }
            />
            <input
              type="number"
              className="display-num-input"
              min={-4}
              max={4}
              step={0.05}
              value={current.scale[idx]}
              onChange={(e) =>
                updateVec('scale', idx as 0 | 1 | 2, Number(e.target.value))
              }
            />
          </div>
        ))}
      </div>
    </div>
  );
}
