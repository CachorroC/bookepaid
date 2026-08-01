import { Suspense } from "react";

import { ResetConfirmForm } from "./ResetConfirmForm";

export default function ResetPasswordConfirmPage() {
  return (
    // useSearchParams (reads the `?token=` from the reset-link/dev banner)
    // requires a Suspense boundary here too.
    <Suspense fallback={null}>
      <ResetConfirmForm />
    </Suspense>
  );
}
