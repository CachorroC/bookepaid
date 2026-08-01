import "server-only";

import { tokenSortRatio } from "#@/lib/fuzzy-match";

/**
 * Ports `backend/plates.py`'s `get_latest_prices` / `calculate_plate_cost`
 * and the fuzzy-matching decision in `backend/data.py`'s
 * `snapshot_plate_costs`. Takes Prisma-shaped inputs directly (Decimal /
 * Date instances) and normalises them with `Number(...)` / `new Date(...)`
 * internally so callers don't need to pre-convert.
 */

const FUZZY_MATCH_THRESHOLD = 80;

export interface LatestPriceLineItem {
  description: string;
  category: string;
  unitPrice: number | string;
  date: Date | string;
}

/**
 * Mirrors `get_latest_prices`: keep only COGS line items, key by
 * lowercase+trimmed description, and — after sorting ascending by date —
 * let later dates overwrite earlier ones per key (last-write-wins).
 */
export function getLatestPrices(
  lineItems: LatestPriceLineItem[],
): Record<string, number> {
  const cogsItems = lineItems
    .filter((item) => item.category === "COGS")
    .map((item) => ({
      key: item.description.toLowerCase().trim(),
      unitPrice: Number(item.unitPrice),
      date: new Date(item.date),
    }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  const prices: Record<string, number> = {};
  for (const item of cogsItems) {
    prices[item.key] = item.unitPrice;
  }
  return prices;
}

export interface PlateCostIngredient {
  description: string;
  quantityKg: number | string;
}

export interface PlateCostInput {
  name: string;
  sellingPrice: number | string;
  ingredients: PlateCostIngredient[];
}

export interface PlateCostBreakdownRow {
  ingredient: string;
  unitPrice: number | null;
  cost: number | null;
  matched: boolean;
}

export interface PlateCostResult {
  name: string;
  totalCost: number;
  sellingPrice: number;
  margin: number | null;
  marginPct: number | null;
  breakdown: PlateCostBreakdownRow[];
  hasUnmatched: boolean;
}

/** Rounds to 4 decimal places, matching the Python `round(x, 4)` calls. */
function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/**
 * Mirrors `calculate_plate_cost`: for each ingredient, fuzzy-match its
 * (lowercased+trimmed) description against every key in `prices` using
 * `tokenSortRatio`, keep candidates scoring >= 80, take the highest-scoring
 * candidate's price, and `cost = round(price * quantityKg, 4)`. A plate
 * `hasUnmatched` if any ingredient failed to find a >= 80 match.
 */
export function calculatePlateCost(
  plate: PlateCostInput,
  prices: Record<string, number>,
): PlateCostResult {
  const priceKeys = Object.keys(prices);

  let totalCost = 0;
  let hasUnmatched = false;
  const breakdown: PlateCostBreakdownRow[] = [];

  for (const ingredient of plate.ingredients) {
    const key = ingredient.description.toLowerCase().trim();
    const quantityKg = Number(ingredient.quantityKg);

    let bestKey: string | null = null;
    let bestScore = -1;
    for (const priceKey of priceKeys) {
      const score = tokenSortRatio(key, priceKey);
      if (score >= FUZZY_MATCH_THRESHOLD && score > bestScore) {
        bestScore = score;
        bestKey = priceKey;
      }
    }

    if (bestKey === null) {
      hasUnmatched = true;
      breakdown.push({
        ingredient: ingredient.description,
        unitPrice: null,
        cost: null,
        matched: false,
      });
      continue;
    }

    const unitPrice = prices[bestKey];
    const cost = round4(unitPrice * quantityKg);
    totalCost += cost;
    breakdown.push({
      ingredient: ingredient.description,
      unitPrice,
      cost,
      matched: true,
    });
  }

  totalCost = round4(totalCost);
  const sellingPrice = Number(plate.sellingPrice);
  const margin = sellingPrice > 0 ? round4(sellingPrice - totalCost) : null;
  const marginPct =
    sellingPrice > 0 ? round4((margin as number) / sellingPrice) * 100 : null;

  return {
    name: plate.name,
    totalCost,
    sellingPrice,
    margin,
    marginPct,
    breakdown,
    hasUnmatched,
  };
}
