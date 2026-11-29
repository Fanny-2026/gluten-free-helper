import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { useDemo } from '../app/useDemo';
import { urgentInstructions } from '../domain/matching';
import type { GlutenMode, RestrictionSet, SevereSymptom, SugarPreference } from '../domain/types';
import { allergenLabels } from '../domain/types';
import { ingredientKey } from '../domain/matching';
import { SelectControl } from './SelectControl';

const glutenModes = {
  any: { label: 'Без ограничений', help: 'Подбор без фильтра по глютену.' },
  ingredients: {
    label: 'Избегать глютеновых ингредиентов',
    help: 'Для пищевого предпочтения. Исключает известные источники глютена. Возможны следы.'
  },
  strict: {
    label: 'Строгий безглютеновый режим',
    help: 'Подбор исключает рецепты с неясным составом обязательных ингредиентов. При целиакии проверь этикетки и избегай контакта с глютеном на кухне.'
  }
} satisfies Record<GlutenMode, { label: string; help: string }>;

const glutenOptions = Object.entries(glutenModes).map(([value, { label }]) => ({ value, label }));
const sugarOptions = [
  { value: 'any', label: 'Без ограничений' },
  { value: 'no-added-sugar', label: 'Без добавленного сахара' },
  { value: 'sugar-substitute', label: 'С сахарозаменителем' }
] as const;

const productArt: Readonly<Record<string, string>> = {
  'куриное филе': 'chicken',
  'яйцо': 'egg',
  'кабачок': 'zucchini',
  'морковь': 'carrot',
  'сыр': 'cheese',
  'рис': 'rice',
  'молоко': 'milk',
  'безглютеновая мучная смесь': 'flour',
  'растительное масло': 'oil',
  'разрыхлитель': 'powder',
  'крупа зелёной гречки': 'buckwheat',
  'помидор': 'tomato',
  'мука зелёной гречки': 'flour'
};
const featuredProducts = Object.keys(productArt).slice(0, 12);

const allergens = (Object.keys(allergenLabels) as Array<keyof typeof allergenLabels>)
  .filter((key) => key !== 'wheat').map((key) => [key, allergenLabels[key]] as const);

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
  const [query, setQuery] = useState('');
  const [flying, setFlying] = useState<string | null>(null);
  const [customName, setCustomName] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);
  const firstProduct = useRef<HTMLInputElement>(null);
  const otherProducts = useRef<HTMLTextAreaElement>(null);
  const restoredField = useRef(demo.view.openField);
  const { restrictions, inputError, view } = demo;
  const hasSevereSymptoms = demo.severe.length > 0;
  const extraError = inputError?.field === 'otherProducts';
  const productsError = inputError?.field === 'products';
  const search = query.trim().toLocaleLowerCase('ru-RU').replaceAll('ё', 'е');
  const visibleProducts = demo.products.filter(([, name]) =>
    name.toLocaleLowerCase('ru-RU').replaceAll('ё', 'е').includes(search));
  const productChoices = featuredProducts.flatMap((id) => visibleProducts.filter(([candidate]) => candidate === id));
  const otherChoices = visibleProducts.filter(([id]) => !featuredProducts.includes(id));

  useEffect(() => {
    if (!flying) return;
    const timer = window.setTimeout(() => setFlying(null), 700);
    return () => window.clearTimeout(timer);
  }, [flying]);

  useEffect(() => {
    if (restoredField.current === 'otherProducts') otherProducts.current?.focus();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = demo.submitMatch();
    if (invalid === 'products') (firstProduct.current ?? otherProducts.current)?.focus();
    if (invalid === 'otherProducts') otherProducts.current?.focus();
  }

  function addCustomProduct() {
    const error = demo.addCustomProduct(customName);
    setCustomError(error);
    if (!error) setCustomName('');
  }

  function productChoice([id, name]: readonly [string, string], index?: number) {
    const art = productArt[id];
    return (
      <label className={`choice product-card ${art ? `product-${art}` : ''} ${flying === id ? 'is-flying' : ''}`} key={id}>
        <input type="checkbox" checked={view.products.includes(id)} ref={index === 0 ? firstProduct : undefined}
          onChange={(event) => {
            demo.toggleProduct(id);
            setFlying(event.currentTarget.checked ? id : null);
          }} />
        {art && <span className="product-visual"><img src={`${import.meta.env.BASE_URL}assets/${art}.webp`} alt="" /></span>}
        <span className="product-name">{name}</span>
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
      {/* aidesign-ignore: icon-button-no-label — Название задаётся видимым текстом по состоянию профиля. */}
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
          <div className="selection-stage">
            <p className="basket" aria-live="polite">В миске <strong>{view.products.length}</strong></p>
            <img key={flying ?? 'idle'} className={flying ? 'selection-chef is-reacting' : 'selection-chef'}
              src={`${import.meta.env.BASE_URL}assets/chef.webp`} alt="Поварёнок с миской" />
          </div>
          <label className="field product-search">
            Найти продукт
            <input type="text" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
          {productsError && <p role="alert" className="field-error" id="products-error">{inputError.message}</p>}
          {visibleProducts.length === 0 && <p className="field-help">Продукт не найден. Можно вписать его в поле «Другие продукты».</p>}
          {productChoices.length > 0 && <div className="choice-grid product-grid">{productChoices.map(productChoice)}</div>}
          {otherChoices.length > 0 && <details className="inline-details" open={Boolean(search) || otherChoices.some(([id]) => view.products.includes(id)) || undefined}>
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
          <p className="field-help" id="other-help">Перечисли названия через запятую. Если состав продукта зависит от марки, сверь его с этикеткой.</p>
          <fieldset className="nested-fieldset">
            <legend>Свои продукты</legend>
            {demo.customProducts.map((name) => {
              const id = ingredientKey(name);
              return <div className="custom-product" key={id}>
                {productChoice([id, name])}
                <button type="button" className="button button-subtle" aria-label={`Убрать продукт «${name}»`}
                  onClick={() => demo.removeCustomProduct(name)}>Убрать</button>
              </div>;
            })}
            <label className="field">
              Название продукта
              <input type="text" value={customName} maxLength={80} aria-invalid={Boolean(customError)}
                aria-describedby={customError ? 'custom-error' : undefined}
                onChange={(event) => { setCustomName(event.target.value); setCustomError(null); }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') { event.preventDefault(); addCustomProduct(); }
                }} />
            </label>
            {customError && <p id="custom-error" className="field-error" role="alert">{customError}</p>}
            <button type="button" className="button button-secondary" onClick={addCustomProduct}>Добавить продукт</button>
          </fieldset>
          {extraError && <p role="alert" className="field-error" id="other-error">{inputError.message}</p>}
        </fieldset>
        <fieldset className="panel">
          <legend>Ограничения</legend>
          <div className="profile-line">
            <p><strong>{restrictions.guestMode ? 'Профиль гостя' : 'Профиль владельца'}</strong></p>
            {/* aidesign-ignore: icon-button-no-label — Название задаётся видимым текстом по режиму профиля. */}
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
              <SelectControl options={glutenOptions} value={restrictions.glutenMode} labelledBy="gluten-label"
                describedBy="gluten-help" onChange={(value) => demo.setRestriction({ ...restrictions, glutenMode: value as GlutenMode })} />
              <span className="field-help" id="gluten-help">{glutenModes[restrictions.glutenMode].help}</span>
            </label>
            <label className="field">
              <span id="sugar-label">Добавленный сахар</span>
              <SelectControl options={sugarOptions} value={restrictions.sugarPreference ?? 'any'} labelledBy="sugar-label"
                describedBy="sugar-help" onChange={(value) => demo.setRestriction({ ...restrictions, sugarPreference: value as SugarPreference })} />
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
        {/* aidesign-ignore: icon-button-no-label — Название задаётся видимым текстом по результату выбора. */}
        <button type="submit" className={hasSevereSymptoms ? 'button button-danger' : 'button button-primary'}>
          {hasSevereSymptoms ? 'Показать срочные действия' : 'Подобрать рецепт'}
        </button>
      </form>
    </>
  );
}
