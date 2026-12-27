import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Locale, Translations } from '../i18n';
import { getDefaultProjectsDir, pickDirectory } from '../lib/tauri';
import type {
  ExtensionInfo,
  GitHubUser,
  NewProjectTab,
  TemplateId,
} from '../types';
import { GitHubRepoPicker } from './GitHubRepoPicker';
import { ThemedSelect, type ThemedSelectOption } from './ThemedSelect';

export interface CreateProjectRequest {
  targetDir: string;
  extensionId: string;
  modId: string;
  modName: string;
  packageName: string;
  modVersion: string;
  templateId: TemplateId;
  initGit: boolean;
  openInCode: boolean;
}

interface NewProjectModalProps {
  t: Translations;
  locale: Locale;
  open: boolean;
  extensions: ExtensionInfo[];
  githubUser: GitHubUser | null;
  onGitHubUserChange: (user: GitHubUser | null) => void;
  onOpenGitHubAuth: () => void;
  onRepoOpened: (projectDir: string, repoName: string, alreadyExisted: boolean) => void;
  onClose: () => void;
  onCreate: (params: CreateProjectRequest) => Promise<void>;
}

function slugifyModId(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!cleaned) return 'my_mod';
  const prefixed = /^[a-z]/.test(cleaned) ? cleaned : `mod_${cleaned}`;
  return prefixed.length >= 2 ? prefixed.slice(0, 64) : 'my_mod';
}

function joinPath(base: string, child: string): string {
  if (!base) return '';
  const sep = base.includes('\\') ? '\\' : '/';
  return `${base.replace(/[\\/]+$/, '')}${sep}${child}`;
}

export function NewProjectModal({
  t,
  locale,
  open,
  extensions,
  githubUser,
  onGitHubUserChange,
  onOpenGitHubAuth,
  onRepoOpened,
  onClose,
  onCreate,
}: NewProjectModalProps) {
  const [activeTab, setActiveTab] = useState<NewProjectTab>('beginner');
  const [cloneBusy, setCloneBusy] = useState(false);
  const [templateId, setTemplateId] = useState<TemplateId>('blank');

  const [modName, setModName] = useState('Noir Example Mod');
  const [modId, setModId] = useState('noir_example_mod');
  const [modIdEdited, setModIdEdited] = useState(false);
  const [packageName, setPackageName] = useState('com.example.noir_example_mod');
  const [packageEdited, setPackageEdited] = useState(false);
  const [modVersion, setModVersion] = useState('1.0.0');

  const [defaultBaseDir, setDefaultBaseDir] = useState('');
  const [targetDir, setTargetDir] = useState('');
  const [dirEdited, setDirEdited] = useState(false);

  const [extensionId, setExtensionId] = useState('forge-1.20.1');
  const [initGit, setInitGit] = useState(false);
  const [openInCode, setOpenInCode] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (extensions.length > 0 && !extensions.some((e) => e.id === extensionId)) {
      setExtensionId(extensions[0].id);
    }
  }, [extensions, extensionId]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    getDefaultProjectsDir()
      .then((base) => {
        if (cancelled) return;
        setDefaultBaseDir(base);
        if (!dirEdited) {
          setTargetDir(joinPath(base, modId || 'my_mod'));
        }
      })
      .catch(() => {
        // Rust create_mod_project still resolves home_dir()/NoirCraftProjects/<mod_id> if empty.
      });
    return () => {
      cancelled = true;
    };
  }, [open, dirEdited, modId]);

  const targetOptions = useMemo<ThemedSelectOption[]>(() => {
    if (extensions.length === 0) {
      return [{ value: 'forge-1.20.1', label: 'Forge 1.20.1' }];
    }
    return extensions.map((ext) => ({
      value: ext.id,
      label: `${ext.name} (${ext.loader} ${ext.loaderVersion})`,
    }));
  }, [extensions]);

  if (!open) return null;

  const autoModId = slugifyModId(modName);
  const autoPackage = `com.example.${autoModId}`;
  const autoDir = defaultBaseDir ? joinPath(defaultBaseDir, autoModId) : '';

  const handleModNameChange = (value: string) => {
    setModName(value);
    const derived = slugifyModId(value);
    if (!modIdEdited) {
      setModId(derived);
      if (!dirEdited && defaultBaseDir) {
        setTargetDir(joinPath(defaultBaseDir, derived));
      }
    }
    if (!packageEdited) {
      setPackageName(`com.example.${derived}`);
    }
  };

  const handleModIdChange = (value: string) => {
    setModIdEdited(true);
    setModId(value);
    if (!packageEdited) {
      setPackageName(`com.example.${value || 'my_mod'}`);
    }
    if (!dirEdited && defaultBaseDir) {
      setTargetDir(joinPath(defaultBaseDir, value || 'my_mod'));
    }
  };

  const handleBrowse = async () => {
    try {
      const picked = await pickDirectory();
      if (picked) {
        setDirEdited(true);
        setTargetDir(joinPath(picked, modId || 'my_mod'));
      }
    } catch (err) {
      setError(String(err));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const isBeginner = activeTab === 'beginner';
      await onCreate({
        targetDir: isBeginner ? autoDir : targetDir,
        extensionId,
        modId: isBeginner ? autoModId : modId,
        modName,
        packageName: isBeginner ? autoPackage : packageName,
        modVersion: isBeginner ? '1.0.0' : modVersion,
        templateId,
        initGit: isBeginner ? false : initGit,
        openInCode: isBeginner ? false : openInCode,
      });
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => !cloneBusy && onClose()}>
      <div className="modal-card modal-card-wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{t.modalTitle}</h2>
          <button
            type="button"
            className="btn-ghost"
            disabled={cloneBusy}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="modal-tabs modal-tabs-3" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'beginner'}
            className={`modal-tab ${activeTab === 'beginner' ? 'active' : ''}`}
            disabled={cloneBusy}
            onClick={() => setActiveTab('beginner')}
          >
            {t.tabBeginner}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pro'}
            className={`modal-tab ${activeTab === 'pro' ? 'active' : ''}`}
            disabled={cloneBusy}
            onClick={() => setActiveTab('pro')}
          >
            {t.tabPro}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'github'}
            className={`modal-tab ${activeTab === 'github' ? 'active' : ''}`}
            disabled={cloneBusy}
            onClick={() => setActiveTab('github')}
          >
            {t.githubTabOpenRepo}
          </button>
        </div>

        {activeTab === 'github' ? (
          <div className="modal-body">
            <GitHubRepoPicker
              t={t}
              locale={locale}
              active={open && activeTab === 'github'}
              user={githubUser}
              onUserChange={onGitHubUserChange}
              onOpenAuth={onOpenGitHubAuth}
              onRepoOpened={(projectDir, repoName, alreadyExisted) => {
                onRepoOpened(projectDir, repoName, alreadyExisted);
                onClose();
              }}
              onBusyChange={setCloneBusy}
            />
          </div>
        ) : (
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="field">
              <label>{t.modNameLabel}</label>
              <input
                className="input"
                value={modName}
                onChange={(e) => handleModNameChange(e.target.value)}
                placeholder={t.modNamePlaceholder}
                required
              />
            </div>

            <div className="field">
              <label>{t.targetLabel}</label>
              <ThemedSelect
                options={targetOptions}
                value={extensionId}
                onChange={setExtensionId}
                ariaLabel={t.targetLabel}
              />
            </div>

            <div className="field">
              <label>{t.templateLabel}</label>
              <div className="template-grid" role="radiogroup" aria-label={t.templateLabel}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={templateId === 'blank'}
                  className={`template-card ${templateId === 'blank' ? 'selected' : ''}`}
                  onClick={() => setTemplateId('blank')}
                >
                  <div className="template-card-head">
                    <span className="template-card-title">{t.templateBlankTitle}</span>
                    {templateId === 'blank' && <span className="template-dot" />}
                  </div>
                  <div className="template-card-desc">{t.templateBlankDesc}</div>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={templateId === 'starter-item'}
                  className={`template-card ${templateId === 'starter-item' ? 'selected' : ''}`}
                  onClick={() => setTemplateId('starter-item')}
                >
                  <div className="template-card-head">
                    <span className="template-card-title">{t.templateStarterItemTitle}</span>
                    {templateId === 'starter-item' && <span className="template-dot" />}
                  </div>
                  <div className="template-card-desc">{t.templateStarterItemDesc}</div>
                </button>
              </div>
            </div>

            {activeTab === 'beginner' ? (
              <div className="beginner-auto-box">
                <div className="beginner-auto-label">{t.beginnerAutoSummary}</div>
                <div className="beginner-auto-meta">
                  <span>id: {autoModId}</span>
                  <span>pkg: {autoPackage}</span>
                  {autoDir && <span>dir: {autoDir}</span>}
                </div>
              </div>
            ) : (
              <>
                <div className="field-row-2">
                  <div className="field">
                    <label>{t.modIdLabel}</label>
                    <input
                      className="input"
                      value={modId}
                      onChange={(e) => handleModIdChange(e.target.value)}
                      placeholder={t.modIdPlaceholder}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>{t.versionLabel}</label>
                    <input
                      className="input"
                      value={modVersion}
                      onChange={(e) => setModVersion(e.target.value)}
                      placeholder={t.versionPlaceholder}
                      required
                    />
                  </div>
                </div>

                <div className="field">
                  <label>{t.packageLabel}</label>
                  <input
                    className="input"
                    value={packageName}
                    onChange={(e) => {
                      setPackageEdited(true);
                      setPackageName(e.target.value);
                    }}
                    placeholder={t.packagePlaceholder}
                    required
                  />
                </div>

                <div className="field">
                  <label>{t.dirLabel}</label>
                  <div className="input-row">
                    <input
                      className="input"
                      value={targetDir}
                      onChange={(e) => {
                        setDirEdited(true);
                        setTargetDir(e.target.value);
                      }}
                      placeholder={t.dirPlaceholder}
                      required
                    />
                    <button
                      type="button"
                      className="btn"
                      onClick={handleBrowse}
                    >
                      {t.browse}
                    </button>
                  </div>
                </div>

                <div className="checkbox-group">
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={initGit}
                      onChange={(e) => setInitGit(e.target.checked)}
                    />
                    <span>{t.initGitLabel}</span>
                  </label>
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={openInCode}
                      onChange={(e) => setOpenInCode(e.target.checked)}
                    />
                    <span>{t.openInCodeModeLabel}</span>
                  </label>
                </div>
              </>
            )}

            {error && <div className="form-error">{error}</div>}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              {t.cancel}
            </button>
            <button
              type="submit"
              className="btn btn-accent"
              disabled={submitting}
            >
              {submitting ? t.creating : t.create}
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
}
