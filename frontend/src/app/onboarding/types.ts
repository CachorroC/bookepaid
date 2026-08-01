export interface ProposedIngredient {
  description: string;
  quantityKg: number;
}

export interface ProposedPlate {
  name: string;
  sellingPrice?: number;
  ingredients: ProposedIngredient[];
}

/** Client-side plate row with a stable key for list editing. */
export interface EditablePlate {
  uid: string;
  name: string;
  sellingPrice: number;
  ingredients: ProposedIngredient[];
}

export function toEditablePlates(plates: ProposedPlate[]): EditablePlate[] {
  return plates.map((plate, index) => ({
    uid: `${Date.now()}-${index}`,
    name: plate.name,
    sellingPrice: plate.sellingPrice ?? 0,
    ingredients: plate.ingredients,
  }));
}
