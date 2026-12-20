import type { Translations } from '../i18n';
import type { ExtensionInfo, ProjectMeta } from '../types';

interface GuiDashboardProps {
  t: Translations;
  projectDir: string;
  projectMeta: ProjectMeta | null;
  activeExtension: ExtensionInfo | null;
  isRunning: boolean;
  onRunClient: () => void;
  onStopClient: () => void;
  onSwitchToCode: () => void;
}

export function GuiDashboard({
  t,
  projectDir,
  projectMeta,
  activeExtension,
  isRunning,
  onRunClient,
  onStopClient,
  onSwitchToCode,
}: GuiDashboardProps) {
  const targetLabel = activeExtension
    ? `${activeExtension.name} (${activeExtension.loader} ${activeExtension.loaderVersion})`
    : 'Forge 1.20.1';

  const templateLabel =
    projectMeta?.templateId === 'starter-item'
      ? t.templateStarterItemTitle
      : t.templateBlankTitle;

  const entryCards = [
    {
      key: 'items',
      title: t.guiItemsTitle,
      desc: t.guiItemsDesc,
    },
    {
      key: 'blocks',
      title: t.guiBlocksTitle,
      desc: t.guiBlocksDesc,
    },
    {
      key: 'recipes',
      title: t.guiRecipesTitle,
      desc: t.guiRecipesDesc,
    },
  ];

  return (
    <main className="editor-area">
      <div className="gui-panel">
        <div className="gui-card">
          <div className="gui-dashboard-header">
            <div>
              <h3>{t.guiDashboardTitle}</h3>
              <p className="gui-dashboard-desc">{t.guiDashboardDesc}</p>
            </div>
            <div className="gui-dashboard-actions">
              {isRunning && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={onStopClient}
                >
                  {t.stopRun}
                </button>
              )}
              <button
                type="button"
                className="btn btn-accent"
                disabled={isRunning}
                onClick={onRunClient}
              >
                {isRunning ? t.running : t.guiTestRunClient}
              </button>
              <button
                type="button"
                className="btn"
                onClick={onSwitchToCode}
              >
                {t.openInCode}
              </button>
            </div>
          </div>

          <div className="gui-meta-grid">
            {projectMeta && (
              <>
                <div className="gui-meta-item">
                  <div className="gui-meta-label">{t.guiModNameLabel}</div>
                  <div className="gui-meta-value">{projectMeta.modName}</div>
                </div>
                <div className="gui-meta-item">
                  <div className="gui-meta-label">{t.guiModIdLabel}</div>
                  <div className="gui-meta-value">{projectMeta.modId}</div>
                </div>
                <div className="gui-meta-item">
                  <div className="gui-meta-label">{t.guiVersionLabel}</div>
                  <div className="gui-meta-value">{projectMeta.modVersion}</div>
                </div>
                <div className="gui-meta-item">
                  <div className="gui-meta-label">{t.guiTemplateLabel}</div>
                  <div className="gui-meta-value">{templateLabel}</div>
                </div>
              </>
            )}
            <div className="gui-meta-item">
              <div className="gui-meta-label">{t.guiTargetLabel}</div>
              <div className="gui-meta-value">{targetLabel}</div>
            </div>
            <div className="gui-meta-item gui-meta-item-wide">
              <div className="gui-meta-label">{t.guiModDirLabel}</div>
              <div className="gui-meta-value" title={projectDir}>
                {projectDir}
              </div>
            </div>
          </div>
        </div>

        <div className="gui-card">
          <h3>{t.guiEntriesTitle}</h3>
          <div className="gui-entry-grid">
            {entryCards.map((card) => (
              <div key={card.key} className="gui-entry-card" aria-disabled="true">
                <div className="gui-entry-head">
                  <span className="gui-entry-title">{card.title}</span>
                  <span className="milestone-badge">{t.guiEntryMilestoneBadge}</span>
                </div>
                <p className="gui-entry-desc">{card.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
