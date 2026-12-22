import { useEffect, useRef, useState } from 'react';
import type { Locale, Translations } from '../i18n';
import type { EditorMode, ThemeMode } from '../types';
import { BrandMarkIcon } from './Icons';

type MenuKey = 'file' | 'view' | 'run';

interface TopBarProps {
  t: Translations;
  projectDir: string | null;
  mode: EditorMode;
  onModeChange: (mode: EditorMode) => void;
  onOpenNewProject: () => void;
  onRefreshTree: () => void;
  onSaveFile: () => void;
  canSaveFile: boolean;
  onToggleSidebar: () => void;
  onToggleBottomPanel: () => void;
  onRunClient: () => void;
  onStopClient: () => void;
  onRecheckJdk: () => void;
  onInstallJdk: () => void;
  jdkFound: boolean;
  jdkInstalling: boolean;
  isRunning: boolean;
  locale: Locale;
  onToggleLocale: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export function TopBar({
  t,
  projectDir,
  mode,
  onModeChange,
  onOpenNewProject,
  onRefreshTree,
  onSaveFile,
  canSaveFile,
  onToggleSidebar,
  onToggleBottomPanel,
  onRunClient,
  onStopClient,
  onRecheckJdk,
  onInstallJdk,
  jdkFound,
  jdkInstalling,
  isRunning,
  locale,
  onToggleLocale,
  theme,
  onToggleTheme,
}: TopBarProps) {
  const [openMenu, setOpenMenu] = useState<MenuKey | null>(null);
  const barRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenMenu(null);
      }
    };

    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  const projectLabel = projectDir
    ? projectDir.split(/[\\/]/).filter(Boolean).pop() || projectDir
    : t.noProject;

  const runAction = (action: () => void) => {
    setOpenMenu(null);
    action();
  };

  const toggleMenu = (key: MenuKey) => {
    setOpenMenu((prev) => (prev === key ? null : key));
  };

  const hoverMenu = (key: MenuKey) => {
    if (openMenu !== null && openMenu !== key) {
      setOpenMenu(key);
    }
  };

  return (
    <header className="menubar" ref={barRef}>
      <div className="menubar-left">
        <div className="menubar-brand">
          <BrandMarkIcon size={13} />
          <span>{t.appName}</span>
        </div>

        <nav className="menubar-menus" aria-label={t.appName}>
          {/* ファイル */}
          <div className="menu-group">
            <button
              type="button"
              className="menu-trigger"
              aria-haspopup="menu"
              aria-expanded={openMenu === 'file'}
              onClick={() => toggleMenu('file')}
              onMouseEnter={() => hoverMenu('file')}
            >
              {t.menuFile}
            </button>
            {openMenu === 'file' && (
              <div className="menu-dropdown" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => runAction(onOpenNewProject)}
                >
                  <span>{t.newProject}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  disabled={!projectDir}
                  onClick={() => runAction(onRefreshTree)}
                >
                  <span>{t.refresh}</span>
                </button>
                <hr className="menu-sep" />
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  disabled={!canSaveFile}
                  onClick={() => runAction(onSaveFile)}
                >
                  <span>{t.save}</span>
                  <span className="menu-item-meta">Ctrl+S</span>
                </button>
              </div>
            )}
          </div>

          {/* 表示 */}
          <div className="menu-group">
            <button
              type="button"
              className="menu-trigger"
              aria-haspopup="menu"
              aria-expanded={openMenu === 'view'}
              onClick={() => toggleMenu('view')}
              onMouseEnter={() => hoverMenu('view')}
            >
              {t.menuView}
            </button>
            {openMenu === 'view' && (
              <div className="menu-dropdown" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => runAction(() => onModeChange('gui'))}
                >
                  <span>{t.modeGui}</span>
                  <span className="menu-item-meta">{mode === 'gui' ? '✓' : ''}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => runAction(() => onModeChange('code'))}
                >
                  <span>{t.modeCode}</span>
                  <span className="menu-item-meta">{mode === 'code' ? '✓' : ''}</span>
                </button>
                <hr className="menu-sep" />
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => runAction(onToggleSidebar)}
                >
                  <span>{t.menuToggleSidebar}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => runAction(onToggleBottomPanel)}
                >
                  <span>{t.menuTogglePanel}</span>
                </button>
                <hr className="menu-sep" />
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => runAction(onToggleTheme)}
                >
                  <span>{t.menuTheme}</span>
                  <span className="menu-item-meta">
                    {theme === 'dark' ? t.themeDark : t.themeLight}
                  </span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  onClick={() => runAction(onToggleLocale)}
                >
                  <span>{t.menuLocale}</span>
                  <span className="menu-item-meta">{locale === 'ja' ? 'JP' : 'EN'}</span>
                </button>
              </div>
            )}
          </div>

          {/* 実行 */}
          <div className="menu-group">
            <button
              type="button"
              className="menu-trigger"
              aria-haspopup="menu"
              aria-expanded={openMenu === 'run'}
              onClick={() => toggleMenu('run')}
              onMouseEnter={() => hoverMenu('run')}
            >
              {t.menuRun}
            </button>
            {openMenu === 'run' && (
              <div className="menu-dropdown" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  disabled={!projectDir || isRunning}
                  onClick={() => runAction(onRunClient)}
                >
                  <span>{t.runClient}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  disabled={!isRunning}
                  onClick={() => runAction(onStopClient)}
                >
                  <span>{t.stopRun}</span>
                </button>
                <hr className="menu-sep" />
                <button
                  type="button"
                  role="menuitem"
                  className="menu-item"
                  disabled={jdkInstalling}
                  onClick={() => runAction(onRecheckJdk)}
                >
                  <span>{t.recheckJdk}</span>
                </button>
                {!jdkFound && (
                  <button
                    type="button"
                    role="menuitem"
                    className="menu-item"
                    disabled={jdkInstalling}
                    onClick={() => runAction(onInstallJdk)}
                  >
                    <span>{t.installJdk}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </nav>
      </div>

      <div className="menubar-right">
        <span className="menubar-context" title={projectDir ?? undefined}>
          {projectLabel}
        </span>
      </div>
    </header>
  );
}
