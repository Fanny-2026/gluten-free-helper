import { describe, expect, it } from 'vitest';
import { scaleByServings, scaleRoundPan } from '../../src/domain/scaling';
import type { Ingredient, ScaleBase } from '../../src/domain/types';

const ingredient = (name: string, grams: number | null): Ingredient => ({
  name,
  normalizedName: name.toLowerCase(),
  grams,
  required: true,
  safetyStatus: 'allowed',
  containsGluten: false,
  containsWheat: false,
  allergens: []
});

const base: ScaleBase = {
  servings: 2,
  ingredients: [ingredient('Мука', 250), ingredient('Соль', 5), ingredient('По вкусу', null)],
  guidance: { timeMinutes: 40, temperatureC: 180 }
};

describe('scaling', () => {
  it('scales ingredient masses from 2 to 5 servings without changing baking guidance', () => {
    const result = scaleByServings(base, 5);

    expect(result).toMatchObject({
      kind: 'scaled',
      factor: 2.5,
      unchangedGuidance: { timeMinutes: 40, temperatureC: 180 }
    });
    if (result.kind === 'scaled') {
      expect(result.scaledIngredients.map((item) => item.grams)).toEqual([625, 12.5, null]);
      expect(base.ingredients[0]?.grams).toBe(250);
    }
  });

  it('uses the square of the diameter ratio for a round pan', () => {
    const result = scaleRoundPan(base, 20, 24);

    expect(result.kind).toBe('scaled');
    if (result.kind === 'scaled') {
      expect(result.factor).toBeCloseTo(1.44, 8);
      expect(result.scaledIngredients[0]?.grams).toBeCloseTo(360, 8);
      expect(result.unchangedGuidance).toEqual(base.guidance);
    }
  });

  it.each([
    ['targetServings', () => scaleByServings(base, 0)],
    ['baseDiameterCm', () => scaleRoundPan(base, -1, 24)],
    ['targetDiameterCm', () => scaleRoundPan(base, 20, Number.NaN)]
  ])('rejects invalid %s without discarding the field name', (field, calculate) => {
    expect(calculate()).toMatchObject({ kind: 'error', field });
  });

  it('rejects an implausible scale before it can produce Infinity or NaN', () => {
    const result = scaleByServings(base, Number.MAX_VALUE);
    expect(result).toMatchObject({ kind: 'error', field: 'targetServings' });
    expect(JSON.stringify(result)).not.toMatch(/Infinity|NaN/);
  });
});
