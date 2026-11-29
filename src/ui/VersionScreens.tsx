import { useEffect, useRef } from 'react';
import { formatNumber } from '../app/scaling';
import type { useDemo } from '../app/useDemo';
import type { RecipeVersion } from '../domain/types';
import { KitchenCheck, Provenance, RecipeDetails, recipeTitle } from './RecipeDetails';

type Demo = ReturnType<typeof useDemo>;
const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });

function VersionInfo({ version, versions }: { version: RecipeVersion; versions: RecipeVersion[] }) {
  const parent = versions.find((item) => item.id === version.parentId);
  return (
    <div className="version-meta">
      <span>Изменение · {version.reason}</span>
      {version.parentId && <span>Основа · {parent?.reason ?? 'исходная запись удалена'}</span>}
      <span>Сохранён · <time dateTime={version.createdAt}>{dateFormat.format(new Date(version.createdAt))}</time></span>
    </div>
  );
}

export function VersionList({ demo }: { demo: Demo }) {
  const cancel = useRef<HTMLButtonElement>(null);
  const deleteOpener = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const deleting = demo.versions.find((version) => version.id === demo.deletion);

  useEffect(() => {
    if (deleting) {
      cancel.current?.focus();
    } else if (deleteOpener.current) {
      (deleteOpener.current.isConnected ? deleteOpener.current : heading.current)?.focus();
      deleteOpener.current = null;
    }
  }, [deleting]);

  return (
    <section className="screen-stack">
      <div className="page-heading">
        <h1 ref={heading} tabIndex={-1}>Сохранённые рецепты</h1>
        <p className="lead">Рецепты хранятся в этом браузере.</p>
      </div>
      {demo.versionStatus !== 'ok' && <div className="notice" role="alert">
        <p>Не удалось открыть все сохранённые рецепты. Существующие записи защищены от перезаписи.</p>
        <button type="button" className="button button-secondary" onClick={demo.refreshVersions}>Повторить чтение</button>
      </div>}
      {deleting && (
        <section className="panel confirm-panel" role="alertdialog" aria-labelledby="delete-title" aria-describedby="delete-info">
          <h2 id="delete-title">Удалить рецепт?</h2>
          <p id="delete-info">{recipeTitle(deleting.card)} · {deleting.reason}. Это удалит выбранную запись из этого браузера.</p>
          <div className="actions">
            <button type="button" className="button button-secondary" ref={cancel} onClick={() => demo.requestDeletion(null)}>Отмена</button>
            <button type="button" className="button button-danger" disabled={demo.versionStatus !== 'ok'} onClick={demo.deleteVersion}>Удалить рецепт</button>
          </div>
        </section>
      )}
      {demo.versions.length > 0 ? (
        <ul className="version-list">
          {[...demo.versions].reverse().map((version) => (
            <li className="panel version-item" key={version.id}>
              <div>
                <h2>{recipeTitle(version.card)}</h2>
                <VersionInfo version={version} versions={demo.versions} />
              </div>
              <div className="actions">
                <button type="button" className="button button-secondary" onClick={() => demo.openVersion(version.id)}>Открыть</button>
                <button type="button" className="button button-subtle" disabled={demo.versionStatus !== 'ok'}
                  onClick={(event) => { deleteOpener.current = event.currentTarget; demo.requestDeletion(version.id); }}>Удалить</button>
              </div>
            </li>
          ))}
        </ul>
      ) : demo.versionStatus === 'ok' && (
        <div className="panel empty-state">
          <h2>Здесь появятся твои рецепты</h2>
          <p>Сохрани рецепт после подбора, чтобы вернуться к нему.</p>
          <button type="button" className="button button-primary" onClick={() => demo.goTo('input')}>Перейти к подбору</button>
        </div>
      )}
    </section>
  );
}

export function VersionDetail({ demo, version }: { demo: Demo; version: RecipeVersion }) {
  const { card } = version;
  return (
    <article className="screen-stack">
      <div className="page-heading">
        <p className="section-label">Сохранённый рецепт</p>
        <h1>{recipeTitle(card)}</h1>
        <p className="lead">{card.yieldLabel} · {formatNumber(card.totalMinutes)} мин.</p>
        <VersionInfo version={version} versions={demo.versions} />
        <Provenance card={card} />
      </div>
      <KitchenCheck card={card} />
      <div className="actions">
        <button type="button" className="button button-primary" onClick={() => demo.openCooking(version)}>Готовить по шагам</button>
        <button type="button" className="button button-secondary" onClick={demo.openScale}>Пересчитать</button>
        <button type="button" className="button button-secondary" onClick={() => demo.addShopping(card)}>Добавить в покупки</button>
      </div>
      <RecipeDetails card={card} />
    </article>
  );
}
