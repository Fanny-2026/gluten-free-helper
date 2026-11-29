import type { Allergen, AmountUnit, Ingredient, RecipeCard, RecipeId, RecipeStep } from '../domain/types';

type Options = Pick<Ingredient, 'allergens' | 'checkLabel' | 'uncertainAllergens'>;
const label = { allergens: [], checkLabel: true } satisfies Options;
const mixture = { ...label, uncertainAllergens: true } satisfies Options;
const milk = { allergens: ['milk'], checkLabel: true } satisfies Options;
const egg = { allergens: ['egg'] } satisfies Options;
const fish = { allergens: ['fish'] } satisfies Options;
const nuts = { allergens: ['tree-nut'], checkLabel: true } satisfies Options;
const peanut = { allergens: ['peanut'], checkLabel: true } satisfies Options;
const compound = (allergens: Allergen[]) => ({ allergens, checkLabel: true, uncertainAllergens: true });

function ingredient(name: string, grams: number | null, options: Options = { allergens: [] }): Ingredient {
  return {
    name, normalizedName: name.toLocaleLowerCase('ru-RU'), grams, required: true,
    safetyStatus: 'allowed', containsGluten: false, containsWheat: false, ...options
  };
}

function measure(name: string, value: number, unit: AmountUnit, options?: Options): Ingredient {
  return { ...ingredient(name, null, options), amount: { value, unit } };
}

function step(title: string, action: string, items: readonly Ingredient[], donenessCue: string,
  minutes?: number, temperatureC?: number): RecipeStep {
  return { title, action, ingredientNames: items.map((item) => item.name), donenessCue, minutes, temperatureC };
}

function recipe(id: string, card: Omit<RecipeCard, 'id' | 'provenance' | 'testStatus' | 'source' | 'kitchenWarnings'>,
  source: Pick<RecipeCard['source'], 'author' | 'title' | 'url'>): RecipeCard {
  return {
    ...card, id: id as RecipeId, provenance: 'source-checked', testStatus: 'not-cooked',
    kitchenWarnings: ['При целиакии проверь безглютеновую маркировку смесей, круп, муки и заготовок. Для исключённых аллергенов проверь также предупреждения о следах.',
      'Убери крошки и мучную пыль, используй чистые приборы, посуду и рабочую поверхность.'],
    source: {
      ...source, checkedAt: '2026-11-29',
      usageNote: 'Пропорции и ориентиры сверены с первоисточником. Шаги изложены своими словами.'
    }
  };
}

function kingArthur(title: string, slug: string) {
  return { author: 'King Arthur Test Kitchen', title, url: `https://www.kingarthurbaking.com/recipes/${slug}-recipe` };
}

function goodFood(author: string, title: string, slug: string) {
  return { author: `${author} · Good Food`, title, url: `https://www.bbcgoodfood.com/recipes/${slug}` };
}

const flour = (grams: number) => ingredient('Безглютеновая смесь King Arthur All-Purpose', grams, label);
const vanilla = (value: number) => measure('Ванильный экстракт без глютена', value, 'ч. л.', label);
const bakingPowder = (value: number) => measure('Безглютеновый разрыхлитель', value, 'ч. л.', label);
const xanthan = (value: number) => measure('Ксантановая камедь', value, 'ч. л.', label);
const butter = (grams: number) => ingredient('Сливочное масло', grams, milk);
const milkGrams = (grams: number) => ingredient('Молоко', grams, milk);
const eggs = (value: number) => measure('Яйцо', value, 'шт.', egg);
const soyDrink = (grams: number) => ingredient('Соевый напиток без глютена', grams, { allergens: ['soy'], checkLabel: true });
const g = ingredient;
const u = measure;

function pancakes() {
  const wet = [eggs(2), g('Растительное масло', 57), milkGrams(454), vanilla(1)];
  const dry = [flour(364), g('Сахар', 25), bakingPowder(1.5), u('Соль', .75, 'ч. л.'), xanthan(.75)];
  return recipe('ka-pancakes', {
    title: 'Безглютеновые блины King Arthur', servings: 16, yieldLabel: '16 блинов', totalMinutes: 20,
    category: 'Завтрак', sweetening: 'added-sugar', ingredients: [...wet, ...dry],
    equipment: ['миска', 'венчик', 'сковорода'],
    steps: [step('Смешать тесто', 'Смешай жидкие и сухие ингредиенты в отдельных мисках, затем соедини их.', [...wet, ...dry], 'В тесте нет сухих комков.'),
      step('Испечь блины', 'Разогрей и слегка смажь сковороду. Готовь по 1–2 минуты с каждой стороны.', [], 'Края схватились, обе стороны подрумянились.', 2, 175)],
    substitutions: [{ ingredient: 'Молоко', replacement: soyDrink(454),
      explanation: 'В примечании к рецепту автор предлагает соевый напиток вместо молока. Проверь маркировку напитка. Содержит сою.' }]
  }, kingArthur('Gluten-Free Pancakes or Waffles', 'gluten-free-pancakes-or-waffles'));
}

function sandwichBread() {
  const dry = [flour(468), g('Сахар', 35), u('Быстродействующие дрожжи', 2, 'ч. л.', label), g('Соль', 8), xanthan(1.25)];
  const wet = [milkGrams(227), butter(57), eggs(3)];
  return recipe('ka-sandwich-bread', {
    title: 'Формовой безглютеновый хлеб', servings: 1, yieldLabel: '1 буханка', totalMinutes: 157,
    category: 'Выпечка', sweetening: 'added-sugar', ingredients: [...dry, ...wet], equipment: ['миксер', 'форма для хлеба', 'духовка'],
    steps: [step('Замесить', 'При работающем миксере влей тёплое молоко в сухую смесь. Вмешай мягкое масло, затем по одному яйца. Взбивай ещё 3 минуты.', [...dry, ...wet], 'Масса густая, без комков.', 3),
      step('Первая расстойка', 'Накрой миску и оставь массу подниматься.', [], 'Масса заметно поднялась.', 60),
      step('Вторая расстойка', 'Переложи массу в смазанную форму, разровняй и накрой. Дай подняться 45–60 минут. К концу расстойки нагрей духовку.', [], 'В небольшой форме тесто едва выше края, в высокой оставь запас.', 45, 175),
      step('Испечь', 'Пеки 38–42 минуты. Вынь из формы и остуди на решётке.', [], 'Корка золотистая.', 38, 175)]
  }, kingArthur('Gluten-Free Sandwich Bread', 'gluten-free-sandwich-bread'));
}

function buckwheatBread() {
  const grain = [g('Крупа зелёной гречки', 130, label), g('Крупа киноа', 120, label)];
  const dry = [...grain, g('Льняная мука', 25, label), g('Соль', 10), g('Безглютеновый разрыхлитель', 12, label), g('Молотый кумин', 3, label)];
  const wet = [g('Яйцо', 220, egg), g('Яблочное пюре без добавок', 300, label)];
  return recipe('tarvid-buckwheat-quinoa', {
    title: 'Хлеб из зелёной гречки и киноа', servings: 1, yieldLabel: '1 буханка', totalMinutes: 80,
    category: 'Выпечка', sweetening: 'no-added-sugar', ingredients: [...dry, ...wet],
    equipment: ['блендер или кофемолка', 'миксер', 'форма для хлеба', 'духовка'],
    steps: [step('Подготовить крупы', 'Измельчи обе крупы до грубого помола. Крупные частицы оставь.', grain, 'В помоле есть крупинки.'),
      step('Смешать тесто', 'Взбивай яйца с 4 г соли из исходной нормы 2–3 минуты. Добавь пюре и взбивай ещё 3–4 минуты. Вмешай по ложке смесь сухих ингредиентов и остатка соли. При пересчёте раздели соль в пропорции 40 на 60.', [...dry, ...wet], 'Тесто густое и однородное.'),
      step('Испечь', 'Перелей в застеленную пергаментом форму. Пеки 55–60 минут без конвекции.', [], 'Буханка держит форму, мякиш пропёкся.', 55, 190)],
    substitutions: [{ ingredient: 'Безглютеновый разрыхлитель', replacement: g('Пищевая сода', 12, label),
      explanation: 'Автор испытала эту буханку с таким же весом пищевой соды. Цвет мякиша может измениться.' }]
  }, { author: 'Ирена Тарвид', title: 'Хлеб из крупы зеленой гречки и кинвы', url: 'https://truecook.wordpress.com/2021/10/31/хлеб-из-крупы-зеленой-гречки-и-кинвы/' });
}

function fougasse() {
  const starter = [g('Активные сухие дрожжи', 5, label), g('Мёд', 12), g('Вода', 260)];
  const dry = [g('Пшённая мука', 75, label), g('Мука зелёной гречки', 80, label), g('Тапиоковый крахмал', 90, label),
    g('Картофельный крахмал', 20, label), g('Псиллиум (шелуха)', 15, label), g('Соль', 5)];
  const liquids = [u('Яблочный уксус', 1, 'ч. л.', label), g('Оливковое масло', 24)];
  return recipe('gfa-fougasse', {
    title: 'Безглютеновая фугасса', servings: 2, yieldLabel: '2 плоских хлеба', totalMinutes: 170,
    category: 'Выпечка', sweetening: 'added-sugar', ingredients: [...starter, ...dry, ...liquids], equipment: ['миска', 'миксер с крюками', 'противень', 'духовка'],
    steps: [step('Активировать дрожжи', 'Возьми 80 г из исходной нормы воды (около 31% при пересчёте), нагрей её до 38–40 °C. Смешай с дрожжами и выбранным подсластителем. Дай постоять 10–15 минут.', starter, 'На поверхности появилась пена.', 10),
      step('Замесить', 'Добавь оставшуюся тёплую воду, уксус и масло. Вмешай сухую смесь крюками. Оставь на 10 минут и вымеси ещё 5 минут.', [...dry, ...liquids], 'Липкое тесто заметно загустело.', 10),
      step('Первая расстойка', 'Оставь тесто в тепле на 40–45 минут.', [], 'Объём почти удвоился.', 40),
      step('Придать форму', 'Слегка обомни тесто, раздели на части по числу хлебов. Сформуй на пергаменте плоские листы с прорезями. Перенеси на противни и дай подняться.', [], 'Заготовки увеличились примерно на две трети.', 30),
      step('Испечь с паром', 'Пеки в разогретой духовке с паром по инструкции духовки.', [], 'Хлеб начал румяниться.', 20, 220),
      step('Допечь', 'Прекрати подачу пара, убавь температуру. Допекай 20–30 минут, затем остуди на решётке.', [], 'Корка золотистая, при постукивании звук глухой и полый.', 20, 190)],
    substitutions: [{ ingredient: 'Мёд', replacement: g('Кленовый сироп', 12, label), explanation: 'У автора мёд и кленовый сироп даны в одинаковом количестве для дрожжей.' }]
  }, { author: 'Kate Dowse · Gluten Free Alchemist', title: 'Gluten Free Fougasse – French Artisan Flatbread',
    url: 'https://www.glutenfreealchemist.com/gluten-free-fougasse-french-artisan-flatbread-vegan-dairy-free/' });
}

function bananaPancakes() {
  const batter = [u('Банан', 1, 'шт.'), eggs(2), u('Безглютеновый разрыхлитель', 1, 'щепотка', label), g('Ванильный экстракт без глютена', null, label)];
  const toppings = [g('Пекан', 25, nuts), g('Малина', 125)];
  const oil = u('Растительное масло', 1, 'ч. л.');
  return recipe('gf-banana-pancakes', {
    title: 'Банановые оладьи с малиной', servings: 2, yieldLabel: '2 порции, 4 оладьи', totalMinutes: 10,
    category: 'Завтрак', sweetening: 'no-added-sugar', ingredients: [...batter, oil, ...toppings], equipment: ['миска', 'сковорода'],
    steps: [step('Смешать тесто', 'Разомни банан, вмешай взбитые яйца, щепотку разрыхлителя и немного ванили.', batter, 'Тесто без крупных кусков.'),
      step('Пожарить оладьи', 'Смажь разогретую сковороду половиной масла. Жарь в два приёма по 1–2 минуты с каждой стороны, добавив оставшееся масло для второй партии.', [oil], 'Оладьи схватились с обеих сторон.', 2),
      step('Подать', 'Разложи по тарелкам и добавь малину с рубленым пеканом.', toppings, 'Топпинг распределён.')]
  }, goodFood('Sophie Godwin', 'Gluten-free banana pancakes', 'banana-pancakes'));
}

function salmonTray() {
  const potatoes = [g('Картофель', 250), u('Оливковое масло', 2, 'ст. л.')];
  const sauce = [u('Лук-порей', 1, 'шт.'), u('Чеснок', 1, 'зубч.'), u('Сливки', 70, 'мл', milk),
    u('Каперсы', 1, 'ст. л.', label), u('Шнитт-лук', 1, 'ст. л.'), u('Вода', 75, 'мл')];
  const fillet = u('Лосось', 2, 'шт.', fish);
  return recipe('gf-salmon-leek', {
    title: 'Лосось с картофелем и пореем', servings: 2, yieldLabel: '2 порции', totalMinutes: 40,
    category: 'Основное', sweetening: 'no-added-sugar', ingredients: [...potatoes, ...sauce, fillet], equipment: ['кастрюля', 'сковорода', 'духовка с грилем'],
    steps: [step('Отварить картофель', 'Нарежь молодой картофель толстыми ломтиками. Отвари и слей воду.', [potatoes[0]], 'Ломтики только начали смягчаться.', 8),
      step('Запечь картофель', 'Перемешай с половиной масла, добавь приправы по вкусу. Запекай, один раз перевернув.', potatoes, 'Картофель начал подрумяниваться.', 20, 200),
      step('Приготовить заливку', 'Обжарь порей на остальном масле, добавь чеснок ещё на минуту. Влей сливки и горячую воду, положи каперсы. Вскипяти и добавь шнитт-лук.', sauce, 'Порей мягкий, соус закипел.', 5),
      step('Довести рыбу до готовности', 'Залей картофель соусом, сверху выложи филе без кожи. Готовь под сильным грилем 7–8 минут и проверь середину.', [fillet], 'В центре филе 63 °C по пищевому термометру.', 7)]
  }, goodFood('Esther Clark', 'Creamy salmon, leek & potato traybake', 'creamy-salmon-leek-potato-traybake'));
}

function quinoaSalad() {
  const pilaf = [u('Оливковое масло', 3, 'ст. л.'), u('Красный лук', 1, 'шт.'), u('Запечённый перец', 1, 'шт.', label),
    g('Крупа киноа', 200, label), u('Овощной бульон без глютена', 500, 'мл', mixture)];
  const dressing = [u('Петрушка', 1, 'пучок'), u('Лимон', 1, 'шт.'), u('Сахар', 1, 'щепотка')];
  const cheese = g('Халуми', 250, milk);
  return recipe('gf-quinoa-halloumi', {
    title: 'Тёплый салат с киноа и халуми', servings: 3, yieldLabel: '3 порции', totalMinutes: 40,
    category: 'Салат', sweetening: 'added-sugar', ingredients: [...pilaf, ...dressing, cheese], equipment: ['кастрюля', 'гриль'],
    steps: [step('Приготовить киноа', 'На трети масла обжарь лук и запечённый перец. Добавь киноа на 3 минуты, влей бульон и вари под крышкой. В готовую крупу добавь половину петрушки.', pilaf, 'Киноа мягкая.', 15),
      step('Подать с халуми', 'Смешай сок и цедру лимона, сахар, немного соли, оставшиеся петрушку и масло. Обжарь ломтики халуми с двух сторон и подай поверх салата с заправкой.', [...dressing, cheese], 'На сыре золотистая корочка.')]
  }, goodFood('Good Food team', 'Quinoa salad with grilled halloumi', 'quinoa-salad-grilled-halloumi'));
}

function peanutCurry() {
  const base = [u('Кокосовое масло', 1, 'ст. л.'), u('Репчатый лук', 1, 'шт.'), u('Чеснок', 2, 'зубч.'), u('Имбирь', 1, 'кусочек')];
  const curry = [u('Красная паста карри без глютена', 3, 'ст. л.', compound([])), u('Арахисовая паста', 1, 'ст. л.', peanut),
    g('Батат', 500), u('Кокосовое молоко', 400, 'мл', label), u('Вода', 200, 'мл')];
  const finish = [g('Шпинат', 200), u('Лайм', 1, 'шт.')];
  return recipe('gf-peanut-sweet-potato', {
    title: 'Карри из батата с арахисовой пастой', servings: 4, yieldLabel: '4 порции', totalMinutes: 60,
    category: 'Основное', ingredients: [...base, ...curry, ...finish], equipment: ['кастрюля'],
    steps: [step('Подготовить основу', 'В кокосовом масле размягчи лук, затем добавь тёртые чеснок и имбирь ещё на минуту.', base, 'Лук мягкий, специи пахнут.', 5),
      step('Потушить батат', 'Вмешай пасту карри и арахисовую пасту. Добавь батат кубиками, кокосовое молоко и воду. После закипания туши без крышки 25–30 минут.', curry, 'Батат легко прокалывается.', 25),
      step('Добавить шпинат', 'Вмешай шпинат и сок лайма. Приправь по вкусу.', finish, 'Листья стали мягкими.')]
  }, goodFood('Elena Silcock', 'Sweet potato & peanut curry', 'satay-sweet-potato-curry'));
}

function chickpeaCurry() {
  const base = [u('Растительное масло', 2, 'ст. л.'), u('Репчатый лук', 1, 'шт.'), u('Чили', 1, 'ч. л.')];
  const paste = [u('Чеснок', 9, 'зубч.'), u('Имбирь', 1, 'кусочек'), u('Молотый кориандр', 1, 'ст. л.', label),
    u('Молотый кумин', 2, 'ст. л.', label), u('Гарам масала без глютена', 1, 'ст. л.', mixture),
    u('Томатное пюре', 2, 'ст. л.', label), u('Соль', .5, 'ч. л.')];
  const stew = [u('Консервированный нут', 2, 'банка 400 г', label), u('Рубленые томаты', 1, 'банка 400 г', label)];
  const finish = [g('Кокосовый концентрат', 100, label), u('Кинза', .5, 'пучок'), g('Шпинат', 100)];
  return recipe('gf-chickpea-curry', {
    title: 'Карри из нута и шпината', servings: 4, yieldLabel: '4 порции', totalMinutes: 40,
    category: 'Основное', sweetening: 'no-added-sugar', ingredients: [...base, ...paste, ...stew, ...finish],
    equipment: ['сковорода', 'блендер', 'кастрюля'],
    steps: [step('Сделать пряную пасту', 'На части масла обжарь лук и чили до мягкости. Переложи в блендер. Добавь оставшееся масло, чеснок, имбирь, специи, томатное пюре и соль, измельчи.', [...base, ...paste], 'Паста однородная.', 8),
      step('Потушить нут', 'Прогрей пасту в кастрюле 2 минуты. Слей жидкость из нута, добавь его вместе с томатами. Дай покипеть 5 минут.', stew, 'Соус загустел.', 5),
      step('Довести до готовности', 'Добавь кокосовый концентрат и немного воды. Готовь 5 минут, затем вмешай рубленую кинзу и шпинат.', finish, 'Шпинат стал мягким.', 5)]
  }, goodFood('Jon Gregg', 'Chickpea curry', 'kadala-curry'));
}

function bananaBread() {
  const wet = [g('Банан', 454), butter(152), g('Коричневый сахар', 213), eggs(2), vanilla(1)];
  const dry = [g('Безглютеновая смесь King Arthur Measure for Measure', 240, label), u('Пищевая сода', 1, 'ч. л.', label),
    bakingPowder(.5), u('Соль', .75, 'ч. л.'), u('Корица', 1.5, 'ч. л.', label), g('Сахар', 13)];
  return recipe('gf-banana-bread', {
    title: 'Банановый хлеб с корицей', servings: 1, yieldLabel: '1 буханка', totalMinutes: 85,
    category: 'Десерт', sweetening: 'added-sugar', ingredients: [...wet, ...dry], equipment: ['миска', 'металлическая форма для хлеба', 'духовка'],
    steps: [step('Смешать тесто', 'Разомни бананы и смешай с выбранным жиром, коричневым сахаром, яйцами и ванилью. Добавь мучную смесь, соду, разрыхлитель, соль и две трети корицы. Орехи в данном варианте пропущены по примечанию автора.', [...wet, ...dry], 'Тесто однородное.'),
      step('Испечь', 'Переложи в смазанную металлическую форму 23 × 13 см. Смешай белый сахар с оставшейся корицей и посыпь тесто. Пеки 60–75 минут.', [], 'Нож из центра выходит без жидкого теста.', 60, 175),
      step('Охладить', 'Оставь в форме на 15 минут, затем переложи на решётку.', [], 'Края отходят от формы.', 15)],
    substitutions: [{ ingredient: 'Сливочное масло', replacement: g('Растительное масло', 99),
      explanation: 'У автора два варианта жира: 152 г сливочного масла или 99 г растительного на исходную буханку.' }]
  }, kingArthur('Gluten-Free Whole Grain Banana Bread', 'gluten-free-whole-grain-banana-bread'));
}

const CATALOG = [pancakes(), sandwichBread(), buckwheatBread(), fougasse(), bananaPancakes(), salmonTray(),
  quinoaSalad(), peanutCurry(), chickpeaCurry(), bananaBread()];

export function listRecipeCards(): RecipeCard[] {
  return structuredClone(CATALOG);
}

export function getRecipeCard(id: RecipeId): RecipeCard | null {
  const card = CATALOG.find((candidate) => candidate.id === id);
  return card ? structuredClone(card) : null;
}
