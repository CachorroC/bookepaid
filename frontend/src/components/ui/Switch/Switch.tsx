import type { InputHTMLAttributes } from 'react';

import styles from './Switch.module.css';

export type SwitchProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

/** Pill toggle matching the design system's `Switch` component. */
export function Switch( {
  className, ...rest
}: SwitchProps ) {
  return (
    <label className={[
      styles.wrap,
      className ?? ''
    ].filter( Boolean )
      .join( ' ' )}
    >
      <input type="checkbox" className={styles.input} {...rest} />
      <span className={styles.track} aria-hidden="true">
        <span className={styles.thumb} />
      </span>
    </label>
  );
}

export default Switch;
