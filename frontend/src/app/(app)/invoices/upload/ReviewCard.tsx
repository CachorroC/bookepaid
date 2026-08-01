'use client';

import { Alert } from '#@/components/ui/Alert/Alert';
import { Button } from '#@/components/ui/Button/Button';
import { Select } from '#@/components/ui/Select/Select';

import styles from './ReviewCard.module.css';
import { LINE_ITEM_CATEGORIES, type EditableLineItem } from './types';

const CATEGORY_OPTIONS = LINE_ITEM_CATEGORIES.map( ( category ) => {
  return {
    value: category,
    label: category,
  };
} );

/* eslint-disable no-unused-vars -- misfires on TS function-type parameter names */
export interface ReviewCardProps {
  lineItems  : EditableLineItem[];
  supplier   : string;
  invoiceDate: string;
  isDuplicate: boolean;
  onChange   : ( uid: string, patch: Partial<EditableLineItem> ) => void;
  onDelete   : ( uid: string ) => void;
  onConfirm  : () => void;
  onStartOver: () => void;
  confirming : boolean;
  formError  : string | null;
}
/* eslint-enable no-unused-vars */

export function ReviewCard( {
  lineItems,
  supplier,
  invoiceDate,
  isDuplicate,
  onChange,
  onDelete,
  onConfirm,
  onStartOver,
  confirming,
  formError,
}: ReviewCardProps ) {
  return (
    <div className={styles.wrap}>
      {isDuplicate
        ? (
            <Alert tone="warning" title="This looks like a duplicate">
              An invoice with the same number and supplier already exists. You
              can confirm anyway if this is intentional.
            </Alert>
          )
        : null}

      {formError
        ? (
            <Alert tone="negative" title="Couldn't save this invoice">
              {formError}
            </Alert>
          )
        : null}

      <div className={styles.card}>
        <div className={styles.header}>
          <h2 className={styles.title}>Line items</h2>
          <p className={styles.subtitle}>
            {supplier} · {invoiceDate}
          </p>
        </div>

        {lineItems.length === 0
          ? (
              <p className={styles.empty}>
                No line items left. Delete fewer, or start over.
              </p>
            )
          : (
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Description</th>
                      <th>Qty</th>
                      <th>Unit</th>
                      <th>Unit price</th>
                      <th>Total</th>
                      <th>Category</th>
                      <th aria-label="Remove" />
                    </tr>
                  </thead>
                  <tbody>
                    {lineItems.map( ( item ) => {
                      return (
                        <tr key={item.uid}>
                          <td>
                            <input
                              className={styles.cellInput}
                              type="text"
                              value={item.description}
                              onChange={( event ) => {
                                return onChange(
                                  item.uid, {
                                    description: event.target.value,
                                  } 
                                );
                              }
                              }
                              aria-label="Description"
                            />
                          </td>
                          <td>
                            <input
                              className={styles.cellInputSm}
                              type="number"
                              step={0.01}
                              value={item.quantity}
                              onChange={( event ) => {
                                return onChange(
                                  item.uid, {
                                    quantity:
                              Number.parseFloat( event.target.value ) || 0,
                                  } 
                                );
                              }
                              }
                              aria-label="Quantity"
                            />
                          </td>
                          <td>
                            <input
                              className={styles.cellInputSm}
                              type="text"
                              value={item.unit}
                              onChange={( event ) => {
                                return onChange(
                                  item.uid, {
                                    unit: event.target.value 
                                  } 
                                );
                              }
                              }
                              aria-label="Unit"
                            />
                          </td>
                          <td>
                            <input
                              className={styles.cellInputSm}
                              type="number"
                              step={0.01}
                              value={item.unitPrice}
                              onChange={( event ) => {
                                return onChange(
                                  item.uid, {
                                    unitPrice:
                              Number.parseFloat( event.target.value ) || 0,
                                  } 
                                );
                              }
                              }
                              aria-label="Unit price"
                            />
                          </td>
                          <td>
                            <input
                              className={styles.cellInputSm}
                              type="number"
                              step={0.01}
                              value={item.total}
                              onChange={( event ) => {
                                return onChange(
                                  item.uid, {
                                    total: Number.parseFloat( event.target.value ) || 0,
                                  } 
                                );
                              }
                              }
                              aria-label="Total"
                            />
                          </td>
                          <td>
                            <Select
                              options={CATEGORY_OPTIONS}
                              value={item.category}
                              onChange={( event ) => {
                                return onChange(
                                  item.uid, {
                                    category:
                              event.target.value as EditableLineItem['category'],
                                  } 
                                );
                              }
                              }
                              aria-label="Category"
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className={styles.deleteButton}
                              onClick={() => {
                                return onDelete( item.uid );
                              }}
                              aria-label={`Remove ${ item.description }`}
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
            )}
      </div>

      <div className={styles.actions}>
        <Button
          type="button"
          variant="ghost"
          size="lg"
          onClick={onStartOver}
          disabled={confirming}
        >
          Start over
        </Button>
        <Button
          type="button"
          size="lg"
          loading={confirming}
          disabled={lineItems.length === 0}
          onClick={onConfirm}
        >
          Confirm and add to dashboard
        </Button>
      </div>
    </div>
  );
}

export default ReviewCard;
