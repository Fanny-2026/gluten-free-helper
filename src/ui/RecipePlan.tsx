import { useState } from 'react';
import { missingIngredients, recipeConflicts } from '../domain/matching';
import type { RecipeCard } from '../domain/types';
import type { useDemo } from '../app/useDemo';
import { previewScale } from '../app/scaling';
import { blankScale } from '../app/viewState';
import { KitchenCheck, RecipeDetails } from './RecipeDetails';

export function RecipePlan({ card, demo }: { card: RecipeCard; demo: ReturnType<typeof useDemo> }) {
  const [portions, setPortions] = useState(String(card.servings));
  const [acceptReplacements, setAcceptReplacements] = useState(false);
  const substitutions = card.appliedSubstitutions ?? [];
  const original = !acceptReplacements && substitutions.length ? demo.cards.find((item) => item.id === card.id) : null;
  const selected = original ?? card;
  const preview = previewScale(selected, { ...blankScale(), targetServings: portions });
  const planned = Number(portions.replace(',', '.')) === selected.servings || preview.kind !== 'scaled' ? selected : preview.card;
  const conflicts = demo.restrictions ? recipeConflicts(planned, demo.restrictions) : ['Сначала восстанови пищевые предпочтения.'];
  const missing = missingIngredients(planned, demo.availableProducts);
  const disabled = demo.severe.length > 0 || conflicts.length > 0 || preview.kind !== 'scaled'
    || (substitutions.length > 0 && !acceptReplacements && !original);

  return <>
    {substitutions.length > 0 && <section className="panel">
      <h2>Замены из первоисточника</h2>
      <ul className="plain-list">{substitutions.map((change) => <li key={change.original}>
        <strong>{change.original} → {change.replacement}</strong>
        <p>{change.explanation}</p>
      </li>)}</ul>
      <label className="choice">
        <input type="checkbox" checked={acceptReplacements} onChange={(event) => setAcceptReplacements(event.target.checked)} />
        Использовать предложенные замены
      </label>
    </section>}
    <KitchenCheck card={planned} />
    {conflicts.length > 0 && <div className="notice notice-error" role="alert">
      <p>Рецепт расходится с текущими ограничениями.</p>
      <ul className="plain-list">{conflicts.map((reason) => <li key={reason}>{reason}</li>)}</ul>
    </div>}
    <section className="panel">
      <h2>Порции и покупки</h2>
      <label className="field">
        Количество порций
        <input type="text" inputMode="decimal" value={portions} aria-invalid={preview.kind === 'error'}
          aria-describedby="portion-help" onChange={(event) => setPortions(event.target.value)} />
      </label>
      <p className={preview.kind === 'error' ? 'field-error' : 'field-help'} id="portion-help">
        {preview.kind === 'error' ? preview.error : 'Количество меняется сразу. Время и температура исходного рецепта остаются ориентирами.'}
      </p>
      <p className="field-help">{missing.length ? `Нужно докупить: ${missing.length}.` : 'Все обязательные ингредиенты отмечены в продуктах.'}</p>
      <div className="actions">
        <button type="button" className="button button-primary" disabled={disabled}
          onClick={() => demo.saveSelectedCard(planned)}>Сохранить рецепт</button>
        <button type="button" className="button button-secondary" disabled={disabled || missing.length === 0}
          onClick={() => demo.addShopping(planned)}>Добавить в покупки</button>
      </div>
    </section>
    <RecipeDetails card={planned} />
  </>;
}
