import type { useDemo } from '../app/useDemo';
import { ingredientAmount } from './RecipeDetails';

export function ShoppingScreen({ demo }: { demo: ReturnType<typeof useDemo> }) {
  const { lists, error } = demo.shopping;
  return <section className="screen-stack">
    <div className="page-heading">
      <h1>Список покупок</h1>
      <p className="lead">Здесь недостающие ингредиенты с количеством на выбранный выход рецепта.</p>
    </div>
    {error && <p className="notice notice-error" role="alert">Не удалось прочитать или записать покупки в этом браузере.</p>}
    {!lists.length && !error && <div className="panel empty-state">
      <h2>Покупок пока нет</h2>
      <p>Открой рецепт и выбери «Добавить в покупки».</p>
      <button type="button" className="button button-primary" onClick={() => demo.goTo('catalog')}>К каталогу</button>
    </div>}
    {lists.map((list) => <section className="panel screen-stack" key={list.id}>
      <div className="page-heading">
        <h2>{list.title.replace(/^Демо: /u, '')}</h2>
        <p className="field-help">{list.yieldLabel} · отмечено {list.items.filter((row) => row.checked).length} из {list.items.length}</p>
      </div>
      <ul className="ingredients">{list.items.map(({ ingredient, checked }) => <li key={ingredient.normalizedName}>
        <label className="choice shopping-item">
          <input type="checkbox" checked={checked}
            onChange={(event) => demo.toggleShoppingItem(list.id, ingredient.normalizedName, event.target.checked)} />
          <span>{ingredient.name}{ingredient.checkLabel && <small>Проверь упаковку</small>}</span>
          <strong>{ingredientAmount(ingredient)}</strong>
        </label>
      </li>)}</ul>
      <button type="button" className="button button-subtle" onClick={() => demo.removeShoppingList(list.id)}>Убрать этот список</button>
    </section>)}
  </section>;
}
