"use client";

import { useEffect, useState } from "react";

import styles from "./LoadingStep.module.css";

/**
 * Loading state for the async job (menu upload OR generate-from-type):
 * icon + message + a client-timed indeterminate-feeling progress bar,
 * driven by the job's `estimatedDurationMs` and snapping to complete the
 * instant the poll reports DONE (handled by the parent unmounting this
 * component). This is a lighter-weight version of the "4-label stepper"
 * design — S6 (invoice upload) owns building that fuller stepper; this
 * stage only needs to prove the real polling-against-job-status mechanism.
 */
export function LoadingStep({
  estimatedDurationMs,
}: {
  estimatedDurationMs: number | null;
}) {
  const [percent, setPercent] = useState(4);

  useEffect(() => {
    const duration = estimatedDurationMs ?? 6000;
    const startedAt = Date.now();
    const intervalId = setInterval(() => {
      const elapsed = Date.now() - startedAt;
      // Cap the simulated fill at 92% — the last stretch waits for the
      // real DONE/FAILED result rather than pretending to finish early.
      const next = Math.min(92, Math.round((elapsed / duration) * 100));
      setPercent((prev) => Math.max(prev, next));
    }, 200);
    return () => clearInterval(intervalId);
  }, [estimatedDurationMs]);

  return (
    <div className={styles.card}>
      <div className={styles.iconWrap}>
        <span
          className={`bp-icon bp-icon--xl ${styles.icon}`}
          aria-hidden="true"
        >
          auto_awesome
        </span>
      </div>
      <p className={styles.message}>Proposing a starter menu…</p>
      <p className={styles.hint}>
        Gemini is reading through the details and drafting dishes with
        realistic ingredients. This usually takes a few seconds.
      </p>
      <div
        className={styles.track}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={styles.fill} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

export default LoadingStep;
