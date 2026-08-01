import Link from "next/link";

import { ThemeToggle } from "#@/components/ThemeToggle/ThemeToggle";

import styles from "./OnboardingLayout.module.css";

/**
 * Minimal top-bar-only shell for the onboarding flow — like `AuthLayout`,
 * onboarding happens after signup but before the user has any data, so per
 * the design prototype it isn't wrapped in `AppShell`'s sidebar/bottomnav
 * chrome. Unlike `AuthLayout` (centered 400px auth-card column), this
 * shell's content column is wider to fit the plate-review list.
 */
export function OnboardingLayout({ children }: { children: React.ReactNode }) {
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

export default OnboardingLayout;
