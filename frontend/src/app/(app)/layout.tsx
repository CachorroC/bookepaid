import type { ReactNode } from 'react';

import { AppShell } from '#@/components/AppShell/AppShell';

/**
 * Route-segment layout for the authenticated app chrome (dashboard,
 * invoices, plates, settings). `proxy.ts` already redirects unauthenticated
 * requests to these prefixes to `/login` before they ever reach here, so
 * this layout only needs to provide the `AppShell` chrome itself — matching
 * how `(auth)/layout.tsx` and `onboarding/layout.tsx` each own exactly one
 * concern (chrome, not auth enforcement).
 */
export default function Layout( {
  children
}: { children: ReactNode } ) {
  return <AppShell>{children}</AppShell>;
}
