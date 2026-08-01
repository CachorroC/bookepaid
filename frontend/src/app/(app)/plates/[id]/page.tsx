import { Suspense } from 'react';

import { PlateEditFlow } from './PlateEditFlow';

/**
 * Under `cacheComponents: true` (next.config.ts), awaiting `params` directly
 * in the page component throws "Runtime data accessed outside of Suspense"
 * — the async params-reading part must be an inner component wrapped in
 * `<Suspense>` from the page itself (same requirement class as S4's
 * `useSearchParams()` client components, but for server-side dynamic
 * route params here).
 */
async function PlateEditPageContent( {
  params,
}: {
  params: Promise<{ id: string }>;
} ) {
  const {
    id 
  } = await params;

  return <PlateEditFlow plateId={id} />;
}

export default function PlateEditPage( {
  params,
}: {
  params: Promise<{ id: string }>;
} ) {
  return (
    <main className="bp-page">
      <Suspense fallback={null}>
        <PlateEditPageContent params={params} />
      </Suspense>
    </main>
  );
}
