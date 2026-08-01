'use client';

import { Button } from '#@/components/ui/Button/Button';

import styles from './ErrorCard.module.css';

export interface ErrorCardProps {
  message              : string;
  onRetry              : () => void;
  onChooseDifferentFile: () => void;
}

/** Matches the design prototype's `uploadIsError` `EmptyState` block. */
export function ErrorCard( {
  message,
  onRetry,
  onChooseDifferentFile,
}: ErrorCardProps ) {
  return (
    <div className={styles.card}>
      <span
        className={`bp-icon bp-icon--xl ${ styles.icon }`}
        aria-hidden="true"
      >
        warning
      </span>
      <h2 className={styles.title}>We couldn&apos;t read that file</h2>
      <p className={styles.message}>{message}</p>
      <div className={styles.actions}>
        <Button type="button" variant="ghost" size="lg" onClick={onChooseDifferentFile}>
          Choose a different file
        </Button>
        <Button type="button" size="lg" onClick={onRetry}>
          Try again
        </Button>
      </div>
    </div>
  );
}

export default ErrorCard;
