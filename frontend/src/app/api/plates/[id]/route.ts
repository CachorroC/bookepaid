import { z } from 'zod';

import { requireSession } from '#@/lib/auth-guards';
import { calculatePlateCost, getLatestPrices } from '#@/lib/plate-cost';
import { prisma } from '#@/lib/prisma';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

const ingredientSchema = z.object( {
  description: z.string()
    .trim()
    .min( 1 ),
  quantityKg: z.number()
    .min( 0 ),
} );

const updatePlateSchema = z.object( {
  name: z.string()
    .trim()
    .min(
      1, 'Name is required.' 
    ),
  sellingPrice: z.number()
    .min( 0 ),
  ingredients: z
    .array( ingredientSchema )
    .min(
      1, 'At least one ingredient is required.' 
    ),
} );

async function loadOwnedPlate(
  id: string, businessId: string 
) {
  const plate = await prisma.plate.findUnique( {
    where: {
      id 
    },
    include: {
      ingredients: true 
    },
  } );

  if ( !plate || plate.businessId !== businessId ) {
    return null;
  }

  return plate;
}

/** Single plate with its computed cost breakdown — backs the plate editor screen. */
export async function GET(
  _request: Request,
  {
    params 
  }: { params: Promise<{ id: string }> },
) {
  const result = await requireSession();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  const {
    id 
  } = await params;
  const plate = await loadOwnedPlate(
    id, session.user.businessId 
  );

  if ( !plate ) {
    return Response.json(
      {
        error: 'Plate not found.' 
      }, {
        status: 404 
      } 
    );
  }

  const lineItems = await prisma.lineItem.findMany( {
    where: {
      businessId: session.user.businessId 
    },
    select: {
      description: true,
      category   : true,
      unitPrice  : true,
      date       : true 
    },
  } );
  const prices = getLatestPrices( lineItems.map( ( item ) => {
    return {
      description: item.description,
      category   : item.category,
      unitPrice  : item.unitPrice.toString(),
      date       : item.date,
    };
  } ), );

  const cost = calculatePlateCost(
    {
      name        : plate.name,
      sellingPrice: plate.sellingPrice.toString(),
      ingredients : plate.ingredients.map( ( ingredient ) => {
        return {
          description: ingredient.description,
          quantityKg : ingredient.quantityKg.toString(),
        };
      } ),
    },
    prices,
  );

  return Response.json( {
    id          : plate.id,
    name        : plate.name,
    sellingPrice: Number( plate.sellingPrice ),
    // Raw ingredient rows (with quantityKg) for the editor form — separate
    // from `cost.breakdown`, which only carries the computed cost/match
    // fields per ingredient, not the editable quantity.
    ingredients : plate.ingredients.map( ( ingredient ) => {
      return {
        description: ingredient.description,
        quantityKg : Number( ingredient.quantityKg ),
      };
    } ),
    cost: {
      id: plate.id,
      ...cost 
    },
  } );
}

/**
 * Full-replace update, mirroring `plates.py`'s `update_plate` — the
 * ingredient list is always replaced wholesale (delete then re-insert),
 * never patched incrementally, since the Python app's "Save Changes"
 * always sends the complete edited form. `sellingPrice` changes are
 * owner-only (§B.3 of the implementation plan — a deliberate 403 rather
 * than the Python app's silent "keep existing price for non-owners").
 */
export async function PATCH(
  request: Request,
  {
    params 
  }: { params: Promise<{ id: string }> },
) {
  const result = await requireSession();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  const {
    id 
  } = await params;
  const plate = await loadOwnedPlate(
    id, session.user.businessId 
  );

  if ( !plate ) {
    return Response.json(
      {
        error: 'Plate not found.' 
      }, {
        status: 404 
      } 
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      {
        error: 'Invalid JSON body.' 
      }, {
        status: 400 
      } 
    );
  }

  const parsed = updatePlateSchema.safeParse( body );

  if ( !parsed.success ) {
    return Response.json(
      {
        error : 'Validation failed.',
        issues: z.treeifyError( parsed.error ) 
      },
      {
        status: 400 
      },
    );
  }

  const priceChanged
    = parsed.data.sellingPrice !== Number( plate.sellingPrice );

  if ( priceChanged && session.user.role !== 'OWNER' ) {
    return Response.json(
      {
        error: 'Only owners can change the selling price.' 
      },
      {
        status: 403 
      },
    );
  }

  await prisma.$transaction( async ( tx ) => {
    await tx.plate.update( {
      where: {
        id: plate.id 
      },
      data: {
        name        : parsed.data.name,
        sellingPrice: parsed.data.sellingPrice,
      },
    } );

    await tx.ingredient.deleteMany( {
      where: {
        plateId: plate.id 
      } 
    } );
    await tx.ingredient.createMany( {
      data: parsed.data.ingredients.map( ( ingredient ) => {
        return {
          plateId    : plate.id,
          description: ingredient.description,
          quantityKg : ingredient.quantityKg,
        };
      } ),
    } );
  } );

  return Response.json( {
    ok: true 
  } );
}

/** Deletes a plate and its ingredients (both roles — matches `plates.py:103-109`, no role gate). */
export async function DELETE(
  _request: Request,
  {
    params 
  }: { params: Promise<{ id: string }> },
) {
  const result = await requireSession();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  const {
    id 
  } = await params;
  const plate = await loadOwnedPlate(
    id, session.user.businessId 
  );

  if ( !plate ) {
    return Response.json(
      {
        error: 'Plate not found.' 
      }, {
        status: 404 
      } 
    );
  }

  await prisma.$transaction( [
    prisma.ingredient.deleteMany( {
      where: {
        plateId: plate.id 
      } 
    } ),
    prisma.plate.delete( {
      where: {
        id: plate.id 
      } 
    } ),
  ] );

  return Response.json( {
    ok: true 
  } );
}
