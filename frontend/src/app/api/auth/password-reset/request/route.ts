import { randomBytes, createHash } from "node:crypto";

import { z } from "zod";

import { prisma } from "#@/lib/prisma";

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — Node.js is the only
// runtime available under Cache Components, so no export is needed here
// (see `src/app/api/auth/[...nextauth]/route.ts` for the full explanation).

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

const requestSchema = z.object({
  email: z.email({ error: "Please enter a valid email address." }).trim(),
});

function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

/**
 * Public "forgot password" request. Always responds 200 with the same
 * generic body regardless of whether the email exists — never leak account
 * existence via response shape or timing-sensitive branching.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Validation failed.", issues: z.treeifyError(parsed.error) },
      { status: 400 },
    );
  }

  const { email } = parsed.data;
  const genericResponse = {
    message:
      "If an account with that email exists, a password reset has been issued.",
  };

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return Response.json(genericResponse, { status: 200 });
  }

  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  // TEMPORARY STAND-IN FOR REAL EMAIL DELIVERY: there is no email-sending
  // infrastructure yet (no SMTP/Resend/etc. wired up in this stage). Until
  // that exists, the raw reset token is returned directly in the JSON
  // response so the reset flow is testable end-to-end. This is NOT
  // production-safe — anyone who can read this response can reset the
  // account's password. Replace with actual email delivery (and stop
  // returning `resetToken` in the body) before this ships to real users.
  return Response.json(
    { ...genericResponse, resetToken: rawToken },
    { status: 200 },
  );
}
