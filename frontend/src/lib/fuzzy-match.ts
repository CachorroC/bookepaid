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
 * 3. Compute rapidfuzz's `fuzz.ratio` over the two sorted strings. This is
 *    an **Indel-distance** ratio (insertions/deletions only — a
 *    substitution costs 2, not 1), NOT a standard-Levenshtein-based ratio.
 *    Indel distance relates directly to the longest common subsequence:
 *    `indel_distance = lenA + lenB - 2*LCS_length`, so the ratio simplifies
 *    to `ratio = (2 * LCS_length) / (lenA + lenB) * 100`.
 *
 *    IMPORTANT (bug fixed here, found live during verification): an
 *    earlier version of this function used standard Levenshtein distance
 *    (substitution cost 1) plugged into a formula shaped for Indel
 *    distance — `(1 - distance/total) * 2 * 100` — which is only
 *    equivalent to the real rapidfuzz ratio when there are zero
 *    substitutions. Once transpositions/substitutions are involved, that
 *    formula badly over-scores unrelated strings (confirmed live: it
 *    scored "chicken breast" vs "dragonfruit essence" — via `Math.min`
 *    clamping a raw value over 100 — as a **100% match**, corrupting
 *    plate-cost matching for any business with ingredients longer/more
 *    dissimilar than this). LCS-based Indel distance is the correct
 *    algorithm and does not have this failure mode.
 */

/** Longest common subsequence length between two strings (standard DP). */
function longestCommonSubsequenceLength(
  a: string, b: string 
): number {
  const lenA = a.length;
  const lenB = b.length;

  if ( lenA === 0 || lenB === 0 ) {
    return 0;
  }

  let previousRow = new Array<number>( lenB + 1 )
    .fill( 0 );
  let currentRow = new Array<number>( lenB + 1 )
    .fill( 0 );

  for ( let i = 1; i <= lenA; i++ ) {
    for ( let j = 1; j <= lenB; j++ ) {
      currentRow[ j ]
        = a[ i - 1 ] === b[ j - 1 ]
          ? previousRow[ j - 1 ] + 1
          : Math.max(
              previousRow[ j ], currentRow[ j - 1 ] 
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

  const lcsLength = longestCommonSubsequenceLength(
    sortedA, sortedB 
  );
  const ratio = ( ( 2 * lcsLength ) / totalLength ) * 100;

  return Math.min(
    100, ratio 
  );
}
