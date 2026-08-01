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

const createPlateSchema = z.object( {
  name: z.string()
    .trim()
    .min(
      1, 'Name is required.' 
    ),
  sellingPrice: z.number()
    .min( 0 )
    .default( 0 ),
  ingredients: z
    .array( ingredientSchema )
    .min(
      1, 'At least one ingredient is required.' 
    )
    .refine(
      ( items ) => {
        return items.some( ( item ) => {
          return item.description.trim().length > 0;
        } );
      }, {
        message: 'At least one ingredient is required.',
      } 
    ),
} );

/**
 * Business-scoped plate list with cost/margin computed against the
 * business's full COGS line-item history — ports `plates.py`'s
 * `load_plates` + `calculate_plate_cost` combo used to render the Plates
 * screen's cards. Every plate is recomputed on every request (no caching)
 * since it's a cheap in-memory calc once line items/plates are loaded.
 */
export async function GET() {
  const result = await requireSession();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  const {
    businessId
  } = session.user;

  const [
    lineItems,
    plates
  ] = await Promise.all( [
    prisma.lineItem.findMany( {
      where: {
        businessId 
      },
      select: {
        description: true,
        category   : true,
        unitPrice  : true,
        date       : true 
      },
    } ),
    prisma.plate.findMany( {
      where: {
        businessId 
      },
      include: {
        ingredients: true 
      },
      orderBy: {
        createdAt: 'asc' 
      },
    } ),
  ] );

  const prices = getLatestPrices( lineItems.map( ( item ) => {
    return {
      description: item.description,
      category   : item.category,
      unitPrice  : item.unitPrice.toString(),
      date       : item.date,
    };
  } ), );

  const results = plates.map( ( plate ) => {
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

    return {
      id: plate.id,
      ...cost 
    };
  } );

  return Response.json( {
    plates: results 
  } );
}

/**
 * Creates a plate + its ingredients. Ports `plates.py`'s `save_plate` +
 * `app.py`'s "New Menu Item" validation (name required, at least one
 * non-empty ingredient description required, `app.py:522-529`).
 */
export async function POST( request: Request ) {
  const result = await requireSession();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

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

  const parsed = createPlateSchema.safeParse( body );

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

  const {
    businessId
  } = session.user;

  const plate = await prisma.$transaction( async ( tx ) => {
    const created = await tx.plate.create( {
      data: {
        businessId,
        name        : parsed.data.name,
        sellingPrice: parsed.data.sellingPrice,
      },
    } );

    await tx.ingredient.createMany( {
      data: parsed.data.ingredients.map( ( ingredient ) => {
        return {
          plateId    : created.id,
          description: ingredient.description,
          quantityKg : ingredient.quantityKg,
        };
      } ),
    } );

    return created;
  } );

  return Response.json(
    {
      plateId: plate.id 
    }, {
      status: 201 
    } 
  );
}
