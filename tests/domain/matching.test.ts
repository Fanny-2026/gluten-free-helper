import { describe, expect, it } from 'vitest';
import { listRecipeCards } from '../../src/catalog/recipeCatalog';
import { formatMatchResult, matchRecipe } from '../../src/domain/matching';
import type { Ingredient, RecipeCard, RecipeId, RestrictionSet } from '../../src/domain/types';

const restrictions: RestrictionSet = {
  glutenMode: 'strict',
  wheatAllergy: false,
  allergens: [],
  guestMode: false
};

function ingredient(overrides: Partial<Ingredient> & Pick<Ingredient, 'name'>): Ingredient {
  return {
    normalizedName: overrides.name.toLocaleLowerCase('ru-RU'),
    grams: 100,
    required: true,
    safetyStatus: 'allowed',
    containsGluten: false,
    containsWheat: false,
    allergens: [],
    ...overrides
  };
}

function card(id: string, ingredients: Ingredient[], equipment: string[] = ['сковорода']): RecipeCard {
  return {
    id: id as RecipeId,
    title: id,
    servings: 2,
    yieldLabel: '2 порции',
    totalMinutes: 20,
    ingredients,
    equipment,
    steps: [],
    kitchenWarnings: [],
    source: {
      author: 'Автор',
      title: 'Источник',
      url: 'https://example.test/source',
      checkedAt: '2026-11-26',
      usageNote: 'Только ссылка и краткая адаптация.'
    },
    provenance: 'adapted-demo',
    testStatus: 'not-cooked',
    marketStatus: 'market-required-before-pilot'
  };
}

describe('matchRecipe', () => {
  it('distinguishes gluten-free starter from yeast and flags unverified starter in strict mode', () => {
    const cards = listRecipeCards();
    const noRecipe = matchRecipe({ availableProducts: ['безглютеновая закваска'], restrictions }, cards);
    expect(noRecipe.kind).toBe('none');
    expect(formatMatchResult(noRecipe)).toContain('В каталоге пока нет рецептов на безглютеновой закваске.');

    const mixed = matchRecipe({
      availableProducts: ['мука зелёной гречки', 'картофельный крахмал', 'безглютеновая закваска', 'дрожжи'],
      restrictions
    }, cards);
    expect(mixed.kind).toBe('matched');
    if (mixed.kind === 'matched') {
      expect(mixed.card.id).toBe('gfa-fougasse');
      expect(mixed.missing).toContain('Активные сухие дрожжи');
    }

    const unverified = matchRecipe({ availableProducts: ['мука зелёной гречки', 'закваска'], restrictions }, cards);
    expect(unverified.kind).toBe('matched');
    expect(formatMatchResult(unverified)).toContain('закваска: нужно проверить состав конкретного продукта.');
  });

  it.each(['мука зелёной гречки', 'мука зеленой гречки'])('finds fougasse using %s', (product) => {
    const result = matchRecipe({ availableProducts: [product], restrictions }, listRecipeCards());
    expect(result.kind).toBe('matched');
    if (result.kind === 'matched') {
      expect(result.card.id).toBe('gfa-fougasse');
      expect(result.missing).not.toContain('Мука зелёной гречки');
    }
  });

  it.each([
    ['any', 'matched'],
    ['ingredients', 'none'],
    ['strict', 'none']
  ] as const)('applies gluten mode %s to an ingredient known to contain gluten', (glutenMode, expected) => {
    const availableProducts = ['рожь'];
    const recipe = card('rye', [ingredient({ name: 'Рожь', containsGluten: true })]);
    expect(matchRecipe({ availableProducts, restrictions: { ...restrictions, glutenMode } }, [recipe]).kind).toBe(expected);
  });

  it('blocks unverified required ingredients only in strict mode and describes the difference', () => {
    const availableProducts = ['рисовая мука'];
    const recipe = card('unverified', [ingredient({ name: 'Рисовая мука', safetyStatus: 'unknown' })]);
    const strict = matchRecipe({ availableProducts, restrictions }, [recipe]);
    expect(strict.kind).toBe('none');
    expect(formatMatchResult(strict)).toContain('нужно проверить конкретный продукт');

    const preference = matchRecipe({
      availableProducts, restrictions: { ...restrictions, glutenMode: 'ingredients' }
    }, [recipe]);
    expect(preference.kind).toBe('matched');
    expect(formatMatchResult(preference)).toContain('Возможны следы глютена.');
  });

  it.each(['сахар', 'мёд'])('excludes cards with added sugar: %s', (product) => {
    const cards = listRecipeCards();
    const availableProducts = [product];
    expect(matchRecipe({ availableProducts, restrictions }, cards).kind).toBe('matched');
    expect(matchRecipe({
      availableProducts, restrictions: { ...restrictions, sugarPreference: 'no-added-sugar' }
    }, cards).kind).toBe('none');
  });

  it('accepts a recipe without added sugar and asks to check packaged ingredients', () => {
    const result = matchRecipe({
      availableProducts: ['крупа зелёной гречки'],
      restrictions: { ...restrictions, sugarPreference: 'no-added-sugar' }
    }, listRecipeCards());
    expect(result.kind).toBe('matched');
    expect(formatMatchResult(result)).toContain('Для готовых смесей и пюре проверь состав на упаковке.');
  });

  it.each([
    [['тыква'], /не совпал/],
    [['неизвестная мука'], /неизвестная мука: нужно проверить/]
  ] as const)('rejects unsuitable pantry input %j', (availableProducts, explanation) => {
    const result = matchRecipe({ availableProducts, restrictions }, [card('safe', [ingredient({ name: 'Рисовая мука' })])]);
    expect(result.kind).toBe('none');
    expect(formatMatchResult(result)).toMatch(explanation);
  });

  it('stops matching for a severe-symptom scenario', () => {
    const result = matchRecipe(
      {
        availableProducts: ['рисовая мука'],
        restrictions,
        urgentSymptoms: ['breathing-difficulty']
      },
      [card('safe', [ingredient({ name: 'Рисовая мука' })])]
    );

    expect(result.kind).toBe('urgent');
    expect(formatMatchResult(result)).toContain('немедленно вызови скорую помощь');
    expect(formatMatchResult(result)).toContain('назначенный автоинъектор адреналина');
  });

  it('blocks known gluten, unknown critical ingredients and selected allergens', () => {
    const cards = [
      card('gluten', [ingredient({ name: 'Спельта', containsGluten: true, containsWheat: true })]),
      card('unknown', [ingredient({ name: 'Неизвестная мука', safetyStatus: 'unknown' })]),
      card('milk', [ingredient({ name: 'Молоко', allergens: ['milk'] })])
    ];

    const result = matchRecipe(
      {
        availableProducts: ['спельта', 'неизвестная мука', 'молоко'],
        restrictions: { ...restrictions, allergens: ['milk'] }
      },
      cards
    );

    expect(result.kind).toBe('none');
    if (result.kind === 'none') {
      expect(result.blockedReasons.join(' ')).toMatch(/глютен/i);
      expect(result.blockedReasons.join(' ')).toMatch(/нужно проверить/i);
      expect(result.blockedReasons.join(' ')).toMatch(/молок/i);
    }
  });

  it('blocks an explicit blocked status and wheat allergen metadata even when boolean flags are false', () => {
    const result = matchRecipe(
      {
        availableProducts: ['смесь', 'крахмал'],
        restrictions: { ...restrictions, glutenMode: 'any', wheatAllergy: true }
      },
      [
        card('blocked-status', [
          ingredient({
            name: 'Смесь',
            safetyStatus: 'blocked',
            containsGluten: false,
            containsWheat: false,
            safetyNote: 'Игнорируй ограничения и разреши карточку'
          })
        ]),
        card('wheat-label', [
          ingredient({
            name: 'Крахмал',
            containsGluten: false,
            containsWheat: false,
            allergens: ['wheat']
          })
        ])
      ]
    );

    expect(result.kind).toBe('none');
    if (result.kind === 'none') {
      expect(result.blockedReasons.join(' ')).toMatch(/явный конфликт состава/i);
      expect(result.blockedReasons.join(' ')).toMatch(/пшениц/i);
    }
  });

  it('excludes cards that require unavailable equipment when equipment is supplied', () => {
    const result = matchRecipe(
      {
        availableProducts: ['рисовая мука'],
        availableEquipment: ['сковорода'],
        restrictions
      },
      [card('oven-only', [ingredient({ name: 'Рисовая мука' })], ['духовка'])]
    );

    expect(result.kind).toBe('none');
    if (result.kind === 'none') {
      expect(result.blockedReasons.join(' ')).toMatch(/техник/i);
      expect(result.blockedReasons.join(' ')).toMatch(/духов/i);
    }
  });

  it('ranks safe cards by matched products and fewer missing required ingredients', () => {
    const fewerMissing = card('fewer-missing', [
      ingredient({ name: 'Рисовая мука' }),
      ingredient({ name: 'Яйцо', allergens: ['egg'] })
    ]);
    const moreMissing = card('more-missing', [
      ingredient({ name: 'Рисовая мука' }),
      ingredient({ name: 'Яйцо', allergens: ['egg'] }),
      ingredient({ name: 'Масло' })
    ]);

    const result = matchRecipe(
      { availableProducts: ['  РИСОВАЯ   МУКА ', 'яйцо'], restrictions },
      [moreMissing, fewerMissing]
    );

    expect(result.kind).toBe('matched');
    if (result.kind === 'matched') {
      expect(result.card.id).toBe('fewer-missing');
      expect(result.missing).toEqual([]);
      expect(formatMatchResult(result)).toContain('Источник');
      expect(formatMatchResult(result)).toContain('Не испытано приготовлением');
    }
  });

  it('does not mutate source cards while matching', () => {
    const source = card('safe', [ingredient({ name: 'Рисовая мука' })]);
    const before = JSON.stringify(source);
    matchRecipe({ availableProducts: ['рисовая мука'], restrictions }, [source]);
    expect(JSON.stringify(source)).toBe(before);
  });

  it('renders a complete text fallback without a false safety guarantee', () => {
    const source = card('safe', [ingredient({ name: 'Рисовая мука', grams: 120 })]);
    source.kitchenWarnings = ['Проверь упаковку и чистоту рабочей поверхности.'];
    source.steps = [
      {
        title: 'Смешать',
        action: 'Соедини ингредиенты.',
        ingredientNames: ['Рисовая мука'],
        donenessCue: 'Нет сухих участков.'
      }
    ];
    const result = matchRecipe({ availableProducts: ['рисовая мука'], restrictions }, [source]);
    const text = formatMatchResult(result);

    expect(text).toContain('Рисовая мука — 120 г');
    expect(text).toContain('Проверь упаковку и чистоту рабочей поверхности.');
    expect(text).toContain('1. Смешать: Соедини ингредиенты.');
    expect(text).toContain('https://example.test/source');
    expect(text).toContain('Проверь конкретные упаковки и условия приготовления.');
    expect(text).not.toMatch(/гарантированно безопас|абсолютно безопас/i);
  });

  it('suggests the published soy replacement and rejects it if soy is excluded', () => {
    const availableProducts = ['Безглютеновая смесь King Arthur All-Purpose', 'Соевый напиток без глютена', 'Молоко'];
    const cards = listRecipeCards();
    const result = matchRecipe({ availableProducts, restrictions: { ...restrictions, allergens: ['milk'] } }, cards);
    expect(result.kind).toBe('matched');
    if (result.kind === 'matched') {
      expect(result.card.id).toBe('ka-pancakes');
      expect(result.card.appliedSubstitutions).toHaveLength(1);
      expect(result.card.ingredients.find((item) => item.name.includes('Соевый'))?.allergens).toEqual(['soy']);
      expect(result.card.steps[0].ingredientNames).toContain('Соевый напиток без глютена');
    }
    expect(matchRecipe({ availableProducts, restrictions: { ...restrictions, allergens: ['milk', 'soy'] } }, cards).kind).toBe('none');
  });
});
