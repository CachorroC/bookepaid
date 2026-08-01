import type { InputHTMLAttributes } from "react";

import styles from "./Input.module.css";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Material Symbols Rounded glyph name rendered as a leading affix icon. */
  icon?: string;
}

/** Text input matching the design system's `.bp-input` (with optional leading icon). */
export function Input({ icon, className, ...rest }: InputProps) {
  return (
    <div className={styles.wrap}>
      {icon ? (
        <span className={`bp-icon ${styles.icon}`} aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <input
        className={[styles.input, icon ? styles.hasIcon : "", className ?? ""]
          .filter(Boolean)
          .join(" ")}
        {...rest}
      />
    </div>
  );
}

export default Input;
