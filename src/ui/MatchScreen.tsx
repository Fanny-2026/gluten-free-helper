import { useEffect, useState } from 'react';
import { formatNumber } from '../app/scaling';
import type { useDemo } from '../app/useDemo';
import { formatMatchResult } from '../domain/matching';
import { KitchenCheck, Provenance, RecipeDetails } from './RecipeDetails';

const recipeImages: Readonly<Record<string, string>> = {
  'ka-pancakes': 'pancakes',
  'ka-sandwich-bread': 'sandwich-bread',
  'tarvid-buckwheat-quinoa': 'buckwheat-bread',
  'gfa-fougasse': 'fougasse'
};

export function MatchScreen({ demo }: { demo: ReturnType<typeof useDemo> }) {
  const { match } = demo;
  const [preparing, setPreparing] = useState(() =>
    match?.kind === 'matched' && window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches === true);
  useEffect(() => {
    if (!preparing) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finish = () => setPreparing(false);
    const timer = window.setTimeout(finish, 1150);
    preference.addEventListener('change', finish);
    return () => {
      window.clearTimeout(timer);
      preference.removeEventListener('change', finish);
    };
  }, [preparing]);
  if (!match) return null;

  if (match.kind === 'urgent') {
    return (
      <section className="screen-stack">
        <div className="notice notice-error" role="alert">
          <h1>Нужна срочная помощь</h1>
          <p>{match.message}</p>
        </div>
        <button type="button" className="button button-secondary" onClick={() => demo.goTo('input')}>Вернуться к форме</button>
      </section>
    );
  }

  if (match.kind === 'none') {
    return (
      <section className="screen-stack">
        <div className="page-heading"><h1>Совпадений нет</h1></div>
        <div className="panel">
          <ul className="plain-list">{match.blockedReasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
          <p>{match.suggestions[0]}</p>
        </div>
        <button type="button" className="button button-primary" onClick={() => demo.goTo('input')}>Изменить ввод</button>
      </section>
    );
  }

  const { card } = match;
  const image = recipeImages[card.id];
  if (preparing) return (
    <section className="preparing-stage" role="status">
      <h1>Подбираю рецепт…</h1>
      <img src={`${import.meta.env.BASE_URL}assets/chef-stir.webp`} alt="Поварёнок перемешивает ингредиенты" />
    </section>
  );

  return (
    <article className="screen-stack">
      <div className="result-hero">
        <div className="page-heading">
          <p className="section-label">Результат подбора</p>
          <h1>{card.title}</h1>
          <p className="lead">Выход · {card.yieldLabel} <span aria-hidden="true">/</span> Время · {formatNumber(card.totalMinutes)} мин.</p>
        </div>
        {image && <figure className="dish-frame">
          <img src={`${import.meta.env.BASE_URL}assets/${image}.webp`} alt={card.title.replace(/^Демо: /, '')} />
          <figcaption>Иллюстрация блюда</figcaption>
        </figure>}
      </div>
      <Provenance card={card} />
      <section className="panel match-reasons">
        <h2>Почему эта карточка</h2>
        {match.reasons.map((reason) => <p key={reason}>{reason}</p>)}
      </section>
      <KitchenCheck card={card} />
      <div className="actions">
        <button type="button" className="button button-primary" onClick={demo.saveSelectedCard}>Сохранить рецепт</button>
        <button type="button" className="button button-secondary" onClick={() => demo.goTo('input')}>Изменить ввод</button>
      </div>
      <RecipeDetails card={card} />
      <details className="panel text-result">
        <summary>Текстовая версия результата</summary>
        <pre>{formatMatchResult(match)}{'\n'}Время: {formatNumber(card.totalMinutes)} мин.</pre>
      </details>
    </article>
  );
}
