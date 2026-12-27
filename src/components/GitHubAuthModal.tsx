import { invoke } from '@tauri-apps/api/core';
import { useCallback, useEffect, useRef, useState } from 'react';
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

function isSameUser(a: GitHubUser | null, b: GitHubUser | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.login === b.login && a.name === b.name && a.avatarUrl === b.avatarUrl;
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
  const [showTokenFallback, setShowTokenFallback] = useState(false);
  const [tokenInput, setTokenInput] = useState('');

  const onUserChangeRef = useRef(onUserChange);
  const userRef = useRef(user);
  useEffect(() => {
    onUserChangeRef.current = onUserChange;
  }, [onUserChange]);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const isJa = t.githubLogin.includes('ログイン');

  const handleClose = useCallback(() => {
    if (flow) {
      void githubCancelDeviceAuth();
      setFlow(null);
    }
    setError(null);
    setCopied(false);
    setJustConnected(false);
    setTokenInput('');
    setShowTokenFallback(false);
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
        const nextUser = status?.user ?? null;
        if (!isSameUser(userRef.current, nextUser)) {
          onUserChangeRef.current(nextUser);
        }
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
  }, [open]);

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
            setShowTokenFallback(false);
            setTokenInput('');
            onUserChangeRef.current(outcome.user);
            break;
          case 'expired':
            setFlow(null);
            setError(t.githubExpired);
            setShowTokenFallback(true);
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
        setShowTokenFallback(true);
      }
    };

    timer = setTimeout(() => void poll(), delayMs);
    return () => {
      active = false;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [open, flow, t.githubDenied, t.githubExpired]);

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
      setShowTokenFallback(true);
    } finally {
      setBusy(false);
    }
  };

  const loginWithToken = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = tokenInput.trim();
    if (!trimmed) {
      setError(
        isJa
          ? 'Personal Access Token を入力してください。'
          : 'Please enter a Personal Access Token.',
      );
      return;
    }
    setBusy(true);
    setError(null);
    setJustConnected(false);
    try {
      const loggedInUser = await invoke<GitHubUser>('github_login_with_token', {
        token: trimmed,
      });
      setTokenInput('');
      setShowTokenFallback(false);
      setJustConnected(true);
      onUserChangeRef.current(loggedInUser);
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
      onUserChangeRef.current(null);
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
              <button
                type="button"
                className="sc-button-secondary gh-inline-btn gh-full-btn"
                disabled={busy}
                onClick={() => setShowTokenFallback((prev) => !prev)}
              >
                {showTokenFallback
                  ? isJa
                    ? 'Personal Access Token 入力を閉じる'
                    : 'Hide Personal Access Token input'
                  : isJa
                    ? 'Personal Access Token で接続（代替）'
                    : 'Use Personal Access Token (fallback)'}
              </button>
              {showTokenFallback && (
                <form className="gh-signed-out" onSubmit={(e) => void loginWithToken(e)}>
                  <p className="gh-muted">
                    {isJa
                      ? 'Device Flow が利用できない場合は、repo / read:user スコープ付きの Personal Access Token を入力してください。'
                      : 'If Device Flow is unavailable, enter a Personal Access Token with repo and read:user scopes.'}
                  </p>
                  <input
                    type="password"
                    className="sc-input"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="ghp_... / github_pat_..."
                    autoComplete="off"
                    disabled={busy}
                  />
                  <button
                    type="submit"
                    className="sc-button-secondary gh-inline-btn gh-full-btn"
                    disabled={busy || !tokenInput.trim()}
                  >
                    {isJa ? 'トークンで接続' : 'Connect with Token'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
