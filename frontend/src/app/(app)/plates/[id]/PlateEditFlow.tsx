'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

import { Alert } from '#@/components/ui/Alert/Alert';
import { useCurrentUser } from '#@/lib/hooks/useCurrentUser';

import { PlateForm, type PlateFormSubmitValue } from '../PlateForm';
import { newIngredient, type EditableIngredient, type PlateDetail } from '../types';
import styles from './PlateEditFlow.module.css';
import { PlateCostTrendChart } from './PlateCostTrendChart';

export function PlateEditFlow( {
  plateId 
}: { plateId: string } ) {
  const router = useRouter();
  const user = useCurrentUser();
  const isOwner = user?.role === 'OWNER';

  const [
    plate,
    setPlate
  ] = useState<PlateDetail | null>( null );
  const [
    loadError,
    setLoadError
  ] = useState<string | null>( null );
  const [
    submitting,
    setSubmitting
  ] = useState( false );
  const [
    formError,
    setFormError
  ] = useState<string | null>( null );
  const [
    deleting,
    setDeleting
  ] = useState( false );

  useEffect(
    () => {
      let cancelled = false;
      fetch(
        `/api/plates/${ plateId }`, {
          cache: 'no-store' 
        } 
      )
        .then( ( response ) => {
          if ( !response.ok ) {
            throw new Error( 'Couldn\'t load this plate.' );
          }

          return response.json();
        } )
        .then( ( data: PlateDetail ) => {
          if ( !cancelled ) {
            setPlate( data );
          }
        } )
        .catch( ( error: unknown ) => {
          if ( !cancelled ) {
            setLoadError( error instanceof Error
              ? error.message
              : 'Couldn\'t load this plate.', );
          }
        } );

      return () => {
        cancelled = true;
      };
    }, [
      plateId
    ] 
  );

  async function handleSubmit( value: PlateFormSubmitValue ) {
    setFormError( null );

    if ( value.ingredients.length === 0 ) {
      setFormError( 'At least one ingredient is required.' );

      return;
    }

    setSubmitting( true );

    try {
      const response = await fetch(
        `/api/plates/${ plateId }`, {
          method : 'PATCH',
          headers: {
            'Content-Type': 'application/json' 
          },
          body: JSON.stringify( value ),
        } 
      );

      if ( !response.ok ) {
        const body = ( await response.json()
          .catch( () => {
            return null;
          } ) ) as {
            error?: string;
          } | null;

        throw new Error( body?.error ?? 'Couldn\'t save this plate.' );
      }

      router.push( '/plates' );
    } catch ( error ) {
      setFormError( error instanceof Error
        ? error.message
        : 'Couldn\'t save this plate.', );
      setSubmitting( false );
    }
  }

  async function handleDelete() {
    if ( !window.confirm( 'Delete this plate? This can\'t be undone.' ) ) {
      return;
    }

    setFormError( null );
    setDeleting( true );

    try {
      const response = await fetch(
        `/api/plates/${ plateId }`, {
          method: 'DELETE' 
        } 
      );

      if ( !response.ok ) {
        const body = ( await response.json()
          .catch( () => {
            return null;
          } ) ) as {
            error?: string;
          } | null;

        throw new Error( body?.error ?? 'Couldn\'t delete this plate.' );
      }

      router.push( '/plates' );
    } catch ( error ) {
      setFormError( error instanceof Error
        ? error.message
        : 'Couldn\'t delete this plate.', );
      setDeleting( false );
    }
  }

  const initialIngredients: EditableIngredient[] | undefined = plate
    ? plate.ingredients.length > 0
      ? plate.ingredients.map( (
          ingredient, index 
        ) => {
          return {
            uid        : `${ index }-${ ingredient.description }`,
            description: ingredient.description,
            quantityKg : ingredient.quantityKg,
          };
        } )
      : [
          newIngredient()
        ]
    : undefined;

  return (
    <div className="bp-stack">
      <div className={styles.header}>
        <Link href="/plates" className={styles.backLink} aria-label="Back to plates">
          <span className="bp-icon" aria-hidden="true">
            arrow_back
          </span>
        </Link>
        <h1 className={styles.title}>{plate?.name ?? 'Plate'}</h1>
      </div>

      {loadError
        ? (
            <Alert tone="negative" title="Couldn't load this plate">
              {loadError}
            </Alert>
          )
        : null}

      {plate
        ? (
            <PlateForm
              mode="edit"
              isOwner={isOwner}
              initialName={plate.name}
              initialSellingPrice={plate.sellingPrice}
              initialIngredients={initialIngredients}
              costSummary={plate.cost}
              submitting={submitting}
              formError={formError}
              onSubmit={handleSubmit}
              onDelete={handleDelete}
              deleting={deleting}
            />
          )
        : null}

      {plate
        ? <PlateCostTrendChart plateId={plate.id} isOwner={isOwner} />
        : null}
    </div>
  );
}

export default PlateEditFlow;
