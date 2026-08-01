"use client";

import { Alert } from "#@/components/ui/Alert/Alert";
import { Button } from "#@/components/ui/Button/Button";

import styles from "./ReviewStep.module.css";
import type { EditablePlate } from "./types";

export interface ReviewStepProps {
  plates: EditablePlate[];
  onPriceChange: (uid: string, sellingPrice: number) => void;
  onDelete: (uid: string) => void;
  onConfirm: () => void;
  onStartOver: () => void;
  confirming: boolean;
  formError: string | null;
}

export function ReviewStep({
  plates,
  onPriceChange,
  onDelete,
  onConfirm,
  onStartOver,
  confirming,
  formError,
}: ReviewStepProps) {
  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h1 className={styles.title}>Review your starter menu</h1>
        <p className={styles.subtitle}>
          Edit selling prices or remove dishes you don&apos;t want — you can
          always add more later.
        </p>
      </div>

      {formError ? (
        <Alert tone="negative" title="Couldn't save your menu">
          {formError}
        </Alert>
      ) : null}

      {plates.length === 0 ? (
        <p className={styles.empty}>
          No plates left to add. Delete fewer, or start over.
        </p>
      ) : (
        <div className={styles.list}>
          {plates.map((plate) => (
            <div className={styles.row} key={plate.uid}>
              <div className={styles.rowInfo}>
                <span className={styles.rowName}>{plate.name}</span>
                <span className={styles.rowSubtitle}>
                  {plate.ingredients.length === 0
                    ? "No ingredients"
                    : `${plate.ingredients.length} ingredient${plate.ingredients.length === 1 ? "" : "s"}`}
                </span>
              </div>
              <div className={styles.priceWrap}>
                <span className={styles.priceSymbol}>$</span>
                <input
                  className={styles.priceInput}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step={0.01}
                  value={plate.sellingPrice}
                  onChange={(event) =>
                    onPriceChange(
                      plate.uid,
                      Number.parseFloat(event.target.value) || 0,
                    )
                  }
                  aria-label={`Selling price for ${plate.name}`}
                />
              </div>
              <button
                type="button"
                className={styles.deleteButton}
                onClick={() => onDelete(plate.uid)}
                aria-label={`Remove ${plate.name}`}
              >
                <span className="bp-icon" aria-hidden="true">
                  delete
                </span>
              </button>
            </div>
          ))}
        </div>
      )}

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
          disabled={plates.length === 0}
          onClick={onConfirm}
        >
          Confirm and add to dashboard
        </Button>
      </div>
    </div>
  );
}

export default ReviewStep;
