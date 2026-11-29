import { describe, expect, it } from 'vitest';
import { getRecipeCard, listRecipeCards } from '../../src/catalog/recipeCatalog';
import type { RecipeId } from '../../src/domain/types';

describe('recipe catalog', () => {
  it.each([
    ['ka-pancakes', 'Смешать тесто', ['Разрыхлитель', 'Соль']],
    ['ka-sandwich-bread', 'Замесить', ['Растительное масло', 'Сахар', 'Соль']],
    ['tarvid-buckwheat-quinoa', 'Смешать', ['Соль', 'Безглютеновый разрыхлитель']],
    ['gfa-fougasse', 'Замесить и расстоять', ['Мука зелёной гречки', 'Соль']]
  ] as const)('assigns the required ingredients to their cooking step in %s', (id, title, missing) => {
    const card = getRecipeCard(id as RecipeId)!;
    const step = card.steps.find((item) => item.title === title)!;
    expect(step.ingredientNames).toEqual(expect.arrayContaining([...missing]));
    const names = card.steps.flatMap((item) => item.ingredientNames);
    for (const ingredient of card.ingredients.filter((item) => item.required)) {
      expect(names).toContain(ingredient.name);
      expect(ingredient.grams).toBeGreaterThan(0);
    }
  });

  it('exposes exactly four normalized demo cards with verified source metadata', () => {
    const cards = listRecipeCards();

    expect(cards).toHaveLength(4);
    expect(new Set(cards.map((card) => card.id)).size).toBe(4);
    for (const card of cards) {
      expect(card.ingredients.length).toBeGreaterThan(0);
      expect(card.steps.length).toBeGreaterThan(0);
      expect(card.source.url).toMatch(/^https:\/\//);
      expect(card.source.author).not.toBe('');
      expect(card.source.checkedAt).toBe('2026-11-26');
      expect(card.provenance).toBe('adapted-demo');
      expect(card.testStatus).toBe('not-cooked');
      expect(card.marketStatus).toBe('market-required-before-pilot');
    }
  });

  it('returns defensive copies so callers cannot change the catalog', () => {
    const firstRead = listRecipeCards();
    const mutable = firstRead[0] as unknown as {
      title: string;
      ingredients: Array<{ name: string }>;
    };
    mutable.title = 'Изменено снаружи';
    mutable.ingredients[0]!.name = 'Подмена';

    const secondRead = listRecipeCards();
    expect(secondRead[0]!.title).not.toBe('Изменено снаружи');
    expect(secondRead[0]!.ingredients[0]!.name).not.toBe('Подмена');
    expect(getRecipeCard(secondRead[0]!.id)).toEqual(secondRead[0]);
    expect(getRecipeCard('missing' as RecipeId)).toBeNull();
  });
});
