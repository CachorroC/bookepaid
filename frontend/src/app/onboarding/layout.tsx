import { OnboardingLayout } from "#@/components/OnboardingLayout/OnboardingLayout";

/**
 * Route-segment layout for `/onboarding` — opts this route out of
 * `AppShell` (the authenticated app chrome for users who already have
 * data) in favor of the minimal top-bar-only `OnboardingLayout`, matching
 * the design prototype.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <OnboardingLayout>{children}</OnboardingLayout>;
}
