import { useState, type FormEvent } from 'react';
import type { Translations } from '../i18n';
import {
  installExtensionFromUrl,
  installExtensionFromZip,
  pickExtensionZip,
} from '../lib/tauri';
import type { ExtensionInfo } from '../types';
import { CloseIcon, UploadIcon } from './Icons';

type InstallTab = 'url' | 'zip';

interface ExtensionInstallModalProps {
  t: Translations;
  open: boolean;
  onClose: () => void;
  onInstalled: (ext: ExtensionInfo) => Promise<void> | void;
}

export function ExtensionInstallModal({
  t,
  open,
  onClose,
  onInstalled,
}: ExtensionInstallModalProps) {
  const [tab, setTab] = useState<InstallTab>('url');
  const [url, setUrl] = useState('');
  const [zipPath, setZipPath] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleClose = () => {
    if (busy) return;
    setError(null);
    onClose();
  };

  const handlePickZip = async () => {
    setError(null);
    try {
      const selected = await pickExtensionZip();
      if (selected) {
        setZipPath(selected);
      }
    } catch (err) {
      setError(String(err));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      let installed: ExtensionInfo;
      if (tab === 'url') {
        const trimmed = url.trim();
        if (!trimmed) {
          throw new Error(t.extModalUrlHint);
        }
        installed = await installExtensionFromUrl(trimmed, 'community');
      } else {
        const trimmed = zipPath.trim();
        if (!trimmed) {
          throw new Error(t.extModalZipHint);
        }
        installed = await installExtensionFromZip(trimmed);
      }
      await onInstalled(installed);
      setUrl('');
      setZipPath('');
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const zipBaseName = zipPath
    ? zipPath.split(/[\\/]/).filter(Boolean).pop() ?? zipPath
    : '';

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div
        className="modal-card ext-modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ext-install-modal-title"
      >
        <div className="modal-header">
          <h2 id="ext-install-modal-title">{t.extModalTitle}</h2>
          <button
            type="button"
            className="btn-ghost"
            disabled={busy}
            aria-label={t.dismiss}
            onClick={handleClose}
          >
            <CloseIcon size={14} />
          </button>
        </div>

        <div className="modal-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'url'}
            className={`modal-tab ${tab === 'url' ? 'active' : ''}`}
            disabled={busy}
            onClick={() => {
              setTab('url');
              setError(null);
            }}
          >
            {t.extModalTabUrl}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'zip'}
            className={`modal-tab ${tab === 'zip' ? 'active' : ''}`}
            disabled={busy}
            onClick={() => {
              setTab('zip');
              setError(null);
            }}
          >
            {t.extModalTabZip}
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div className="modal-body">
            {tab === 'url' ? (
              <div className="field">
                <label htmlFor="ext-url-input">{t.extModalUrlLabel}</label>
                <input
                  id="ext-url-input"
                  className="input"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder={t.extModalUrlPlaceholder}
                  disabled={busy}
                  required
                />
                <p className="ext-modal-hint">{t.extModalUrlHint}</p>
              </div>
            ) : (
              <div className="field">
                <label>{t.extModalZipLabel}</label>
                <div className="input-row">
                  <input
                    className="input"
                    type="text"
                    value={zipBaseName}
                    placeholder={t.extModalZipUnselected}
                    title={zipPath}
                    readOnly
                  />
                  <button
                    type="button"
                    className="btn"
                    disabled={busy}
                    onClick={() => void handlePickZip()}
                  >
                    <UploadIcon size={12} />
                    <span>{t.extModalZipPick}</span>
                  </button>
                </div>
                <p className="ext-modal-hint">{t.extModalZipHint}</p>
              </div>
            )}

            <div className="ext-community-notice">{t.extModalCommunityNote}</div>

            {error && <div className="form-error">{error}</div>}
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={handleClose}
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="btn ext-btn-primary"
              disabled={busy || (tab === 'url' ? !url.trim() : !zipPath.trim())}
            >
              {busy ? t.extModalInstalling : t.extModalSubmit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
