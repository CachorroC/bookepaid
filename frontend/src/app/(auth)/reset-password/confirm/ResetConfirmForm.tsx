"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { Alert } from "#@/components/ui/Alert/Alert";
import { Button } from "#@/components/ui/Button/Button";
import { FormField } from "#@/components/ui/FormField/FormField";
import { Input } from "#@/components/ui/Input/Input";
import { fieldErrorsFrom, resetConfirmSchema } from "#@/lib/validation/auth";

import styles from "./ResetConfirmForm.module.css";

const REDIRECT_DELAY_MS = 1500;

export function ResetConfirmForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [succeeded, setSucceeded] = useState(false);

  useEffect(() => {
    if (!succeeded) return;
    const timer = setTimeout(() => {
      router.push("/login?reset=success");
    }, REDIRECT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [succeeded, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const parsed = resetConfirmSchema.safeParse({
      token,
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      setFieldErrors(fieldErrorsFrom(parsed.error));
      return;
    }
    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch("/api/auth/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: parsed.data.token,
          newPassword: parsed.data.newPassword,
        }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setFormError(
          body?.error ?? "Could not reset your password. Please try again.",
        );
        setSubmitting(false);
        return;
      }

      setSucceeded(true);
    } catch {
      setFormError("Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <>
        <div className={styles.header}>
          <h1 className={styles.title}>Reset link invalid</h1>
        </div>
        <Alert tone="negative" title="Missing reset token">
          This link is missing its reset token. Request a new one from the
          sign-in page.
        </Alert>
        <p className={styles.footer}>
          <a href="/reset-password">Request a new link</a>
        </p>
      </>
    );
  }

  if (succeeded) {
    return (
      <>
        <div className={styles.header}>
          <h1 className={styles.title}>Password updated</h1>
        </div>
        <Alert tone="positive" title="You're all set">
          Your password has been reset. Redirecting you to sign in…
        </Alert>
      </>
    );
  }

  return (
    <>
      <div className={styles.header}>
        <h1 className={styles.title}>Set a new password</h1>
        <p className={styles.subtitle}>
          Choose a new password for your account.
        </p>
      </div>

      {formError ? (
        <Alert tone="negative" title="Couldn't reset password">
          {formError}
        </Alert>
      ) : null}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <FormField
          label="New password"
          htmlFor="new-pw"
          required
          error={fieldErrors.newPassword}
        >
          <Input
            id="new-pw"
            type="password"
            icon="lock"
            placeholder="••••••••"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            disabled={submitting}
          />
        </FormField>
        <FormField
          label="Confirm new password"
          htmlFor="confirm-pw"
          required
          error={fieldErrors.confirmPassword}
        >
          <Input
            id="confirm-pw"
            type="password"
            icon="lock"
            placeholder="••••••••"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            disabled={submitting}
          />
        </FormField>
        <Button type="submit" size="lg" block loading={submitting}>
          Set new password
        </Button>
      </form>

      <p className={styles.footer}>
        <a href="/login">Back to sign in</a>
      </p>
    </>
  );
}

export default ResetConfirmForm;
