import { z } from 'zod';

import { requireSession } from '#@/lib/auth-guards';
import { calculatePlateCost, getLatestPrices } from '#@/lib/plate-cost';
import { prisma } from '#@/lib/prisma';
import { LineItemCategory as PrismaLineItemCategory } from '#@/generated/prisma/enums';

// NOTE: `runtime` route segment config is unsupported when
// `cacheComponents: true` (set in next.config.ts) — see
// `src/app/api/auth/[...nextauth]/route.ts` for the full explanation.

const CATEGORIES = [
  'COGS',
  'Packaging',
  'Labour',
  'Overhead',
  'Other'
] as const;

/**
 * The app-level category strings (matching the exact-case values Gemini's
 * extraction prompt uses, and the DB's `@map`-ed values) differ from the
 * Prisma-generated TS enum's SCREAMING_CASE member names — `schema.prisma`'s
 * `LineItemCategory` enum maps e.g. `PACKAGING -> "Packaging"` for the DB
 * column, but the *TS-side* enum value is the SCREAMING_CASE key. This maps
 * one to the other for writes.
 */
const CATEGORY_TO_PRISMA: Record<
  ( typeof CATEGORIES )[number],
  PrismaLineItemCategory
> = {
  COGS     : PrismaLineItemCategory.COGS,
  Packaging: PrismaLineItemCategory.PACKAGING,
  Labour   : PrismaLineItemCategory.LABOUR,
  Overhead : PrismaLineItemCategory.OVERHEAD,
  Other    : PrismaLineItemCategory.OTHER,
};

const lineItemInputSchema = z.object( {
  description: z.string()
    .trim()
    .min( 1 ),
  quantity: z.number(),
  unit    : z.string()
    .trim()
    .min( 1 ),
  unitPrice: z.number(),
  total    : z.number(),
  date     : z.string()
    .trim()
    .min( 1 ),
  category: z.enum( CATEGORIES ),
} );

const confirmSchema = z.object( {
  invoiceNumber: z.string()
    .trim()
    .min( 1 ),
  supplier: z.string()
    .trim()
    .min( 1 ),
  date: z.string()
    .trim()
    .min( 1 ),
  lineItems: z.array( lineItemInputSchema )
    .min( 1 ),
} );

/**
 * Saves a (possibly user-edited) reviewed invoice-extraction result. Ports
 * `backend/app.py`'s confirm handler + `backend/data.py`'s
 * `save_invoice`/`save_line_items`/`snapshot_plate_costs`: inserts the
 * `Invoice` + `LineItem` rows, then synchronously recomputes plate costs
 * against the *entire* business COGS history (not just this invoice) and
 * snapshots a `PlateHistory` row, dated to the invoice's date, for every
 * plate whose ingredients fully resolve to a price — exactly Python's
 * "only snapshot if totalCost > 0 and nothing unmatched" rule.
 */
export async function POST(
  request: Request,
  {
    params 
  }: { params: Promise<{ jobId: string }> },
) {
  const result = await requireSession();

  if ( result instanceof Response ) {
    return result;
  }

  const {
    session 
  } = result;

  const {
    jobId 
  } = await params;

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

  const parsed = confirmSchema.safeParse( body );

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

  const job = await prisma.invoiceJob.findUnique( {
    where: {
      id: jobId 
    } 
  } );

  if (
    !job
    || job.businessId !== session.user.businessId
    || job.sourceType !== 'INVOICE'
  ) {
    return Response.json(
      {
        error: 'Job not found.' 
      }, {
        status: 404 
      } 
    );
  }

  if ( job.status !== 'DONE' ) {
    return Response.json(
      {
        error: 'This job hasn\'t finished processing yet.' 
      },
      {
        status: 409 
      },
    );
  }

  const {
    businessId
  } = session.user;
  const invoiceDate = new Date( parsed.data.date );

  const invoiceId = await prisma.$transaction( async ( tx ) => {
    const invoice = await tx.invoice.create( {
      data: {
        businessId,
        invoiceNumber: parsed.data.invoiceNumber,
        supplier     : parsed.data.supplier,
        date         : invoiceDate,
        filename     : job.originalFilename,
        storagePath  : job.storagePath,
        storageBucket: job.storageBucket,
      },
    } );

    await tx.lineItem.createMany( {
      data: parsed.data.lineItems.map( ( item ) => {
        return {
          invoiceId  : invoice.id,
          businessId,
          description: item.description,
          quantity   : item.quantity,
          unit       : item.unit,
          unitPrice  : item.unitPrice,
          total      : item.total,
          category   : CATEGORY_TO_PRISMA[ item.category ],
          date       : new Date( item.date ),
        };
      } ),
    } );

    await tx.invoiceJob.update( {
      where: {
        id: job.id 
      },
      data: {
        invoiceId: invoice.id 
      },
    } );

    // Snapshot plate costs against the business's FULL line-item history
    // (not just this invoice) — mirrors `snapshot_plate_costs` reloading
    // everything before recomputing.
    const allLineItems = await tx.lineItem.findMany( {
      where: {
        businessId 
      },
      select: {
        description: true,
        category   : true,
        unitPrice  : true,
        date       : true 
      },
    } );
    const prices = getLatestPrices( allLineItems.map( ( item ) => {
      return {
        description: item.description,
        category   : item.category,
        unitPrice  : item.unitPrice.toString(),
        date       : item.date,
      };
    } ), );

    const plates = await tx.plate.findMany( {
      where: {
        businessId 
      },
      include: {
        ingredients: true 
      },
    } );

    for ( const plate of plates ) {
      const costResult = calculatePlateCost(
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

      if ( costResult.totalCost > 0 && !costResult.hasUnmatched ) {
        await tx.plateHistory.create( {
          data: {
            businessId,
            plateId  : plate.id,
            plateName: plate.name,
            date     : invoiceDate,
            cost     : costResult.totalCost,
          },
        } );
      }
    }

    return invoice.id;
  } );

  return Response.json(
    {
      invoiceId 
    }, {
      status: 201 
    } 
  );
}
