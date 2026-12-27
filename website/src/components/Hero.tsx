import { REPO_URL, type WebsiteCopy } from '../i18n';
import type { ReleaseInfo } from '../types';
import {
  BrandMarkIcon,
  DownloadIcon,
  ExternalLinkIcon,
  PlayIcon,
  WireframeCube,
} from './Icons';

interface HeroProps {
  t: WebsiteCopy;
  release: ReleaseInfo;
}

export function Hero({ t, release }: HeroProps) {
  const releaseMessage = !release.loaded
    ? t.releaseChecking
    : release.hasRelease && release.version
      ? t.releaseLatest(release.version)
      : t.releaseFallback;

  return (
    <section id="top" className="hero">
      <div className="container hero-inner">
        <div className="hero-copy">
          <div className="hero-meta-line">
            <span className="meta-tag">{t.heroBadgeStack}</span>
            <span className="meta-tag">{t.heroBadgeNoAi}</span>
          </div>

          <h1 className="hero-title">NoirCraft</h1>
          <p className="hero-tagline">{t.heroTagline}</p>
          <p className="hero-subtitle">{t.heroSubtitle}</p>

          <div className="hero-actions">
            <div className="os-downloads-row">
              <a
                id="download-windows-btn"
                className="btn btn-primary"
                href={release.windows.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <DownloadIcon size={15} />
                <span>{t.downloadWindows}</span>
                {release.windows.size && (
                  <span className="btn-size-hint">{release.windows.size}</span>
                )}
              </a>

              <a
                id="download-macos-btn"
                className="btn btn-secondary"
                href={release.macos.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <DownloadIcon size={15} />
                <span>{t.downloadMacos}</span>
                {release.macos.size && (
                  <span className="btn-size-hint">{release.macos.size}</span>
                )}
              </a>

              <a
                id="download-linux-btn"
                className="btn btn-secondary"
                href={release.linux.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <DownloadIcon size={15} />
                <span>{t.downloadLinux}</span>
                {release.linux.size && (
                  <span className="btn-size-hint">{release.linux.size}</span>
                )}
              </a>
            </div>

            <a
              id="github-repo-btn"
              className="btn btn-ghost"
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{t.githubRepoBtn}</span>
              <ExternalLinkIcon size={14} />
            </a>
          </div>

          <p className="hero-release-note">{releaseMessage}</p>
        </div>

        {/* Crisp monochrome architectural workbench wireframe */}
        <div
          className="workbench-frame"
          aria-label="NoirCraft hybrid GUI and Code workspace layout"
        >
          <div className="wb-topbar">
            <span className="wb-title">
              <BrandMarkIcon size={12} />
              <span>NoirCraft</span>
            </span>
            <div className="wb-mode-switch" aria-hidden="true">
              <span className="wb-mode-item active">GUI</span>
              <span className="wb-mode-item">Code</span>
            </div>
            <span className="wb-run-chip">
              <PlayIcon size={10} />
              <span>Run Client</span>
            </span>
          </div>

          <div className="wb-body">
            <div className="wb-pane">
              <div className="wb-pane-title">{t.wbElements}</div>
              <ul className="wb-tree-list">
                <li className="wb-tree-item active">
                  <span>noir_carbine</span>
                  <span className="wb-tree-kind">OBJ</span>
                </li>
                <li className="wb-tree-item">
                  <span>carbon_plate</span>
                  <span className="wb-tree-kind">Item</span>
                </li>
                <li className="wb-tree-item">
                  <span>bench_frame</span>
                  <span className="wb-tree-kind">Block</span>
                </li>
                <li className="wb-tree-item">
                  <span>alloy_screen</span>
                  <span className="wb-tree-kind">UI</span>
                </li>
              </ul>
            </div>

            <div className="wb-pane wb-viewport">
              <div className="wb-pane-title">{t.wbPreviewTitle}</div>
              <div className="wb-canvas-area">
                <WireframeCube size={82} />
              </div>
              <div className="wb-pose-bar">
                <span className="wb-pose-pill">Free</span>
                <span className="wb-pose-pill active">1st</span>
                <span className="wb-pose-pill">3rd</span>
                <span className="wb-pose-pill">GUI</span>
                <span className="wb-pose-pill">Ground</span>
                <span className="wb-pose-pill active">CROSSBOW_HOLD</span>
              </div>
            </div>

            <div className="wb-pane">
              <div className="wb-pane-title">{t.wbCodeTitle}</div>
              <pre className="wb-code-pre">
                <code>
                  {`{
  `}
                  <span className="wb-code-key">"loader"</span>
                  {`: "forge:obj",
  `}
                  <span className="wb-code-key">"model"</span>
                  {`: "noir:models/item/carbine.obj",
  `}
                  <span className="wb-code-key">"flip_v"</span>
                  {`: true,
  `}
                  <span className="wb-code-key">"armPose"</span>
                  {`: "CROSSBOW_HOLD"
}`}
                </code>
              </pre>
            </div>
          </div>

          <div className="wb-statusbar">
            <span>{t.wbStatusReady}</span>
            <span>gradlew runClient</span>
          </div>
        </div>
      </div>
    </section>
  );
}
