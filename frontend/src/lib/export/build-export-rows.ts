import 'server-only';

import { PRISMA_TO_CATEGORY } from '#@/lib/line-item-category';
import { prisma } from '#@/lib/prisma';

export interface ExportRow {
  date         : string;
  description  : string;
  quantity     : number;
  unitPrice    : number;
  totalExGst   : number;
  gstAmount    : number;
  totalIncGst  : number;
  category     : string;
  invoiceNumber: string;
}

export interface ExportSummary {
  totalExGst : number;
  gstAmount  : number;
  totalIncGst: number;
}

export interface ExportData {
  rows        : ExportRow[];
  summary     : ExportSummary;
  invoiceCount: number;
}

/** Rounds to 2 decimal places, matching `app.py`'s `.round(2)` calls. */
function round2( value: number ): number {
  return Math.round( value * 100 ) / 100;
}

/**
 * Ports `app.py:266-302`'s export data prep exactly: date-range-filtered
 * line items, GST math `gst_amount = total*rate/(1+rate)`,
 * `total_ex_gst = total-gst_amount`, `total_inc_gst = total` — all
 * `.round(2)`. `gstRate` is the business's stored fraction (e.g. 0.10 for
 * 10%), read by the caller from `business.gstRate`.
 *
 * Deviation from Python (documented, not silent): the Python PDF export
 * uses the FULL unfiltered dataframe (no date range applied), while only
 * the CSV export was date-filtered — an inconsistency, not a deliberate
 * design choice. This rewrite applies the same `from`/`to` filter to both
 * CSV and PDF for predictable, consistent behavior.
 *
 * Also fixes `pdf_export.py`'s broken `df['invoice']` column reference
 * (line_items has no such column, only `invoice_id` — a `KeyError` in
 * production) by properly joining through to the real invoice number,
 * rather than porting the bug forward.
 */
export async function buildExportData(
  businessId: string,
  gstRate: number,
  from?: Date,
  to?: Date,
): Promise<ExportData> {
  const lineItems = await prisma.lineItem.findMany( {
    where: {
      businessId,
      ...( from || to
        ? {
            date: {
              ...( from
                ? {
                    gte: from 
                  }
                : {} ),
              ...( to
                ? {
                    lte: to 
                  }
                : {} ),
            },
          }
        : {} ),
    },
    select: {
      date       : true,
      description: true,
      quantity   : true,
      unitPrice  : true,
      total      : true,
      category   : true,
      invoiceId  : true,
      invoice    : {
        select: {
          invoiceNumber: true 
        } 
      },
    },
    orderBy: {
      date: 'asc' 
    },
  } );

  const rows: ExportRow[] = lineItems.map( ( item ) => {
    const total = Number( item.total );
    const gstAmount = round2( ( total * gstRate ) / ( 1 + gstRate ) );
    const totalExGst = round2( total - gstAmount );

    return {
      date: item.date.toISOString()
        .slice(
          0, 10 
        ),
      description  : item.description,
      quantity     : Number( item.quantity ),
      unitPrice    : Number( item.unitPrice ),
      totalExGst,
      gstAmount,
      totalIncGst  : round2( total ),
      category     : PRISMA_TO_CATEGORY[ item.category ],
      invoiceNumber: item.invoice.invoiceNumber,
    };
  } );

  const summary = rows.reduce<ExportSummary>(
    (
      acc, row 
    ) => {
      return {
        totalExGst : round2( acc.totalExGst + row.totalExGst ),
        gstAmount  : round2( acc.gstAmount + row.gstAmount ),
        totalIncGst: round2( acc.totalIncGst + row.totalIncGst ),
      };
    },
    {
      totalExGst : 0,
      gstAmount  : 0,
      totalIncGst: 0 
    },
  );

  const invoiceCount = new Set( lineItems.map( ( item ) => {
    return item.invoiceId;
  } ) ).size;

  return {
    rows,
    summary,
    invoiceCount 
  };
}
