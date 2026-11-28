import { formatNumber } from '../app/scaling';
import type { useDemo } from '../app/useDemo';
import { formatMatchResult } from '../domain/matching';
import { KitchenCheck, Provenance, RecipeDetails } from './RecipeDetails';

export function MatchScreen({ demo }: { demo: ReturnType<typeof useDemo> }) {
  const { match } = demo;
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
  return (
    <article className="screen-stack">
      <div className="page-heading">
        <p className="section-label">Результат подбора</p>
        <h1>{card.title}</h1>
        <p className="lead">Выход · {card.yieldLabel} <span aria-hidden="true">/</span> Время · {formatNumber(card.totalMinutes)} мин.</p>
        <Provenance card={card} />
      </div>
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
