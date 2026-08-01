"use client";

import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";

import { Alert } from "#@/components/ui/Alert/Alert";
import { Button } from "#@/components/ui/Button/Button";
import { FormField } from "#@/components/ui/FormField/FormField";
import { Input } from "#@/components/ui/Input/Input";
import { fieldErrorsFrom, resetRequestSchema } from "#@/lib/validation/auth";

import styles from "./ResetRequestForm.module.css";

// The request route's token TTL (see
// `src/app/api/auth/password-reset/request/route.ts`'s `RESET_TOKEN_TTL_MS`)
// — kept in sync by hand so the "Check your inbox" copy matches reality.
const RESET_TOKEN_TTL_MINUTES = 60;

export function ResetRequestForm() {
  const searchParams = useSearchParams();

  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  // Only present in this dev build's temporary stand-in for real email
  // delivery — see the request route's comment. Shown so the flow is
  // testable end-to-end without an inbox.
  const [devToken, setDevToken] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const parsed = resetRequestSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldErrors(fieldErrorsFrom(parsed.error));
      return;
    }
    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/password-reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const body = (await response.json().catch(() => null)) as {
        error?: string;
        resetToken?: string;
      } | null;

      if (!response.ok) {
        setFormError(body?.error ?? "Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }

      setDevToken(body?.resetToken ?? null);
      setSent(true);
    } catch {
      setFormError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className={styles.header}>
        <h1 className={styles.title}>Reset your password</h1>
        <p className={styles.subtitle}>
          {sent
            ? "Check the email below to continue."
            : "Enter the email on your account and we'll send you a reset link."}
        </p>
      </div>

      {sent ? (
        <>
          <Alert tone="positive" title="Check your inbox">
            We sent a reset link to {email}. It expires in{" "}
            {RESET_TOKEN_TTL_MINUTES} minutes.
          </Alert>
          {devToken ? (
            <Alert tone="info" title="Development mode">
              No email delivery is wired up yet — use this link to continue
              testing:{" "}
              <a
                href={`/reset-password/confirm?token=${encodeURIComponent(devToken)}`}
              >
                Set a new password
              </a>
            </Alert>
          ) : null}
        </>
      ) : (
        <>
          {formError ? (
            <Alert tone="negative" title="Couldn't send reset link">
              {formError}
            </Alert>
          ) : null}
          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <FormField
              label="Work email"
              htmlFor="reset-email"
              required
              error={fieldErrors.email}
            >
              <Input
                id="reset-email"
                type="email"
                icon="mail"
                placeholder="you@cafe.com.au"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={submitting}
              />
            </FormField>
            <Button type="submit" size="lg" block loading={submitting}>
              Send reset link
            </Button>
          </form>
        </>
      )}

      <p className={styles.footer}>
        <a href="/login">Back to sign in</a>
      </p>
    </>
  );
}

export default ResetRequestForm;
