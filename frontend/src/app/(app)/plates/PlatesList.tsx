'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

import { Alert } from '#@/components/ui/Alert/Alert';
import { Button } from '#@/components/ui/Button/Button';
import { useCurrentUser } from '#@/lib/hooks/useCurrentUser';

import styles from './PlatesList.module.css';
import { marginHealth, type PlateSummary } from './types';

function formatMoney( value: number ): string {
  return new Intl.NumberFormat(
    'en-AU', {
      style   : 'currency',
      currency: 'AUD',
    } 
  )
    .format( value );
}

export function PlatesList() {
  const user = useCurrentUser();
  const isOwner = user?.role === 'OWNER';

  const [
    plates,
    setPlates
  ] = useState<PlateSummary[] | null>( null );
  const [
    loadError,
    setLoadError
  ] = useState<string | null>( null );
  const [
    resetting,
    setResetting
  ] = useState( false );
  const [
    resetError,
    setResetError
  ] = useState<string | null>( null );

  function loadPlates() {
    fetch(
      '/api/plates', {
        cache: 'no-store' 
      } 
    )
      .then( ( response ) => {
        if ( !response.ok ) {
          throw new Error( 'Couldn\'t load your plates.' );
        }

        return response.json();
      } )
      .then( ( data: { plates: PlateSummary[] } ) => {
        setPlates( data.plates );
      } )
      .catch( ( error: unknown ) => {
        setLoadError( error instanceof Error
          ? error.message
          : 'Couldn\'t load your plates.', );
      } );
  }

  useEffect(
    () => {
      loadPlates();
    }, [] 
  );

  async function handleResetAll() {
    if (
      !window.confirm( 'Delete every plate? This can\'t be undone — you\'ll need to run onboarding again to get a starter menu.', )
    ) {
      return;
    }

    setResetError( null );
    setResetting( true );

    try {
      const response = await fetch(
        '/api/plates/reset-all', {
          method: 'POST' 
        } 
      );

      if ( !response.ok ) {
        const body = ( await response.json()
          .catch( () => {
            return null;
          } ) ) as {
            error?: string;
          } | null;

        throw new Error( body?.error ?? 'Couldn\'t reset your plates.' );
      }

      loadPlates();
    } catch ( error ) {
      setResetError( error instanceof Error
        ? error.message
        : 'Couldn\'t reset your plates.', );
    } finally {
      setResetting( false );
    }
  }

  return (
    <div className="bp-stack">
      <div className={styles.header}>
        <h1 className={styles.title}>Plates</h1>
        <div className={styles.headerActions}>
          {isOwner && plates && plates.length > 0
            ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  loading={resetting}
                  onClick={handleResetAll}
                >
                  Reset all
                </Button>
              )
            : null}
          <Link href="/plates/new" className={styles.addPlateLink}>
            Add plate
          </Link>
        </div>
      </div>

      {loadError
        ? (
            <Alert tone="negative" title="Couldn't load your plates">
              {loadError}
            </Alert>
          )
        : null}
      {resetError
        ? (
            <Alert tone="negative" title="Couldn't reset your plates">
              {resetError}
            </Alert>
          )
        : null}

      {plates === null
        ? null
        : plates.length === 0
          ? (
              <div className={styles.empty}>
                <span className="bp-icon bp-icon--xl" aria-hidden="true">
                  restaurant_menu
                </span>
                <h2 className={styles.emptyTitle}>No plates yet</h2>
                <p className={styles.emptyDescription}>
                  Add your first menu item to see its cost and margin.
                </p>
                <Link href="/plates/new" className={styles.addPlateLink}>
                  Add plate
                </Link>
              </div>
            )
          : (
              <div className={styles.grid}>
                {plates.map( ( plate ) => {
                  const health = marginHealth( plate.marginPct );

                  return (
                    <Link
                      key={plate.id}
                      href={`/plates/${ plate.id }`}
                      className={styles.card}
                    >
                      <div className={styles.cardHeader}>
                        <span className={styles.cardName}>{plate.name}</span>
                        {isOwner
                          ? (
                              <span className={`${ styles.badge } ${ styles[ health.tone ] }`}>
                                {health.label}
                              </span>
                            )
                          : null}
                      </div>
                      <div className={styles.cardStats}>
                        <div className={styles.stat}>
                          <span className={styles.statLabel}>Cost</span>
                          <span className={styles.statValue}>
                            {formatMoney( plate.totalCost )}
                          </span>
                        </div>
                        {isOwner
                          ? (
                              <>
                                <div className={styles.stat}>
                                  <span className={styles.statLabel}>Sell</span>
                                  <span className={styles.statValue}>
                                    {formatMoney( plate.sellingPrice )}
                                  </span>
                                </div>
                                <div className={styles.stat}>
                                  <span className={styles.statLabel}>Margin</span>
                                  <span className={styles.statValue}>
                                    {plate.marginPct === null
                                      ? '—'
                                      : `${ plate.marginPct.toFixed( 0 ) }%`}
                                  </span>
                                </div>
                              </>
                            )
                          : null}
                      </div>
                      {plate.hasUnmatched
                        ? (
                            <span className={styles.unmatchedNote}>
                              Some ingredients aren&apos;t matched to a price yet
                            </span>
                          )
                        : null}
                    </Link>
                  );
                } )}
              </div>
            )}
    </div>
  );
}

export default PlatesList;
