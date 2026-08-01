import type { ButtonHTMLAttributes, ReactNode } from "react";

import styles from "./Button.module.css";

export type ButtonVariant = "primary" | "ghost" | "segment";
export type ButtonSize = "sm" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Full-width button. */
  block?: boolean;
  /** For `variant="segment"`: whether this segment is the active one. */
  active?: boolean;
  loading?: boolean;
  children: ReactNode;
}

/**
 * Minimal shared button primitive covering the design system's `.bp-btn`
 * conventions used across the auth screens: a large primary submit button,
 * a small segmented pill pair (sign in / create account), and plain text
 * links use native `<a>` instead of this component.
 */
export function Button({
  variant = "primary",
  size = "lg",
  block = false,
  active = false,
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const classes = [
    styles.btn,
    styles[variant],
    styles[size],
    block ? styles.block : "",
    variant === "segment" && active ? styles.active : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className={styles.spinner} aria-hidden="true" /> : null}
      <span className={loading ? styles.labelLoading : undefined}>
        {children}
      </span>
    </button>
  );
}

export default Button;
