// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryKeyValueStore } from '../../src/storage/keyValueStore';
import { App } from '../../src/ui/App';
import { listRecipeCards } from '../../src/catalog/recipeCatalog';
import { createVersionRepository } from '../../src/domain/versions';
import { matchRecipe } from '../../src/domain/matching';
import type { VersionId } from '../../src/domain/types';

afterEach(cleanup);

describe('Подбор рецепта', () => {
  it.each(['пустая строка', 'битый JSON', 'сбой чтения'])('восстанавливает профиль без потери версий: %s', (failure) => {
    const store = new MemoryKeyValueStore();
    const versions = createVersionRepository(store, { now: () => new Date(), createId: () => 'saved' as VersionId });
    versions.saveVersion({ card: listRecipeCards()[0], reason: 'Исходная карточка' });
    const preserved = store.getItem('gf-demo:versions:v1');
    const profileKey = 'gf-demo:owner-profile:v1';
    const previous = failure === 'пустая строка' ? '' : failure === 'битый JSON' ? '{'
      : JSON.stringify({ strictGlutenFree: true, wheatAllergy: true, allergens: ['milk'], guestMode: false });
    store.setItem(profileKey, previous);
    const read = store.getItem.bind(store);
    let unavailable = failure === 'сбой чтения';
    vi.spyOn(store, 'getItem').mockImplementation((key) => {
      if (key === profileKey && unavailable) throw new Error('unavailable');
      return read(key);
    });

    render(createElement(App, { store }));
    expect(screen.getByRole('alert')).toHaveTextContent(/ограничения владельца/i);
    expect(screen.queryByRole('button', { name: 'Подобрать рецепт' })).toBeNull();
    expect(read(profileKey)).toBe(previous);
    unavailable = false;
    fireEvent.click(screen.getByRole('button', {
      name: failure === 'сбой чтения' ? 'Повторить чтение профиля' : 'Сбросить ограничения владельца'
    }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('combobox', { name: 'Глютен' })).toHaveValue('strict');
    expect((screen.getByRole('checkbox', { name: 'Аллергия на пшеницу' }) as HTMLInputElement).checked)
      .toBe(failure === 'сбой чтения');
    expect(read('gf-demo:versions:v1')).toBe(preserved);
    fireEvent.click(screen.getByRole('button', { name: 'Рецепты' }));
    expect(screen.getByRole('heading', { name: /безглютеновые блины/i })).toBeVisible();
  });
  it('сохраняет выбранные продукты и ограничения после ошибки ввода', () => {
    render(createElement(App, { store: new MemoryKeyValueStore() }));
    fireEvent.click(screen.getByRole('button', { name: 'Старт' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Молоко' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Аллергия на пшеницу' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Другие продукты' }), { target: { value: '123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Подобрать рецепт' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Введи названия продуктов');
    expect(screen.getByRole('checkbox', { name: 'Молоко' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Аллергия на пшеницу' })).toBeChecked();
  });

  it('оставляет карточку и позволяет повторить запись после сбоя', () => {
    const store = new MemoryKeyValueStore();
    render(createElement(App, { store }));
    fireEvent.click(screen.getByRole('button', { name: 'Старт' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Другие продукты' }),
      { target: { value: 'Безглютеновая смесь King Arthur All-Purpose, растительное масло' } });
    fireEvent.click(screen.getByRole('button', { name: 'Подобрать рецепт' }));

    const write = vi.spyOn(store, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить рецепт' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Не удалось сохранить рецепт');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /безглютеновые блины King Arthur/i })).toBeInTheDocument();

    write.mockRestore();
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить рецепт' }));
    expect(screen.getByRole('status')).toHaveTextContent('Рецепт сохранён');
  });

  it.each(['тыква', 'неизвестная мука'])('показывает причины доменного отказа и сохраняет ввод: %s', (products) => {
    render(createElement(App, { store: new MemoryKeyValueStore() }));
    fireEvent.click(screen.getByRole('button', { name: 'Старт' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Другие продукты' }), { target: { value: products } });
    fireEvent.click(screen.getByRole('button', { name: 'Подобрать рецепт' }));
    expect(screen.getByRole('heading', { name: 'Совпадений нет' })).toBeInTheDocument();
    const result = matchRecipe({
      availableProducts: products.split(', '),
      restrictions: { glutenMode: 'strict', wheatAllergy: false, allergens: [], guestMode: false }
    }, listRecipeCards());
    expect(result.kind).toBe('none');
    if (result.kind === 'none') {
      for (const reason of result.blockedReasons) expect(screen.getByText(reason)).toBeVisible();
    }
    expect(screen.queryByRole('button', { name: 'Сохранить рецепт' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Изменить ввод' }));
    expect(screen.getByRole('textbox', { name: 'Другие продукты' })).toHaveValue(products);
  });

  it('показывает сохранённые ограничения владельца отдельно от гостевых', () => {
    const store = new MemoryKeyValueStore();
    const first = render(createElement(App, { store }));
    fireEvent.click(screen.getByRole('button', { name: 'Старт' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Аллергия на пшеницу' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Добавленный сахар' }), { target: { value: 'no-added-sugar' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Глютен' }), { target: { value: 'ingredients' } });
    fireEvent.click(screen.getByRole('button', { name: 'Включить гостевой режим' }));
    expect(screen.getByRole('combobox', { name: 'Глютен' })).toHaveValue('strict');
    fireEvent.change(screen.getByRole('combobox', { name: 'Глютен' }), { target: { value: 'any' } });
    fireEvent.click(screen.getByRole('checkbox', { name: 'Исключить: Яйцо' }));
    expect(screen.getByRole('combobox', { name: 'Добавленный сахар' })).toHaveValue('any');
    fireEvent.change(screen.getByRole('combobox', { name: 'Добавленный сахар' }), { target: { value: 'sugar-substitute' } });
    expect(screen.getByText(/Владелец:.*аллергия на пшеницу/i)).toBeVisible();
    expect(screen.getByRole('checkbox', { name: 'Аллергия на пшеницу' })).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Выйти из гостевого режима' }));
    expect(screen.getByRole('checkbox', { name: 'Аллергия на пшеницу' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Исключить: Яйцо' })).not.toBeChecked();
    first.unmount();
    render(createElement(App, { store }));
    expect(screen.getByRole('combobox', { name: 'Добавленный сахар' })).toHaveValue('no-added-sugar');
    expect(screen.getByRole('combobox', { name: 'Глютен' })).toHaveValue('ingredients');
  });

  it('сообщает, когда в тестовом каталоге нет рецептов с сахарозаменителем', () => {
    render(createElement(App, { store: new MemoryKeyValueStore() }));
    fireEvent.click(screen.getByRole('button', { name: 'Старт' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Безглютеновая мучная смесь' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Добавленный сахар' }), { target: { value: 'sugar-substitute' } });
    fireEvent.click(screen.getByRole('button', { name: 'Подобрать рецепт' }));
    expect(screen.getByRole('heading', { name: 'Совпадений нет' })).toBeVisible();
    expect(screen.getByText('В каталоге пока нет карточек с сахарозаменителем.')).toBeVisible();
  });

  it('показывает срочную инструкцию до ввода симптомов и заменяет подбор рецепта', () => {
    render(createElement(App, { store: new MemoryKeyValueStore() }));
    fireEvent.click(screen.getByRole('button', { name: 'Старт' }));
    fireEvent.click(screen.getByText('Когда нужна срочная помощь'));
    expect(screen.getByText(/немедленно вызови скорую помощь/i)).toBeVisible();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Трудно дышать' }));
    expect(screen.queryByRole('button', { name: 'Подобрать рецепт' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Показать срочные действия' }));
    expect(screen.getByRole('alert')).toHaveTextContent('немедленно вызови скорую помощь');
    expect(screen.getByRole('heading', { name: 'Нужна срочная помощь' })).toBeVisible();
  });

  it('не показывает дублирующую хлебную смесь и блок техники', () => {
    render(createElement(App, { store: new MemoryKeyValueStore() }));
    fireEvent.click(screen.getByRole('button', { name: 'Старт' }));
    expect(screen.queryByRole('checkbox', { name: 'Безглютеновая хлебная смесь' })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Дрожжи' })).toBeInTheDocument();
    expect(screen.queryByText('Недоступная техника')).not.toBeInTheDocument();
  });

  it('сохраняет прежнюю отметку дрожжей и позволяет отдельно выбрать закваску', () => {
    const store = new MemoryKeyValueStore();
    store.setItem('gf-demo:app-view:v1', JSON.stringify({
      screen: 'input', products: ['активные сухие дрожжи'], otherProducts: '', cardId: null, versionId: null,
      scale: { method: 'servings', targetServings: '', baseDiameterCm: '', targetDiameterCm: '', calculated: false },
      openField: null
    }));
    render(createElement(App, { store }));
    expect(screen.getByRole('checkbox', { name: 'Дрожжи' })).toBeChecked();
    fireEvent.click(screen.getByText('Ещё продукты'));
    expect(screen.getByRole('checkbox', { name: 'Активные сухие дрожжи' })).not.toBeChecked();
    const starter = screen.getByRole('checkbox', { name: 'Безглютеновая закваска' });
    fireEvent.click(starter);
    expect(starter).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Дрожжи' })).toBeChecked();
  });
});
