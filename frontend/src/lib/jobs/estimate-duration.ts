/**
 * Heuristic duration estimates for the client-side timed progress UI
 * (§B.4 of the implementation plan). The server has no genuine sub-stage
 * signal for a single Claude call, so `estimatedDurationMs` is purely a
 * number the client renders a progress bar against, snapping to complete
 * the instant the real job result lands.
 */

const BASE_MS = 4000;
const PER_MB_MS = 3000;
const MIN_MS = 3000;
const MAX_MS = 25000;

/** For file-based jobs (menu upload, and S6's invoice upload). */
export function estimateDuration(mimeType: string, sizeBytes: number): number {
  const sizeMb = sizeBytes / (1024 * 1024);
  // PDFs tend to take slightly longer per MB than images (more pages/text
  // to reason over) — a small multiplier, not a hard requirement from the
  // plan, kept conservative.
  const mimeMultiplier = mimeType === "application/pdf" ? 1.2 : 1;
  const estimate = BASE_MS + sizeMb * PER_MB_MS * mimeMultiplier;
  return Math.min(MAX_MS, Math.max(MIN_MS, Math.round(estimate)));
}

/**
 * For the restaurant-type-generation path (no file involved) — a fixed
 * reasonable estimate per the plan's guidance ("4-6s is fine").
 */
export const RESTAURANT_TYPE_GENERATION_ESTIMATE_MS = 5000;
