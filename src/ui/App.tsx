import { useEffect, useRef } from 'react';
import { useDemo } from '../app/useDemo';
import type { KeyValueStore } from '../storage/keyValueStore';
import { CatalogDetail, CatalogScreen } from './CatalogScreen';
import { CookingScreen } from './CookingScreen';
import { Icon } from './Icon';
import { InputScreen } from './InputScreen';
import { MatchScreen } from './MatchScreen';
import { ScaleScreen } from './ScaleScreen';
import { ShoppingScreen } from './ShoppingScreen';
import { InstallControls } from './InstallControls';
import { StartScreen } from './StartScreen';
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
      heading.current?.focus({ preventScroll: true });
      const page = document.scrollingElement;
      if (page) page.scrollTop = 0;
      previousScreen.current = view.screen;
    }
  }, [view.screen]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Перейти к содержимому</a>
      <header className="app-header">
        <div className="app-brand">Безглютеновая кухня</div>
        <InstallControls />
      </header>
      <main id="main-content" ref={heading} tabIndex={-1} className="main-content">
        {!urgent && demo.viewError && <div className="notice" role="alert">
          <p>{demo.viewError}</p>
          <button type="button" className="button button-secondary" onClick={demo.recoverView}>Восстановить состояние приложения</button>
        </div>}
        {!urgent && demo.feedback && <div className={`notice notice-${demo.feedback.kind}`} role={demo.feedback.kind === 'error' ? 'alert' : 'status'}>
          {demo.feedback.kind === 'success' && <img className="saved-chef" src={`${import.meta.env.BASE_URL}assets/chef-approve.webp`} alt="" />}
          <span>{demo.feedback.message}</span>
        </div>}
        {view.screen === 'start' && <StartScreen demo={demo} />}
        {view.screen === 'input' && <InputScreen demo={demo} />}
        {view.screen === 'result' && <MatchScreen demo={demo} />}
        {view.screen === 'catalog' && <CatalogScreen demo={demo} />}
        {view.screen === 'catalog-detail' && <CatalogDetail demo={demo} />}
        {view.screen === 'shopping' && <ShoppingScreen demo={demo} />}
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
        <button type="button" aria-label="Начало" aria-current={view.screen === 'start' ? 'page' : undefined}
          onClick={() => demo.goTo('start')}><Icon name="home" className="nav-home-icon" /></button>
        <button type="button" aria-current={view.screen === 'input' || view.screen === 'result' ? 'page' : undefined} onClick={() => demo.goTo('input')}>Продукты</button>
        <button type="button" aria-current={view.screen === 'catalog' || view.screen === 'catalog-detail' ? 'page' : undefined}
          onClick={() => demo.goTo('catalog')}>Каталог</button>
        <button type="button" aria-current={view.screen === 'versions' || view.screen === 'version' || view.screen === 'scale' ? 'page' : undefined}
          onClick={() => { demo.refreshVersions(); demo.goTo('versions'); }}>Рецепты</button>
        <button type="button" aria-current={view.screen === 'shopping' ? 'page' : undefined}
          onClick={() => demo.goTo('shopping')}>Покупки</button>
        {demo.cookingVersion && <button type="button" aria-current={view.screen === 'cooking' ? 'page' : undefined}
          onClick={() => { if (demo.cookingVersion) demo.openCooking(demo.cookingVersion); }}>Готовка</button>}
      </nav>
    </div>
  );
}
