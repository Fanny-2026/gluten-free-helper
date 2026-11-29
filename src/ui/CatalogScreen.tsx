import { useState } from 'react';
import type { useDemo } from '../app/useDemo';
import { formatNumber } from '../app/scaling';
import { recipeConflicts, recipeForPantry } from '../domain/matching';
import { Provenance, RecipePicture } from './RecipeDetails';
import { RecipePlan } from './RecipePlan';

type App = ReturnType<typeof useDemo>;

export function CatalogScreen({ demo }: { demo: App }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const search = query.trim().toLocaleLowerCase('ru-RU').replaceAll('ё', 'е');
  const categories = [...new Set(demo.cards.flatMap((card) => card.category ? [card.category] : []))];
  const restrictions = demo.restrictions;
  const visible = demo.severe.length === 0 && restrictions ? demo.cards.filter((card) =>
    (!category || card.category === category)
    && !recipeConflicts(recipeForPantry(card, demo.availableProducts, restrictions), restrictions).length
    && [card.title, ...card.ingredients.map((item) => item.name)]
      .some((value) => value.toLocaleLowerCase('ru-RU').replaceAll('ё', 'е').includes(search))) : [];
  return <section className="screen-stack">
    <div className="page-heading">
      <h1>Каталог рецептов</h1>
      <p className="lead">Показаны рецепты, подходящие под текущие ограничения по данным каталога.</p>
    </div>
    <div className="panel field-grid">
      <label className="field">Поиск по рецепту или продукту
        <input type="text" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <label className="field">Категория
        <select value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">Все категории</option>
          {categories.map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
    </div>
    {visible.length ? <ul className="version-list">
      {visible.map((card) => <li className="panel version-item" key={card.id}>
        <div>
          <h2>{card.title}</h2>
          <p className="field-help">{card.category} · {card.yieldLabel} · {formatNumber(card.totalMinutes)} мин.</p>
          <p className="field-help">{card.source.author}</p>
        </div>
        <button type="button" className="button button-secondary" aria-label={`Открыть «${card.title}»`}
          onClick={() => demo.openCatalogCard(card.id)}>Открыть</button>
      </li>)}
    </ul> : <div className="panel empty-state">
      <h2>Рецептов с такими условиями нет</h2>
      <p>Попробуй другой запрос или проверь пищевые предпочтения.</p>
      <button type="button" className="button button-secondary" onClick={() => demo.goTo('input')}>К продуктам и ограничениям</button>
    </div>}
  </section>;
}

export function CatalogDetail({ demo }: { demo: App }) {
  const card = demo.catalogCard;
  if (!card) return <div className="panel empty-state">
    <h1>Карточка не найдена</h1>
    <button type="button" className="button button-secondary" onClick={() => demo.goTo('catalog')}>К каталогу</button>
  </div>;
  return <article className="screen-stack">
    <div className="result-hero">
      <div className="page-heading">
        <h1>{card.title}</h1>
        <p className="lead">{card.yieldLabel} · {formatNumber(card.totalMinutes)} мин.</p>
      </div>
      <RecipePicture card={card} />
    </div>
    <Provenance card={card} />
    <RecipePlan key={card.id}
      card={demo.restrictions ? recipeForPantry(card, demo.availableProducts, demo.restrictions) : card} demo={demo} />
    <button type="button" className="button button-secondary" onClick={() => demo.goTo('catalog')}>К каталогу</button>
  </article>;
}
