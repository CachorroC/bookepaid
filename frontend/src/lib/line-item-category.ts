import { LineItemCategory as PrismaLineItemCategory } from '#@/generated/prisma/enums';

/**
 * The app-level category strings (matching the exact-case values Gemini's
 * extraction prompt uses, and the DB's `@map`-ed values) differ from the
 * Prisma-generated TS enum's SCREAMING_CASE member names — `schema.prisma`'s
 * `LineItemCategory` enum maps e.g. `PACKAGING -> "Packaging"` for the DB
 * column, but the *TS-side* enum value is the SCREAMING_CASE key. Shared
 * here (originally duplicated per-route starting in S6's invoice-confirm
 * route) since S8's dashboard aggregation routes need the same mapping.
 */
export const LINE_ITEM_CATEGORIES = [
  'COGS',
  'Packaging',
  'Labour',
  'Overhead',
  'Other',
] as const;

export type LineItemCategoryDisplay = ( typeof LINE_ITEM_CATEGORIES )[number];

export const CATEGORY_TO_PRISMA: Record<
  LineItemCategoryDisplay,
  PrismaLineItemCategory
> = {
  COGS     : PrismaLineItemCategory.COGS,
  Packaging: PrismaLineItemCategory.PACKAGING,
  Labour   : PrismaLineItemCategory.LABOUR,
  Overhead : PrismaLineItemCategory.OVERHEAD,
  Other    : PrismaLineItemCategory.OTHER,
};

export const PRISMA_TO_CATEGORY: Record<
  PrismaLineItemCategory,
  LineItemCategoryDisplay
> = {
  [ PrismaLineItemCategory.COGS ]     : 'COGS',
  [ PrismaLineItemCategory.PACKAGING ]: 'Packaging',
  [ PrismaLineItemCategory.LABOUR ]   : 'Labour',
  [ PrismaLineItemCategory.OVERHEAD ] : 'Overhead',
  [ PrismaLineItemCategory.OTHER ]    : 'Other',
};
