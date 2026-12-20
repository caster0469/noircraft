import { useEffect, useState, type FormEvent } from 'react';
import type { Translations } from '../i18n';
import { pickDirectory } from '../lib/tauri';
import type { ExtensionInfo } from '../types';

interface NewProjectModalProps {
  t: Translations;
  open: boolean;
  extensions: ExtensionInfo[];
  onClose: () => void;
  onCreate: (params: {
    targetDir: string;
    extensionId: string;
    modId: string;
    modName: string;
    packageName: string;
  }) => Promise<void>;
}

function slugifyModId(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return 'example_mod';
  return /^[a-z]/.test(cleaned) ? cleaned : `mod_${cleaned}`;
}

export function NewProjectModal({
  t,
  open,
  extensions,
  onClose,
  onCreate,
}: NewProjectModalProps) {
  const [modName, setModName] = useState('Noir Example Mod');
  const [modId, setModId] = useState('noir_example_mod');
  const [modIdEdited, setModIdEdited] = useState(false);
  const [packageName, setPackageName] = useState('com.example.noir_example_mod');
  const [packageEdited, setPackageEdited] = useState(false);
  const [targetDir, setTargetDir] = useState('');
  const [extensionId, setExtensionId] = useState('forge-1.20.1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (extensions.length > 0 && !extensions.some((e) => e.id === extensionId)) {
      setExtensionId(extensions[0].id);
    }
  }, [extensions, extensionId]);

  if (!open) return null;

  const handleModNameChange = (value: string) => {
    setModName(value);
    const derived = slugifyModId(value);
    if (!modIdEdited) {
      setModId(derived);
    }
    if (!packageEdited) {
      setPackageName(`com.example.${derived}`);
    }
  };

  const handleBrowse = async () => {
    try {
      const picked = await pickDirectory();
      if (picked) {
        const suffix = modId || 'my_mod';
        const sep = picked.includes('\\') ? '\\' : '/';
        setTargetDir(`${picked.replace(/[\\/]+$/, '')}${sep}${suffix}`);
      }
    } catch (err) {
      setError(String(err));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onCreate({
        targetDir,
        extensionId,
        modId,
        modName,
        packageName,
      });
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{t.modalTitle}</h2>
          <button type="button" className="btn-ghost" onClick={onClose}>
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="field">
              <label>{t.targetLabel}</label>
              <select
                className="select"
                value={extensionId}
                onChange={(e) => setExtensionId(e.target.value)}
              >
                {extensions.length > 0 ? (
                  extensions.map((ext) => (
                    <option key={ext.id} value={ext.id}>
                      {ext.name} ({ext.loader} {ext.loaderVersion})
                    </option>
                  ))
                ) : (
                  <option value="forge-1.20.1">Forge 1.20.1</option>
                )}
              </select>
            </div>

            <div className="field">
              <label>{t.modNameLabel}</label>
              <input
                className="input"
                value={modName}
                onChange={(e) => handleModNameChange(e.target.value)}
                placeholder={t.modNamePlaceholder}
                required
              />
            </div>

            <div className="field">
              <label>{t.modIdLabel}</label>
              <input
                className="input"
                value={modId}
                onChange={(e) => {
                  setModIdEdited(true);
                  setModId(e.target.value);
                }}
                placeholder={t.modIdPlaceholder}
                required
              />
            </div>

            <div className="field">
              <label>{t.packageLabel}</label>
              <input
                className="input"
                value={packageName}
                onChange={(e) => {
                  setPackageEdited(true);
                  setPackageName(e.target.value);
                }}
                placeholder={t.packagePlaceholder}
                required
              />
            </div>

            <div className="field">
              <label>{t.dirLabel}</label>
              <div className="input-row">
                <input
                  className="input"
                  value={targetDir}
                  onChange={(e) => setTargetDir(e.target.value)}
                  placeholder={t.dirPlaceholder}
                  required
                />
                <button
                  type="button"
                  className="btn"
                  onClick={handleBrowse}
                >
                  {t.browse}
                </button>
              </div>
            </div>

            {error && <div className="form-error">{error}</div>}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              {t.cancel}
            </button>
            <button
              type="submit"
              className="btn btn-accent"
              disabled={submitting}
            >
              {submitting ? t.creating : t.create}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
