import { z } from "zod";

/**
 * Client-side mirrors of the zod schemas in the auth API routes
 * (`src/app/api/auth/{signup,password-reset/request,password-reset/confirm}/route.ts`),
 * kept in sync by hand — used to show inline validation errors before a
 * request is even sent. The server re-validates independently; these only
 * exist for UX.
 */

export const signupSchema = z.object({
  businessName: z.string().trim().min(1, "Business name is required."),
  businessType: z.string().trim().min(1, "Restaurant type is required."),
  ownerName: z.string().trim().min(1, "Owner name is required."),
  email: z.email({ error: "Enter a valid email address." }).trim(),
  password: z.string().min(8, "Password must be at least 8 characters."),
});
export type SignupInput = z.infer<typeof signupSchema>;

export const signinSchema = z.object({
  email: z.email({ error: "Enter a valid email address." }).trim(),
  password: z.string().min(1, "Password is required."),
});
export type SigninInput = z.infer<typeof signinSchema>;

export const resetRequestSchema = z.object({
  email: z.email({ error: "Enter a valid email address." }).trim(),
});
export type ResetRequestInput = z.infer<typeof resetRequestSchema>;

export const resetConfirmSchema = z
  .object({
    token: z.string().trim().min(1, "Reset token is required."),
    newPassword: z.string().min(8, "Password must be at least 8 characters."),
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    error: "Passwords do not match.",
    path: ["confirmPassword"],
  });
export type ResetConfirmInput = z.infer<typeof resetConfirmSchema>;

/** Restaurant type options for the signup form's Select (static list — the
 * real `/api/onboarding/restaurant-types` endpoint is S5 scope). */
export const RESTAURANT_TYPE_OPTIONS = [
  { value: "Cafe", label: "Cafe" },
  { value: "Restaurant", label: "Restaurant" },
  { value: "Bakery", label: "Bakery" },
  { value: "Bar", label: "Bar" },
  { value: "Food truck", label: "Food truck" },
  { value: "Catering", label: "Catering" },
  { value: "Other", label: "Other" },
];

/** Flattens a zod `safeParse` failure into a `{ field: message }` map, using
 * the first issue per top-level field (good enough for single-line inline
 * errors under each form field). */
export function fieldErrorsFrom(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && !errors[key]) {
      errors[key] = issue.message;
    }
  }
  return errors;
}
