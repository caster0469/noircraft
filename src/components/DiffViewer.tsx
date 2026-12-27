import { useEffect, useMemo, useState } from 'react';
import type { Translations } from '../i18n';
import {
  computeSideBySideDiff,
  parseUnifiedDiffPatch,
  type DiffRow,
} from '../lib/diff';
import { gitDiff, githubGetPrDiff } from '../lib/tauri';
import type {
  DiffTarget,
  GitFileDiff,
  GitHubPrDiff,
} from '../types';
import { CloseIcon, ExternalLinkIcon } from './Icons';

interface DiffViewerProps {
  t: Translations;
  projectDir: string;
  target: DiffTarget;
  onClose: () => void;
}

function DiffTable({
  rows,
  beforeLabel,
  afterLabel,
  emptyLabel,
}: {
  rows: DiffRow[];
  beforeLabel: string;
  afterLabel: string;
  emptyLabel: string;
}) {
  if (rows.length === 0) {
    return <div className="diff-empty">{emptyLabel}</div>;
  }

  return (
    <div className="diff-table-wrap">
      <div className="diff-col-headers">
        <div className="diff-col-header">{beforeLabel}</div>
        <div className="diff-col-header">{afterLabel}</div>
      </div>
      <div className="diff-rows">
        {rows.map((row, idx) => {
          if (row.leftType === 'hunk') {
            return (
              <div key={idx} className="diff-row diff-row-hunk">
                <div className="diff-hunk-text">{row.leftText}</div>
              </div>
            );
          }

          return (
            <div key={idx} className="diff-row">
              <div className={`diff-cell diff-cell-${row.leftType}`}>
                <span className="diff-lineno">
                  {row.leftLine ?? ''}
                </span>
                <span className="diff-prefix">
                  {row.leftType === 'removed' ? '-' : ' '}
                </span>
                <span className="diff-text">{row.leftText}</span>
              </div>
              <div className={`diff-cell diff-cell-${row.rightType}`}>
                <span className="diff-lineno">
                  {row.rightLine ?? ''}
                </span>
                <span className="diff-prefix">
                  {row.rightType === 'added' ? '+' : ' '}
                </span>
                <span className="diff-text">{row.rightText}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DiffViewer({
  t,
  projectDir,
  target,
  onClose,
}: DiffViewerProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fileDiff, setFileDiff] = useState<GitFileDiff | null>(null);
  const [prDiff, setPrDiff] = useState<GitHubPrDiff | null>(null);
  const [activePrFile, setActivePrFile] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setFileDiff(null);
    setPrDiff(null);
    setActivePrFile(null);

    if (target.kind === 'file') {
      gitDiff(projectDir, target.path, target.staged)
        .then((res) => {
          if (active) setFileDiff(res);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : String(err));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      githubGetPrDiff(projectDir, target.pr.number)
        .then((res) => {
          if (!active) return;
          setPrDiff(res);
          setActivePrFile(res.files[0]?.filename ?? null);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : String(err));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [projectDir, target]);

  const fileRows = useMemo(() => {
    if (!fileDiff || fileDiff.isBinary) return [];
    return computeSideBySideDiff(fileDiff.before, fileDiff.after);
  }, [fileDiff]);

  const selectedPrFileObj = useMemo(() => {
    if (!prDiff || !activePrFile) return null;
    return prDiff.files.find((f) => f.filename === activePrFile) ?? null;
  }, [prDiff, activePrFile]);

  const prRows = useMemo(() => {
    if (!selectedPrFileObj?.patch) return [];
    return parseUnifiedDiffPatch(selectedPrFileObj.patch);
  }, [selectedPrFileObj]);

  return (
    <div className="diff-viewer">
      <div className="diff-header">
        <div className="diff-header-left">
          {target.kind === 'file' ? (
            <>
              <span className="diff-badge">
                {target.staged ? t.gitDiffStagedBadge : t.gitDiffUnstagedBadge}
              </span>
              <span className="diff-title" title={target.path}>
                {target.path}
              </span>
            </>
          ) : (
            <>
              <span className="diff-badge">
                {target.pr.state === 'merged'
                  ? t.gitPrStatusMerged
                  : t.gitPrStatusOpen}
              </span>
              <span className="diff-title" title={target.pr.title}>
                #{target.pr.number} {target.pr.title}
              </span>
              <span className="diff-refs">
                {target.pr.headRef} → {target.pr.baseRef}
              </span>
            </>
          )}
        </div>
        <div className="diff-header-actions">
          {target.kind === 'pr' && (
            <a
              href={target.pr.htmlUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-compact diff-external-btn"
            >
              <ExternalLinkIcon size={11} />
              <span>{t.gitPrOpenExternal}</span>
            </a>
          )}
          <button
            type="button"
            className="icon-button"
            aria-label={t.gitCloseDiff}
            title={t.gitCloseDiff}
            onClick={onClose}
          >
            <CloseIcon size={14} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="diff-empty">{t.gitDiffLoading}</div>
      ) : error ? (
        <div className="diff-empty diff-error">{error}</div>
      ) : target.kind === 'file' ? (
        fileDiff?.isBinary ? (
          <div className="diff-empty">{t.gitDiffBinary}</div>
        ) : (
          <DiffTable
            rows={fileRows}
            beforeLabel={t.gitDiffBefore}
            afterLabel={t.gitDiffAfter}
            emptyLabel={t.gitDiffEmpty}
          />
        )
      ) : prDiff ? (
        <div className="diff-pr-layout">
          <div className="diff-pr-files">
            <div className="diff-pr-files-header">
              {t.gitPrFilesChanged.replace(
                '{count}',
                String(prDiff.files.length),
              )}
            </div>
            <div className="diff-pr-file-list">
              {prDiff.files.map((file) => (
                <button
                  key={file.filename}
                  type="button"
                  className="diff-pr-file-item"
                  aria-current={
                    activePrFile === file.filename ? 'true' : undefined
                  }
                  onClick={() => setActivePrFile(file.filename)}
                >
                  <span className="diff-pr-filename" title={file.filename}>
                    {file.filename}
                  </span>
                  <span className="diff-pr-stats">
                    +{file.additions} -{file.deletions}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="diff-pr-content">
            {selectedPrFileObj ? (
              selectedPrFileObj.patch ? (
                <DiffTable
                  rows={prRows}
                  beforeLabel={`${t.gitDiffBefore} (${selectedPrFileObj.filename})`}
                  afterLabel={`${t.gitDiffAfter} (${selectedPrFileObj.filename})`}
                  emptyLabel={t.gitDiffEmpty}
                />
              ) : (
                <div className="diff-empty">{t.gitPrNoPatch}</div>
              )
            ) : (
              <div className="diff-empty">{t.gitDiffEmpty}</div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
