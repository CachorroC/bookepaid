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

declare module "@auth/core/jwt" {
  interface JWT {
    userId: string;
    role: UserRole;
    businessId: string;
  }
}
