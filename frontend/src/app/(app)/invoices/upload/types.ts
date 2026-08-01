export const LINE_ITEM_CATEGORIES = [
  'COGS',
  'Packaging',
  'Labour',
  'Overhead',
  'Other',
] as const;

export type LineItemCategory = ( typeof LINE_ITEM_CATEGORIES )[number];

export interface ExtractedLineItem {
  description  : string;
  quantity     : number;
  unit         : string;
  unitPrice    : number;
  total        : number;
  date         : string;
  invoiceNumber: string;
  supplier     : string;
  category     : LineItemCategory;
}

/** Client-side line-item row with a stable key for list editing. */
export interface EditableLineItem extends ExtractedLineItem {
  uid: string;
}

export function toEditableLineItems( items: ExtractedLineItem[], ): EditableLineItem[] {
  return items.map( (
    item, index 
  ) => {
    return {
      ...item,
      uid: `${ Date.now() }-${ index }`,
    };
  } );
}

export interface RecentInvoice {
  id           : string;
  supplier     : string;
  invoiceNumber: string;
  date         : string;
  filename     : string;
  lineItemCount: number;
  total        : number;
}
