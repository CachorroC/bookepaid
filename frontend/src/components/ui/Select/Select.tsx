import type { SelectHTMLAttributes } from "react";

import styles from "./Select.module.css";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> {
  options: SelectOption[];
}

/** Native select styled to match the design system's `.bp-select`. */
export function Select({ options, className, ...rest }: SelectProps) {
  return (
    <div className={styles.wrap}>
      <select
        className={[styles.select, className ?? ""].filter(Boolean).join(" ")}
        {...rest}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <span className={`bp-icon ${styles.chevron}`} aria-hidden="true">
        expand_more
      </span>
    </div>
  );
}

export default Select;
