import { useState, type DragEvent } from 'react';
import type { Translations } from '../i18n';
import { fileToDataUrl } from '../lib/modElements';
import { pickTexturePng } from '../lib/tauri';

export interface TextureSelection {
  sourcePath: string | null;
  base64Data: string | null;
  previewUrl: string | null;
  label: string | null;
}

interface TexturePickerProps {
  t: Translations;
  existingPreviewUrl: string | null;
  value: TextureSelection;
  onChange: (next: TextureSelection) => void;
}

export function TexturePicker({
  t,
  existingPreviewUrl,
  value,
  onChange,
}: TexturePickerProps) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewSrc = value.previewUrl ?? existingPreviewUrl;

  const handlePickFile = async () => {
    setError(null);
    try {
      const picked = await pickTexturePng();
      if (!picked) return;
      const label = picked.split(/[\\/]/).pop() ?? picked;
      onChange({
        sourcePath: picked,
        base64Data: null,
        previewUrl: null,
        label,
      });
    } catch (err) {
      setError(String(err));
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    setError(null);

    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (
      file.type !== 'image/png' &&
      !file.name.toLowerCase().endsWith('.png')
    ) {
      setError(t.textureInvalidPng);
      return;
    }

    try {
      const dataUrl = await fileToDataUrl(file);
      onChange({
        sourcePath: null,
        base64Data: dataUrl,
        previewUrl: dataUrl,
        label: file.name,
      });
    } catch (err) {
      setError(String(err));
    }
  };

  const handleReset = () => {
    setError(null);
    onChange({
      sourcePath: null,
      base64Data: null,
      previewUrl: null,
      label: null,
    });
  };

  return (
    <div className="field">
      <label>{t.fieldTexture}</label>
      <div
        className={`texture-dropzone ${dragging ? 'dragging' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          void handleDrop(e);
        }}
      >
        <div className="texture-preview-box">
          {previewSrc ? (
            <img
              src={previewSrc}
              alt=""
              className="texture-preview-img"
            />
          ) : (
            <span className="texture-preview-placeholder">16×16</span>
          )}
        </div>

        <div className="texture-dropzone-body">
          <div className="texture-drop-hint">{t.textureDropHint}</div>
          <div className="texture-drop-status">
            {value.label ? (
              <span>
                {t.textureSelectedNotice}{' '}
                <code className="inline-code">{value.label}</code>
              </span>
            ) : (
              <span>{t.texturePlaceholderNotice}</span>
            )}
          </div>
          <div className="texture-drop-actions">
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => {
                void handlePickFile();
              }}
            >
              {t.texturePickButton}
            </button>
            {value.label && (
              <button
                type="button"
                className="btn btn-ghost btn-compact"
                onClick={handleReset}
              >
                {t.textureResetPlaceholder}
              </button>
            )}
          </div>
        </div>
      </div>
      {error && <div className="form-error">{error}</div>}
    </div>
  );
}
