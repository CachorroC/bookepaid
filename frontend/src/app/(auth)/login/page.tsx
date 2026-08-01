import { Suspense } from "react";

import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    // useSearchParams (read inside LoginForm, for `callbackUrl`) requires a
    // Suspense boundary for static rendering under this app's
    // `cacheComponents: true` config.
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
