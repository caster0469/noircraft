import { useState } from 'react';
import type { Locale, Translations } from '../i18n';
import { basenameOf, FACE_DIRS, FACE_LABELS } from '../lib/modelAssets';
import {
  pickModelJson,
  pickMtlFile,
  pickObjFile,
  pickTexturePng,
  pickTexturePngMultiple,
  readBinaryPngDataUrl,
} from '../lib/tauri';
import type {
  BlockFaceTextures,
  FaceDir,
  ModElementKind,
  ModelFormat,
} from '../types';
import { TexturePicker, type TextureSelection } from './TexturePicker';
import { ThemedSelect } from './ThemedSelect';

export interface ModelAssetState {
  modelFormat: ModelFormat;
  texture: TextureSelection;
  faceTextures: BlockFaceTextures;
  facePreviewUrls: Partial<Record<FaceDir, string>>;
  modelSourcePath: string | null;
  objSourcePath: string | null;
  mtlSourcePath: string | null;
  extraTexturePaths: string[];
  extraTextureUrls: Record<string, string>;
}

interface ModelAssetSectionProps {
  t: Translations;
  locale: Locale;
  kind: ModElementKind;
  existingTextureUrl: string | null;
  existingObjPath?: string | null;
  existingMtlPath?: string | null;
  value: ModelAssetState;
  onChange: (updater: (prev: ModelAssetState) => ModelAssetState) => void;
  onModelJsonPicked?: (path: string) => void;
}

export function ModelAssetSection({
  t,
  locale,
  kind,
  existingTextureUrl,
  existingObjPath,
  existingMtlPath,
  value,
  onChange,
  onModelJsonPicked,
}: ModelAssetSectionProps) {
  const [pickerError, setPickerError] = useState<string | null>(null);

  const formatOptions =
    kind === 'item'
      ? [
          { value: '2d_png', label: t.modelFormat2dPng },
          { value: 'blockbench_json', label: t.modelFormatBlockbenchJson },
          { value: 'blender_obj', label: t.modelFormatBlenderObj },
        ]
      : [
          { value: 'cube_all', label: t.modelFormatCubeAll },
          { value: 'cube_faces', label: t.modelFormatCubeFaces },
          { value: 'blockbench_json', label: t.modelFormatBlockbenchJson },
          { value: 'blender_obj', label: t.modelFormatBlenderObj },
        ];

  const handlePickFace = async (dir: FaceDir) => {
    setPickerError(null);
    try {
      const picked = await pickTexturePng();
      if (!picked) return;
      const previewUrl = await readBinaryPngDataUrl(picked).catch(() => null);
      onChange((prev) => ({
        ...prev,
        faceTextures: {
          ...prev.faceTextures,
          [dir]: { sourcePath: picked, base64Data: null },
        },
        facePreviewUrls: previewUrl
          ? { ...prev.facePreviewUrls, [dir]: previewUrl }
          : prev.facePreviewUrls,
      }));
    } catch (err) {
      setPickerError(String(err));
    }
  };

  const handlePickJson = async () => {
    setPickerError(null);
    try {
      const picked = await pickModelJson();
      if (!picked) return;
      onChange((prev) => ({ ...prev, modelSourcePath: picked }));
      onModelJsonPicked?.(picked);
    } catch (err) {
      setPickerError(String(err));
    }
  };

  const handlePickObj = async () => {
    setPickerError(null);
    try {
      const picked = await pickObjFile();
      if (!picked) return;
      onChange((prev) => ({ ...prev, objSourcePath: picked }));
    } catch (err) {
      setPickerError(String(err));
    }
  };

  const handlePickMtl = async () => {
    setPickerError(null);
    try {
      const picked = await pickMtlFile();
      if (!picked) return;
      onChange((prev) => ({ ...prev, mtlSourcePath: picked }));
    } catch (err) {
      setPickerError(String(err));
    }
  };

  const handlePickExtraPngs = async () => {
    setPickerError(null);
    try {
      const picked = await pickTexturePngMultiple();
      if (picked.length === 0) return;
      const urlEntries: Record<string, string> = {};
      for (const p of picked) {
        const dataUrl = await readBinaryPngDataUrl(p).catch(() => null);
        if (!dataUrl) continue;
        const fname = basenameOf(p) ?? p;
        const stem = fname.replace(/\.png$/i, '');
        urlEntries[fname] = dataUrl;
        urlEntries[stem] = dataUrl;
      }
      onChange((prev) => {
        const merged = Array.from(new Set([...prev.extraTexturePaths, ...picked]));
        return {
          ...prev,
          extraTexturePaths: merged,
          extraTextureUrls: { ...prev.extraTextureUrls, ...urlEntries },
        };
      });
    } catch (err) {
      setPickerError(String(err));
    }
  };

  const activeObjLabel =
    basenameOf(value.objSourcePath) ?? basenameOf(existingObjPath) ?? t.modelFileUnselected;
  const activeMtlLabel =
    basenameOf(value.mtlSourcePath) ?? basenameOf(existingMtlPath) ?? t.modelFileUnselected;
  const activeJsonLabel = basenameOf(value.modelSourcePath) ?? t.modelFileUnselected;

  return (
    <div className="inspector-section">
      <div className="field">
        <label>{t.modelFormatLabel}</label>
        <ThemedSelect
          options={formatOptions}
          value={value.modelFormat}
          onChange={(next) =>
            onChange((prev) => ({ ...prev, modelFormat: next as ModelFormat }))
          }
          ariaLabel={t.modelFormatLabel}
        />
      </div>

      {(value.modelFormat === '2d_png' || value.modelFormat === 'cube_all') && (
        <TexturePicker
          t={t}
          existingPreviewUrl={existingTextureUrl}
          value={value.texture}
          onChange={(next) => onChange((prev) => ({ ...prev, texture: next }))}
        />
      )}

      {value.modelFormat === 'cube_faces' && (
        <div className="field">
          <span className="field-hint">{t.modelCubeFacesHint}</span>
          <div className="cube-face-grid">
            {FACE_DIRS.map((dir) => {
              const preview = value.facePreviewUrls[dir] ?? null;
              const pickedLabel = basenameOf(value.faceTextures[dir]?.sourcePath);
              return (
                <button
                  key={dir}
                  type="button"
                  className="cube-face-slot"
                  onClick={() => void handlePickFace(dir)}
                  title={pickedLabel ?? FACE_LABELS[dir][locale]}
                >
                  <div className="cube-face-thumb">
                    {preview ? (
                      <img src={preview} alt={dir} className="cube-face-thumb-img" />
                    ) : (
                      <span className="cube-face-empty">{dir.slice(0, 1).toUpperCase()}</span>
                    )}
                  </div>
                  <div className="cube-face-meta">
                    <span className="cube-face-name">{FACE_LABELS[dir][locale]}</span>
                    <span className="cube-face-file">{pickedLabel ?? 'PNG'}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {value.modelFormat === 'blockbench_json' && (
        <div className="model-asset-box">
          <p className="field-hint">{t.modelBlockbenchHint}</p>
          <div className="model-asset-row">
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => void handlePickJson()}
            >
              {t.modelPickJson}
            </button>
            <code className="model-asset-filename" title={value.modelSourcePath ?? ''}>
              {activeJsonLabel}
            </code>
          </div>
          <div className="model-asset-row">
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => void handlePickExtraPngs()}
            >
              {t.modelPickTextures}
            </button>
            <span className="model-asset-count">
              {t.modelExtraTexturesCount.replace(
                '{count}',
                String(value.extraTexturePaths.length),
              )}
            </span>
          </div>
        </div>
      )}

      {value.modelFormat === 'blender_obj' && (
        <div className="model-asset-box">
          <p className="field-hint">{t.modelBlenderObjHint}</p>
          <div className="model-asset-row">
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => void handlePickObj()}
            >
              {t.modelPickObj}
            </button>
            <code
              className="model-asset-filename"
              title={value.objSourcePath ?? existingObjPath ?? ''}
            >
              {activeObjLabel}
            </code>
          </div>
          <div className="model-asset-row">
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => void handlePickMtl()}
            >
              {t.modelPickMtl}
            </button>
            <code
              className="model-asset-filename"
              title={value.mtlSourcePath ?? existingMtlPath ?? ''}
            >
              {activeMtlLabel}
            </code>
          </div>
          <div className="model-asset-row">
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => void handlePickExtraPngs()}
            >
              {t.modelPickTextures}
            </button>
            <span className="model-asset-count">
              {t.modelExtraTexturesCount.replace(
                '{count}',
                String(value.extraTexturePaths.length),
              )}
            </span>
          </div>
        </div>
      )}

      {pickerError && <div className="form-error">{pickerError}</div>}
    </div>
  );
}
