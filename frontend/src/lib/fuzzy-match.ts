import 'server-only';

/**
 * Token-sort fuzzy matching, ported from `backend/plates.py`'s use of
 * `rapidfuzz.process.extract(..., scorer=fuzz.token_sort_ratio)`. No
 * `rapidfuzz` equivalent exists on npm we'd want to depend on for this one
 * function, so this hand-rolls the same algorithm rapidfuzz implements:
 *
 * 1. Normalise both strings (lowercase + trim) — mirrors rapidfuzz's
 *    `default_process` and the lowercasing callers already do before
 *    calling in (kept here too so this function is correct standalone).
 * 2. Split into whitespace-separated tokens, sort them alphabetically, and
 *    rejoin — this is the "token sort" part: it makes word order
 *    irrelevant ("Chicken Breast" vs "Breast, Chicken" score identically).
 * 3. Compute a normalized Levenshtein ratio over the two sorted strings,
 *    using the same formula rapidfuzz's `ratio()` uses:
 *    `ratio = (1 - distance / (len(a) + len(b))) * 2 * 100`, clamped at 0.
 */

/** Standard DP Levenshtein edit distance between two strings. */
function levenshteinDistance(
  a: string, b: string
): number {
  const lenA = a.length;
  const lenB = b.length;

  if ( lenA === 0 ) {
    return lenB;
  }

  if ( lenB === 0 ) {
    return lenA;
  }

  let previousRow = new Array<number>( lenB + 1 );
  let currentRow = new Array<number>( lenB + 1 );

  for ( let j = 0; j <= lenB; j++ ) {
    previousRow[ j ] = j;
  }

  for ( let i = 1; i <= lenA; i++ ) {
    currentRow[ 0 ] = i;

    for ( let j = 1; j <= lenB; j++ ) {
      const cost = a[ i - 1 ] === b[ j - 1 ]
        ? 0
        : 1;
      currentRow[ j ] = Math.min(
        previousRow[ j ] + 1, // deletion
        currentRow[ j - 1 ] + 1, // insertion
        previousRow[ j - 1 ] + cost, // substitution
      );
    }

    [
      previousRow,
      currentRow
    ] = [
      currentRow,
      previousRow
    ];
  }

  return previousRow[ lenB ];
}

/** Normalises a string for token-sort comparison: lowercase, trim, sort tokens. */
function tokenSortNormalize( value: string ): string {
  return value
    .toLowerCase()
    .trim()
    .split( /\s+/ )
    .filter( Boolean )
    .sort()
    .join( ' ' );
}

/**
 * Token-sort ratio between two strings, on a 0-100 scale, mirroring
 * `rapidfuzz.fuzz.token_sort_ratio`.
 */
export function tokenSortRatio(
  a: string, b: string
): number {
  const sortedA = tokenSortNormalize( a );
  const sortedB = tokenSortNormalize( b );

  const totalLength = sortedA.length + sortedB.length;

  if ( totalLength === 0 ) {
    return 100;
  }

  const distance = levenshteinDistance(
    sortedA, sortedB
  );
  const ratio = Math.max(
    0, 1 - distance / totalLength
  ) * 2 * 100;

  return Math.min(
    100, ratio
  );
}
