'use client';

import { useState, type FormEvent } from 'react';

import { Alert } from '#@/components/ui/Alert/Alert';
import { Button } from '#@/components/ui/Button/Button';
import { FormField } from '#@/components/ui/FormField/FormField';
import { Input } from '#@/components/ui/Input/Input';

import styles from './PlateForm.module.css';
import { marginHealth, newIngredient, type EditableIngredient, type PlateSummary } from './types';

function formatMoney( value: number ): string {
  return new Intl.NumberFormat(
    'en-AU', {
      style   : 'currency',
      currency: 'AUD',
    } 
  )
    .format( value );
}

export interface PlateFormSubmitValue {
  name        : string;
  sellingPrice: number;
  ingredients : { description: string; quantityKg: number }[];
}

/* eslint-disable no-unused-vars -- misfires on TS function-type parameter names */
export interface PlateFormProps {
  mode                : 'create' | 'edit';
  initialName?        : string;
  initialSellingPrice?: number;
  initialIngredients? : EditableIngredient[];
  isOwner             : boolean;
  costSummary?        : PlateSummary | null;
  submitting          : boolean;
  formError           : string | null;
  onSubmit            : ( value: PlateFormSubmitValue ) => void;
  onDelete?           : () => void;
  deleting?           : boolean;
}
/* eslint-enable no-unused-vars */

export function PlateForm( {
  mode,
  initialName = '',
  initialSellingPrice = 0,
  initialIngredients,
  isOwner,
  costSummary,
  submitting,
  formError,
  onSubmit,
  onDelete,
  deleting = false,
}: PlateFormProps ) {
  const [
    name,
    setName
  ] = useState( initialName );
  const [
    sellingPrice,
    setSellingPrice
  ] = useState( initialSellingPrice );
  const [
    ingredients,
    setIngredients
  ] = useState<EditableIngredient[]>( initialIngredients && initialIngredients.length > 0
    ? initialIngredients
    : [
        newIngredient()
      ], );

  function handleIngredientChange(
    uid: string, patch: Partial<EditableIngredient> 
  ) {
    setIngredients( ( prev ) => {
      return prev.map( ( ingredient ) => {
        return ingredient.uid === uid
          ? {
              ...ingredient,
              ...patch 
            }
          : ingredient;
      }, );
    }, );
  }

  function handleAddIngredient() {
    setIngredients( ( prev ) => {
      return [
        ...prev,
        newIngredient()
      ];
    } );
  }

  function handleRemoveIngredient( uid: string ) {
    setIngredients( ( prev ) => {
      return prev.filter( ( ingredient ) => {
        return ingredient.uid !== uid;
      } );
    } );
  }

  function handleSubmit( event: FormEvent ) {
    event.preventDefault();
    onSubmit( {
      name,
      sellingPrice,
      ingredients: ingredients
        .filter( ( ingredient ) => {
          return ingredient.description.trim().length > 0;
        } )
        .map( ( ingredient ) => {
          return {
            description: ingredient.description.trim(),
            quantityKg : ingredient.quantityKg,
          };
        } ),
    } );
  }

  const health = costSummary
    ? marginHealth( costSummary.marginPct )
    : null;

  return (
    <form className="bp-stack" onSubmit={handleSubmit}>
      {formError
        ? (
            <Alert tone="negative" title="Couldn't save this plate">
              {formError}
            </Alert>
          )
        : null}

      {costSummary
        ? (
            <div className={styles.statsGrid}>
              <div className={styles.statCard}>
                <span className={styles.statLabel}>Current cost</span>
                <span className={styles.statValue}>
                  {formatMoney( costSummary.totalCost )}
                </span>
              </div>
              {isOwner
                ? (
                    <>
                      <div className={styles.statCard}>
                        <span className={styles.statLabel}>Selling price</span>
                        <span className={styles.statValue}>
                          {formatMoney( costSummary.sellingPrice )}
                        </span>
                      </div>
                      <div className={styles.statCard}>
                        <span className={styles.statLabel}>Gross margin</span>
                        <span className={`${ styles.statValue } ${ health
                          ? styles[ health.tone ]
                          : '' }`}
                        >
                          {costSummary.marginPct === null
                            ? '—'
                            : `${ costSummary.marginPct.toFixed( 0 ) }%`}
                        </span>
                      </div>
                    </>
                  )
                : null}
            </div>
          )
        : null}

      <div className={styles.card}>
        <FormField label="Plate name" htmlFor="plate-name" required>
          <Input
            id="plate-name"
            value={name}
            onChange={( event ) => {
              return setName( event.target.value );
            }}
            placeholder="e.g. Flat white"
            disabled={submitting}
            required
          />
        </FormField>

        {isOwner
          ? (
              <FormField label="Selling price" htmlFor="plate-price">
                <Input
                  id="plate-price"
                  type="number"
                  min={0}
                  step={0.01}
                  value={sellingPrice}
                  onChange={( event ) => {
                    return setSellingPrice( Number.parseFloat( event.target.value ) || 0 );
                  }
                  }
                  disabled={submitting}
                />
              </FormField>
            )
          : null}
      </div>

      <div className={styles.card}>
        <div className={styles.ingredientsHeader}>
          <h2 className={styles.ingredientsTitle}>Ingredients</h2>
          <span className={styles.ingredientsHint}>
            Quantities recalculate cost once saved
          </span>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Ingredient</th>
                <th>Quantity (kg)</th>
                {costSummary
                  ? <th>Match</th>
                  : null}
                <th aria-label="Remove" />
              </tr>
            </thead>
            <tbody>
              {ingredients.map( ( ingredient ) => {
                const breakdownRow = costSummary?.breakdown.find( ( row ) => {
                  return row.ingredient === ingredient.description;
                }, );

                return (
                  <tr key={ingredient.uid}>
                    <td>
                      <input
                        className={styles.cellInput}
                        type="text"
                        value={ingredient.description}
                        onChange={( event ) => {
                          return handleIngredientChange(
                            ingredient.uid, {
                              description: event.target.value,
                            } 
                          );
                        }
                        }
                        placeholder="e.g. Onion"
                        disabled={submitting}
                        aria-label="Ingredient description"
                      />
                    </td>
                    <td>
                      <input
                        className={styles.cellInputSm}
                        type="number"
                        min={0}
                        step={0.001}
                        value={ingredient.quantityKg}
                        onChange={( event ) => {
                          return handleIngredientChange(
                            ingredient.uid, {
                              quantityKg: Number.parseFloat( event.target.value ) || 0,
                            } 
                          );
                        }
                        }
                        disabled={submitting}
                        aria-label="Quantity in kg"
                      />
                    </td>
                    {costSummary
                      ? (
                          <td>
                            {breakdownRow?.matched
                              ? (
                                  <span className={`${ styles.matchBadge } ${ styles.matched }`}>
                                    Matched
                                  </span>
                                )
                              : (
                                  <span className={`${ styles.matchBadge } ${ styles.unmatched }`}>
                                    No match
                                  </span>
                                )}
                          </td>
                        )
                      : null}
                    <td>
                      <button
                        type="button"
                        className={styles.deleteButton}
                        onClick={() => {
                          return handleRemoveIngredient( ingredient.uid );
                        }}
                        aria-label="Remove ingredient"
                        disabled={submitting}
                      >
                        <span className="bp-icon" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    </td>
                  </tr>
                );
              } )}
            </tbody>
          </table>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleAddIngredient}
          disabled={submitting}
        >
          Add ingredient
        </Button>
      </div>

      <div className={styles.actions}>
        {mode === 'edit' && onDelete
          ? (
              <Button
                type="button"
                variant="ghost"
                size="lg"
                loading={deleting}
                onClick={onDelete}
                disabled={submitting}
              >
                Delete plate
              </Button>
            )
          : null}
        <Button type="submit" size="lg" loading={submitting} disabled={deleting}>
          {mode === 'create'
            ? 'Add plate'
            : 'Save changes'}
        </Button>
      </div>
    </form>
  );
}

export default PlateForm;
