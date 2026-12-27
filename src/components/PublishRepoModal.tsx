import { useEffect, useState, type FormEvent } from 'react';
import type { Translations } from '../i18n';
import { githubCreateRepo } from '../lib/tauri';
import type { GitHubCreateRepoResult } from '../types';
import { CloseIcon, GlobeIcon, LockIcon, UploadIcon } from './Icons';

interface PublishRepoModalProps {
  t: Translations;
  open: boolean;
  projectDir: string | null;
  defaultName: string;
  onClose: () => void;
  onPublished: (result: GitHubCreateRepoResult) => void;
  onRequireAuth: () => void;
}

function sanitizeDefaultRepoName(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '') || 'noircraft-mod';
}

export function PublishRepoModal({
  t,
  open,
  projectDir,
  defaultName,
  onClose,
  onPublished,
  onRequireAuth,
}: PublishRepoModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(sanitizeDefaultRepoName(defaultName));
    setDescription('');
    setIsPrivate(true);
    setError(null);
  }, [open, defaultName]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const result = await githubCreateRepo({
        projectDir,
        name: trimmed,
        isPrivate,
        description: description.trim() || null,
      });
      onPublished(result);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'NOT_AUTHENTICATED') {
        onClose();
        onRequireAuth();
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => !submitting && onClose()}>
      <div
        className="modal-card gh-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gh-publish-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="gh-publish-title" className="gh-modal-title">
            <UploadIcon size={14} />
            <span>{t.githubPublishTitle}</span>
          </h2>
          <button
            type="button"
            className="icon-button"
            aria-label={t.dismiss}
            disabled={submitting}
            onClick={onClose}
          >
            <CloseIcon size={14} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)}>
          <div className="modal-body">
            <p className="gh-muted">{t.githubPublishDesc}</p>

            {error && (
              <div className="gh-error" role="alert">
                {error}
              </div>
            )}

            <div className="field">
              <label>{t.githubPublishNameLabel}</label>
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.githubPublishNamePlaceholder}
                disabled={submitting}
                required
                autoFocus
              />
            </div>

            <div className="field">
              <label>{t.githubPublishDescLabel}</label>
              <input
                className="input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.githubPublishDescPlaceholder}
                disabled={submitting}
              />
            </div>

            <div className="field">
              <label>{t.githubPublishVisibilityLabel}</label>
              <div className="gh-visibility-grid" role="radiogroup">
                <button
                  type="button"
                  role="radio"
                  aria-checked={isPrivate}
                  className={`template-card gh-visibility-btn ${isPrivate ? 'selected' : ''}`}
                  disabled={submitting}
                  onClick={() => setIsPrivate(true)}
                >
                  <LockIcon size={13} />
                  <span>{t.githubRepoPrivate}</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!isPrivate}
                  className={`template-card gh-visibility-btn ${!isPrivate ? 'selected' : ''}`}
                  disabled={submitting}
                  onClick={() => setIsPrivate(false)}
                >
                  <GlobeIcon size={13} />
                  <span>{t.githubRepoPublic}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="sc-button-secondary"
              disabled={submitting}
              onClick={onClose}
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="sc-button-primary gh-inline-btn"
              disabled={submitting || !name.trim()}
            >
              <UploadIcon size={13} />
              <span>{submitting ? t.githubPublishing : t.githubPublishSubmit}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
