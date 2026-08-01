import type { ReactNode } from "react";

import styles from "./Alert.module.css";

export type AlertTone = "positive" | "info" | "negative" | "warning";

const TONE_ICON: Record<AlertTone, string> = {
  positive: "check_circle",
  info: "info",
  negative: "error",
  warning: "warning",
};

export interface AlertProps {
  tone: AlertTone;
  title: string;
  children: ReactNode;
}

/** Inline banner matching the design system's `Alert` component contract. */
export function Alert({ tone, title, children }: AlertProps) {
  return (
    <div className={`${styles.alert} ${styles[tone]}`} role="status">
      <span className={`bp-icon ${styles.icon}`} aria-hidden="true">
        {TONE_ICON[tone]}
      </span>
      <div className={styles.body}>
        <p className={styles.title}>{title}</p>
        <p className={styles.message}>{children}</p>
      </div>
    </div>
  );
}

export default Alert;
