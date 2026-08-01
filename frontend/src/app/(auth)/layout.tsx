import { AuthLayout } from "#@/components/AuthLayout/AuthLayout";

/**
 * Route-group layout for the pre-auth screens (`/login`, `/reset-password`,
 * `/reset-password/confirm`). Opts these routes out of `AppShell` (the
 * authenticated app chrome) and wraps them in the centered-column auth
 * shell instead, matching the prototype's dedicated Auth/Reset layout.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <AuthLayout>{children}</AuthLayout>;
}
