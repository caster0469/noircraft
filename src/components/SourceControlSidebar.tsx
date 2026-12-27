import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Translations } from '../i18n';
import {
  gitBranches,
  gitCheckout,
  gitCommit,
  gitInitRepo,
  gitPull,
  gitPush,
  gitStage,
  gitStatus,
  gitUnstage,
  githubListPrs,
} from '../lib/tauri';
import type {
  DiffTarget,
  GitBranch,
  GitChange,
  GitChangeStatus,
  GitHubPrListResult,
  GitHubPullRequest,
  GitHubUser,
  GitStatus,
} from '../types';
import {
  AlertCircleIcon,
  CloseIcon,
  DownloadIcon,
  FileTextIcon,
  GitBranchIcon,
  GitBranchPlusIcon,
  GitHubIcon,
  LogInIcon,
  LogOutIcon,
  MinusIcon,
  PlusIcon,
  RefreshIcon,
  UploadIcon,
  UserIcon,
} from './Icons';
import { PullRequestsPanel } from './PullRequestsPanel';

interface SourceControlSidebarProps {
  t: Translations;
  projectDir: string | null;
  activeDiff: DiffTarget | null;
  onSelectDiff: (target: DiffTarget) => void;
  onWorkspaceMutated: () => void;
  onChangedCountChange: (count: number) => void;
  onLog?: (stream: 'stdout' | 'stderr' | 'system', line: string) => void;
  refreshSignal?: number;
  githubUser?: GitHubUser | null;
  onOpenGitHubAuth?: () => void;
  onOpenGitHubRepos?: () => void;
  onOpenPublishRepo?: () => void;
  onGitHubLogout?: () => void;
}

function statusBadge(status: GitChangeStatus): string {
  switch (status) {
    case 'modified':
      return 'M';
    case 'added':
      return 'A';
    case 'deleted':
      return 'D';
    case 'renamed':
      return 'R';
    case 'copied':
      return 'C';
    case 'unmerged':
    case 'untracked':
      return 'U';
  }
}

function fileName(path: string): string {
  const index = path.lastIndexOf('/');
  return index >= 0 ? path.slice(index + 1) : path;
}

function parentDir(path: string): string {
  const index = path.lastIndexOf('/');
  return index >= 0 ? path.slice(0, index) : '';
}

export function SourceControlSidebar({
  t,
  projectDir,
  activeDiff,
  onSelectDiff,
  onWorkspaceMutated,
  onChangedCountChange,
  onLog,
  refreshSignal = 0,
  githubUser = null,
  onOpenGitHubAuth,
  onOpenGitHubRepos,
  onOpenPublishRepo,
  onGitHubLogout,
}: SourceControlSidebarProps) {
  const [activeTab, setActiveTab] = useState<'changes' | 'pullRequests'>(
    'changes',
  );
  const [status, setStatus] = useState<GitStatus | null>(null);
  const [branches, setBranches] = useState<GitBranch[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [creatingBranch, setCreatingBranch] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [prList, setPrList] = useState<GitHubPrListResult | null>(null);
  const [prLoading, setPrLoading] = useState(false);

  const mountedRef = useRef(true);
  const busyRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(async (): Promise<GitStatus | null> => {
    try {
      const nextStatus = await gitStatus(projectDir);
      if (!mountedRef.current) return null;
      setStatus(nextStatus);
      onChangedCountChange(nextStatus.changes.length);

      if (nextStatus.state === 'ready' && projectDir) {
        const list = await gitBranches(projectDir);
        if (!mountedRef.current) return null;
        setBranches(list);
      } else {
        setBranches([]);
        setPrList(null);
      }
      return nextStatus;
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : String(err));
      }
      return null;
    }
  }, [projectDir, onChangedCountChange]);

  const refreshPullRequests = useCallback(async () => {
    if (!projectDir) {
      setPrList(null);
      return;
    }
    setPrLoading(true);
    try {
      const result = await githubListPrs(projectDir, 'all');
      if (mountedRef.current) {
        setPrList(result);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(err instanceof Error ? err.message : String(err));
      }
    } finally {
      if (mountedRef.current) {
        setPrLoading(false);
      }
    }
  }, [projectDir]);

  useEffect(() => {
    setPrList(null);
    setActiveTab('changes');
    setError(null);
    void refresh();
  }, [projectDir, refresh]);

  useEffect(() => {
    if (refreshSignal > 0) {
      void refresh();
    }
  }, [refreshSignal, refresh]);

  const stagedChanges = useMemo(
    () => status?.changes.filter((c) => c.staged) ?? [],
    [status],
  );
  const unstagedChanges = useMemo(
    () => status?.changes.filter((c) => !c.staged) ?? [],
    [status],
  );

  const branchOptions = useMemo(() => {
    const names = branches.map((b) => b.name);
    if (status?.branch && !names.includes(status.branch)) {
      return [status.branch, ...names];
    }
    return names;
  }, [branches, status?.branch]);

  const isDetachedHead = useMemo(
    () => branches.length > 0 && !branches.some((b) => b.current),
    [branches],
  );

  async function runAction(
    action: () => Promise<void>,
    options?: { refreshWorkspace?: boolean; logSuccess?: string },
  ): Promise<boolean> {
    if (busyRef.current) return false;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    let ok = false;
    try {
      await action();
      ok = true;
      if (options?.logSuccess) {
        onLog?.('system', options.logSuccess);
      }
      if (options?.refreshWorkspace) {
        onWorkspaceMutated();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (mountedRef.current) {
        setError(msg);
      }
      onLog?.('stderr', `[Git] ${msg}`);
    } finally {
      try {
        await refresh();
      } finally {
        busyRef.current = false;
        if (mountedRef.current) {
          setBusy(false);
        }
      }
    }
    return ok;
  }

  function handleSelectTab(tab: 'changes' | 'pullRequests') {
    setActiveTab(tab);
    if (tab === 'pullRequests' && status?.state === 'ready') {
      void refreshPullRequests();
    }
  }

  async function handleRefresh() {
    const next = await refresh();
    if (activeTab === 'pullRequests' && next?.state === 'ready') {
      await refreshPullRequests();
    }
  }

  async function handleCheckout(branch: string) {
    if (!projectDir || !branch || branch === status?.branch) return;
    await runAction(() => gitCheckout(projectDir, branch, false), {
      refreshWorkspace: true,
      logSuccess: `[Git] Switched to branch '${branch}'`,
    });
  }

  async function handleCreateBranchByName(name: string): Promise<boolean> {
    if (!projectDir) return false;
    const trimmed = name.trim();
    if (!trimmed) return false;
    return runAction(() => gitCheckout(projectDir, trimmed, true), {
      refreshWorkspace: true,
      logSuccess: `[Git] Created and switched to branch '${trimmed}'`,
    });
  }

  async function handleCreateBranch() {
    const ok = await handleCreateBranchByName(newBranchName);
    if (ok && mountedRef.current) {
      setNewBranchName('');
      setCreatingBranch(false);
    }
  }

  async function handleCommit() {
    if (!projectDir || !message.trim() || stagedChanges.length === 0) return;
    const trimmed = message.trim();
    const ok = await runAction(() => gitCommit(projectDir, trimmed), {
      logSuccess: `[Git] Committed: ${trimmed}`,
    });
    if (ok && mountedRef.current) {
      setMessage('');
    }
  }

  async function handlePull() {
    if (!projectDir) return;
    await runAction(
      async () => {
        const out = await gitPull(projectDir);
        if (out) onLog?.('stdout', `[Git Pull] ${out}`);
      },
      { refreshWorkspace: true, logSuccess: '[Git] Pull completed.' },
    );
  }

  async function handlePush() {
    if (!projectDir) return;
    await runAction(
      async () => {
        const out = await gitPush(projectDir);
        if (out) onLog?.('stdout', `[Git Push] ${out}`);
      },
      { logSuccess: '[Git] Push completed.' },
    );
  }

  async function handleInitRepo() {
    if (!projectDir) return;
    await runAction(() => gitInitRepo(projectDir), {
      logSuccess: '[Git] Initialized repository.',
    });
  }

  function handleSelectPr(pr: GitHubPullRequest) {
    onSelectDiff({ kind: 'pr', pr });
  }

  function renderChangeRow(change: GitChange) {
    const name = fileName(change.path);
    const dir = parentDir(change.path);
    const isCurrent =
      activeDiff?.kind === 'file' &&
      activeDiff.path === change.path &&
      activeDiff.staged === change.staged;

    return (
      <div
        key={`${change.staged ? 'staged' : 'unstaged'}:${change.path}`}
        className="sc-change-row"
        aria-current={isCurrent ? 'true' : undefined}
      >
        <button
          type="button"
          className="sc-change-main"
          title={change.path}
          onClick={() =>
            onSelectDiff({
              kind: 'file',
              path: change.path,
              staged: change.staged,
              status: change.status,
            })
          }
        >
          <FileTextIcon size={13} />
          <span className="sc-change-name">{name}</span>
          {dir && <span className="sc-change-dir">{dir}</span>}
        </button>
        <span className="sc-change-badge" aria-label={change.status}>
          {statusBadge(change.status)}
        </span>
        <button
          type="button"
          className="icon-button sc-row-action"
          aria-label={change.staged ? t.gitUnstageFile : t.gitStageFile}
          title={change.staged ? t.gitUnstageFile : t.gitStageFile}
          disabled={busy || !projectDir}
          onClick={() => {
            if (!projectDir) return;
            void runAction(() =>
              change.staged
                ? gitUnstage(projectDir, change.path)
                : gitStage(projectDir, change.path),
            );
          }}
        >
          {change.staged ? <MinusIcon size={12} /> : <PlusIcon size={12} />}
        </button>
      </div>
    );
  }

  const ready = status?.state === 'ready' && Boolean(projectDir);
  const selectedPrNumber = activeDiff?.kind === 'pr' ? activeDiff.pr.number : null;

  return (
    <aside className="sidebar sc-panel" aria-label={t.gitTitle}>
      <div className="sidebar-heading">
        <h2>{t.gitTitle}</h2>
        <div className="sidebar-tools">
          {onOpenGitHubRepos && (
            <button
              type="button"
              className="icon-button"
              aria-label={t.githubOpenRepoTitle}
              title={t.githubOpenRepoTitle}
              onClick={onOpenGitHubRepos}
            >
              <DownloadIcon size={13} />
            </button>
          )}
          <button
            type="button"
            className="icon-button"
            aria-label={t.refresh}
            title={t.refresh}
            disabled={busy || prLoading}
            onClick={() => void handleRefresh()}
          >
            <RefreshIcon size={13} />
          </button>
        </div>
      </div>

      <div className="gh-sc-bar">
        {githubUser ? (
          <>
            <button
              type="button"
              className="gh-sc-user"
              title={`@${githubUser.login}`}
              onClick={onOpenGitHubAuth}
            >
              {githubUser.avatarUrl ? (
                <img
                  src={githubUser.avatarUrl}
                  alt={githubUser.login}
                  width={18}
                  height={18}
                  className="gh-sc-avatar"
                />
              ) : (
                <UserIcon size={13} />
              )}
              <span className="gh-sc-login">@{githubUser.login}</span>
            </button>
            {onGitHubLogout && (
              <button
                type="button"
                className="icon-button"
                aria-label={t.githubLogout}
                title={t.githubLogout}
                onClick={onGitHubLogout}
              >
                <LogOutIcon size={12} />
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            className="sc-button-secondary gh-inline-btn gh-full-btn gh-sc-login-btn"
            onClick={onOpenGitHubAuth}
          >
            <GitHubIcon size={13} />
            <span>{t.githubLogin}</span>
            <LogInIcon size={12} />
          </button>
        )}
      </div>

      {error && (
        <div className="sc-error" role="alert">
          <AlertCircleIcon size={13} />
          <span>{error}</span>
          <button
            type="button"
            className="icon-button"
            aria-label={t.dismiss}
            onClick={() => setError(null)}
          >
            <CloseIcon size={12} />
          </button>
        </div>
      )}

      {!status ? null : status.state === 'noWorkspace' || !projectDir ? (
        <div className="sidebar-empty">
          <p>{t.gitNoWorkspace}</p>
          {onOpenGitHubRepos && (
            <button
              type="button"
              className="sc-button-secondary gh-inline-btn sc-init-btn"
              onClick={onOpenGitHubRepos}
            >
              <DownloadIcon size={13} />
              <span>{t.githubOpenRepoAction}</span>
            </button>
          )}
        </div>
      ) : status.state === 'gitNotInstalled' ? (
        <div className="sidebar-empty">
          <p>{t.gitNotInstalled}</p>
        </div>
      ) : status.state === 'notARepository' ? (
        <div className="sidebar-empty">
          <p>{t.gitNotARepository}</p>
          <button
            type="button"
            className="sc-button-primary sc-init-btn"
            disabled={busy}
            onClick={() => void handleInitRepo()}
          >
            {t.gitInitRepo}
          </button>
          {onOpenPublishRepo && (
            <button
              type="button"
              className="sc-button-secondary gh-inline-btn sc-init-btn"
              disabled={busy}
              onClick={githubUser ? onOpenPublishRepo : onOpenGitHubAuth}
            >
              <UploadIcon size={13} />
              <span>{t.githubPublishAction}</span>
            </button>
          )}
        </div>
      ) : (
        ready && (
          <div className="sc-body">
            <div className="sc-tabs" role="tablist" aria-label={t.gitTitle}>
              <button
                type="button"
                role="tab"
                className="sc-tab"
                aria-selected={activeTab === 'changes'}
                onClick={() => handleSelectTab('changes')}
              >
                {t.gitTabChanges}
              </button>
              <button
                type="button"
                role="tab"
                className="sc-tab"
                aria-selected={activeTab === 'pullRequests'}
                onClick={() => handleSelectTab('pullRequests')}
              >
                {t.gitTabPullRequests}
              </button>
            </div>

            {activeTab === 'pullRequests' ? (
              <PullRequestsPanel
                t={t}
                projectDir={projectDir}
                currentBranch={status.branch}
                isDetachedHead={isDetachedHead}
                prList={prList}
                loading={prLoading}
                busy={busy}
                selectedPrNumber={selectedPrNumber}
                onCreateBranch={handleCreateBranchByName}
                onPrCreated={async () => {
                  setError(null);
                  await refresh();
                  await refreshPullRequests();
                }}
                onSelectPr={handleSelectPr}
                onError={(msg) => setError(msg)}
                onOpenGitHubAuth={onOpenGitHubAuth}
              />
            ) : (
              <>
                {!status.remoteUrl && onOpenPublishRepo && (
                  <div className="gh-publish-banner">
                    <button
                      type="button"
                      className="sc-button-primary gh-inline-btn gh-full-btn"
                      disabled={busy}
                      onClick={githubUser ? onOpenPublishRepo : onOpenGitHubAuth}
                    >
                      <UploadIcon size={13} />
                      <span>{t.githubPublishAction}</span>
                    </button>
                  </div>
                )}
                <div className="sc-branch-bar">
                  <div className="sc-branch-select-wrap">
                    <GitBranchIcon size={13} />
                    <select
                      className="sc-branch-select"
                      aria-label={t.gitBranch}
                      value={status.branch ?? ''}
                      disabled={busy || branchOptions.length === 0}
                      onChange={(e) => void handleCheckout(e.target.value)}
                    >
                      {branchOptions.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={t.gitNewBranch}
                    title={t.gitNewBranch}
                    aria-pressed={creatingBranch}
                    disabled={busy}
                    onClick={() => {
                      setCreatingBranch((prev) => !prev);
                      setNewBranchName('');
                    }}
                  >
                    <GitBranchPlusIcon size={14} />
                  </button>
                </div>

                {creatingBranch && (
                  <div className="sc-new-branch">
                    <input
                      type="text"
                      className="sc-input"
                      value={newBranchName}
                      placeholder={t.gitBranchPlaceholder}
                      aria-label={t.gitBranchPlaceholder}
                      disabled={busy}
                      autoFocus
                      onChange={(e) => setNewBranchName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleCreateBranch();
                        } else if (e.key === 'Escape') {
                          setCreatingBranch(false);
                          setNewBranchName('');
                        }
                      }}
                    />
                    <div className="sc-new-branch-actions">
                      <button
                        type="button"
                        className="sc-button-primary"
                        disabled={busy || !newBranchName.trim()}
                        onClick={() => void handleCreateBranch()}
                      >
                        {t.gitCreateBranch}
                      </button>
                      <button
                        type="button"
                        className="sc-button-secondary"
                        disabled={busy}
                        onClick={() => {
                          setCreatingBranch(false);
                          setNewBranchName('');
                        }}
                      >
                        {t.cancel}
                      </button>
                    </div>
                  </div>
                )}

                <div className="sc-commit-box">
                  <textarea
                    className="sc-textarea"
                    rows={3}
                    value={message}
                    placeholder={t.gitCommitPlaceholder}
                    aria-label={t.gitCommitPlaceholder}
                    disabled={busy}
                    onChange={(e) => setMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        e.preventDefault();
                        void handleCommit();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="sc-button-primary sc-commit-btn"
                    disabled={
                      busy || !message.trim() || stagedChanges.length === 0
                    }
                    onClick={() => void handleCommit()}
                  >
                    {t.gitCommit}
                  </button>
                  <div className="sc-sync-grid">
                    <button
                      type="button"
                      className="sc-button-secondary"
                      disabled={busy}
                      onClick={() => void handlePull()}
                    >
                      {t.gitPull}
                      {status.behind > 0 ? ` (${status.behind})` : ''}
                    </button>
                    <button
                      type="button"
                      className="sc-button-secondary"
                      disabled={busy}
                      onClick={() => void handlePush()}
                    >
                      {t.gitPush}
                      {status.ahead > 0 ? ` (${status.ahead})` : ''}
                    </button>
                  </div>
                </div>

                <div className="sc-changes">
                  {stagedChanges.length === 0 &&
                  unstagedChanges.length === 0 ? (
                    <div className="sc-empty-changes">{t.gitNoChanges}</div>
                  ) : (
                    <>
                      <section className="sc-section">
                        <div className="sc-section-header">
                          <span className="sc-section-title">
                            {t.gitStaged}
                          </span>
                          <span className="sc-section-count">
                            {stagedChanges.length}
                          </span>
                          {stagedChanges.length > 0 && (
                            <button
                              type="button"
                              className="icon-button"
                              aria-label={t.gitUnstageAll}
                              title={t.gitUnstageAll}
                              disabled={busy}
                              onClick={() =>
                                void runAction(() =>
                                  gitUnstage(projectDir, null),
                                )
                              }
                            >
                              <MinusIcon size={12} />
                            </button>
                          )}
                        </div>
                        {stagedChanges.map(renderChangeRow)}
                      </section>

                      <section className="sc-section">
                        <div className="sc-section-header">
                          <span className="sc-section-title">
                            {t.gitUnstaged}
                          </span>
                          <span className="sc-section-count">
                            {unstagedChanges.length}
                          </span>
                          {unstagedChanges.length > 0 && (
                            <button
                              type="button"
                              className="icon-button"
                              aria-label={t.gitStageAll}
                              title={t.gitStageAll}
                              disabled={busy}
                              onClick={() =>
                                void runAction(() => gitStage(projectDir, null))
                              }
                            >
                              <PlusIcon size={12} />
                            </button>
                          )}
                        </div>
                        {unstagedChanges.map(renderChangeRow)}
                      </section>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )
      )}
    </aside>
  );
}
