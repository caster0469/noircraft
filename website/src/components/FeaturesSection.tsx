import type { WebsiteCopy } from '../i18n';
import {
  CodeIcon,
  CrosshairIcon,
  CubeIcon,
  GitBranchIcon,
  LayoutIcon,
  TerminalIcon,
} from './Icons';

interface FeaturesSectionProps {
  t: WebsiteCopy;
}

const FEATURE_ICONS = [
  CodeIcon,
  LayoutIcon,
  CubeIcon,
  CrosshairIcon,
  GitBranchIcon,
  TerminalIcon,
];

export function FeaturesSection({ t }: FeaturesSectionProps) {
  return (
    <section id="features" className="section">
      <div className="container">
        <div className="section-head">
          <h2 className="section-title">{t.featuresHeading}</h2>
          <p className="section-desc">{t.featuresSubheading}</p>
        </div>

        <div className="features-grid">
          {t.features.map((feature, index) => {
            const Icon = FEATURE_ICONS[index] ?? CodeIcon;
            return (
              <article key={feature.title} className="card feature-card">
                <div className="feature-card-top">
                  <div className="card-icon">
                    <Icon size={17} />
                  </div>
                  <span className="feature-index">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
