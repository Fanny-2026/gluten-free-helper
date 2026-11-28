import { useEffect, useRef } from 'react';
import type { FormEvent } from 'react';
import type { useDemo } from '../app/useDemo';
import { urgentInstructions } from '../domain/matching';
import type { GlutenMode, RestrictionSet, SevereSymptom, SugarPreference } from '../domain/types';

const glutenModes = {
  any: { label: 'Без ограничений', help: 'Подбор без фильтра по глютену.' },
  ingredients: {
    label: 'Избегать глютеновых ингредиентов',
    help: 'Для пищевого предпочтения. Исключает известные источники глютена. Возможны следы.'
  },
  strict: {
    label: 'Строгий безглютеновый режим',
    help: 'Демо исключает незнакомые продукты с неясным составом. При целиакии проверь этикетки и избегай контакта с глютеном на кухне.'
  }
} satisfies Record<GlutenMode, { label: string; help: string }>;

const allergens = [
  ['milk', 'Молоко'], ['egg', 'Яйцо'], ['peanut', 'Арахис'],
  ['tree-nut', 'Орехи'], ['soy', 'Соя'], ['sesame', 'Кунжут']
] as const;

const symptoms: ReadonlyArray<readonly [SevereSymptom, string]> = [
  ['throat-swelling', 'Внезапный отёк горла или языка'],
  ['breathing-difficulty', 'Трудно дышать'],
  ['fainting', 'Потеря сознания']
];

function describeRestrictions(profile: RestrictionSet): string {
  const parts = [
    profile.glutenMode === 'any' ? '' : glutenModes[profile.glutenMode].label.toLocaleLowerCase('ru-RU'),
    profile.wheatAllergy ? 'аллергия на пшеницу' : '',
    profile.sugarPreference === 'no-added-sugar' ? 'без добавленного сахара' : '',
    profile.sugarPreference === 'sugar-substitute' ? 'с сахарозаменителем' : '',
    ...allergens.filter(([id]) => profile.allergens.includes(id))
      .map(([, name]) => `исключено: ${name.toLocaleLowerCase('ru-RU')}`)
  ].filter(Boolean);
  return parts.join(', ') || 'ограничения не выбраны';
}

export function InputScreen({ demo }: { demo: ReturnType<typeof useDemo> }) {
  const firstProduct = useRef<HTMLInputElement>(null);
  const otherProducts = useRef<HTMLTextAreaElement>(null);
  const restoredField = useRef(demo.view.openField);
  const { restrictions, inputError, view } = demo;
  const hasSevereSymptoms = demo.severe.length > 0;
  const extraError = inputError?.field === 'otherProducts';
  const productsError = inputError?.field === 'products';
  const productChoices = demo.products.slice(0, 8);
  const otherChoices = demo.products.slice(8);

  useEffect(() => {
    if (restoredField.current === 'otherProducts') otherProducts.current?.focus();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = demo.submitMatch();
    if (invalid === 'products') (firstProduct.current ?? otherProducts.current)?.focus();
    if (invalid === 'otherProducts') otherProducts.current?.focus();
  }

  function productChoice([id, name]: readonly [string, string], index?: number) {
    return (
      <label className="choice" key={id}>
        <input type="checkbox" checked={view.products.includes(id)} ref={index === 0 ? firstProduct : undefined}
          onChange={() => demo.toggleProduct(id)} />
        <span>{name}</span>
      </label>
    );
  }

  function toggleAllergen(allergen: RestrictionSet['allergens'][number]) {
    if (!restrictions) return;
    const selected = restrictions.allergens.includes(allergen)
      ? restrictions.allergens.filter((item) => item !== allergen) : [...restrictions.allergens, allergen];
    demo.setRestriction({ ...restrictions, allergens: selected });
  }

  if (!restrictions || !demo.owner) {
    return <section className="panel">
      <h1>Восстановление профиля</h1>
      <p role="alert">{demo.profileError?.message}</p>
      <button type="button" className="button button-primary" onClick={demo.recoverProfile}>
        {demo.profileError?.code === 'PROFILE_DATA_CORRUPTED' ? 'Сбросить ограничения владельца' : 'Повторить чтение профиля'}
      </button>
    </section>;
  }

  return (
    <>
      <div className="page-heading">
        <h1>Подбор рецепта</h1>
        <p className="lead">Что есть на кухне и какие продукты нужно исключить?</p>
      </div>
      <form className="screen-stack" onSubmit={submit}>
        <fieldset className="panel" aria-describedby={productsError ? 'products-error' : undefined}>
          <legend>Продукты под рукой</legend>
          {productsError && <p role="alert" className="field-error" id="products-error">{inputError.message}</p>}
          {productChoices.length > 0 && <div className="choice-grid">{productChoices.map(productChoice)}</div>}
          {otherChoices.length > 0 && <details className="inline-details" open={otherChoices.some(([id]) => view.products.includes(id)) || undefined}>
            <summary>Ещё продукты</summary>
            <div className="choice-grid">{otherChoices.map((product) => productChoice(product))}</div>
          </details>}
          <label className="field">
            <span>Другие продукты</span>
            <textarea ref={otherProducts} rows={2} value={view.otherProducts} aria-invalid={extraError || undefined}
              aria-describedby={extraError ? 'other-help other-error' : 'other-help'}
              onFocus={() => demo.focusField('otherProducts')} onChange={(event) => demo.setOtherProducts(event.target.value)}
              placeholder="Например, киноа, зелёная гречка" />
          </label>
          <p className="field-help" id="other-help">Перечисли названия через запятую. Демо сопоставляет их с локальным словарём.</p>
          {extraError && <p role="alert" className="field-error" id="other-error">{inputError.message}</p>}
        </fieldset>
        <fieldset className="panel">
          <legend>Ограничения</legend>
          <div className="profile-line">
            <p><strong>{restrictions.guestMode ? 'Профиль гостя' : 'Профиль владельца'}</strong></p>
            <button type="button" className="button button-subtle" onClick={demo.toggleGuestMode}>
              {restrictions.guestMode ? 'Выйти из гостевого режима' : 'Включить гостевой режим'}
            </button>
          </div>
          {restrictions.guestMode && <div className="guest-info">
            <p>Владелец: {describeRestrictions(demo.owner)}.</p>
            <p>Гостевые ограничения действуют до перезагрузки страницы или выхода из режима.</p>
          </div>}
          <div className="choice-grid">
            <label className="field">
              <span id="gluten-label">Глютен</span>
              <select value={restrictions.glutenMode} aria-labelledby="gluten-label" aria-describedby="gluten-help"
                onChange={(event) => demo.setRestriction({ ...restrictions, glutenMode: event.target.value as GlutenMode })}>
                {Object.entries(glutenModes).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <span className="field-help" id="gluten-help">{glutenModes[restrictions.glutenMode].help}</span>
            </label>
            <label className="field">
              <span id="sugar-label">Добавленный сахар</span>
              <select value={restrictions.sugarPreference ?? 'any'} aria-labelledby="sugar-label" aria-describedby="sugar-help"
                onChange={(event) => demo.setRestriction({ ...restrictions, sugarPreference: event.target.value as SugarPreference })}>
                <option value="any">Без ограничений</option>
                <option value="no-added-sugar">Без добавленного сахара</option>
                <option value="sugar-substitute">С сахарозаменителем</option>
              </select>
              <span className="field-help" id="sugar-help">Мёд и сиропы учитываются как добавленный сахар.</span>
            </label>
          </div>
          <fieldset className="nested-fieldset">
            <legend>Исключить аллергены</legend>
            <div className="choice-grid allergen-grid">
              <label className="choice">
                <input type="checkbox" aria-label="Аллергия на пшеницу" checked={restrictions.wheatAllergy}
                  onChange={(event) => demo.setRestriction({ ...restrictions, wheatAllergy: event.target.checked })} />
                <span>Пшеница</span>
              </label>
              {allergens.map(([id, name]) => <label className="choice" key={id}>
                <input type="checkbox" aria-label={`Исключить: ${name}`} checked={restrictions.allergens.includes(id)}
                  onChange={() => toggleAllergen(id)} /><span>{name}</span>
              </label>)}
            </div>
          </fieldset>
        </fieldset>
        <details className="panel symptom-panel" open={hasSevereSymptoms || undefined}>
          <summary>Когда нужна срочная помощь</summary>
          <p className="notice notice-error">{urgentInstructions}</p>
          <fieldset className="nested-fieldset">
            <legend>Опасные признаки</legend>
            <div className="choice-grid">{symptoms.map(([id, name]) =>
              <label className="choice" key={id}>
                <input type="checkbox" checked={demo.severe.includes(id)} onChange={() => demo.toggleSymptom(id)} />
                <span>{name}</span>
              </label>)}
            </div>
          </fieldset>
        </details>
        <button type="submit" className={hasSevereSymptoms ? 'button button-danger' : 'button button-primary'}>
          {hasSevereSymptoms ? 'Показать срочные действия' : 'Подобрать рецепт'}
        </button>
      </form>
    </>
  );
}
