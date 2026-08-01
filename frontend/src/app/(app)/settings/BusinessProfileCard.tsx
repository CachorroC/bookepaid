'use client';

import { useState, type FormEvent } from 'react';

import { Alert } from '#@/components/ui/Alert/Alert';
import { Button } from '#@/components/ui/Button/Button';
import { FormField } from '#@/components/ui/FormField/FormField';
import { Input } from '#@/components/ui/Input/Input';
import { Select } from '#@/components/ui/Select/Select';
import { Switch } from '#@/components/ui/Switch/Switch';
import { RESTAURANT_TYPE_OPTIONS } from '#@/lib/validation/auth';

import styles from './BusinessProfileCard.module.css';
import { CURRENCY_OPTIONS, type BusinessSettings } from './types';

/* eslint-disable no-unused-vars -- misfires on TS function-type parameter names */
export interface BusinessProfileCardProps {
  settings: BusinessSettings;
  isOwner : boolean;
  onSaved : ( settings: BusinessSettings ) => void;
}
/* eslint-enable no-unused-vars */

export function BusinessProfileCard( {
  settings,
  isOwner,
  onSaved,
}: BusinessProfileCardProps ) {
  const [
    name,
    setName
  ] = useState( settings.name );
  const [
    type,
    setType
  ] = useState( settings.type );
  const [
    currency,
    setCurrency
  ] = useState( settings.currency );
  const [
    gstRegistered,
    setGstRegistered
  ] = useState( settings.gstRegistered );
  const [
    gstRatePercent,
    setGstRatePercent
  ] = useState( settings.gstRatePercent );
  const [
    submitting,
    setSubmitting
  ] = useState( false );
  const [
    formError,
    setFormError
  ] = useState<string | null>( null );
  const [
    saved,
    setSaved
  ] = useState( false );

  async function handleSubmit( event: FormEvent ) {
    event.preventDefault();
    setFormError( null );
    setSaved( false );
    setSubmitting( true );

    try {
      const response = await fetch(
        '/api/settings', {
          method : 'PATCH',
          headers: {
            'Content-Type': 'application/json' 
          },
          body: JSON.stringify( {
            name,
            type,
            currency,
            gstRegistered,
            gstRatePercent 
          } ),
        } 
      );

      if ( !response.ok ) {
        const body = ( await response.json()
          .catch( () => {
            return null;
          } ) ) as {
            error?: string;
          } | null;

        throw new Error( body?.error ?? 'Couldn\'t save your business profile.' );
      }

      onSaved( {
        name,
        type,
        currency,
        gstRegistered,
        gstRatePercent 
      } );
      setSaved( true );
    } catch ( error ) {
      setFormError( error instanceof Error
        ? error.message
        : 'Couldn\'t save your business profile.', );
    } finally {
      setSubmitting( false );
    }
  }

  if ( !isOwner ) {
    return (
      <div className={styles.card}>
        <h2 className={styles.title}>Business profile</h2>
        <dl className={styles.readonlyList}>
          <div className={styles.readonlyRow}>
            <dt>Business name</dt>
            <dd>{settings.name}</dd>
          </div>
          <div className={styles.readonlyRow}>
            <dt>Restaurant type</dt>
            <dd>{settings.type}</dd>
          </div>
        </dl>
      </div>
    );
  }

  return (
    <form className={styles.card} onSubmit={handleSubmit}>
      <h2 className={styles.title}>Business profile</h2>

      {formError
        ? (
            <Alert tone="negative" title="Couldn't save changes">
              {formError}
            </Alert>
          )
        : null}
      {saved
        ? (
            <Alert tone="positive" title="Saved">
              Your business profile has been updated.
            </Alert>
          )
        : null}

      <FormField label="Business name" htmlFor="settings-business-name">
        <Input
          id="settings-business-name"
          value={name}
          onChange={( event ) => {
            return setName( event.target.value );
          }}
          disabled={submitting}
          required
        />
      </FormField>

      <FormField label="Restaurant type" htmlFor="settings-business-type">
        <Select
          id="settings-business-type"
          options={RESTAURANT_TYPE_OPTIONS}
          value={type}
          onChange={( event ) => {
            return setType( event.target.value );
          }}
          disabled={submitting}
        />
      </FormField>

      <FormField label="Currency" htmlFor="settings-currency">
        <Select
          id="settings-currency"
          options={CURRENCY_OPTIONS}
          value={currency}
          onChange={( event ) => {
            return setCurrency( event.target.value );
          }}
          disabled={submitting}
        />
      </FormField>

      <div className={styles.switchRow}>
        <span className={styles.switchLabel}>Registered for GST</span>
        <Switch
          checked={gstRegistered}
          onChange={( event ) => {
            return setGstRegistered( event.target.checked );
          }}
          disabled={submitting}
        />
      </div>

      {gstRegistered
        ? (
            <FormField label="GST rate (%)" htmlFor="settings-gst-rate">
              <Input
                id="settings-gst-rate"
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={gstRatePercent}
                onChange={( event ) => {
                  return setGstRatePercent( Number.parseFloat( event.target.value ) || 0 );
                }
                }
                disabled={submitting}
              />
            </FormField>
          )
        : null}

      <div className={styles.actions}>
        <Button type="submit" loading={submitting}>
          Save changes
        </Button>
      </div>
    </form>
  );
}

export default BusinessProfileCard;
