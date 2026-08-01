import { z } from "zod";

import { requireSession } from "#@/lib/auth-guards";
import { prisma } from "#@/lib/prisma";

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

const ingredientSchema = z.object({
  description: z.string().trim().min(1),
  quantityKg: z.number().min(0),
});

const plateSchema = z.object({
  name: z.string().trim().min(1),
  sellingPrice: z.number().min(0).default(0),
  ingredients: z.array(ingredientSchema).default([]),
});

const confirmSchema = z.object({
  plates: z.array(plateSchema).min(1, "At least one plate is required."),
});

/**
 * Bulk-creates `Plate` + `Ingredient` rows for the caller's business from
 * the (possibly user-edited) proposed-plates array — independent of
 * whether those plates came from a real Anthropic call or a hand-crafted
 * test payload (this route has no Anthropic/Storage dependency and is
 * fully verifiable without live credentials).
 */
export async function POST(request: Request) {
  const result = await requireSession();
  if (result instanceof Response) return result;
  const { session } = result;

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

  const businessId = session.user.businessId;

  const created = await prisma.$transaction(async (tx) => {
    const plateIds: { id: string; name: string }[] = [];

    for (const plate of parsed.data.plates) {
      const createdPlate = await tx.plate.create({
        data: {
          businessId,
          name: plate.name,
          sellingPrice: plate.sellingPrice,
        },
      });

      if (plate.ingredients.length > 0) {
        await tx.ingredient.createMany({
          data: plate.ingredients.map((ingredient) => ({
            plateId: createdPlate.id,
            description: ingredient.description,
            quantityKg: ingredient.quantityKg,
          })),
        });
      }

      plateIds.push({ id: createdPlate.id, name: createdPlate.name });
    }

    return plateIds;
  });

  return Response.json({ plates: created }, { status: 201 });
}
