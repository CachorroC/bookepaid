'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

import { useCurrentUser } from '#@/lib/hooks/useCurrentUser';

import { PlateForm, type PlateFormSubmitValue } from '../PlateForm';
import styles from './NewPlateFlow.module.css';

export function NewPlateFlow() {
  const router = useRouter();
  const user = useCurrentUser();
  const isOwner = user?.role === 'OWNER';

  const [
    submitting,
    setSubmitting
  ] = useState( false );
  const [
    formError,
    setFormError
  ] = useState<string | null>( null );

  async function handleSubmit( value: PlateFormSubmitValue ) {
    setFormError( null );

    if ( !value.name.trim() ) {
      setFormError( 'Name is required.' );

      return;
    }

    if ( value.ingredients.length === 0 ) {
      setFormError( 'Please enter a name and at least one ingredient.' );

      return;
    }

    setSubmitting( true );

    try {
      const response = await fetch(
        '/api/plates', {
          method : 'POST',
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

      const data = ( await response.json() ) as { plateId: string };
      router.push( `/plates/${ data.plateId }` );
    } catch ( error ) {
      setFormError( error instanceof Error
        ? error.message
        : 'Couldn\'t save this plate.', );
      setSubmitting( false );
    }
  }

  return (
    <div className="bp-stack">
      <div className={styles.header}>
        <Link href="/plates" className={styles.backLink} aria-label="Back to plates">
          <span className="bp-icon" aria-hidden="true">
            arrow_back
          </span>
        </Link>
        <h1 className={styles.title}>Add plate</h1>
      </div>
      <PlateForm
        mode="create"
        isOwner={isOwner}
        submitting={submitting}
        formError={formError}
        onSubmit={handleSubmit}
      />
    </div>
  );
}

export default NewPlateFlow;
