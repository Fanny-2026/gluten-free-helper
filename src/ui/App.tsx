import { useEffect, useRef } from 'react';
import { useDemo } from '../app/useDemo';
import type { KeyValueStore } from '../storage/keyValueStore';
import { CookingScreen } from './CookingScreen';
import { InputScreen } from './InputScreen';
import { MatchScreen } from './MatchScreen';
import { ScaleScreen } from './ScaleScreen';
import { VersionDetail, VersionList } from './VersionScreens';

export function App({ store }: { store: KeyValueStore }) {
  const demo = useDemo(store);
  const { view } = demo;
  const heading = useRef<HTMLElement>(null);
  const previousScreen = useRef(view.screen);
  const urgent = demo.match?.kind === 'urgent';
  const versionScreen = view.screen === 'version' || view.screen === 'scale' || view.screen === 'cooking';
  const missingVersion = versionScreen && (!demo.version || (view.screen === 'cooking' && !demo.session));

  useEffect(() => {
    if (previousScreen.current !== view.screen) {
      heading.current?.focus();
      previousScreen.current = view.screen;
    }
  }, [view.screen]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Перейти к содержимому</a>
      <header className="app-header">
        <div className="app-brand">Безглютеновая кухня</div>
        <span className="demo-label">Локальное демо</span>
      </header>
      <main id="main-content" ref={heading} tabIndex={-1} className="main-content">
        {!urgent && demo.viewError && <div className="notice" role="alert">
          <p>{demo.viewError}</p>
          <button type="button" className="button button-secondary" onClick={demo.recoverView}>Восстановить состояние демо</button>
        </div>}
        {!urgent && demo.feedback && <p className={`notice notice-${demo.feedback.kind}`} role={demo.feedback.kind === 'error' ? 'alert' : 'status'}>
          {demo.feedback.message}
        </p>}
        {view.screen === 'start' && (
          <section className="welcome">
            <p className="section-label">/start</p>
            <h1>Что сегодня приготовим?</h1>
            <p className="lead">Отметь, какие продукты есть дома, чтобы подобрать безглютеновый рецепт. При желании выбери вариант «Без добавленного сахара».</p>
            <button type="button" className="button button-primary" onClick={() => demo.goTo('input')}>Начать</button>
            <div className="welcome-notes">
              <p>Демо работает в браузере. Подключение Telegram потребует отдельного решения.</p>
              <p>Рынок оператора и аудитории предстоит выбрать до пилота.</p>
            </div>
          </section>
        )}
        {view.screen === 'input' && <InputScreen demo={demo} />}
        {view.screen === 'result' && <MatchScreen demo={demo} />}
        {view.screen === 'versions' && <VersionList demo={demo} />}
        {view.screen === 'version' && demo.version && <VersionDetail demo={demo} version={demo.version} />}
        {view.screen === 'scale' && demo.version && <ScaleScreen demo={demo} version={demo.version} />}
        {view.screen === 'cooking' && demo.version && demo.session &&
          <CookingScreen demo={demo} version={demo.version} session={demo.session} />}
        {missingVersion && <section className="panel empty-state">
          <h1>Не удалось восстановить {view.screen === 'cooking' ? 'шаг готовки' : 'открытый рецепт'}</h1>
          <p>Открой нужный рецепт из списка сохранённых.</p>
          <button type="button" className="button button-primary" onClick={() => demo.goTo('versions')}>Открыть рецепты</button>
        </section>}
      </main>
      <nav className="bottom-nav" aria-label="Основная навигация">
        <button type="button" aria-current={view.screen === 'start' ? 'page' : undefined} onClick={() => demo.goTo('start')}>Начало</button>
        <button type="button" aria-current={view.screen === 'input' || view.screen === 'result' ? 'page' : undefined} onClick={() => demo.goTo('input')}>Продукты</button>
        <button type="button" aria-current={view.screen === 'versions' || view.screen === 'version' || view.screen === 'scale' ? 'page' : undefined}
          onClick={() => { demo.refreshVersions(); demo.goTo('versions'); }}>Рецепты</button>
        {demo.cookingVersion && <button type="button" aria-current={view.screen === 'cooking' ? 'page' : undefined}
          onClick={() => { if (demo.cookingVersion) demo.openCooking(demo.cookingVersion); }}>Готовка</button>}
      </nav>
    </div>
  );
}
