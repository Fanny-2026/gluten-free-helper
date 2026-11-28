import type { Ingredient, MatchInput, MatchResult, RecipeCard } from './types';

export const urgentInstructions =
  'При внезапном отёке горла или языка, затруднённом дыхании или потере сознания немедленно вызови скорую помощь. '
  + 'При подозрении на тяжёлую аллергическую реакцию (анафилаксию) сразу используй назначенный автоинъектор адреналина по инструкции, если он под рукой. '
  + 'Опиши симптомы диспетчеру и следуй его указаниям.';

function normalize(value: string): string {
  return value.trim().toLocaleLowerCase('ru-RU').replace(/\s+/g, ' ');
}

const aliases = new Map([
  ['яйца', 'яйцо'],
  ['зелёная гречка', 'крупа зелёной гречки'],
  ['зеленая гречка', 'крупа зелёной гречки'],
  ['мука зелёной гречки', 'гречневая мука'],
  ['мука зеленой гречки', 'гречневая мука'],
  ['киноа', 'крупа киноа'],
  ['масло растительное', 'растительное масло']
]);

const glutenFreeStarter = 'безглютеновая закваска';

function enteredProductConflicts(entered: ReadonlySet<string>, cards: readonly RecipeCard[], restrictions: MatchInput['restrictions']): string[] {
  const recognized = new Set(cards.flatMap((card) => card.ingredients.map((item) => normalize(item.normalizedName))));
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

function allergenLabel(allergen: Exclude<Ingredient['allergens'][number], 'wheat'>): string {
  const labels: Record<Exclude<Ingredient['allergens'][number], 'wheat'>, string> = {
    milk: 'молоко',
    egg: 'яйцо',
    peanut: 'арахис',
    'tree-nut': 'орехи',
    soy: 'соя',
    sesame: 'кунжут'
  };
  return labels[allergen];
}

export function matchRecipe(input: MatchInput, cards: readonly RecipeCard[]): MatchResult {
  if ((input.urgentSymptoms?.length ?? 0) > 0) {
    return {
      kind: 'urgent',
      message: urgentInstructions
    };
  }

  const available = new Set(input.availableProducts.map(normalize).filter(Boolean).map((product) => aliases.get(product) ?? product));
  const conflicts = enteredProductConflicts(available, cards, input.restrictions);
  const starterNote = available.has(glutenFreeStarter)
    && !cards.some((card) => card.ingredients.some((ingredient) => ingredient.normalizedName === glutenFreeStarter))
    ? 'В демо пока нет рецептов на безглютеновой закваске.'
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

  for (const card of eligibleCards) {
    const reasons = card.ingredients.flatMap((item) => blockingReasons(item, input));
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
      .filter((item) => !available.has(normalize(item.normalizedName)))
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
      right.matched - left.matched ||
      left.missing.length - right.missing.length ||
      left.card.title.localeCompare(right.card.title, 'ru-RU')
  );

  const winner = candidates[0];
  if (!winner || conflicts.length > 0) {
    const reasons = new Set(conflicts);
    if (starterNote) reasons.add(starterNote);
    if (!winner) {
      if (eligibleCards.length === 0 && sugarPreference !== 'any') {
        reasons.add(sugarPreference === 'sugar-substitute'
          ? 'В демо пока нет карточек с сахарозаменителем.'
          : 'В демо пока нет карточек без добавленного сахара.');
      }
      for (const reason of allBlockedReasons) reasons.add(reason);
      if (zeroMatches) reasons.add('Ни один из отмеченных продуктов не совпал с обязательными ингредиентами подходящих карточек.');
    }
    return {
      kind: 'none',
      blockedReasons:
        reasons.size > 0
          ? [...reasons]
          : ['В тестовом каталоге нет карточки для выбранных условий.'],
      suggestions: [input.restrictions.glutenMode === 'strict'
        ? 'Проверь состав спорных продуктов или измени список продуктов и повтори подбор.'
        : 'Измени продукты или ограничения и повтори подбор.']
    };
  }

  return {
    kind: 'matched',
    card: winner.card,
    missing: winner.missing,
    reasons: [
      ...(starterNote ? [starterNote] : []),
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
    (item) => `- ${item.name} — ${item.grams === null ? 'нет данных' : `${item.grams} г`}`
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
    'Статус: адаптированная демонстрационная карточка, не испытано приготовлением.',
    'Конкретная упаковка и кухня этим демо не подтверждены.',
    'Рынок нужно выбрать перед пилотом.'
  ].join('\n');
}
