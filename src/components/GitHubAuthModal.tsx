import { useCallback, useEffect, useState } from 'react';
import type { Translations } from '../i18n';
import {
  githubCancelDeviceAuth,
  githubGetUser,
  githubLogout,
  githubOpenUrl,
  githubPollDeviceAuth,
  githubStartDeviceAuth,
} from '../lib/tauri';
import type { GitHubDeviceFlowStart, GitHubUser } from '../types';
import {
  CheckIcon,
  CloseIcon,
  CopyIcon,
  ExternalLinkIcon,
  GitHubIcon,
  LogInIcon,
  LogOutIcon,
  UserIcon,
} from './Icons';

interface GitHubAuthModalProps {
  t: Translations;
  open: boolean;
  user: GitHubUser | null;
  onUserChange: (user: GitHubUser | null) => void;
  onClose: () => void;
}

export function GitHubAuthModal({
  t,
  open,
  user,
  onUserChange,
  onClose,
}: GitHubAuthModalProps) {
  const [checking, setChecking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flow, setFlow] = useState<GitHubDeviceFlowStart | null>(null);
  const [copied, setCopied] = useState(false);
  const [justConnected, setJustConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClose = useCallback(() => {
    if (flow) {
      void githubCancelDeviceAuth();
      setFlow(null);
    }
    setError(null);
    setCopied(false);
    setJustConnected(false);
    onClose();
  }, [flow, onClose]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const loadStatus = async () => {
      setChecking(true);
      setError(null);
      try {
        const status = await githubGetUser();
        if (!active) return;
        onUserChange(status.user);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (active) setChecking(false);
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, [open, onUserChange]);

  useEffect(() => {
    if (!open || !flow) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let delayMs = Math.max(flow.interval, 1) * 1000;

    const poll = async () => {
      try {
        const outcome = await githubPollDeviceAuth();
        if (!active) return;
        switch (outcome.status) {
          case 'pending':
            timer = setTimeout(() => void poll(), delayMs);
            break;
          case 'slowDown':
            delayMs = Math.max(outcome.interval, 5) * 1000;
            timer = setTimeout(() => void poll(), delayMs);
            break;
          case 'authorized':
            setFlow(null);
            setJustConnected(true);
            setError(null);
            onUserChange(outcome.user);
            break;
          case 'expired':
            setFlow(null);
            setError(t.githubExpired);
            break;
          case 'denied':
            setFlow(null);
            setError(t.githubDenied);
            break;
        }
      } catch (err) {
        if (!active) return;
        setFlow(null);
        setError(err instanceof Error ? err.message : String(err));
      }
    };

    timer = setTimeout(() => void poll(), delayMs);
    return () => {
      active = false;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [open, flow, onUserChange, t.githubDenied, t.githubExpired]);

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

  const startLogin = async () => {
    setBusy(true);
    setError(null);
    setJustConnected(false);
    setCopied(false);
    try {
      const started = await githubStartDeviceAuth();
      setFlow(started);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const copyUserCode = async () => {
    if (!flow) return;
    try {
      await navigator.clipboard.writeText(flow.userCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(t.githubClipboardError);
    }
  };

  const openVerification = async () => {
    if (!flow) return;
    try {
      await githubOpenUrl(flow.verificationUri);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const cancelLogin = () => {
    void githubCancelDeviceAuth();
    setFlow(null);
    setCopied(false);
  };

  const signOut = async () => {
    setBusy(true);
    setError(null);
    setJustConnected(false);
    try {
      await githubLogout();
      onUserChange(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={handleClose}>
      <div
        className="modal-card gh-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gh-auth-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id="gh-auth-title" className="gh-modal-title">
            <GitHubIcon size={15} />
            <span>{t.githubAccountTitle}</span>
          </h2>
          <button
            type="button"
            className="icon-button"
            aria-label={t.dismiss}
            onClick={handleClose}
          >
            <CloseIcon size={14} />
          </button>
        </div>

        <div className="modal-body">
          {error && (
            <div className="gh-error" role="alert">
              {error}
            </div>
          )}

          {checking && !flow ? (
            <p className="gh-muted">{t.githubChecking}</p>
          ) : user ? (
            <div className="gh-account-card">
              {justConnected && (
                <div className="gh-success" role="status">
                  <CheckIcon size={14} />
                  <span>{t.githubConnected}</span>
                </div>
              )}
              <div className="gh-profile">
                {user.avatarUrl ? (
                  <img
                    className="gh-avatar"
                    src={user.avatarUrl}
                    alt={user.login}
                    width={40}
                    height={40}
                  />
                ) : (
                  <div className="gh-avatar-fallback" aria-hidden="true">
                    <UserIcon size={18} />
                  </div>
                )}
                <div className="gh-profile-meta">
                  {user.name && <div className="gh-profile-name">{user.name}</div>}
                  <div className="gh-profile-login">
                    {t.githubSignedInAs.replace('{login}', user.login)}
                  </div>
                </div>
              </div>
              <div className="gh-actions">
                <button
                  type="button"
                  className="sc-button-secondary gh-inline-btn"
                  disabled={busy}
                  onClick={() => void signOut()}
                >
                  <LogOutIcon size={13} />
                  <span>{t.githubLogout}</span>
                </button>
              </div>
            </div>
          ) : flow ? (
            <div className="gh-device-flow">
              <div className="gh-code-label">{t.githubUserCode}</div>
              <div className="gh-code-row">
                <code className="gh-user-code">{flow.userCode}</code>
                <button
                  type="button"
                  className="sc-button-secondary gh-inline-btn"
                  onClick={() => void copyUserCode()}
                >
                  {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
                  <span>{copied ? t.githubCopied : t.githubCopyCode}</span>
                </button>
              </div>
              <button
                type="button"
                className="sc-button-primary gh-inline-btn gh-full-btn"
                onClick={() => void openVerification()}
              >
                <ExternalLinkIcon size={13} />
                <span>{t.githubOpenBrowser}</span>
              </button>
              <p className="gh-muted gh-waiting-row">
                <span className="gh-spinner" aria-hidden="true" />
                <span>{t.githubWaiting}</span>
              </p>
              <div className="gh-actions">
                <button
                  type="button"
                  className="sc-button-secondary gh-inline-btn"
                  onClick={cancelLogin}
                >
                  {t.cancel}
                </button>
              </div>
            </div>
          ) : (
            <div className="gh-signed-out">
              <p className="gh-muted">{t.githubAccountDesc}</p>
              <button
                type="button"
                className="sc-button-primary gh-inline-btn gh-full-btn"
                disabled={busy}
                onClick={() => void startLogin()}
              >
                <LogInIcon size={13} />
                <span>{t.githubLogin}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
