import bcrypt from "bcrypt";
import { z } from "zod";
import { Prisma } from "#@/generated/prisma/client";
import { prisma } from "#@/lib/prisma";

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — Node.js is the only
// runtime available under Cache Components, so no export is needed here
// (see `src/app/api/auth/[...nextauth]/route.ts` for the full explanation).

const BCRYPT_COST_FACTOR = 12;

const signupSchema = z.object({
  businessName: z.string().trim().min(1, "Business name is required."),
  businessType: z.string().trim().min(1, "Business type is required."),
  ownerName: z.string().trim().min(1, "Owner name is required."),
  email: z.email({ error: "Please enter a valid email address." }).trim(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long."),
});

/**
 * Public signup: creates a new `Business` + its first `User` (always
 * `role: OWNER`) in a single transaction. Fresh signups set their own
 * password immediately, so `mustResetPassword: false` (unlike existing
 * users force-migrated from the legacy sha256 scheme).
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = signupSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "Validation failed.", issues: z.treeifyError(parsed.error) },
      { status: 400 },
    );
  }

  const { businessName, businessType, ownerName, email, password } =
    parsed.data;

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    return Response.json(
      { error: "An account with this email already exists." },
      { status: 409 },
    );
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST_FACTOR);

  try {
    const user = await prisma.$transaction(async (tx) => {
      const business = await tx.business.create({
        data: {
          name: businessName,
          type: businessType,
        },
      });

      return tx.user.create({
        data: {
          name: ownerName,
          email,
          role: "OWNER",
          passwordHash,
          mustResetPassword: false,
          businessId: business.id,
        },
      });
    });

    return Response.json(
      {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        businessId: user.businessId,
        createdAt: user.createdAt,
      },
      { status: 201 },
    );
  } catch (error) {
    // Race: someone else created a user with this email between our
    // pre-check and the transaction committing.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return Response.json(
        { error: "An account with this email already exists." },
        { status: 409 },
      );
    }
    throw error;
  }
}
