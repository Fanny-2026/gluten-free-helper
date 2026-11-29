import { formatNumber } from '../app/scaling';
import type { useDemo } from '../app/useDemo';
import fougasseImage from '../assets/img/fougasse.webp';
import { getRecipeCard } from '../catalog/recipeCatalog';
import type { RecipeId } from '../domain/types';
import { Icon } from './Icon';
import { recipeTitle } from './RecipeDetails';

const fougasse = getRecipeCard('gfa-fougasse' as RecipeId);

type StartDemo = Pick<ReturnType<typeof useDemo>, 'goTo' | 'openVersion' | 'versions'>;

export function StartScreen({ demo }: { demo: StartDemo }) {
  const latest = demo.versions.at(-1);

  return (
    <section className="start-screen" aria-labelledby="welcome-title">
      <div className="welcome">
        <h1 id="welcome-title" className="welcome-title" aria-label="Что сегодня приготовим?">
          <span aria-hidden="true">Что сегодня</span>{' '}
          <span aria-hidden="true">приго<wbr />товим?</span>
        </h1>
        <p className="lead">Отметь, какие продукты есть дома, чтобы подобрать безглютеновый рецепт. При желании выбери вариант «Без добавленного сахара».</p>
        <button type="button" className="button button-primary start-action" onClick={() => demo.goTo('input')}>
          <span>Старт</span>
          <Icon name="arrow" className="start-action-icon" />
        </button>
      </div>
      <figure className="welcome-chef">
        <figcaption>Привет! Давай готовить вместе</figcaption>
        <div className="chef-frames">
          <img src={`${import.meta.env.BASE_URL}assets/chef.webp`} alt="Поварёнок с миской приветствует вас" />
          <img className="chef-blink" src={`${import.meta.env.BASE_URL}assets/chef-blink.webp`} alt="" />
        </div>
      </figure>
      {latest ? (
        <div className="start-recipe">
          <button type="button" className="start-recipe-button" onClick={() => demo.openVersion(latest.id)}>
            <span className="start-recipe-media"><Icon name="book" /></span>
            <span className="start-recipe-content">
              <span className="start-recipe-label">Последний сохранённый рецепт</span>
              <strong className="start-recipe-title">{recipeTitle(latest.card)}</strong>
              <span className="start-recipe-meta">{latest.card.yieldLabel} · {formatNumber(latest.card.totalMinutes)} мин.</span>
            </span>
            <Icon name="arrow" className="start-recipe-arrow" />
          </button>
        </div>
      ) : fougasse && (
        <figure className="start-recipe">
          <img className="start-recipe-media" src={fougasseImage} width="480" height="320"
            alt="Подрумяненная фугасса с прорезями в форме листа" />
          <figcaption className="start-recipe-content">
            <span className="start-recipe-label">Иллюстрация</span>
            <strong className="start-recipe-title">{fougasse.title}</strong>
            <span className="start-recipe-meta">Не испытано приготовлением</span>
            <span className="start-recipe-source">Источник рецепта: <a href={fougasse.source.url}
              target="_blank" rel="noopener noreferrer">{fougasse.source.author}</a></span>
          </figcaption>
        </figure>
      )}
    </section>
  );
}
