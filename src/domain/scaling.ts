import type { ScaleBase, ScaleResult } from './types';

function positiveFinite(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function error(field: string): ScaleResult {
  return {
    kind: 'error',
    field,
    error: 'Нужно положительное число в указанной единице.'
  };
}

function scale(base: ScaleBase, factor: number, field: string): ScaleResult {
  if (!positiveFinite(factor)) {
    return error(field);
  }
  const scaledIngredients = base.ingredients.map((ingredient) => ({
    ...ingredient,
    grams: ingredient.grams === null ? null : ingredient.grams * factor,
    ...(ingredient.amount && { amount: { ...ingredient.amount, value: ingredient.amount.value * factor } })
  }));
  if (scaledIngredients.some((ingredient) => (ingredient.grams !== null && !Number.isFinite(ingredient.grams))
    || (ingredient.amount && !Number.isFinite(ingredient.amount.value)))) {
    return error(field);
  }
  return {
    kind: 'scaled',
    factor,
    scaledIngredients,
    unchangedGuidance: { ...base.guidance }
  };
}

export function scaleByServings(base: ScaleBase, targetServings: number): ScaleResult {
  if (!positiveFinite(base.servings)) {
    return error('baseServings');
  }
  if (!positiveFinite(targetServings)) {
    return error('targetServings');
  }
  return scale(base, targetServings / base.servings, 'targetServings');
}

export function scaleRoundPan(
  base: ScaleBase,
  baseDiameterCm: number,
  targetDiameterCm: number
): ScaleResult {
  if (!positiveFinite(baseDiameterCm)) {
    return error('baseDiameterCm');
  }
  if (!positiveFinite(targetDiameterCm)) {
    return error('targetDiameterCm');
  }
  return scale(base, (targetDiameterCm / baseDiameterCm) ** 2, 'targetDiameterCm');
}
