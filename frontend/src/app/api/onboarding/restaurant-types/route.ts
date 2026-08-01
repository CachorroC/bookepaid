import { requireSession } from "#@/lib/auth-guards";

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

/**
 * Static 12-item restaurant-type list, ported verbatim from
 * `backend/plates.py`'s `RESTAURANT_TYPES` — the real backend list (the
 * design prototype only mocked up 5 as a placeholder).
 */
export const RESTAURANT_TYPES = [
  "Specialty Coffee Shop",
  "Bakery & Pastry",
  "Juice & Smoothie Bar",
  "Breakfast & Brunch Café",
  "Italian Restaurant",
  "Mexican Restaurant",
  "Asian Restaurant",
  "Pizza Shop",
  "Burger & Grill",
  "Vegan & Healthy Food",
  "Sandwich & Deli",
  "Ice Cream & Desserts",
] as const;

export async function GET() {
  const result = await requireSession();
  if (result instanceof Response) return result;

  return Response.json({ restaurantTypes: RESTAURANT_TYPES });
}
