import { Suspense } from "react";

import { ResetRequestForm } from "./ResetRequestForm";

export default function ResetPasswordPage() {
  return (
    // useSearchParams (read for a prefilled `?email=` from the login page's
    // MUST_RESET_PASSWORD redirect) requires a Suspense boundary here too.
    <Suspense fallback={null}>
      <ResetRequestForm />
    </Suspense>
  );
}
