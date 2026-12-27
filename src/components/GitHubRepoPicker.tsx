import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Locale, Translations } from '../i18n';
import {
  getDefaultProjectsDir,
  githubCloneRepo,
  githubListRepos,
  pickDirectory,
} from '../lib/tauri';
import type { GitHubRepoItem, GitHubUser } from '../types';
import {
  DownloadIcon,
  FolderIcon,
  GlobeIcon,
  LockIcon,
  LogInIcon,
  RefreshIcon,
  SearchIcon,
} from './Icons';

interface GitHubRepoPickerProps {
  t: Translations;
  locale: Locale;
  active: boolean;
  user: GitHubUser | null;
  onUserChange: (user: GitHubUser | null) => void;
  onOpenAuth: () => void;
  onRepoOpened: (projectDir: string, repoName: string, alreadyExisted: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
}

function joinPath(base: string, child: string): string {
  const sep = base.includes('\\') ? '\\' : '/';
  return `${base.replace(/[\\/]+$/, '')}${sep}${child}`;
}

function formatUpdatedAt(iso: string, locale: Locale): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return iso;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) {
    return locale === 'ja' ? 'たった今' : 'just now';
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return locale === 'ja' ? `${diffMin}分前` : `${diffMin}m ago`;
  }
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) {
    return locale === 'ja' ? `${diffHour}時間前` : `${diffHour}h ago`;
  }
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) {
    return locale === 'ja' ? `${diffDay}日前` : `${diffDay}d ago`;
  }
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}/${m}/${day}`;
}

export function GitHubRepoPicker({
  t,
  locale,
  active,
  user,
  onUserChange,
  onOpenAuth,
  onRepoOpened,
  onBusyChange,
}: GitHubRepoPickerProps) {
  const [repos, setRepos] = useState<GitHubRepoItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [defaultBaseDir, setDefaultBaseDir] = useState('');
  const [customParentDir, setCustomParentDir] = useState<string | null>(null);
  const [cloningRepo, setCloningRepo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onBusyChange?.(Boolean(cloningRepo));
  }, [cloningRepo, onBusyChange]);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    getDefaultProjectsDir()
      .then((base) => {
        if (!cancelled) setDefaultBaseDir(base);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [active]);

  const loadRepos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await githubListRepos();
      setRepos(list);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message === 'NOT_AUTHENTICATED') {
        setRepos([]);
        onUserChange(null);
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  }, [onUserChange]);

  useEffect(() => {
    if (!active || !user) return;
    void loadRepos();
  }, [active, user, loadRepos]);

  const filteredRepos = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return repos;
    return repos.filter(
      (repo) =>
        repo.fullName.toLowerCase().includes(needle) ||
        repo.name.toLowerCase().includes(needle) ||
        (repo.description?.toLowerCase().includes(needle) ?? false),
    );
  }, [repos, query]);

  const handleBrowseParent = async () => {
    try {
      const picked = await pickDirectory();
      if (picked) {
        setCustomParentDir(picked);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleSelectRepo = async (repo: GitHubRepoItem) => {
    if (cloningRepo) return;
    setError(null);
    setCloningRepo(repo.fullName);
    try {
      const targetDir = customParentDir
        ? joinPath(customParentDir, repo.name)
        : null;
      const result = await githubCloneRepo({
        cloneUrl: repo.cloneUrl,
        targetDir,
      });
      onRepoOpened(result.projectDir, result.repoName, result.alreadyExisted);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setCloningRepo(null);
    }
  };

  if (!user) {
    return (
      <div className="gh-signed-out">
        <p className="gh-muted">{t.githubRepoNotAuthenticated}</p>
        <button
          type="button"
          className="sc-button-primary gh-inline-btn gh-full-btn"
          onClick={onOpenAuth}
        >
          <LogInIcon size={13} />
          <span>{t.githubLogin}</span>
        </button>
      </div>
    );
  }

  if (cloningRepo) {
    return (
      <div className="gh-clone-status" role="status">
        <span className="gh-spinner" aria-hidden="true" />
        <span>{t.githubRepoCloning.replace('{repo}', cloningRepo)}</span>
      </div>
    );
  }

  return (
    <div className="gh-repo-picker">
      {error && (
        <div className="gh-error" role="alert">
          {error}
        </div>
      )}

      <div className="gh-search-row">
        <div className="gh-search-wrap">
          <SearchIcon size={13} />
          <input
            type="search"
            className="gh-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.githubRepoSearchPlaceholder}
            aria-label={t.githubRepoSearchPlaceholder}
            autoFocus
          />
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={t.refresh}
          title={t.refresh}
          disabled={loading}
          onClick={() => void loadRepos()}
        >
          <RefreshIcon size={13} />
        </button>
      </div>

      <div className="gh-dest-row">
        <span className="gh-dest-path" title={customParentDir ?? defaultBaseDir}>
          <FolderIcon size={12} />
          <span>
            {customParentDir
              ? customParentDir
              : defaultBaseDir || t.githubRepoDestDefault}
          </span>
        </span>
        <div className="gh-dest-actions">
          {customParentDir && (
            <button
              type="button"
              className="gh-text-btn"
              onClick={() => setCustomParentDir(null)}
            >
              {t.githubRepoDestReset}
            </button>
          )}
          <button
            type="button"
            className="gh-text-btn"
            onClick={() => void handleBrowseParent()}
          >
            {t.browse}
          </button>
        </div>
      </div>

      {loading ? (
        <p className="gh-muted">{t.githubRepoLoading}</p>
      ) : repos.length === 0 ? (
        <p className="gh-muted">{t.githubRepoEmpty}</p>
      ) : filteredRepos.length === 0 ? (
        <p className="gh-muted">{t.githubRepoNoMatch}</p>
      ) : (
        <ul className="gh-repo-list">
          {filteredRepos.map((repo) => {
            const isLocalAtDefault = !customParentDir && repo.alreadyCloned;
            return (
              <li key={repo.fullName}>
                <button
                  type="button"
                  className="gh-repo-item"
                  onClick={() => void handleSelectRepo(repo)}
                >
                  <div className="gh-repo-row">
                    <span className="gh-repo-name">{repo.fullName}</span>
                    <span className="gh-repo-badges">
                      <span className="gh-repo-badge">
                        {repo.private ? (
                          <LockIcon size={10} />
                        ) : (
                          <GlobeIcon size={10} />
                        )}
                        <span>
                          {repo.private ? t.githubRepoPrivate : t.githubRepoPublic}
                        </span>
                      </span>
                      {isLocalAtDefault && (
                        <span className="gh-repo-badge gh-repo-badge-strong">
                          {t.githubRepoAlreadyCloned}
                        </span>
                      )}
                    </span>
                  </div>
                  {repo.description && (
                    <div className="gh-repo-desc">{repo.description}</div>
                  )}
                  <div className="gh-repo-meta">
                    <span>{formatUpdatedAt(repo.updatedAt, locale)}</span>
                    <span className="gh-repo-cta">
                      {isLocalAtDefault ? (
                        <>
                          <FolderIcon size={11} />
                          <span>{t.githubRepoOpenExisting}</span>
                        </>
                      ) : (
                        <>
                          <DownloadIcon size={11} />
                          <span>{t.githubRepoCloneAndOpen}</span>
                        </>
                      )}
                    </span>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
