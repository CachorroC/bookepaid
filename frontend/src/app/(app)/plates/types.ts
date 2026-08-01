export interface PlateCostBreakdownRow {
  ingredient: string;
  unitPrice : number | null;
  cost      : number | null;
  matched   : boolean;
}

export interface PlateSummary {
  id          : string;
  name        : string;
  totalCost   : number;
  sellingPrice: number;
  margin      : number | null;
  marginPct   : number | null;
  breakdown   : PlateCostBreakdownRow[];
  hasUnmatched: boolean;
}

export interface PlateDetail {
  id          : string;
  name        : string;
  sellingPrice: number;
  ingredients : { description: string; quantityKg: number }[];
  cost        : PlateSummary;
}

export interface EditableIngredient {
  uid        : string;
  description: string;
  quantityKg : number;
}

// Module-level counter rather than `Date.now()`/`crypto.randomUUID()` for
// the uid — under `cacheComponents: true`, calling `Date.now()` during a
// Client Component's initial render (e.g. inside a `useState` initializer,
// which runs during SSR) throws "used Date.now() ... without a Suspense
// boundary". A plain incrementing counter is deterministic and avoids the
// restriction entirely, without needing a Suspense boundary anywhere.
let ingredientUidCounter = 0;

export function newIngredient(): EditableIngredient {
  ingredientUidCounter += 1;

  return {
    uid        : `new-ingredient-${ ingredientUidCounter }`,
    description: '',
    quantityKg : 0
  };
}

/**
 * Margin health bands — ported from the master plan's confirmed real
 * `backend/app.py` thresholds (≥65% Healthy, ≥50% Watch, else At Risk),
 * NOT the Claude Design prototype's demo-only 68%/55% placeholder values.
 */
export function marginHealth( marginPct: number | null ): {
  tone : 'positive' | 'warning' | 'negative' | 'info';
  label: string;
} {
  if ( marginPct === null ) {
    return {
      tone : 'info',
      label: 'No price set' 
    };
  }

  if ( marginPct >= 65 ) {
    return {
      tone : 'positive',
      label: 'Healthy' 
    };
  }

  if ( marginPct >= 50 ) {
    return {
      tone : 'warning',
      label: 'Watch' 
    };
  }

  return {
    tone : 'negative',
    label: 'At risk' 
  };
}
