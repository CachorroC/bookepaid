import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

/**
 * Anthropic SDK client singleton. Reused by S6 (invoice extraction) as well
 * as this stage's onboarding menu generation/extraction.
 *
 * NOTE (S5): `ANTHROPIC_API_KEY` in `.env.local` is still the placeholder
 * value `<anthropic-api-key>` — real calls through this client will fail
 * with an authentication error until a real key is provided. The job
 * pipeline (`src/lib/jobs/process-onboarding-job.ts`) is built to catch
 * that failure and surface it as a `FAILED` job with a clear error message
 * rather than crashing — verified live during this stage.
 */
let client: Anthropic | null = null;

export function getAnthropicClient(): Anthropic {
  if (!client) {
    client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return client;
}

/**
 * Model choice: `backend/plates.py` / `backend/invoice.py` hardcode
 * `"claude-sonnet-4-6"` (a real, active model per Anthropic's current
 * catalog) for these extraction/generation tasks — a deliberate
 * cost-conscious choice (Sonnet tier, not Opus) rather than an oversight.
 * Porting that intent forward to the *current* Sonnet-tier model rather
 * than the specific dated one keeps the same cost/quality tier while not
 * shipping a model the SDK will deprecate imminently.
 */
export const ANTHROPIC_MODEL = "claude-sonnet-5";

const MAX_TOKENS_GENERATE = 2048;
const MAX_TOKENS_EXTRACT = 4096;

// ---------------------------------------------------------------------------
// Shared shapes
// ---------------------------------------------------------------------------

const proposedIngredientSchema = z.object({
  description: z.string(),
  quantityKg: z.number(),
});

const proposedPlateSchema = z.object({
  name: z.string(),
  sellingPrice: z.number().optional(),
  ingredients: z.array(proposedIngredientSchema),
});

const proposedPlatesResponseSchema = z.object({
  plates: z.array(proposedPlateSchema),
});

export type ProposedIngredient = z.infer<typeof proposedIngredientSchema>;
export type ProposedPlate = z.infer<typeof proposedPlateSchema>;

/**
 * JSON Schema counterpart of `proposedPlatesResponseSchema`, for
 * `output_config.format` (structured outputs). Chosen over the Python
 * backend's fragile ```json fence-stripping + `json.loads()`` approach
 * (`raw.strip().removeprefix("```json")...`) — the installed SDK
 * (`@anthropic-ai/sdk` 0.115.0) supports `output_config: {format: {type:
 * "json_schema", schema}}` cleanly on the regular (non-beta) `messages.create`
 * call, guaranteeing the response is valid JSON matching this shape, so no
 * markdown-fence parsing is needed at all. The zod schema above is kept as a
 * belt-and-suspenders runtime validation of the (already-guaranteed) shape
 * before it's trusted as `ProposedPlate[]`.
 */
const PLATES_JSON_SCHEMA = {
  type: "object",
  properties: {
    plates: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          sellingPrice: { type: "number" },
          ingredients: {
            type: "array",
            items: {
              type: "object",
              properties: {
                description: { type: "string" },
                quantityKg: { type: "number" },
              },
              required: ["description", "quantityKg"],
              additionalProperties: false,
            },
          },
        },
        required: ["name", "ingredients"],
        additionalProperties: false,
      },
    },
  },
  required: ["plates"],
  additionalProperties: false,
} as const;

function parsePlatesResponse(response: Anthropic.Message): ProposedPlate[] {
  if (response.stop_reason === "refusal") {
    throw new Error(
      "Claude declined to process this request (safety refusal).",
    );
  }

  const textBlock = response.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Claude's response contained no text content.");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(textBlock.text);
  } catch {
    throw new Error(
      `Could not parse Claude's response as JSON: ${textBlock.text.slice(0, 500)}`,
    );
  }

  const validated = proposedPlatesResponseSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new Error(
      `Claude's response didn't match the expected shape: ${validated.error.message}`,
    );
  }

  return validated.data.plates;
}

// ---------------------------------------------------------------------------
// Menu generation from a restaurant type (ports backend/plates.py's
// generate_plates_for_restaurant)
// ---------------------------------------------------------------------------

export async function generatePlatesForRestaurantType(
  restaurantType: string,
): Promise<ProposedPlate[]> {
  const anthropic = getAnthropicClient();

  const response = await anthropic.messages.create({
    model: ANTHROPIC_MODEL,
    max_tokens: MAX_TOKENS_GENERATE,
    output_config: {
      format: { type: "json_schema", schema: PLATES_JSON_SCHEMA },
    },
    messages: [
      {
        role: "user",
        content: `You are helping set up a food cost tracking app for a ${restaurantType}.
Generate 8 typical menu items for this type of business.
Return a JSON object with a "plates" array. Each plate object must have:
- name (string): the menu item name
- ingredients (array): list of ingredient objects, each with:
  - description (string): ingredient name as it would appear on a supplier invoice
  - quantityKg (number): typical quantity in kg used per serving`,
      },
    ],
  });

  return parsePlatesResponse(response);
}

// ---------------------------------------------------------------------------
// Menu extraction from an uploaded photo/PDF (ports backend/plates.py's
// extract_plates_from_menu)
// ---------------------------------------------------------------------------

export async function extractPlatesFromMenu(
  fileBytes: Buffer,
  mimeType: string,
): Promise<ProposedPlate[]> {
  const anthropic = getAnthropicClient();
  const base64Data = fileBytes.toString("base64");

  const fileContentBlock: Anthropic.Messages.ContentBlockParam =
    mimeType === "application/pdf"
      ? {
          type: "document",
          source: {
            type: "base64",
            media_type: "application/pdf",
            data: base64Data,
          },
        }
      : {
          type: "image",
          source: {
            type: "base64",
            media_type: mimeType as
              | "image/jpeg"
              | "image/png"
              | "image/gif"
              | "image/webp",
            data: base64Data,
          },
        };

  const response = await anthropic.messages.create({
    model: ANTHROPIC_MODEL,
    max_tokens: MAX_TOKENS_EXTRACT,
    output_config: {
      format: { type: "json_schema", schema: PLATES_JSON_SCHEMA },
    },
    messages: [
      {
        role: "user",
        content: [
          fileContentBlock,
          {
            type: "text",
            text: `This is a restaurant or café menu. Extract all food and drink items.
For each item generate typical ingredients needed to make it.
Return a JSON object with a "plates" array. Each plate object must have:
- name (string): the exact menu item name as shown
- sellingPrice (number): the price shown on the menu in numeric form, 0 if not found
- ingredients (array): list of ingredient objects, each with:
  - description (string): ingredient name as it would appear on a supplier invoice
  - quantityKg (number): typical quantity in kg used per serving, be as realistic as possible (e.g. 0.15 for 150g)
Only include food and drink items, skip descriptions, prices, and categories.`,
          },
        ],
      },
    ],
  });

  return parsePlatesResponse(response);
}
