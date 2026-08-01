import Link from "next/link";

import { ThemeToggle } from "#@/components/ThemeToggle/ThemeToggle";

import styles from "./AuthLayout.module.css";

/**
 * Pre-auth screen shell: wordmark + ThemeToggle top bar, centered
 * max-width-400px column — matches the prototype's Auth/Reset screens
 * (`BookePaid App.dc.html`), which are their own layout, not inside
 * `AppShell` (that's the post-auth app chrome).
 */
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.shell}>
      <div className={styles.topBar}>
        <Link href="/" className={styles.logo}>
          <span className={styles.logoBooke}>Booke</span>
          <span className={styles.logoPaid}>Paid</span>
        </Link>
        <ThemeToggle />
      </div>
      <div className={styles.center}>
        <div className={styles.column}>{children}</div>
      </div>
    </div>
  );
}

export default AuthLayout;
