import type { Ingredient, MatchInput, MatchResult, RecipeCard } from './types';
import { allergenLabels } from './types';

export const urgentInstructions =
  'При внезапном отёке горла или языка, затруднённом дыхании или потере сознания немедленно вызови скорую помощь. '
  + 'При подозрении на тяжёлую аллергическую реакцию (анафилаксию) сразу используй назначенный автоинъектор адреналина по инструкции, если он под рукой. '
  + 'Опиши симптомы диспетчеру и следуй его указаниям.';

function normalize(value: string): string {
  return value.normalize('NFKC').trim().toLocaleLowerCase('ru-RU').replaceAll('ё', 'е').replace(/\s+/g, ' ');
}

const aliases = new Map([
  ['яйца', 'яйцо'],
  ['зелёная гречка', 'крупа зелёной гречки'],
  ['зеленая гречка', 'крупа зелёной гречки'],
  ['мука зелёной гречки', 'гречневая мука'],
  ['мука зеленой гречки', 'гречневая мука'],
  ['киноа', 'крупа киноа'],
  ['масло растительное', 'растительное масло'],
  ['картошка', 'картофель'],
  ['нут консервированный', 'консервированный нут'],
  ['филе лосося', 'лосось'],
  ['помидоры', 'помидор'],
  ['бананы', 'банан']
]);

const glutenFreeStarter = 'безглютеновая закваска';

export function ingredientKey(name: string): string {
  const key = normalize(name);
  return normalize(aliases.get(key) ?? key);
}

function enteredProductConflicts(entered: ReadonlySet<string>, cards: readonly RecipeCard[], restrictions: MatchInput['restrictions']): string[] {
  const recognized = new Set(cards.flatMap((card) => [
    ...card.ingredients.map((item) => ingredientKey(item.normalizedName)),
    ...(card.substitutions ?? []).map(({ replacement }) => ingredientKey(replacement.normalizedName))
  ]));
  recognized.add(glutenFreeStarter);
  return [...entered].flatMap((product) => {
    const wheat = /пшениц|пшенич|спельт|полб|булгур|кускус|семолин|манк|манн/u.test(product);
    if (wheat && restrictions.wheatAllergy) return [`${product}: содержит пшеницу.`];
    if (restrictions.glutenMode === 'any') return [];
    if (wheat || /(?:^|\s)(?:рж\p{L}*|рожь|ячмен\p{L}*|солод\p{L}*|глютен)(?:$|\s)/u.test(product)) {
      return [`${product}: указан источник глютена.`];
    }
    if (restrictions.glutenMode === 'strict' && !recognized.has(product)
      && /мук|ов[её]?с|овся|соус|крахмал|смес|разрыхл|закваск/u.test(product)) {
      return [`${product}: нужно проверить состав конкретного продукта.`];
    }
    return [];
  });
}

function blockingReasons(ingredient: Ingredient, input: MatchInput): string[] {
  const reasons: string[] = [];
  if (ingredient.safetyStatus === 'blocked') {
    reasons.push(`${ingredient.name}: явный конфликт состава.`);
  }
  if (input.restrictions.glutenMode !== 'any' && ingredient.containsGluten) {
    reasons.push(`${ingredient.name}: содержит глютен.`);
  }
  if (input.restrictions.glutenMode === 'strict' && ingredient.required && ingredient.safetyStatus === 'unknown') {
    reasons.push(`${ingredient.name}: нужно проверить конкретный продукт.`);
  }
  if (
    input.restrictions.wheatAllergy &&
    (ingredient.containsWheat || ingredient.allergens.includes('wheat'))
  ) {
    reasons.push(`${ingredient.name}: содержит пшеницу.`);
  }
  if (ingredient.uncertainAllergens && (input.restrictions.wheatAllergy || input.restrictions.allergens.length > 0)) {
    reasons.push(`${ingredient.name}: аллергенный состав зависит от марки. Карточка исключена при выбранных ограничениях.`);
  }
  const selectedAllergens = new Set(input.restrictions.allergens);
  for (const allergen of ingredient.allergens) {
    if (allergen !== 'wheat' && selectedAllergens.has(allergen)) {
      reasons.push(`${ingredient.name}: конфликт с ограничением «${allergenLabel(allergen)}».`);
    }
  }
  return reasons;
}

function equipmentAlternatives(requirement: string): string[] {
  return normalize(requirement).split(/\s+или\s+/u);
}

export function listEquipmentChoices(cards: readonly RecipeCard[]): string[] {
  return [...new Set(cards.flatMap((card) => card.equipment.flatMap(equipmentAlternatives)))];
}

function missingEquipment(card: RecipeCard, availableEquipment?: readonly string[]): string[] {
  if (availableEquipment === undefined) return [];
  const available = new Set(availableEquipment.map(normalize));
  return card.equipment.filter((requirement) => {
    const alternatives = equipmentAlternatives(requirement);
    return !alternatives.some((alternative) => available.has(alternative));
  });
}

function allergenLabel(allergen: Ingredient['allergens'][number]): string {
  return allergenLabels[allergen].toLocaleLowerCase('ru-RU');
}

export function recipeConflicts(card: RecipeCard, restrictions: MatchInput['restrictions']): string[] {
  const input: MatchInput = { availableProducts: [], restrictions };
  const reasons = card.ingredients.flatMap((item) => blockingReasons(item, input));
  const sugar = restrictions.sugarPreference ?? 'any';
  if (sugar !== 'any' && card.sweetening !== sugar) reasons.push('Рецепт не соответствует настройке добавленного сахара.');
  return reasons;
}

export function missingIngredients(card: RecipeCard, products: readonly string[]): Ingredient[] {
  const available = new Set(products.map(ingredientKey));
  return card.ingredients.filter((item) => item.required && !available.has(ingredientKey(item.normalizedName)));
}

function suggestSubstitutions(card: RecipeCard, available: ReadonlySet<string>, input: MatchInput): RecipeCard {
  const changes = (card.substitutions ?? []).filter(({ ingredient, replacement }) => {
    const original = card.ingredients.find((item) => item.name === ingredient);
    return original && (!available.has(ingredientKey(original.normalizedName)) || blockingReasons(original, input).length > 0)
      && available.has(ingredientKey(replacement.normalizedName))
      && !card.ingredients.some((item) => ingredientKey(item.normalizedName) === ingredientKey(replacement.normalizedName))
      && blockingReasons(replacement, input).length === 0;
  });
  if (!changes.length) return card;
  const byName = new Map(changes.map((rule) => [rule.ingredient, rule]));
  return {
    ...card,
    substitutions: undefined,
    ingredients: card.ingredients.map((item) => byName.get(item.name)?.replacement ?? item),
    steps: card.steps.map((step) => ({
      ...step,
      ingredientNames: step.ingredientNames.map((name) => byName.get(name)?.replacement.name ?? name)
    })),
    appliedSubstitutions: changes.map(({ ingredient, replacement, explanation }) =>
      ({ original: ingredient, replacement: replacement.name, explanation }))
  };
}

export function recipeForPantry(card: RecipeCard, products: readonly string[], restrictions: MatchInput['restrictions']): RecipeCard {
  return suggestSubstitutions(card, new Set(products.map(ingredientKey)), { availableProducts: products, restrictions });
}

export function matchRecipe(input: MatchInput, cards: readonly RecipeCard[]): MatchResult {
  if ((input.urgentSymptoms?.length ?? 0) > 0) {
    return {
      kind: 'urgent',
      message: urgentInstructions
    };
  }

  const available = new Set(input.availableProducts.map(ingredientKey).filter(Boolean));
  const conflicts = enteredProductConflicts(available, cards, input.restrictions);
  const starterNote = available.has(glutenFreeStarter)
    && !cards.some((card) => card.ingredients.some((ingredient) => ingredient.normalizedName === glutenFreeStarter))
    ? 'В каталоге пока нет рецептов на безглютеновой закваске.'
    : null;
  const sugarPreference = input.restrictions.sugarPreference ?? 'any';
  const eligibleCards = sugarPreference === 'any' ? cards : cards.filter((card) => card.sweetening === sugarPreference);
  const candidates: Array<{
    card: RecipeCard;
    matched: number;
    missing: string[];
  }> = [];
  const allBlockedReasons = new Set<string>();
  let zeroMatches = false;

  for (const original of eligibleCards) {
    const card = suggestSubstitutions(original, available, input);
    const reasons = recipeConflicts(card, input.restrictions);
    const unavailable = missingEquipment(card, input.availableEquipment);
    for (const equipment of unavailable) {
      reasons.push(`${card.title}: недоступна техника «${equipment}».`);
    }
    if (reasons.length > 0) {
      reasons.forEach((reason) => allBlockedReasons.add(reason));
      continue;
    }
    const required = card.ingredients.filter((item) => item.required);
    const missing = required
      .filter((item) => !available.has(ingredientKey(item.normalizedName)))
      .map((item) => item.name);
    if (missing.length === required.length) {
      zeroMatches = true;
      continue;
    }
    candidates.push({
      card,
      missing,
      matched: required.length - missing.length
    });
  }

  candidates.sort(
    (left, right) =>
      Number(left.missing.length > 0) - Number(right.missing.length > 0) ||
      right.matched - left.matched ||
      left.missing.length - right.missing.length ||
      left.card.title.localeCompare(right.card.title, 'ru-RU')
  );

  const winner = candidates.find(({ card }) => card.id === input.preferredCardId) ?? candidates[0];
  if (!winner) {
    const reasons = new Set(conflicts);
    if (starterNote) reasons.add(starterNote);
    if (!winner) {
      if (eligibleCards.length === 0 && sugarPreference !== 'any') {
        reasons.add(sugarPreference === 'sugar-substitute'
          ? 'В каталоге пока нет карточек с сахарозаменителем.'
          : 'В каталоге пока нет карточек без добавленного сахара.');
      }
      for (const reason of allBlockedReasons) reasons.add(reason);
      if (zeroMatches) reasons.add('Ни один из отмеченных продуктов не совпал с обязательными ингредиентами подходящих карточек.');
    }
    return {
      kind: 'none',
      blockedReasons:
        reasons.size > 0
          ? [...reasons]
          : ['В каталоге нет карточки для выбранных условий.'],
      suggestions: [input.restrictions.glutenMode === 'strict'
        ? 'Проверь состав спорных продуктов или измени список продуктов и повтори подбор.'
        : 'Измени продукты или ограничения и повтори подбор.']
    };
  }

  return {
    kind: 'matched',
    card: winner.card,
    missing: winner.missing,
    alternatives: candidates.filter((candidate) => candidate !== winner).slice(0, 4).map(({ card }) => card),
    reasons: [
      ...(starterNote ? [starterNote] : []),
      ...conflicts.map((reason) => `Не использовано в подборе: ${reason}`),
      ...(input.restrictions.glutenMode === 'ingredients'
        ? ['В рецепте исключены известные источники глютена. Возможны следы глютена.']
        : []),
      ...(input.restrictions.glutenMode === 'strict'
        ? ['Перед готовкой проверь состав и маркировку продуктов. Избегай контакта с глютеном при хранении и приготовлении.']
        : []),
      ...(sugarPreference === 'no-added-sugar'
        ? ['По рецепту сахар, мёд и сиропы не добавляются. Для готовых смесей и пюре проверь состав на упаковке.']
        : []),
      `Совпало обязательных продуктов: ${winner.matched}.`,
      winner.missing.length === 0
        ? 'Все обязательные продукты отмечены как имеющиеся.'
        : `Потребуется добавить: ${winner.missing.join(', ')}.`
    ]
  };
}

export function formatMatchResult(result: MatchResult): string {
  if (result.kind === 'urgent') {
    return result.message;
  }
  if (result.kind === 'none') {
    return [...result.blockedReasons, ...result.suggestions].join('\n');
  }
  const ingredients = result.card.ingredients.map(
    (item) => `- ${item.name} — ${item.grams === null
      ? (item.amount ? `${item.amount.value} ${item.amount.unit}` : 'по вкусу или по источнику')
      : `${item.grams} г`}`
  );
  const warnings = result.card.kitchenWarnings.map((warning) => `- ${warning}`);
  const steps = result.card.steps.map(
    (item, index) =>
      `${index + 1}. ${item.title}: ${item.action} Признак готовности: ${item.donenessCue}`
  );
  return [
    result.card.title,
    `Выход: ${result.card.yieldLabel}`,
    ...result.reasons,
    'Ингредиенты:',
    ...ingredients,
    'Проверка кухни:',
    ...warnings,
    'Шаги:',
    ...steps,
    `Источник: ${result.card.source.author} — ${result.card.source.title}`,
    `Прямая ссылка: ${result.card.source.url}`,
    'Карточка сверена с источником. Не испытано приготовлением командой приложения.',
    'Проверь конкретные упаковки и условия приготовления.'
  ].join('\n');
}
