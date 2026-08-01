'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';

import { Alert } from '#@/components/ui/Alert/Alert';
import { Select } from '#@/components/ui/Select/Select';

import styles from './InvoiceLedger.module.css';
import type { RecentInvoice } from './upload/types';

function formatMoney( value: number ): string {
  return new Intl.NumberFormat(
    'en-AU', {
      style   : 'currency',
      currency: 'AUD',
    } 
  )
    .format( value );
}

function formatDate( isoDate: string ): string {
  return new Date( isoDate )
    .toLocaleDateString(
      undefined, {
        timeZone: 'UTC' 
      } 
    );
}

/**
 * Ports the design prototype's `isLedger` screen (supplier filter +
 * DataTable of invoices) — never built in any numbered stage, which left
 * `AppShell`'s "Invoices" nav link 404ing since S3 first added it. No
 * detail drill-down yet (see `GET /api/invoices`'s doc comment) — clicking
 * a row isn't wired to anything beyond this list.
 */
export function InvoiceLedger() {
  const [
    invoices,
    setInvoices
  ] = useState<RecentInvoice[] | null>( null );
  const [
    loadError,
    setLoadError
  ] = useState<string | null>( null );
  const [
    supplierFilter,
    setSupplierFilter
  ] = useState( '' );

  useEffect(
    () => {
      let cancelled = false;
      fetch(
        '/api/invoices', {
          cache: 'no-store' 
        } 
      )
        .then( ( response ) => {
          if ( !response.ok ) {
            throw new Error( 'Couldn\'t load your invoices.' );
          }

          return response.json();
        } )
        .then( ( data: { invoices: RecentInvoice[] } ) => {
          if ( !cancelled ) {
            setInvoices( data.invoices );
          }
        } )
        .catch( () => {
          if ( !cancelled ) {
            setLoadError( 'Couldn\'t load your invoices.' );
          }
        } );

      return () => {
        cancelled = true;
      };
    }, [] 
  );

  const supplierOptions = useMemo(
    () => {
      const suppliers = Array.from( new Set( ( invoices ?? [] ).map( ( invoice ) => {
        return invoice.supplier;
      } ) ), );

      return [
        {
          value: '',
          label: 'All suppliers' 
        },
        ...suppliers.map( ( supplier ) => {
          return {
            value: supplier,
            label: supplier 
          };
        } ),
      ];
    }, [
      invoices
    ] 
  );

  const filteredInvoices = ( invoices ?? [] ).filter( ( invoice ) => {
    return !supplierFilter || invoice.supplier === supplierFilter;
  }, );

  return (
    <div className="bp-stack">
      <div className={styles.header}>
        <h1 className={styles.title}>Invoices</h1>
        <Link href="/invoices/upload" className={styles.uploadLink}>
          Upload invoice
        </Link>
      </div>

      {invoices && invoices.length > 0
        ? (
            <Select
              options={supplierOptions}
              value={supplierFilter}
              onChange={( event ) => {
                return setSupplierFilter( event.target.value );
              }}
              aria-label="Filter by supplier"
              className={styles.supplierFilter}
            />
          )
        : null}

      {loadError
        ? (
            <Alert tone="negative" title="Couldn't load your invoices">
              {loadError}
            </Alert>
          )
        : null}

      {invoices === null
        ? null
        : invoices.length === 0
          ? (
              <div className={styles.empty}>
                <span className="bp-icon bp-icon--xl" aria-hidden="true">
                  receipt_long
                </span>
                <h2 className={styles.emptyTitle}>No invoices yet</h2>
                <p className={styles.emptyDescription}>
                  Upload your first supplier invoice and your dashboard fills in
                  within a minute.
                </p>
                <Link href="/invoices/upload" className={styles.uploadLink}>
                  Upload invoice
                </Link>
              </div>
            )
          : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Supplier</th>
                      <th>Invoice #</th>
                      <th>Date</th>
                      <th>Items</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInvoices.map( ( invoice ) => {
                      return (
                        <tr key={invoice.id}>
                          <td className={styles.strong}>{invoice.supplier}</td>
                          <td>{invoice.invoiceNumber}</td>
                          <td>{formatDate( invoice.date )}</td>
                          <td>{invoice.lineItemCount}</td>
                          <td className={styles.strong}>{formatMoney( invoice.total )}</td>
                        </tr>
                      );
                    } )}
                  </tbody>
                </table>
              </div>
            )}
    </div>
  );
}

export default InvoiceLedger;
