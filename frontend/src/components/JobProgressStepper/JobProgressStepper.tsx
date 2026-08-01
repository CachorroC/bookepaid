'use client';

import { useEffect, useState } from 'react';

import styles from './JobProgressStepper.module.css';

const DEFAULT_LABELS = [
  'Reading document',
  'Extracting line items',
  'Categorizing',
  'Finalizing',
];

export interface JobProgressStepperProps {
  /** Server's duration heuristic for this job — purely a client-timed simulation. */
  estimatedDurationMs: number | null;
  /** ISO timestamp the job entered PROCESSING, if known yet. */
  startedAt          : string | null;
  /** Defaults to the 4 invoice-flow labels; pass an override for other jobs. */
  labels?            : string[];
  heading?           : string;
  hint?              : string;
}

/**
 * The "stepped AI as loadable" component (§B.4 of the implementation plan):
 * a 4-label banded progress simulation, driven purely by
 * `(now - startedAt) / estimatedDurationMs` mapped across even bands, with
 * no real server-side sub-stage signal (a single Gemini call has none).
 * Caps at 96% and relies on the caller unmounting this component the
 * instant the real job result (`DONE`/`FAILED`) lands, matching
 * `LoadingStep`'s cap-below-100% convention from S5.
 */
export function JobProgressStepper( {
  estimatedDurationMs,
  startedAt,
  labels = DEFAULT_LABELS,
  heading = 'Reading your invoice…',
  hint = 'Gemini is extracting line items and classifying each one. This usually takes a few seconds.',
}: JobProgressStepperProps ) {
  const [
    fraction,
    setFraction
  ] = useState( 0.02 );

  useEffect(
    () => {
      const duration = estimatedDurationMs ?? 8000;
      const startedAtMs = startedAt
        ? new Date( startedAt )
            .getTime()
        : Date.now();
      const intervalId = setInterval(
        () => {
          const elapsed = Date.now() - startedAtMs;
          const next = Math.min(
            0.96, elapsed / duration 
          );
          setFraction( ( prev ) => {
            return Math.max(
              prev, next 
            );
          } );
        }, 200 
      );

      return () => {
        return clearInterval( intervalId );
      };
    }, [
      estimatedDurationMs,
      startedAt
    ] 
  );

  const bandIndex = Math.min(
    labels.length - 1,
    Math.floor( fraction * labels.length ),
  );
  const percent = Math.round( fraction * 100 );

  return (
    <div className={styles.card}>
      <div className={styles.iconWrap}>
        <span
          className={`bp-icon bp-icon--xl ${ styles.icon }`}
          aria-hidden="true"
        >
          receipt_long
        </span>
      </div>
      <h2 className={styles.heading}>{heading}</h2>
      <p className={styles.hint}>{hint}</p>

      <ol className={styles.steps}>
        {labels.map( (
          label, index 
        ) => {
          const state
            = index < bandIndex
              ? 'done'
              : index === bandIndex
                ? 'active'
                : 'pending';

          return (
            <li key={label} className={`${ styles.step } ${ styles[ state ] }`}>
              <span className={styles.stepMarker} aria-hidden="true">
                {state === 'done'
                  ? (
                      <span className="bp-icon" aria-hidden="true">
                        check
                      </span>
                    )
                  : (
                      <span className={styles.stepDot} />
                    )}
              </span>
              <span className={styles.stepLabel}>{label}</span>
            </li>
          );
        } )}
      </ol>

      <div
        className={styles.track}
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={styles.fill} style={{
          width: `${ percent }%` 
        }}
        />
      </div>
    </div>
  );
}

export default JobProgressStepper;
