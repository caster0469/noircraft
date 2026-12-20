import { useState } from 'react';
import type { Translations } from '../i18n';
import type { FileTreeNode } from '../types';

interface FileTreeProps {
  t: Translations;
  root: FileTreeNode | null;
  selectedPath: string | null;
  onSelectFile: (path: string) => void;
  onRefresh: () => void;
}

interface TreeNodeItemProps {
  node: FileTreeNode;
  depth: number;
  selectedPath: string | null;
  onSelectFile: (path: string) => void;
}

function TreeNodeItem({
  node,
  depth,
  selectedPath,
  onSelectFile,
}: TreeNodeItemProps) {
  const [expanded, setExpanded] = useState(depth < 3);

  const handleClick = () => {
    if (node.isDir) {
      setExpanded((prev) => !prev);
    } else {
      onSelectFile(node.path);
    }
  };

  return (
    <div>
      <button
        type="button"
        className={`tree-row ${!node.isDir && selectedPath === node.path ? 'selected' : ''}`}
        style={{ paddingLeft: `${10 + depth * 14}px` }}
        onClick={handleClick}
        title={node.path}
      >
        <span className="tree-caret">
          {node.isDir ? (expanded ? '▾' : '▸') : '·'}
        </span>
        <span className="tree-label">{node.name}</span>
      </button>
      {node.isDir &&
        expanded &&
        node.children.map((child) => (
          <TreeNodeItem
            key={child.path}
            node={child}
            depth={depth + 1}
            selectedPath={selectedPath}
            onSelectFile={onSelectFile}
          />
        ))}
    </div>
  );
}

export function FileTree({
  t,
  root,
  selectedPath,
  onSelectFile,
  onRefresh,
}: FileTreeProps) {
  return (
    <aside className="sidebar">
      <div className="panel-header">
        <span>{t.filesTitle}</span>
        {root && (
          <button
            type="button"
            className="btn-ghost"
            onClick={onRefresh}
            title={t.refresh}
          >
            ↻
          </button>
        )}
      </div>
      <div className="tree-scroll">
        {root ? (
          <TreeNodeItem
            node={root}
            depth={0}
            selectedPath={selectedPath}
            onSelectFile={onSelectFile}
          />
        ) : (
          <div className="tree-empty">{t.noFilesPrompt}</div>
        )}
      </div>
    </aside>
  );
}
