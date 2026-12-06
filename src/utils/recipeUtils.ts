import { RecipeItem } from '../types';

export function normalizeIngredientKey(raw: string): string {
  return raw
    .replace(/^[•\-*▪▫●◦\d.٠-٩]+\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseRecipeIngredients(raw?: string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  raw
    .split(/\r?\n|،|,/)
    .map((line) => normalizeIngredientKey(line))
    .filter((line) => line.length > 0)
    .forEach((item) => {
      const key = item.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(item);
      }
    });

  return result;
}

export function isIngredientAvailable(
  ingredient: string,
  availableList?: string[]
): boolean {
  if (!availableList || availableList.length === 0) return false;
  const target = normalizeIngredientKey(ingredient).toLowerCase();
  return availableList.some(
    (entry) => normalizeIngredientKey(entry).toLowerCase() === target
  );
}

export function getRecipeStockStats(recipe: RecipeItem) {
  const all = parseRecipeIngredients(recipe.ingredients);
  const available = all.filter((ing) =>
    isIngredientAvailable(ing, recipe.availableIngredients)
  );
  const missing = all.filter(
    (ing) => !isIngredientAvailable(ing, recipe.availableIngredients)
  );
  const total = all.length;
  const availableCount = available.length;
  const missingCount = missing.length;
  const readinessPercent =
    total > 0 ? Math.round((availableCount / total) * 100) : 0;

  return {
    all,
    available,
    missing,
    total,
    availableCount,
    missingCount,
    readinessPercent
  };
}

export function getIngredientQuantity(
  ingredient: string,
  quantities?: Record<string, string>
): string | undefined {
  if (!quantities) return undefined;
  const key = normalizeIngredientKey(ingredient).toLowerCase();
  if (quantities[key]) return quantities[key];
  const exact = quantities[ingredient];
  if (exact) return exact;
  for (const [k, v] of Object.entries(quantities)) {
    if (normalizeIngredientKey(k).toLowerCase() === key && v) {
      return v;
    }
  }
  return undefined;
}

export function parseQuantityString(raw?: string): { value: number; unit: string } {
  if (!raw) return { value: 1, unit: 'قطعة' };
  const normalized = raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .trim();
  const match = normalized.match(/^([\d.]+)\s*(.*)$/);
  if (match) {
    const val = parseFloat(match[1]);
    return {
      value: Number.isFinite(val) && val > 0 ? val : 1,
      unit: match[2].trim() || 'قطعة'
    };
  }
  return { value: 1, unit: normalized || 'قطعة' };
}
