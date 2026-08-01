import Link from "next/link";
import styles from "./AppShell.module.css";

/**
 * Base app chrome: sticky TopBar (all breakpoints), SideNav (>=1024px),
 * BottomNav with a raised center upload action (<1024px). Structural +
 * styling pass only — nav items are a minimal stub; real destinations,
 * auth-awareness and the theme toggle are wired in as each screen is built
 * (S4+). Every value in AppShell.module.css comes from the design-system
 * tokens declared in `app/globals.css` — no hardcoded colors/spacing/radii.
 */
export interface AppShellNavItem {
  href: string;
  label: string;
  /** Material Symbols Rounded glyph name, rendered via the `.bp-icon` class. */
  icon: string;
}

const DEFAULT_NAV_ITEMS: AppShellNavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "insights" },
  { href: "/invoices", label: "Invoices", icon: "receipt_long" },
  { href: "/plates", label: "Plates", icon: "restaurant_menu" },
  { href: "/settings", label: "Settings", icon: "settings" },
];

export interface AppShellProps {
  children: React.ReactNode;
  navItems?: AppShellNavItem[];
  /** Href of the currently active destination, for nav highlighting. */
  activeHref?: string;
}

export function AppShell({
  children,
  navItems = DEFAULT_NAV_ITEMS,
  activeHref,
}: AppShellProps) {
  const sideItems = navItems;
  const bottomLeft = navItems.slice(0, 2);
  const bottomRight = navItems.slice(2);

  return (
    <div className={`bp-app ${styles.shell}`}>
      <header className={styles.topBar}>
        <div className={styles.topBarInner}>
          <Link href="/dashboard" className={styles.logo}>
            <span className={styles.logoBooke}>Booke</span>
            <span className={styles.logoPaid}>Paid</span>
          </Link>
          {/* ThemeToggle / notifications / avatar wired in during S4+ */}
          <div className={styles.topBarActions} />
        </div>
      </header>

      <div className={`bp-app__body ${styles.body}`}>
        <nav className={styles.sideNav} aria-label="Primary">
          <ul className={styles.sideNavList}>
            {sideItems.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`${styles.sideNavItem} ${
                    activeHref === item.href ? styles.sideNavItemActive : ""
                  }`}
                >
                  <span className={`bp-icon ${styles.navIcon}`} aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <main className={`bp-main ${styles.main}`}>{children}</main>
      </div>

      <nav className={styles.bottomNav} aria-label="Primary">
        <ul className={styles.bottomNavList}>
          {bottomLeft.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`${styles.bottomNavItem} ${
                  activeHref === item.href ? styles.bottomNavItemActive : ""
                }`}
              >
                <span className={`bp-icon ${styles.navIcon}`} aria-hidden="true">
                  {item.icon}
                </span>
                <span className={styles.bottomNavLabel}>{item.label}</span>
              </Link>
            </li>
          ))}

          <li className={styles.uploadSlot}>
            <Link
              href="/invoices/upload"
              className={styles.uploadFab}
              aria-label="Upload invoice"
            >
              <span className="bp-icon bp-icon--lg" aria-hidden="true">
                upload
              </span>
            </Link>
          </li>

          {bottomRight.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                className={`${styles.bottomNavItem} ${
                  activeHref === item.href ? styles.bottomNavItemActive : ""
                }`}
              >
                <span className={`bp-icon ${styles.navIcon}`} aria-hidden="true">
                  {item.icon}
                </span>
                <span className={styles.bottomNavLabel}>{item.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export default AppShell;
