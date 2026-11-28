import { formatNumber } from '../app/scaling';
import type { Ingredient, RecipeCard } from '../domain/types';

const statusLabels: Record<Ingredient['safetyStatus'], string> = {
  allowed: 'Подходит по тестовому составу',
  blocked: 'Есть конфликт',
  unknown: 'Нужно проверить'
};

const allergenLabels: Record<Ingredient['allergens'][number], string> = {
  wheat: 'пшеница', milk: 'молоко', egg: 'яйцо', peanut: 'арахис',
  'tree-nut': 'орехи', soy: 'соя', sesame: 'кунжут'
};

function gramsLabel(grams: number | null) {
  if (grams === null) return 'Нет данных';
  return grams > 0 && grams < 0.01 ? 'Меньше 0,01 г' : `${formatNumber(grams)} г`;
}

export function Ingredients({ items, showStatus = false }: { items: readonly Ingredient[]; showStatus?: boolean }) {
  return (
    <ul className="ingredients">
      {items.map((item) => (
        <li className="ingredient" key={item.normalizedName}>
          <div className="ingredient-line"><span>{item.name}</span><strong>{gramsLabel(item.grams)}</strong></div>
          {showStatus && (
            <div className="ingredient-meta">
              <span>{statusLabels[item.safetyStatus]}</span>
              {item.allergens.length > 0 && <span>Аллергены: {item.allergens.map((allergen) => allergenLabels[allergen]).join(', ')}</span>}
              {item.safetyStatus !== 'allowed' && item.safetyNote && <span>{item.safetyNote}</span>}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function Provenance({ card }: { card: RecipeCard }) {
  return (
    <div className="provenance">
      <div className="status-row">
        <span className="status-tag">Адаптированная демонстрационная карточка</span>
        <span className="status-tag">Не испытано приготовлением</span>
      </div>
      <p>Первоисточник · {card.source.author}<br />
        <a href={card.source.url} target="_blank" rel="noopener noreferrer">{card.source.title}</a>
      </p>
    </div>
  );
}

export function KitchenCheck({ card }: { card: RecipeCard }) {
  return (
    <section className="panel kitchen">
      <h2>Проверка кухни</h2>
      <p><strong>Контакт на кухне нужно проверить.</strong> Состав карточки и условия приготовления оцениваются отдельно.</p>
      <ul className="plain-list">
        {card.kitchenWarnings.map((warning) => <li key={warning}>{warning}</li>)}
        <li>При общем приготовлении не используй воду или масло после продуктов с глютеном.</li>
        <li>Осмотри трудноочищаемые предметы: сито, тостер и посуду со щелями, если используешь их.</li>
      </ul>
    </section>
  );
}

export function RecipeDetails({ card }: { card: RecipeCard }) {
  return (
    <>
      <section className="panel">
        <h2>Ингредиенты</h2>
        <p className="field-help">Перед готовкой проверь состав и предупреждения на конкретных упаковках.</p>
        <Ingredients items={card.ingredients} showStatus />
      </section>
      <section className="panel">
        <h2>Шаги рецепта</h2>
        <p>Техника · {card.equipment.join(', ')}</p>
        <ol className="recipe-steps">
          {card.steps.map((step, index) => (
            <li key={index}><strong>{step.title}</strong><p>{step.action}</p></li>
          ))}
        </ol>
      </section>
    </>
  );
}

