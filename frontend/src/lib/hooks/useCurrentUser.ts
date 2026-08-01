'use client';

import { useEffect, useState } from 'react';

export interface CurrentUser {
  id        : string;
  role      : 'OWNER' | 'MANAGER';
  businessId: string;
}

/**
 * Reads the current session client-side via NextAuth's built-in
 * `/api/auth/session` endpoint, without needing a `SessionProvider` (the
 * app has never wired one in — `signIn`/`signOut` work standalone, and
 * pulling in a provider just for this one `role` read is more
 * infrastructure than the plates screens need). Returns `null` while
 * loading or if unauthenticated (shouldn't happen under `proxy.ts`'s
 * route protection, but the type reflects the fetch's honest state).
 */
export function useCurrentUser(): CurrentUser | null {
  const [
    user,
    setUser
  ] = useState<CurrentUser | null>( null );

  useEffect(
    () => {
      let cancelled = false;
      fetch( '/api/auth/session' )
        .then( ( response ) => {
          return ( response.ok
            ? response.json()
            : null );
        } )
        .then( ( data: { user?: CurrentUser } | null ) => {
          if ( !cancelled && data?.user ) {
            setUser( data.user );
          }
        } )
        .catch( () => {
        // Non-fatal — screens should degrade to the least-privileged view.
        } );

      return () => {
        cancelled = true;
      };
    }, [] 
  );

  return user;
}
