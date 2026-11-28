import { scaleByServings, scaleRoundPan } from '../domain/scaling';
import type { RecipeCard } from '../domain/types';
import type { ScaleField, ScaleForm } from './viewState';

export type ScalePreview =
  | { kind: 'scaled'; card: RecipeCard; factor: number; base: number; target: number; unit: string; reason: string }
  | { kind: 'error'; error: string; field: ScaleField };

const numberFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const preciseFormat = new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: 10 });

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

export function formatPrecise(value: number): string {
  return preciseFormat.format(value);
}

function decimal(value: string): number {
  const trimmed = value.trim();
  return /^\d+(?:[.,]\d+)?$/u.test(trimmed) ? Number(trimmed.replace(',', '.')) : Number.NaN;
}

export function previewScale(card: RecipeCard, form: ScaleForm): ScalePreview {
  const round = form.method === 'round-pan';
  const base = round ? decimal(form.baseDiameterCm) : card.servings;
  const target = decimal(round ? form.targetDiameterCm : form.targetServings);
  const unit = round ? 'см' : 'порц.';
  const error = (field: ScaleField): ScalePreview => ({
    kind: 'error',
    field,
    error: round
      ? 'Укажи положительный диаметр от 5 до 80 см.'
      : 'Укажи положительное число от 0,25 до 100 порций.'
  });

  if (round && !(base >= 5 && base <= 80)) return error('baseDiameterCm');
  if (!(target >= (round ? 5 : 0.25) && target <= (round ? 80 : 100))) {
    return error(round ? 'targetDiameterCm' : 'targetServings');
  }

  const scaleBase = {
    servings: card.servings,
    ingredients: card.ingredients,
    guidance: { timeMinutes: card.totalMinutes }
  };
  const result = round ? scaleRoundPan(scaleBase, base, target) : scaleByServings(scaleBase, target);
  if (result.kind === 'error') return error(round ? 'targetDiameterCm' : 'targetServings');
  const servings = round ? card.servings * result.factor : target;
  if (!Number.isFinite(servings) || servings <= 0 || !Number.isFinite(result.factor)
    || result.scaledIngredients.some((item) => item.grams !== null && !Number.isFinite(item.grams))) {
    return { kind: 'error', field: round ? 'targetDiameterCm' : 'targetServings',
      error: 'Пересчёт выходит за допустимый диапазон. Выбери другое значение или исходную карточку.' };
  }
  return {
    kind: 'scaled',
    factor: result.factor,
    base,
    target,
    unit,
    reason: `${round ? 'Круглая форма' : 'Порции'}: ${formatPrecise(base)} → ${formatPrecise(target)} ${unit}`,
    card: {
      ...card,
      ingredients: result.scaledIngredients,
      servings,
      yieldLabel: `${formatPrecise(servings)} порц.`,
      totalMinutes: result.unchangedGuidance.timeMinutes
    }
  };
}
