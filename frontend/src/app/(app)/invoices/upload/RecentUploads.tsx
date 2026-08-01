'use client';

import { useEffect, useState } from 'react';

import styles from './RecentUploads.module.css';
import type { RecentInvoice } from './types';

/**
 * Dates are stored as `@db.Date` (date-only, no time). Formatting via plain
 * `toLocaleDateString()` shifts by a day in any timezone behind UTC, since
 * the value parses to UTC midnight — read the UTC calendar fields directly
 * instead of letting the browser convert to local time.
 */
function formatDate( isoDate: string ): string {
  const date = new Date( isoDate );

  return date.toLocaleDateString(
    undefined, {
      timeZone: 'UTC',
    }
  );
}

function formatMoney( value: number ): string {
  return new Intl.NumberFormat(
    'en-AU', {
      style   : 'currency',
      currency: 'AUD',
    } 
  )
    .format( value );
}

/** "Recent uploads" card, sourced from `GET /api/invoices`. Refetches on `refreshKey` change. */
export function RecentUploads( {
  refreshKey 
}: { refreshKey: number } ) {
  const [
    invoices,
    setInvoices
  ] = useState<RecentInvoice[] | null>( null );

  useEffect(
    () => {
      let cancelled = false;
      fetch(
        '/api/invoices', {
          cache: 'no-store' 
        } 
      )
        .then( ( response ) => {
          return ( response.ok
            ? response.json()
            : null );
        } )
        .then( ( data: { invoices: RecentInvoice[] } | null ) => {
          if ( !cancelled && data ) {
            setInvoices( data.invoices.slice(
              0, 3 
            ) );
          }
        } )
        .catch( () => {
        // Non-fatal — the upload flow itself doesn't depend on this list.
        } );

      return () => {
        cancelled = true;
      };
    }, [
      refreshKey
    ] 
  );

  if ( invoices === null ) {
    return null;
  }

  return (
    <div className={styles.card}>
      <h2 className={styles.title}>Recent uploads</h2>
      {invoices.length === 0
        ? (
            <p className={styles.empty}>
              No invoices yet. Upload your first supplier invoice and we&apos;ll
              start tracking your costs.
            </p>
          )
        : (
            <ul className={styles.list}>
              {invoices.map( ( invoice ) => {
                return (
                  <li key={invoice.id} className={styles.row}>
                    <div className={styles.rowInfo}>
                      <span className={styles.rowSupplier}>{invoice.supplier}</span>
                      <span className={styles.rowMeta}>
                        {formatDate( invoice.date )} ·{' '}
                        {invoice.lineItemCount} item
                        {invoice.lineItemCount === 1
                          ? ''
                          : 's'}
                      </span>
                    </div>
                    <span className={styles.rowTotal}>
                      {formatMoney( invoice.total )}
                    </span>
                  </li>
                );
              } )}
            </ul>
          )}
    </div>
  );
}

export default RecentUploads;
