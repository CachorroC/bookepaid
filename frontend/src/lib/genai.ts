import 'server-only';

import { FinishReason, GoogleGenAI, createPartFromBase64 } from '@google/genai';
import { z } from 'zod';

/**
 * Google GenAI (Gemini) client singleton. Reused by S6 (invoice extraction) as well
 * as this stage's onboarding menu generation/extraction.
 *
 * NOTE (S5): `GEMINI_API_KEY` in `.env.local` is still a placeholder value — real
 * calls through this client will fail with an authentication error until a real key
 * is provided. The job pipeline (`src/lib/jobs/process-onboarding-job.ts`) is built
 * to catch that failure and surface it as a `FAILED` job with a clear error message
 * rather than crashing — verified live during this stage.
 */
let client: GoogleGenAI | null = null;

export function getGenAIClient (): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;

  if ( !apiKey ) {
    throw new Error( 'GEMINI_API_KEY missing' );
  }   // fail loudly instead of silently falling back to ADC

  if ( !client ) {
    client = new GoogleGenAI( {
      apiKey
    } );
  }

  return client;
}

/**
 * Model choice: `backend/plates.py` / `backend/invoice.py` hardcode Claude's Sonnet
 * tier for these extraction/generation tasks — a deliberate cost-conscious choice
 * (not the top-tier model) rather than an oversight. Porting that same cost/quality
 * intent to Gemini's fast tier keeps the same tradeoff.
 */
export const GEMINI_MODEL = 'gemini-2.5-flash';

const MAX_TOKENS_GENERATE = 2048;
const MAX_TOKENS_EXTRACT = 4096;

// ---------------------------------------------------------------------------
// Shared shapes
// ---------------------------------------------------------------------------

const proposedIngredientSchema = z.object( {
  description: z.string(),
  quantityKg : z.number(),
} );

const proposedPlateSchema = z.object( {
  name        : z.string(),
  sellingPrice: z.number()
    .optional(),
  ingredients: z.array( proposedIngredientSchema ),
} );

const proposedPlatesResponseSchema = z.object( {
  plates: z.array( proposedPlateSchema ),
} );

export type ProposedIngredient = z.infer<typeof proposedIngredientSchema>;

export type ProposedPlate = z.infer<typeof proposedPlateSchema>;

/**
 * JSON Schema counterpart of `proposedPlatesResponseSchema`, for
 * `config.responseJsonSchema` (structured outputs). Chosen over the Python
 * backend's fragile ```json fence-stripping + `json.loads()`` approach
 * (`raw.strip().removeprefix("```json")...`) — the installed SDK (`@google/genai`
 * 2.15.0) supports `responseMimeType: "application/json"` + `responseJsonSchema`
 * cleanly on `models.generateContent`, guaranteeing the response is valid JSON
 * matching this shape, so no markdown-fence parsing is needed at all. The zod
 * schema above is kept as a belt-and-suspenders runtime validation of the
 * (already-guaranteed) shape before it's trusted as `ProposedPlate[]`.
 */
const PLATES_JSON_SCHEMA = {
  type      : 'object',
  properties: {
    plates: {
      type : 'array',
      items: {
        type      : 'object',
        properties: {
          name: {
            type: 'string'
          },
          sellingPrice: {
            type: 'number'
          },
          ingredients: {
            type : 'array',
            items: {
              type      : 'object',
              properties: {
                description: {
                  type: 'string'
                },
                quantityKg: {
                  type: 'number'
                },
              },
              required: [
                'description',
                'quantityKg'
              ],
              additionalProperties: false,
            },
          },
        },
        required: [
          'name',
          'ingredients'
        ],
        additionalProperties: false,
      },
    },
  },
  required: [
    'plates'
  ],
  additionalProperties: false,
} as const;

const REFUSAL_FINISH_REASONS: Set<FinishReason> = new Set( [
  FinishReason.SAFETY,
  FinishReason.PROHIBITED_CONTENT,
] );

function parsePlatesResponse( response: Awaited<ReturnType<GoogleGenAI['models']['generateContent']>>, ): ProposedPlate[] {
  const finishReason = response.candidates?.[ 0 ]?.finishReason;

  if ( finishReason && REFUSAL_FINISH_REASONS.has( finishReason ) ) {
    throw new Error( 'Gemini declined to process this request (safety refusal).', );
  }

  const {
    text
  } = response;

  if ( !text ) {
    throw new Error( 'Gemini\'s response contained no text content.' );
  }

  let parsedJson: unknown;

  try {
    parsedJson = JSON.parse( text );
  } catch {
    throw new Error( `Could not parse Gemini's response as JSON: ${ text.slice(
      0, 500
    ) }`, );
  }

  const validated = proposedPlatesResponseSchema.safeParse( parsedJson );

  if ( !validated.success ) {
    throw new Error( `Gemini's response didn't match the expected shape: ${ validated.error.message }`, );
  }

  return validated.data.plates;
}

// ---------------------------------------------------------------------------
// Menu generation from a restaurant type (ports backend/plates.py's
// generate_plates_for_restaurant)
// ---------------------------------------------------------------------------

export async function generatePlatesForRestaurantType( restaurantType: string, ): Promise<ProposedPlate[]> {
  const ai = getGenAIClient();

  const response = await ai.models.generateContent( {
    model   : GEMINI_MODEL,
    contents: `You are helping set up a food cost tracking app for a ${ restaurantType }.
Generate 8 typical menu items for this type of business.
Return a JSON object with a "plates" array. Each plate object must have:
- name (string): the menu item name
- ingredients (array): list of ingredient objects, each with:
  - description (string): ingredient name as it would appear on a supplier invoice
  - quantityKg (number): typical quantity in kg used per serving`,
    config: {
      responseMimeType  : 'application/json',
      responseJsonSchema: PLATES_JSON_SCHEMA,
      maxOutputTokens   : MAX_TOKENS_GENERATE,
    },
  } );

  return parsePlatesResponse( response );
}

// ---------------------------------------------------------------------------
// Menu extraction from an uploaded photo/PDF (ports backend/plates.py's
// extract_plates_from_menu)
// ---------------------------------------------------------------------------

export interface ExtractedLineItem {
  description  : string;
  quantity     : number;
  unit         : 'kg' | 'L' | 'unit';
  unitPrice    : number;
  total        : number;
  date         : string;
  invoiceNumber: string;
  supplier     : string;
  category     : 'COGS' | 'Packaging' | 'Labour' | 'Overhead' | 'Other';
}

const extractedLineItemSchema = z.object( {
  description: z.string(),
  quantity   : z.number(),
  unit       : z.enum( [
    'kg',
    'L',
    'unit'
  ] ),
  unitPrice    : z.number(),
  total        : z.number(),
  date         : z.string(),
  invoiceNumber: z.string(),
  supplier     : z.string(),
  category     : z.enum( [
    'COGS',
    'Packaging',
    'Labour',
    'Overhead',
    'Other'
  ] ),
} );

const extractedInvoiceResponseSchema = z.object( {
  lineItems: z.array( extractedLineItemSchema ),
} );

/**
 * JSON Schema counterpart of `extractedInvoiceResponseSchema`, mirroring
 * `PLATES_JSON_SCHEMA`'s structured-output approach.
 */
const INVOICE_JSON_SCHEMA = {
  type      : 'object',
  properties: {
    lineItems: {
      type : 'array',
      items: {
        type      : 'object',
        properties: {
          description: {
            type: 'string'
          },
          quantity: {
            type: 'number'
          },
          unit: {
            type: 'string',
            enum: [
              'kg',
              'L',
              'unit'
            ]
          },
          unitPrice: {
            type: 'number'
          },
          total: {
            type: 'number'
          },
          date: {
            type: 'string'
          },
          invoiceNumber: {
            type: 'string'
          },
          supplier: {
            type: 'string'
          },
          category: {
            type: 'string',
            enum: [
              'COGS',
              'Packaging',
              'Labour',
              'Overhead',
              'Other'
            ],
          },
        },
        required: [
          'description',
          'quantity',
          'unit',
          'unitPrice',
          'total',
          'date',
          'invoiceNumber',
          'supplier',
          'category',
        ],
        additionalProperties: false,
      },
    },
  },
  required: [
    'lineItems'
  ],
  additionalProperties: false,
} as const;

/**
 * Ports `backend/invoice.py`'s `PROMPT` (shared verbatim by its PDF and
 * image extraction paths — this function likewise handles both, dispatched
 * on `mimeType`). Response shape is a `{lineItems: [...]}` object rather
 * than a bare array, to fit `responseJsonSchema`'s object-root requirement.
 */
const INVOICE_EXTRACTION_PROMPT = `This is a supplier invoice (PDF or photo). Extract every line item into a JSON object with a "lineItems" array. Each line item object must have:
- description (string): the ingredient/product name ONLY — strip quantities and units from it. Example: "Onion 3 Kg" on the invoice becomes description "Onion", not "Onion 3 Kg".
- quantity (number): the numeric quantity for this line.
- unit (string): normalize to exactly one of "kg" (weight), "L" (liquid volume), or "unit" (countable items, e.g. each/dozen/case) — pick whichever this ingredient is normally costed by.
- unitPrice (number): the price per kg/L/unit (matching the "unit" field above), NOT necessarily the price printed on the invoice line if that's a per-case or per-item price for a weighed/measured good. Example: 30 eggs at an average 60g each, invoiced as a case, should be normalized to a price per kg by converting the case's total weight and price.
- total (number): the original line total as printed on the invoice.
- date (string, YYYY-MM-DD): the invoice date. Use today's date if not found on the document.
- invoiceNumber (string): the invoice number as printed. Use "UNKNOWN" if not found.
- supplier (string): the supplier/vendor name as printed. Use "UNKNOWN" if not found.
- category (string): classify this line item into exactly one of:
  - "COGS": raw ingredients, food/beverage stock, or resale goods.
  - "Packaging": boxes, bags, labels, takeaway containers.
  - "Labour": staff time, contracted services, training, consulting.
  - "Overhead": rent, utilities, equipment rental, admin, software.
  - "Other": anything that doesn't clearly fit the above.
Repeat invoiceNumber, supplier, and date on every line item (they're the same for the whole invoice).`;

async function extractLineItemsFromFilePart( filePart: ReturnType<typeof createPartFromBase64>, ): Promise<ExtractedLineItem[]> {
  const ai = getGenAIClient();

  const response = await ai.models.generateContent( {
    model   : GEMINI_MODEL,
    contents: [
      filePart,
      INVOICE_EXTRACTION_PROMPT
    ],
    config: {
      responseMimeType  : 'application/json',
      responseJsonSchema: INVOICE_JSON_SCHEMA,
      maxOutputTokens   : MAX_TOKENS_EXTRACT,
    },
  } );

  const finishReason = response.candidates?.[ 0 ]?.finishReason;

  if ( finishReason && REFUSAL_FINISH_REASONS.has( finishReason ) ) {
    throw new Error( 'Gemini declined to process this request (safety refusal).', );
  }

  const {
    text
  } = response;

  if ( !text ) {
    throw new Error( 'Gemini\'s response contained no text content.' );
  }

  let parsedJson: unknown;

  try {
    parsedJson = JSON.parse( text );
  } catch {
    throw new Error( `Could not parse Gemini's response as JSON: ${ text.slice(
      0, 500
    ) }`, );
  }

  const validated = extractedInvoiceResponseSchema.safeParse( parsedJson );

  if ( !validated.success ) {
    throw new Error( `Gemini's response didn't match the expected shape: ${ validated.error.message }`, );
  }

  return validated.data.lineItems;
}

/**
 * Extracts line items from an uploaded invoice file (PDF or photo). Ports
 * `backend/invoice.py`'s `extract_invoice`/`extract_invoice_image` — this
 * app doesn't need the PDF/image split those two functions existed for,
 * since Gemini accepts both through the same `createPartFromBase64` path.
 */
export async function extractInvoiceLineItems(
  fileBytes: Buffer,
  mimeType: string,
): Promise<ExtractedLineItem[]> {
  const base64Data = fileBytes.toString( 'base64' );
  const filePart = createPartFromBase64(
    base64Data, mimeType
  );

  return extractLineItemsFromFilePart( filePart );
}

export async function extractPlatesFromMenu(
  fileBytes: Buffer,
  mimeType: string,
): Promise<ProposedPlate[]> {
  const ai = getGenAIClient();
  const base64Data = fileBytes.toString( 'base64' );
  const filePart = createPartFromBase64(
    base64Data, mimeType
  );

  const response = await ai.models.generateContent( {
    model   : GEMINI_MODEL,
    contents: [
      filePart,
      `This is a restaurant or café menu. Extract all food and drink items.
For each item generate typical ingredients needed to make it.
Return a JSON object with a "plates" array. Each plate object must have:
- name (string): the exact menu item name as shown
- sellingPrice (number): the price shown on the menu in numeric form, 0 if not found
- ingredients (array): list of ingredient objects, each with:
  - description (string): ingredient name as it would appear on a supplier invoice
  - quantityKg (number): typical quantity in kg used per serving, be as realistic as possible (e.g. 0.15 for 150g)
Only include food and drink items, skip descriptions and categories.`,
    ],
    config: {
      responseMimeType  : 'application/json',
      responseJsonSchema: PLATES_JSON_SCHEMA,
      maxOutputTokens   : MAX_TOKENS_EXTRACT,
    },
  } );

  return parsePlatesResponse( response );
}
