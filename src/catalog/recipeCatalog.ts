import type { Ingredient, RecipeCard, RecipeId, RecipeStep } from '../domain/types';

const checkedAt = '2026-11-26';
const usageNote =
  'Краткая демонстрационная адаптация без фото и полного авторского текста; оригинал доступен по прямой ссылке.';
const greenBuckwheatFlour = 'Мука зелёной гречки';

function allowedIngredient(
  name: string,
  grams: number | null,
  options: Partial<Ingredient> = {}
): Ingredient {
  return {
    name,
    normalizedName: name.toLocaleLowerCase('ru-RU'),
    grams,
    required: true,
    safetyStatus: 'allowed',
    containsGluten: false,
    containsWheat: false,
    allergens: [],
    safetyNote: 'Демонстрационный статус: конкретную упаковку нужно проверить перед приготовлением.',
    ...options
  };
}

function step(
  title: string,
  action: string,
  ingredientNames: string[],
  donenessCue: string,
  options: Pick<RecipeStep, 'minutes' | 'temperatureC'> = {}
): RecipeStep {
  return { title, action, ingredientNames, donenessCue, ...options };
}

const sharedWarnings = [
  'Проверь конкретные упаковки и рынок: тестовая карточка не подтверждает состав товара.',
  'Используй чистые миски, венчик и поверхность без крошек и оседающей пшеничной муки.'
];

const CATALOG: RecipeCard[] = [
  {
    id: 'ka-pancakes' as RecipeId,
    title: 'Демо: безглютеновые блины или вафли',
    servings: 4,
    yieldLabel: 'около 4 порций',
    totalMinutes: 35,
    sweetening: 'no-added-sugar',
    ingredients: [
      allowedIngredient('Безглютеновая мучная смесь', 240),
      allowedIngredient('Молоко', 300, { allergens: ['milk'] }),
      allowedIngredient('Яйцо', 100, { allergens: ['egg'] }),
      allowedIngredient('Растительное масло', 28),
      allowedIngredient('Разрыхлитель', 8),
      allowedIngredient('Соль', 3)
    ],
    equipment: ['миска', 'венчик', 'сковорода или вафельница'],
    steps: [
      step(
        'Смешать тесто',
        'Соедини сухие ингредиенты, затем вмешай молоко, яйцо и масло.',
        ['Безглютеновая мучная смесь', 'Разрыхлитель', 'Соль', 'Молоко', 'Яйцо', 'Растительное масло'],
        'Тесто однородное, без сухих карманов.'
      ),
      step(
        'Дать постоять',
        'Оставь тесто перед выпечкой.',
        [],
        'Тесто слегка загустело.',
        { minutes: 10 }
      ),
      step(
        'Испечь',
        'Выпекай порциями на чистой разогретой поверхности.',
        [],
        'Поверхность схватилась и равномерно подрумянилась.'
      )
    ],
    kitchenWarnings: sharedWarnings,
    source: {
      author: 'King Arthur Baking Company',
      title: 'Gluten-Free Pancakes or Waffles',
      url: 'https://www.kingarthurbaking.com/recipes/gluten-free-pancakes-or-waffles-recipe',
      checkedAt,
      usageNote
    },
    provenance: 'adapted-demo',
    testStatus: 'not-cooked',
    marketStatus: 'market-required-before-pilot'
  },
  {
    id: 'ka-sandwich-bread' as RecipeId,
    title: 'Демо: формовой безглютеновый хлеб',
    servings: 12,
    yieldLabel: '1 небольшая формовая буханка',
    totalMinutes: 150,
    sweetening: 'added-sugar',
    ingredients: [
      allowedIngredient('Безглютеновая хлебная смесь', 360),
      allowedIngredient('Молоко', 240, { allergens: ['milk'] }),
      allowedIngredient('Яйцо', 100, { allergens: ['egg'] }),
      allowedIngredient('Растительное масло', 35),
      allowedIngredient('Сахар', 25),
      allowedIngredient('Дрожжи', 7),
      allowedIngredient('Соль', 6)
    ],
    equipment: ['миксер с плоской насадкой', 'форма для хлеба', 'духовка'],
    steps: [
      step(
        'Замесить',
        'Смешай ингредиенты плоской насадкой до однородного мягкого теста.',
        ['Безглютеновая хлебная смесь', 'Молоко', 'Яйцо', 'Растительное масло', 'Сахар', 'Дрожжи', 'Соль'],
        'Тесто однородное и держится в форме.'
      ),
      step(
        'Расстоять',
        'Переложи в подготовленную форму и оставь подниматься.',
        [],
        'Тесто заметно увеличилось, но не перерасло край.'
      ),
      step(
        'Испечь и охладить',
        'Пеки в предварительно разогретой духовке, затем полностью охлади перед нарезкой.',
        [],
        'Буханка держит форму, середина пропечена.',
        { temperatureC: 180 }
      )
    ],
    kitchenWarnings: sharedWarnings,
    source: {
      author: 'King Arthur Baking Company',
      title: 'Gluten-Free Sandwich Bread',
      url: 'https://www.kingarthurbaking.com/recipes/gluten-free-sandwich-bread-recipe',
      checkedAt,
      usageNote
    },
    provenance: 'adapted-demo',
    testStatus: 'not-cooked',
    marketStatus: 'market-required-before-pilot'
  },
  {
    id: 'tarvid-buckwheat-quinoa' as RecipeId,
    title: 'Демо: хлеб из зелёной гречки и киноа',
    servings: 12,
    yieldLabel: '1 большая формовая буханка',
    totalMinutes: 80,
    sweetening: 'no-added-sugar',
    ingredients: [
      allowedIngredient('Крупа зелёной гречки', 130),
      allowedIngredient('Крупа киноа', 120),
      allowedIngredient('Льняная мука', 25),
      allowedIngredient('Яйцо', 220, { allergens: ['egg'] }),
      allowedIngredient('Яблочное пюре', 300),
      allowedIngredient('Соль', 10),
      allowedIngredient('Безглютеновый разрыхлитель', 12)
    ],
    equipment: ['кофемолка или блендер', 'миксер', 'форма для хлеба', 'духовка'],
    steps: [
      step(
        'Подготовить крупу',
        'Грубо измельчи зелёную гречку и киноа, не просеивая.',
        ['Крупа зелёной гречки', 'Крупа киноа'],
        'Есть мелкие и более крупные частицы.'
      ),
      step(
        'Смешать',
        'Взбей яйцо с частью соли и добавь пюре. Соедини уже измельчённые крупы с льняной мукой, разрыхлителем и оставшейся солью. Постепенно вмешай сухую смесь.',
        ['Яйцо', 'Соль', 'Яблочное пюре', 'Крупа зелёной гречки', 'Крупа киноа', 'Льняная мука', 'Безглютеновый разрыхлитель'],
        'Тесто гуще обычного мучного.'
      ),
      step(
        'Испечь',
        'Переложи в подготовленную форму и выпекай без вентилятора.',
        [],
        'Буханка держит форму, мякиш пропечён.',
        { minutes: 60, temperatureC: 190 }
      )
    ],
    kitchenWarnings: sharedWarnings,
    source: {
      author: 'Ирена Тарвид',
      title: 'Хлеб из крупы зеленой гречки и кинвы',
      url: 'https://truecook.wordpress.com/2021/10/31/хлеб-из-крупы-зеленой-гречки-и-кинвы/',
      checkedAt,
      usageNote
    },
    provenance: 'adapted-demo',
    testStatus: 'not-cooked',
    marketStatus: 'market-required-before-pilot'
  },
  {
    id: 'gfa-fougasse' as RecipeId,
    title: 'Демо: безглютеновая фугасса',
    servings: 8,
    yieldLabel: '1 плоский хлеб',
    totalMinutes: 180,
    sweetening: 'added-sugar',
    ingredients: [
      // Preserve the ingredient key used by saved selections and recipe versions.
      allowedIngredient(greenBuckwheatFlour, 80, { normalizedName: 'гречневая мука' }),
      allowedIngredient('Картофельный крахмал', 80),
      allowedIngredient('Тапиоковый крахмал', 80),
      allowedIngredient('Псиллиум (шелуха)', 12),
      allowedIngredient('Активные сухие дрожжи', 7),
      allowedIngredient('Мёд или кленовый сироп', 15),
      allowedIngredient('Тёплая вода', 260),
      allowedIngredient('Соль', 6)
    ],
    equipment: ['миска', 'противень', 'духовка'],
    steps: [
      step(
        'Активировать дрожжи',
        'Соедини тёплую воду, подсластитель и дрожжи.',
        ['Тёплая вода', 'Мёд или кленовый сироп', 'Активные сухие дрожжи'],
        'На поверхности появилась пена.',
        { minutes: 10 }
      ),
      step(
        'Замесить и расстоять',
        'Смешай сухие ингредиенты с дрожжевой жидкостью и дай тесту подняться.',
        [greenBuckwheatFlour, 'Картофельный крахмал', 'Тапиоковый крахмал', 'Псиллиум (шелуха)', 'Соль'],
        'Тесто стало воздушнее и держит плоскую форму.'
      ),
      step(
        'Сформовать и испечь',
        'Сформуй лист с прорезями и выпекай на чистом противне.',
        [],
        'Корка подрумянилась, хлеб упругий.'
      )
    ],
    kitchenWarnings: sharedWarnings,
    source: {
      author: 'Gluten Free Alchemist',
      title: 'Gluten Free Fougasse – French Artisan Flatbread',
      url: 'https://www.glutenfreealchemist.com/gluten-free-fougasse-french-artisan-flatbread-vegan-dairy-free/',
      checkedAt,
      usageNote
    },
    provenance: 'adapted-demo',
    testStatus: 'not-cooked',
    marketStatus: 'market-required-before-pilot'
  }
];

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function listRecipeCards(): RecipeCard[] {
  return clone(CATALOG);
}

export function getRecipeCard(id: RecipeId): RecipeCard | null {
  const card = CATALOG.find((candidate) => candidate.id === id);
  return card ? clone(card) : null;
}
