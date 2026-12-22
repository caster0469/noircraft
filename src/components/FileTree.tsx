import { useState } from 'react';
import type { Translations } from '../i18n';
import type { FileTreeNode } from '../types';
import {
  ChevronDownIcon,
  ChevronRightIcon,
  FileTextIcon,
  FolderIcon,
  PlusIcon,
  RefreshIcon,
} from './Icons';

interface FileTreeProps {
  t: Translations;
  root: FileTreeNode | null;
  selectedPath: string | null;
  onSelectFile: (path: string) => void;
  onRefresh: () => void;
  onOpenNewProject: () => void;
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
        style={{ paddingLeft: `${8 + depth * 12}px` }}
        onClick={handleClick}
        title={node.path}
      >
        <span className="tree-caret">
          {node.isDir ? (
            expanded ? (
              <ChevronDownIcon size={12} />
            ) : (
              <ChevronRightIcon size={12} />
            )
          ) : null}
        </span>
        {node.isDir ? (
          <FolderIcon size={13} />
        ) : (
          <FileTextIcon size={13} />
        )}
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
  onOpenNewProject,
}: FileTreeProps) {
  return (
    <aside className="sidebar">
      <div className="sidebar-heading">
        <h2>{t.activityExplorer}</h2>
        <div className="sidebar-tools">
          <button
            type="button"
            className="icon-button"
            onClick={onOpenNewProject}
            title={t.newProject}
            aria-label={t.newProject}
          >
            <PlusIcon size={14} />
          </button>
          {root && (
            <button
              type="button"
              className="icon-button"
              onClick={onRefresh}
              title={t.refresh}
              aria-label={t.refresh}
            >
              <RefreshIcon size={13} />
            </button>
          )}
        </div>
      </div>

      {root && (
        <div className="project-heading" title={root.path}>
          <FolderIcon size={13} />
          <span>{root.name}</span>
        </div>
      )}

      <div className="tree-scroll">
        {root ? (
          root.children.map((child) => (
            <TreeNodeItem
              key={child.path}
              node={child}
              depth={0}
              selectedPath={selectedPath}
              onSelectFile={onSelectFile}
            />
          ))
        ) : (
          <div className="sidebar-empty">
            <p>{t.noFilesPrompt}</p>
            <button type="button" className="btn btn-compact" onClick={onOpenNewProject}>
              {t.newProject}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
