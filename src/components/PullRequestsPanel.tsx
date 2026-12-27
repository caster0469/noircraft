import { useEffect, useMemo, useState } from 'react';
import type { Translations } from '../i18n';
import { githubCreatePr } from '../lib/tauri';
import type {
  GitHubPrListResult,
  GitHubPullRequest,
} from '../types';
import {
  ArrowRightIcon,
  CloseIcon,
  ExternalLinkIcon,
  GitBranchIcon,
  GitPullRequestIcon,
  LogInIcon,
} from './Icons';

interface PullRequestsPanelProps {
  t: Translations;
  projectDir: string;
  currentBranch: string | null;
  isDetachedHead: boolean;
  prList: GitHubPrListResult | null;
  loading: boolean;
  busy: boolean;
  selectedPrNumber: number | null;
  onCreateBranch: (name: string) => Promise<boolean>;
  onPrCreated: (pr: GitHubPullRequest) => Promise<void>;
  onSelectPr: (pr: GitHubPullRequest) => void;
  onError: (message: string) => void;
  onOpenGitHubAuth?: () => void;
}

export function PullRequestsPanel({
  t,
  projectDir,
  currentBranch,
  isDetachedHead,
  prList,
  loading,
  busy,
  selectedPrNumber,
  onCreateBranch,
  onPrCreated,
  onSelectPr,
  onError,
  onOpenGitHubAuth,
}: PullRequestsPanelProps) {
  const [filter, setFilter] = useState<'open' | 'merged'>('open');
  const [newBranchName, setNewBranchName] = useState('');
  const [prBase, setPrBase] = useState('');
  const [prTitle, setPrTitle] = useState('');
  const [prBody, setPrBody] = useState('');
  const [prDraft, setPrDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdPr, setCreatedPr] = useState<GitHubPullRequest | null>(null);

  const defaultBranch = prList?.defaultBranch ?? 'main';

  const baseOptions = useMemo(() => {
    const remoteBranches = prList?.branches ?? [];
    const unique: string[] = [];
    if (defaultBranch) unique.push(defaultBranch);
    for (const b of remoteBranches) {
      if (b && !unique.includes(b)) unique.push(b);
    }
    const filtered = currentBranch
      ? unique.filter((b) => b !== currentBranch)
      : unique;
    return filtered.length > 0 ? filtered : unique;
  }, [currentBranch, defaultBranch, prList?.branches]);

  useEffect(() => {
    if (baseOptions.length === 0) return;
    setPrBase((current) => {
      if (current && baseOptions.includes(current)) return current;
      if (baseOptions.includes(defaultBranch)) return defaultBranch;
      return baseOptions[0] ?? '';
    });
  }, [baseOptions, defaultBranch]);

  const effectiveBase = prBase || defaultBranch;
  const isOnBaseBranch =
    isDetachedHead ||
    !currentBranch ||
    currentBranch === defaultBranch ||
    currentBranch === effectiveBase;

  const visiblePrs = useMemo(() => {
    const all = prList?.pullRequests ?? [];
    return all.filter((pr) =>
      filter === 'open' ? pr.state === 'open' : pr.state === 'merged',
    );
  }, [prList?.pullRequests, filter]);

  const openCount = useMemo(
    () => (prList?.pullRequests ?? []).filter((p) => p.state === 'open').length,
    [prList?.pullRequests],
  );
  const mergedCount = useMemo(
    () => (prList?.pullRequests ?? []).filter((p) => p.state === 'merged').length,
    [prList?.pullRequests],
  );

  async function handleCreateWorkingBranch() {
    const trimmed = newBranchName.trim();
    if (!trimmed) return;
    const ok = await onCreateBranch(trimmed);
    if (ok) setNewBranchName('');
  }

  async function handleCreatePr() {
    const trimmedTitle = prTitle.trim();
    if (!trimmedTitle || !effectiveBase) return;
    setSubmitting(true);
    try {
      const created = await githubCreatePr({
        projectDir,
        title: trimmedTitle,
        body: prBody,
        base: effectiveBase,
        draft: prDraft,
      });
      setPrTitle('');
      setPrBody('');
      setPrDraft(false);
      setCreatedPr(created);
      await onPrCreated(created);
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (!prList && loading) {
    return (
      <div className="sc-pr-body" role="tabpanel">
        <div className="sc-empty-changes">{t.gitPrLoading}</div>
      </div>
    );
  }

  if (prList?.state === 'notAuthenticated') {
    return (
      <div className="sc-pr-body" role="tabpanel">
        <div className="sc-setup-hint">
          <p>{t.gitPrNotAuthenticated}</p>
          {prList.owner && prList.repo && (
            <div className="sc-pr-repo-badge">
              {prList.owner}/{prList.repo}
            </div>
          )}
          {onOpenGitHubAuth && (
            <button
              type="button"
              className="sc-button-primary gh-inline-btn gh-full-btn"
              onClick={onOpenGitHubAuth}
            >
              <LogInIcon size={13} />
              <span>{t.githubLogin}</span>
            </button>
          )}
          <code className="sc-code-hint">gh auth login</code>
        </div>
      </div>
    );
  }

  if (prList?.state === 'notGitHubRemote') {
    return (
      <div className="sc-pr-body" role="tabpanel">
        <div className="sc-setup-hint">
          <p>{prList.setupHint ?? t.gitPrNotGitHubRemote}</p>
        </div>
      </div>
    );
  }

  if (prList?.state !== 'ready') {
    return (
      <div className="sc-pr-body" role="tabpanel">
        <div className="sc-empty-changes">
          {prList?.setupHint ?? t.gitPrNotGitHubRemote}
        </div>
      </div>
    );
  }

  const ownerRepo =
    prList.owner && prList.repo ? `${prList.owner}/${prList.repo}` : null;

  return (
    <div className="sc-pr-body" role="tabpanel">
      {ownerRepo && (
        <div className="sc-pr-toolbar">
          <span className="sc-pr-repo" title={ownerRepo}>
            {ownerRepo}
          </span>
          {prList.authSource && (
            <span className="sc-pr-auth-badge">
              {prList.authSource === 'oauth'
                ? t.gitPrAuthSourceOauth
                : prList.authSource === 'gh'
                  ? t.gitPrAuthSourceGh
                  : t.gitPrAuthSourceEnv}
            </span>
          )}
        </div>
      )}

      {createdPr && (
        <div className="sc-pr-created" role="status">
          <div className="sc-pr-created-head">
            <span className="sc-pr-created-title">
              {t.gitPrCreated.replace('{number}', String(createdPr.number))}
            </span>
            <button
              type="button"
              className="icon-button"
              aria-label={t.dismiss}
              onClick={() => setCreatedPr(null)}
            >
              <CloseIcon size={12} />
            </button>
          </div>
          <a
            href={createdPr.htmlUrl}
            target="_blank"
            rel="noreferrer"
            className="sc-button-secondary sc-pr-created-link"
          >
            <ExternalLinkIcon size={11} />
            <span>{t.gitPrOpenExternal}</span>
          </a>
        </div>
      )}

      <div className="sc-pr-create-section">
        {isOnBaseBranch ? (
          <div className="sc-pr-branch-guide">
            <p className="sc-pr-guide-text">
              {isDetachedHead || !currentBranch
                ? t.gitPrDetachedHead
                : t.gitPrOnBaseBranch.replace('{branch}', currentBranch)}
            </p>
            <input
              type="text"
              className="sc-input"
              value={newBranchName}
              placeholder={t.gitPrNewBranchPlaceholder}
              aria-label={t.gitPrNewBranchPlaceholder}
              disabled={busy || submitting}
              onChange={(e) => setNewBranchName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleCreateWorkingBranch();
                }
              }}
            />
            <button
              type="button"
              className="sc-button-primary sc-commit-btn"
              disabled={busy || submitting || !newBranchName.trim()}
              onClick={() => void handleCreateWorkingBranch()}
            >
              {t.gitPrCreateAndSwitchBranch}
            </button>
          </div>
        ) : (
          <div className="sc-pr-form">
            <div className="sc-pr-flow">
              <span className="sc-pr-branch-pill" title={currentBranch}>
                <GitBranchIcon size={11} />
                <span>{currentBranch}</span>
              </span>
              <span className="sc-pr-arrow" aria-hidden="true">
                <ArrowRightIcon size={11} />
              </span>
              <select
                className="sc-branch-select sc-pr-base-select"
                aria-label={t.gitPrBaseBranch}
                value={effectiveBase}
                disabled={busy || submitting || baseOptions.length === 0}
                onChange={(e) => setPrBase(e.target.value)}
              >
                {baseOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="text"
              className="sc-input"
              value={prTitle}
              placeholder={t.gitPrTitlePlaceholder}
              aria-label={t.gitPrTitlePlaceholder}
              disabled={busy || submitting}
              onChange={(e) => setPrTitle(e.target.value)}
            />

            <textarea
              className="sc-textarea"
              rows={2}
              value={prBody}
              placeholder={t.gitPrBodyPlaceholder}
              aria-label={t.gitPrBodyPlaceholder}
              disabled={busy || submitting}
              onChange={(e) => setPrBody(e.target.value)}
            />

            <label className="sc-pr-draft-check">
              <input
                type="checkbox"
                checked={prDraft}
                disabled={busy || submitting}
                onChange={(e) => setPrDraft(e.target.checked)}
              />
              <span>{t.gitPrDraft}</span>
            </label>

            <button
              type="button"
              className="sc-button-primary sc-commit-btn sc-pr-submit-btn"
              disabled={busy || submitting || !prTitle.trim() || !effectiveBase}
              onClick={() => void handleCreatePr()}
            >
              <GitPullRequestIcon size={12} />
              <span>{submitting ? t.gitPrCreating : t.gitPrCreate}</span>
            </button>
          </div>
        )}
      </div>

      <div className="sc-pr-list-section">
        <div className="sc-pr-filter-tabs">
          <button
            type="button"
            className="sc-pr-filter-btn"
            aria-pressed={filter === 'open'}
            onClick={() => setFilter('open')}
          >
            {t.gitPrFilterOpen} ({openCount})
          </button>
          <button
            type="button"
            className="sc-pr-filter-btn"
            aria-pressed={filter === 'merged'}
            onClick={() => setFilter('merged')}
          >
            {t.gitPrFilterMerged} ({mergedCount})
          </button>
        </div>

        <div className="sc-changes sc-pr-list">
          {visiblePrs.length === 0 ? (
            <div className="sc-empty-changes">{t.gitPrEmpty}</div>
          ) : (
            visiblePrs.map((pr) => {
              const isSelected = selectedPrNumber === pr.number;
              return (
                <div
                  key={pr.number}
                  className="sc-pr-row"
                  aria-current={isSelected ? 'true' : undefined}
                >
                  <button
                    type="button"
                    className="sc-pr-row-main"
                    onClick={() => onSelectPr(pr)}
                  >
                    <div className="sc-pr-title-line">
                      <span className="sc-pr-number">#{pr.number}</span>
                      {pr.draft && (
                        <span className="sc-pr-draft-badge">DRAFT</span>
                      )}
                      {pr.state === 'merged' && (
                        <span className="sc-pr-draft-badge">
                          {t.gitPrStatusMerged}
                        </span>
                      )}
                      <span className="sc-pr-title" title={pr.title}>
                        {pr.title}
                      </span>
                    </div>
                    <div className="sc-pr-meta">
                      <span
                        className="sc-pr-refs"
                        title={`${pr.headRef} → ${pr.baseRef}`}
                      >
                        {pr.headRef} → {pr.baseRef}
                      </span>
                      <span className="sc-pr-author">@{pr.author}</span>
                    </div>
                  </button>
                  <div className="sc-pr-actions">
                    <button
                      type="button"
                      className="sc-button-secondary sc-pr-action-btn"
                      onClick={() => onSelectPr(pr)}
                    >
                      <span>{t.gitPrViewDiff}</span>
                    </button>
                    <a
                      href={pr.htmlUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="sc-button-secondary sc-pr-action-btn"
                    >
                      <ExternalLinkIcon size={11} />
                      <span>{t.gitPrOpenExternal}</span>
                    </a>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
