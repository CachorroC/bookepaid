import { createHash } from "node:crypto";

import bcrypt from "bcrypt";
import { z } from "zod";

import { prisma } from "#@/lib/prisma";

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — Node.js is the only
// runtime available under Cache Components, so no export is needed here
// (see `src/app/api/auth/[...nextauth]/route.ts` for the full explanation).

const BCRYPT_COST_FACTOR = 12;

const confirmSchema = z.object({
  token: z.string().trim().min(1, "Reset token is required."),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters long."),
});

function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

function invalidTokenResponse(): Response {
  return Response.json(
    { error: "Invalid or expired reset token." },
    { status: 400 },
  );
}

/**
 * Public reset-password confirmation. Validates the raw token from the
 * request against its stored hash, checks expiry/single-use, then in a
 * transaction: sets a new bcrypt password hash, clears
 * `mustResetPassword`, and marks the token used.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Validation failed.", issues: z.treeifyError(parsed.error) },
      { status: 400 },
    );
  }

  const { token, newPassword } = parsed.data;
  const tokenHash = hashToken(token);

  const resetToken = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (
    !resetToken ||
    resetToken.usedAt !== null ||
    resetToken.expiresAt.getTime() < Date.now()
  ) {
    return invalidTokenResponse();
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST_FACTOR);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: resetToken.userId },
      data: {
        passwordHash,
        mustResetPassword: false,
      },
    }),
    prisma.passwordResetToken.update({
      where: { id: resetToken.id },
      data: { usedAt: new Date() },
    }),
  ]);

  return Response.json(
    { message: "Password has been reset successfully." },
    { status: 200 },
  );
}
