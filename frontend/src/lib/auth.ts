import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcrypt";

import { prisma } from "#@/lib/prisma";

/**
 * Thrown from `authorize()` when the user must complete a password reset
 * before logging in. A *plain* `throw new Error(...)` would NOT work here:
 * NextAuth v5 only preserves a distinguishable signal for errors it
 * recognizes — any other thrown error gets collapsed into a generic
 * "Configuration" redirect (`/api/auth/error?error=Configuration`) with the
 * real message logged server-side only, never exposed to the client (by
 * design, to avoid leaking internal exception details). `CredentialsSignin`
 * is the documented escape hatch: subclassing it and setting `code` makes
 * that code show up as `?code=MUST_RESET_PASSWORD` in the redirect URL (and
 * as `code` on the client-side `signIn()` result when called with
 * `redirect: false`), which is exactly what the (future, S4) login UI needs
 * to special-case and redirect to the reset flow instead of showing a
 * generic "invalid credentials" message. Verified end-to-end against a
 * running dev server during this stage's smoke test.
 */
class MustResetPasswordError extends CredentialsSignin {
  code = "MUST_RESET_PASSWORD";
}

/**
 * NextAuth v5 (`next-auth@beta`) config. Credentials provider only — no
 * OAuth. JWT session strategy (no NextAuth Prisma adapter / DB session
 * tables; see prisma/schema.prisma's comment on this).
 *
 * `authorize()` never reveals *why* a login failed (unknown email vs. wrong
 * password are both a plain `null`) except for the one deliberate exception
 * above.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email;
        const password = credentials?.password;

        if (typeof email !== "string" || typeof password !== "string") {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email },
        });

        // No user, or no bcrypt hash set yet (legacy account not migrated,
        // or a freshly-invited user who hasn't completed a password reset)
        // — invalid credentials, don't leak which case.
        if (!user || !user.passwordHash) {
          return null;
        }

        if (user.mustResetPassword) {
          throw new MustResetPasswordError();
        }

        const passwordMatches = await bcrypt.compare(
          password,
          user.passwordHash,
        );

        if (!passwordMatches) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          businessId: user.businessId,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      // `user` is only present on first sign-in (the object returned from
      // `authorize()` above) — embed the fields the rest of the app needs
      // off the token from then on.
      if (user) {
        token.userId = user.id;
        token.role = user.role;
        token.businessId = user.businessId;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId;
        session.user.role = token.role;
        session.user.businessId = token.businessId;
      }
      return session;
    },
  },
});
