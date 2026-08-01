import Link from 'next/link';

import styles from './page.module.css';

const COST_CENTERS = [
  {
    label  : 'COGS',
    display: '$11,431' 
  },
  {
    label  : 'Packaging',
    display: '$2,914' 
  },
  {
    label  : 'Labour',
    display: '$2,010' 
  },
  {
    label  : 'Overhead',
    display: '$1,313' 
  },
  {
    label  : 'Other',
    display: '$764' 
  },
] as const;

const FEATURES = [
  {
    icon : 'summarize',
    title: 'Executive summary',
    description:
      'Total spend, invoice count and line items audited — the three numbers you need before a supplier call.',
  },
  {
    icon : 'donut_small',
    title: 'Cost center allocation',
    description:
      'Every line item lands in COGS, Packaging, Labour, Overhead or Other — from your invoices, not an estimate.',
  },
  {
    icon : 'restaurant_menu',
    title: 'Plate costing',
    description:
      'Live cost and gross margin per dish, recalculated every time an invoice lands.',
  },
] as const;

/**
 * Implements `LandingPage.dc.html` from the Claude Design prototype (S10).
 * A fully static, public marketing page — no auth, no client interactivity
 * beyond plain links, so this stays a Server Component. The hero's
 * "browser mockup" stat cards / donut chart use the prototype's own fixed
 * illustrative numbers (not live data — it's a static screenshot-style
 * mockup, matching the prototype's own `costCenters` demo defaults) via a
 * pure-CSS conic-gradient donut rather than pulling `recharts` into a
 * static page for one decorative visual.
 */
export default function LandingPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.logo}>
          Booke<span className={styles.logoAccent}>Paid</span>
        </span>
        <nav className={styles.nav} aria-label="Primary">
          <a href="#features">Product</a>
          <a href="#pricing">Pricing</a>
          <a href="#who">Who it&apos;s for</a>
          <a href="#about">About</a>
        </nav>
        <div className={styles.headerActions}>
          <Link href="/login" className={styles.ghostButton}>
            Sign in
          </Link>
          <Link href="/login?mode=signup" className={styles.primaryButton}>
            Start free
          </Link>
        </div>
      </header>

      <section className={styles.hero}>
        <div className={styles.heroCopy}>
          <span className={styles.badge}>
            <span className="bp-icon bp-icon--sm" aria-hidden="true">
              bolt
            </span>
            Built for independent food businesses
          </span>
          <h1 className={styles.heroTitle}>
            Know what every plate actually costs.
          </h1>
          <p className={styles.heroSubtitle}>
            Upload a supplier invoice. BookePaid reads every line item,
            files it against the right cost center, and tells you what it
            did to your margins.
          </p>
          <div className={styles.heroActions}>
            <Link href="/login?mode=signup" className={styles.primaryButtonLg}>
              <span className="bp-icon" aria-hidden="true">
                upload
              </span>
              Upload your first invoice
            </Link>
            <a href="#features" className={styles.secondaryButtonLg}>
              <span className="bp-icon" aria-hidden="true">
                play_circle
              </span>
              Watch a 90-second tour
            </a>
          </div>
          <p className={styles.heroFinePrint}>
            No card. No setup call. Your first dashboard in about a minute.
          </p>
        </div>

        <div className={styles.mockup}>
          <div className={styles.mockupChrome}>
            <span className={styles.mockupDot} />
            <span className={styles.mockupDot} />
            <span className={styles.mockupDot} />
            <span className={styles.mockupUrl}>
              app.bookepaid.com/dashboard
            </span>
          </div>
          <div className={styles.mockupBody}>
            <div className={styles.mockupStats}>
              <div className={styles.mockupStat}>
                <span className={styles.mockupStatLabel}>Total spend</span>
                <span className={styles.mockupStatValue}>$18,432</span>
              </div>
              <div className={styles.mockupStat}>
                <span className={styles.mockupStatLabel}>Invoices</span>
                <span className={styles.mockupStatValue}>34</span>
              </div>
              <div className={styles.mockupStat}>
                <span className={styles.mockupStatLabel}>Line items</span>
                <span className={styles.mockupStatValue}>612</span>
              </div>
            </div>
            <div className={styles.mockupCard}>
              <span className={styles.mockupCardTitle}>Spend distribution</span>
              <div className={styles.mockupDonutRow}>
                <div className={styles.mockupDonut}>
                  <div className={styles.mockupDonutCenter}>
                    <span className={styles.mockupDonutValue}>62%</span>
                    <span className={styles.mockupDonutLabel}>COGS</span>
                  </div>
                </div>
                <ul className={styles.mockupLegend}>
                  {COST_CENTERS.map( ( entry ) => {
                    return (
                      <li key={entry.label} className={styles.mockupLegendRow}>
                        <span className={styles.mockupLegendSwatch} aria-hidden="true" />
                        <span className={styles.mockupLegendLabel}>
                          {entry.label}
                        </span>
                        <span className={styles.mockupLegendValue}>
                          {entry.display}
                        </span>
                      </li>
                    );
                  } )}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className={styles.features}>
        <div className={styles.featuresInner}>
          <div className={styles.featuresHeader}>
            <p className={styles.eyebrow}>What you get</p>
            <h2 className={styles.featuresTitle}>
              Six views of the same question: where is the money going?
            </h2>
          </div>
          <div className={styles.featuresGrid}>
            {FEATURES.map( ( feature ) => {
              return (
                <div key={feature.title} className={styles.featureCard}>
                  <span
                    className={`bp-icon bp-icon--lg ${ styles.featureIcon }`}
                    aria-hidden="true"
                  >
                    {feature.icon}
                  </span>
                  <h3 className={styles.featureTitle}>{feature.title}</h3>
                  <p className={styles.featureDescription}>
                    {feature.description}
                  </p>
                </div>
              );
            } )}
          </div>
        </div>
      </section>

      <section className={styles.cta}>
        <h2 className={styles.ctaTitle}>
          Start with one invoice. Keep going if the number surprises you.
        </h2>
        <Link href="/login?mode=signup" className={styles.primaryButtonLg}>
          Start free
        </Link>
      </section>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span className={styles.footerLogo}>
            Booke<span className={styles.footerLogoAccent}>Paid</span>
          </span>
          <span>
            © 2026 BookePaid — the financial intelligence layer for
            independent food businesses.
          </span>
        </div>
      </footer>
    </div>
  );
}
