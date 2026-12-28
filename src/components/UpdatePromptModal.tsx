import { useCallback, useEffect, useRef } from 'react';
import type { Translations } from '../i18n';
import {
  downloadAndInstallUpdate,
  openReleaseDownloadPage,
} from '../lib/updater';
import type { UpdaterState } from '../types';
import { CloseIcon, DownloadIcon, ExternalLinkIcon } from './Icons';

interface UpdatePromptModalProps {
  t: Translations;
  open: boolean;
  updater: UpdaterState;
  onClose: () => void;
}

export function UpdatePromptModal({
  t,
  open,
  updater,
  onClose,
}: UpdatePromptModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const busy =
    updater.status === 'downloading' || updater.status === 'installing';

  const handleClose = useCallback(() => {
    if (busy) return;
    onClose();
  }, [busy, onClose]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const progress =
    updater.totalBytes !== undefined && updater.totalBytes > 0
      ? Math.min(
          100,
          Math.round(((updater.downloadedBytes ?? 0) / updater.totalBytes) * 100),
        )
      : undefined;

  return (
    <dialog
      ref={dialogRef}
      className="noir-dialog update-dialog"
      aria-labelledby="update-prompt-title"
      aria-describedby="update-prompt-desc"
      onCancel={(event) => {
        event.preventDefault();
        handleClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          handleClose();
        }
      }}
    >
      <div className="noir-dialog-header">
        <h2 id="update-prompt-title">{t.updatesPromptTitle}</h2>
        <button
          type="button"
          className="icon-button"
          aria-label={t.dismiss}
          disabled={busy}
          onClick={handleClose}
        >
          <CloseIcon size={15} />
        </button>
      </div>

      <p id="update-prompt-desc" className="update-dialog-message">
        {t.updatesAvailable.replace('{version}', updater.availableVersion ?? '')}
      </p>

      {!updater.autoUpdateSupported && (
        <p className="update-dialog-note">{t.updatesLinuxDebNote}</p>
      )}

      {updater.status === 'error' && updater.errorMessage && (
        <div className="update-dialog-error" role="alert">
          {updater.errorMessage}
        </div>
      )}

      {updater.status === 'downloading' && progress !== undefined && (
        <div className="settings-update-progress" aria-hidden="true">
          <div
            className="settings-update-progress-bar"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      <div className="update-dialog-actions">
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={handleClose}
        >
          {t.updatesPromptLater}
        </button>
        {updater.autoUpdateSupported ? (
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => void downloadAndInstallUpdate()}
          >
            <DownloadIcon size={14} />
            <span>
              {updater.status === 'installing'
                ? t.updatesInstalling
                : updater.status === 'downloading'
                  ? progress !== undefined
                    ? t.updatesDownloading.replace('{progress}', String(progress))
                    : t.updatesDownloadingUnknown
                  : t.updatesPromptUpdateNow}
            </span>
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              openReleaseDownloadPage();
              onClose();
            }}
          >
            <ExternalLinkIcon size={14} />
            <span>{t.updatesPromptOpenDownloadPage}</span>
          </button>
        )}
      </div>
    </dialog>
  );
}
