import { useCallback, useEffect, useState } from 'react';
import type { Locale, Translations } from '../i18n';
import type { GitHubUser } from '../types';
import { GitHubRepoPicker } from './GitHubRepoPicker';
import { CloseIcon, GitHubIcon } from './Icons';

interface GitHubRepoModalProps {
  t: Translations;
  locale: Locale;
  open: boolean;
  user: GitHubUser | null;
  onUserChange: (user: GitHubUser | null) => void;
  onOpenAuth: () => void;
  onRepoOpened: (projectDir: string, repoName: string, alreadyExisted: boolean) => void;
  onClose: () => void;
}

export function GitHubRepoModal({
  t,
  locale,
  open,
  user,
  onUserChange,
  onOpenAuth,
  onRepoOpened,
  onClose,
}: GitHubRepoModalProps) {
  const [busy, setBusy] = useState(false);

  const handleClose = useCallback(() => {
    if (busy) return;
    onClose();
  }, [busy, onClose]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handleClose]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div
        className="modal-card modal-card-wide gh-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gh-repo-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="gh-repo-modal-title" className="gh-modal-title">
            <GitHubIcon size={15} />
            <span>{t.githubOpenRepoTitle}</span>
          </h2>
          <button
            type="button"
            className="icon-button"
            aria-label={t.dismiss}
            disabled={busy}
            onClick={handleClose}
          >
            <CloseIcon size={14} />
          </button>
        </div>

        <div className="modal-body">
          <GitHubRepoPicker
            t={t}
            locale={locale}
            active={open}
            user={user}
            onUserChange={onUserChange}
            onOpenAuth={() => {
              onClose();
              onOpenAuth();
            }}
            onRepoOpened={(projectDir, repoName, alreadyExisted) => {
              onRepoOpened(projectDir, repoName, alreadyExisted);
              onClose();
            }}
            onBusyChange={setBusy}
          />
        </div>
      </div>
    </div>
  );
}
