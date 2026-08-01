import type { LineItemCategoryDisplay } from '#@/lib/line-item-category';

export interface DashboardSummary {
  totalSpend   : number;
  invoiceCount : number;
  lineItemCount: number;
}

export interface CategoryTotal {
  category: LineItemCategoryDisplay;
  total   : number;
}

export interface CategoryItem {
  description: string;
  total      : number;
}

export interface CogsTrendPoint {
  date : string;
  total: number;
}

/** Fixed swatch order matching the design system's `--chart-1..5` tokens. */
export const CATEGORY_SWATCH: Record<LineItemCategoryDisplay, string> = {
  COGS     : 'var(--chart-1)',
  Packaging: 'var(--chart-2)',
  Labour   : 'var(--chart-3)',
  Overhead : 'var(--chart-4)',
  Other    : 'var(--chart-5)',
};
