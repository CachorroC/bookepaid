'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Real client-polling-against-job-status hook — polls
 * `GET /api/onboarding/jobs/[jobId]` every ~1s, snapping to DONE/FAILED the
 * instant the real result lands, with a defensive client-side max-poll
 * timeout. This is the shape S6 (invoice upload) should follow for its own
 * job polling per the plan.
 */

export type PolledJobStatus = 'PENDING' | 'PROCESSING' | 'DONE' | 'FAILED';

export type JobPollingState =
  | 'IDLE'
  | 'PENDING'
  | 'PROCESSING'
  | 'DONE'
  | 'FAILED'
  | 'TIMED_OUT';

interface JobPollResponse<T> {
  status             : PolledJobStatus;
  estimatedDurationMs: number;
  startedAt          : string | null;
  finishedAt         : string | null;
  resultJson         : T | null;
  errorMessage       : string | null;
}

interface UseJobPollingResult<T> {
  state              : JobPollingState;
  result             : T | null;
  errorMessage       : string | null;
  estimatedDurationMs: number | null;
  startedAt          : string | null;
}

interface UseJobPollingOptions<T> {
  intervalMs?  : number;
  /** Defensive client-side ceiling against a stuck job (default ~2min). */
  timeoutMs?   : number;
  /**
   * Base path for the poll endpoint, e.g. `/api/onboarding/jobs` (default,
   * for backward compatibility with S5's onboarding flow) or
   * `/api/invoices/jobs` (S6). The hook fetches `${jobsBasePath}/${jobId}`.
   */
  jobsBasePath?: string;
  /**
   * Invoked once, from inside the poll loop's own async callback, the
   * instant a terminal state is observed. Callers should use these instead
   * of a separate `useEffect` watching the returned `state` — deriving
   * state from another hook's value and `setState`-ing it synchronously in
   * an effect body trips `react-hooks/set-state-in-effect`; firing from
   * here (already inside an async callback, same as this hook's own
   * internal `setSnapshot` calls) doesn't.
   */
  onDone?      : ( result: T ) => void;
  onFailed?    : ( message: string ) => void;
}

export function useJobPolling<T = unknown>(
  jobId: string | null,
  options: UseJobPollingOptions<T> = {},
): UseJobPollingResult<T> {
  const {
    intervalMs = 1000,
    timeoutMs = 120_000,
    jobsBasePath = '/api/onboarding/jobs',
    onDone,
    onFailed,
  } = options;

  // Keep the latest callbacks available to the polling effect without
  // making them effect dependencies (they're new closures every render).
  // Refs must be written in an effect, not during render.
  const callbacksRef = useRef( {
    onDone,
    onFailed 
  } );
  useEffect(
    () => {
      callbacksRef.current = {
        onDone,
        onFailed 
      };
    }, [
      onDone,
      onFailed
    ] 
  );

  const [
    snapshot,
    setSnapshot
  ] = useState<UseJobPollingResult<T>>( {
    state              : 'IDLE',
    result             : null,
    errorMessage       : null,
    estimatedDurationMs: null,
    startedAt          : null,
  } );

  useEffect(
    () => {
      if ( !jobId ) {
        return;
      }

      let cancelled = false;
      let intervalId: ReturnType<typeof setInterval> | null = null;
      let isFirstPoll = true;
      const pollStartedAtMs = Date.now();

      async function poll() {
      // Reset to PENDING on the first call for this jobId. Deliberately
      // done here (inside the async poll function) rather than as a bare
      // `setSnapshot(...)` at the top of the effect body — a synchronous
      // setState call directly in an effect body trips
      // `react-hooks/set-state-in-effect`.
        if ( isFirstPoll ) {
          isFirstPoll = false;
          setSnapshot( {
            state              : 'PENDING',
            result             : null,
            errorMessage       : null,
            estimatedDurationMs: null,
            startedAt          : null,
          } );
        }

        try {
          const response = await fetch(
            `${ jobsBasePath }/${ jobId }`, {
              cache: 'no-store',
            } 
          );

          if ( !response.ok ) {
            throw new Error( 'Couldn\'t check the job\'s progress.' );
          }

          const data = ( await response.json() ) as JobPollResponse<T>;

          if ( cancelled ) {
            return;
          }

          if ( data.status === 'DONE' ) {
            setSnapshot( {
              state              : 'DONE',
              result             : data.resultJson,
              errorMessage       : null,
              estimatedDurationMs: data.estimatedDurationMs,
              startedAt          : data.startedAt,
            } );

            if ( data.resultJson !== null ) {
              callbacksRef.current.onDone?.( data.resultJson );
            }

            if ( intervalId ) {
              clearInterval( intervalId );
            }

            return;
          }

          if ( data.status === 'FAILED' ) {
            const message
              = data.errorMessage ?? 'Something went wrong. Please try again.';
            setSnapshot( {
              state              : 'FAILED',
              result             : null,
              errorMessage       : message,
              estimatedDurationMs: data.estimatedDurationMs,
              startedAt          : data.startedAt,
            } );
            callbacksRef.current.onFailed?.( message );

            if ( intervalId ) {
              clearInterval( intervalId );
            }

            return;
          }

          if ( Date.now() - pollStartedAtMs > timeoutMs ) {
            const message
              = 'This is taking longer than expected. Please try again.';
            setSnapshot( ( prev ) => {
              return {
                ...prev,
                state       : 'TIMED_OUT',
                errorMessage: message,
              };
            } );
            callbacksRef.current.onFailed?.( message );

            if ( intervalId ) {
              clearInterval( intervalId );
            }

            return;
          }

          setSnapshot( ( prev ) => {
            return {
              ...prev,
              state              : data.status,
              estimatedDurationMs: data.estimatedDurationMs,
              startedAt          : data.startedAt,
            };
          } );
        } catch ( error ) {
          if ( cancelled ) {
            return;
          }

          const message
            = error instanceof Error
              ? error.message
              : 'Something went wrong. Please try again.';
          setSnapshot( ( prev ) => {
            return {
              ...prev,
              state       : 'FAILED',
              errorMessage: message,
            };
          } );
          callbacksRef.current.onFailed?.( message );

          if ( intervalId ) {
            clearInterval( intervalId );
          }
        }
      }

      void poll();
      intervalId = setInterval(
        () => {
          void poll();
        }, intervalMs 
      );

      return () => {
        cancelled = true;

        if ( intervalId ) {
          clearInterval( intervalId );
        }
      };
    }, [
      jobId,
      intervalMs,
      timeoutMs,
      jobsBasePath
    ] 
  );

  return snapshot;
}
