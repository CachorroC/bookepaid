'use client';

import type { ReactNode } from 'react';

import styles from './Modal.module.css';

export interface ModalProps {
  open     : boolean;
  title    : string;
  subtitle?: string;
  onClose  : () => void;
  footer?  : ReactNode;
  children : ReactNode;
}

/** Centered overlay dialog matching the design system's `Modal` component. */
export function Modal( {
  open, title, subtitle, onClose, footer, children 
}: ModalProps ) {
  if ( !open ) {
    return null;
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={( event ) => {
          return event.stopPropagation();
        }}
      >
        <div className={styles.header}>
          <div className={styles.headerText}>
            <h2 className={styles.title}>{title}</h2>
            {subtitle
              ? <p className={styles.subtitle}>{subtitle}</p>
              : null}
          </div>
          <button
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            aria-label="Close"
          >
            <span className="bp-icon" aria-hidden="true">
              close
            </span>
          </button>
        </div>
        <div className={styles.body}>{children}</div>
        {footer
          ? <div className={styles.footer}>{footer}</div>
          : null}
      </div>
    </div>
  );
}

export default Modal;
