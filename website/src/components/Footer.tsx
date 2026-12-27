import {
  ISSUES_URL,
  LICENSE_URL,
  NOIR_EDITOR_URL,
  RELEASES_URL,
  REPO_URL,
  type WebsiteCopy,
} from '../i18n';

interface FooterProps {
  t: WebsiteCopy;
}

export function Footer({ t }: FooterProps) {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <span className="footer-brand-name">NoirCraft</span>
          <span className="footer-sep" aria-hidden="true">
            ·
          </span>
          <a
            href={NOIR_EDITOR_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.footerFamily}
          </a>
          <span className="footer-sep" aria-hidden="true">
            ·
          </span>
          <a href={LICENSE_URL} target="_blank" rel="noopener noreferrer">
            {t.footerLicense}
          </a>
        </div>

        <div className="footer-links">
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
          <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer">
            {t.footerReleases}
          </a>
          <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
            {t.footerIssues}
          </a>
        </div>
      </div>
    </footer>
  );
}
