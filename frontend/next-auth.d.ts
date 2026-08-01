import type { UserRole } from "#@/generated/prisma/client";

/**
 * Module augmentation for `next-auth` (v5 / `next-auth@beta`) so
 * `session.user.{id,role,businessId}` and `token.{userId,role,businessId}`
 * are properly typed everywhere instead of falling back to `any`.
 *
 * The `authorize()` callback in `src/lib/auth.ts` returns a plain object
 * shaped like this augmented `User`; the `jwt`/`session` callbacks copy
 * those fields onto the token/session respectively.
 */
declare module "next-auth" {
  interface User {
    id: string;
    role: UserRole;
    businessId: string;
  }

  interface Session {
    user: {
      id: string;
      role: UserRole;
      businessId: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

// NextAuth's own `session`/`jwt` callback signatures type the `token`
// parameter against `JWT` imported from `@auth/core/jwt` (not `next-auth`
// itself, and not the `next-auth/jwt` re-export barrel — augmenting that
// barrel does NOT merge with the underlying interface). `@auth/core` is
// only a transitive dependency (of `next-auth`), so under pnpm's strict
// node_modules layout TypeScript can't resolve `@auth/core/jwt` as a real
// module from this project and silently creates a disconnected ambient
// module instead — hence `@auth/core` is pinned as an explicit (dev)
// dependency in package.json purely so this augmentation actually merges.
declare module "@auth/core/jwt" {
  interface JWT {
    userId: string;
    role: UserRole;
    businessId: string;
  }
}
