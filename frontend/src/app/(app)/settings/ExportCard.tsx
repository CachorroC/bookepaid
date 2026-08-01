'use client';

import { useEffect, useState } from 'react';

import { Alert } from '#@/components/ui/Alert/Alert';
import { FormField } from '#@/components/ui/FormField/FormField';
import { Input } from '#@/components/ui/Input/Input';
import type { ExportSummary } from '#@/lib/export/build-export-rows';

import styles from './ExportCard.module.css';

function formatMoney( value: number ): string {
  return new Intl.NumberFormat(
    'en-AU', {
      style   : 'currency',
      currency: 'AUD',
    } 
  )
    .format( value );
}

/**
 * CSV/PDF export — ports `app.py:266-302`'s date-range + GST-summary
 * export section. Owner-only, matching the Python page's role gate.
 * Downloads use plain `<a href>`s (same-origin GET, session cookie sent
 * automatically) rather than a fetch-and-blob dance — simpler, and the
 * browser handles the `Content-Disposition` filename for free.
 */
export function ExportCard() {
  const [
    from,
    setFrom
  ] = useState( '' );
  const [
    to,
    setTo
  ] = useState( '' );
  const [
    summary,
    setSummary
  ] = useState<ExportSummary | null>( null );
  const [
    loadError,
    setLoadError
  ] = useState<string | null>( null );

  useEffect(
    () => {
      let cancelled = false;
      const params = new URLSearchParams();

      if ( from ) {
        params.set(
          'from', from 
        );
      }

      if ( to ) {
        params.set(
          'to', to 
        );
      }

      fetch(
        `/api/dashboard/export/summary?${ params.toString() }`, {
          cache: 'no-store',
        } 
      )
        .then( ( response ) => {
          if ( !response.ok ) {
            throw new Error( 'Couldn\'t load export totals.' );
          }

          return response.json();
        } )
        .then( ( data: { summary: ExportSummary } ) => {
          if ( !cancelled ) {
            setSummary( data.summary );
          }
        } )
        .catch( () => {
          if ( !cancelled ) {
            setLoadError( 'Couldn\'t load export totals.' );
          }
        } );

      return () => {
        cancelled = true;
      };
    }, [
      from,
      to
    ] 
  );

  const queryString = ( () => {
    const params = new URLSearchParams();

    if ( from ) {
      params.set(
        'from', from 
      );
    }

    if ( to ) {
      params.set(
        'to', to 
      );
    }

    return params.toString();
  } )();

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h2 className={styles.title}>Export</h2>
        <span className={styles.subtitle}>GST-ready CSV or PDF report</span>
      </div>

      <div className={styles.dateRow}>
        <FormField label="From" htmlFor="export-from">
          <Input
            id="export-from"
            type="date"
            value={from}
            onChange={( event ) => {
              return setFrom( event.target.value );
            }}
          />
        </FormField>
        <FormField label="To" htmlFor="export-to">
          <Input
            id="export-to"
            type="date"
            value={to}
            onChange={( event ) => {
              return setTo( event.target.value );
            }}
          />
        </FormField>
      </div>

      {loadError
        ? (
            <Alert tone="negative" title="Couldn't load export totals">
              {loadError}
            </Alert>
          )
        : null}

      {summary
        ? (
            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>Ex-GST spend</span>
                <span className={styles.statValue}>{formatMoney( summary.totalExGst )}</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>GST</span>
                <span className={styles.statValue}>{formatMoney( summary.gstAmount )}</span>
              </div>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>Inc-GST total</span>
                <span className={styles.statValue}>{formatMoney( summary.totalIncGst )}</span>
              </div>
            </div>
          )
        : null}

      <div className={styles.actions}>
        <a
          href={`/api/dashboard/export/csv?${ queryString }`}
          className={`${ styles.downloadLink } ${ styles.secondary }`}
        >
          <span className="bp-icon" aria-hidden="true">
            download
          </span>
          Export CSV
        </a>
        <a
          href={`/api/dashboard/export/pdf?${ queryString }`}
          className={styles.downloadLink}
        >
          <span className="bp-icon" aria-hidden="true">
            picture_as_pdf
          </span>
          Export PDF report
        </a>
      </div>
    </div>
  );
}

export default ExportCard;
