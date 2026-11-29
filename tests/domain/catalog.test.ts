import { describe, expect, it } from 'vitest';
import { getRecipeCard, listRecipeCards } from '../../src/catalog/recipeCatalog';
import type { RecipeId } from '../../src/domain/types';

describe('recipe catalog', () => {
  it.each([
    ['ka-pancakes', 'Смешать тесто', ['Безглютеновый разрыхлитель', 'Соль']],
    ['ka-sandwich-bread', 'Замесить', ['Сливочное масло', 'Сахар', 'Соль']],
    ['tarvid-buckwheat-quinoa', 'Смешать тесто', ['Соль', 'Безглютеновый разрыхлитель']],
    ['gfa-fougasse', 'Замесить', ['Мука зелёной гречки', 'Соль']]
  ] as const)('assigns the required ingredients to their cooking step in %s', (id, title, missing) => {
    const card = getRecipeCard(id as RecipeId)!;
    const step = card.steps.find((item) => item.title === title)!;
    expect(step.ingredientNames).toEqual(expect.arrayContaining([...missing]));
    const names = card.steps.flatMap((item) => item.ingredientNames);
    for (const ingredient of card.ingredients.filter((item) => item.required)) {
      expect(names).toContain(ingredient.name);
      expect(ingredient.grams ?? ingredient.amount?.value).toBeGreaterThan(0);
    }
  });

  it('exposes ten unique cards with source metadata and consistent instructions', () => {
    const cards = listRecipeCards();

    expect(cards).toHaveLength(10);
    expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length);
    for (const card of cards) {
      expect(card.ingredients.length).toBeGreaterThan(0);
      expect(card.steps.length).toBeGreaterThan(0);
      expect(card.source.url).toMatch(/^https:\/\//);
      expect(card.source.author).not.toBe('');
      expect(card.source.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(card.provenance).toBe('source-checked');
      expect(card.testStatus).toBe('not-cooked');
      const ingredients = new Set(card.ingredients.map((item) => item.name));
      expect(ingredients.size).toBe(card.ingredients.length);
      for (const name of card.steps.flatMap((step) => step.ingredientNames)) expect(ingredients.has(name)).toBe(true);
      for (const substitution of card.substitutions ?? []) expect(ingredients.has(substitution.ingredient)).toBe(true);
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
