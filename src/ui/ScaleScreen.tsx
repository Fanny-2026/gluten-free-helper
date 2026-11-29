import { useEffect, useRef } from 'react';
import type { FormEvent } from 'react';
import { formatPrecise } from '../app/scaling';
import type { useDemo } from '../app/useDemo';
import type { ScaleField } from '../app/viewState';
import type { RecipeVersion } from '../domain/types';
import { Ingredients, Provenance } from './RecipeDetails';

export function ScaleScreen({ demo, version }: { demo: ReturnType<typeof useDemo>; version: RecipeVersion }) {
  const { scale } = demo.view;
  const preview = demo.scalePreview?.kind === 'scaled' ? demo.scalePreview : null;
  const fields = useRef<Partial<Record<ScaleField, HTMLInputElement | null>>>({});
  const restoredField = useRef(demo.view.openField);

  useEffect(() => {
    const field = restoredField.current;
    if (field && field !== 'otherProducts') fields.current[field]?.focus();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = demo.calculateScale();
    if (invalid) fields.current[invalid]?.focus();
  }

  function field(id: ScaleField, label: string) {
    const error = demo.scaleError?.field === id ? demo.scaleError.error : null;
    return (
      <div>
        <label className="field">
          <span>{label}</span>
          <input type="text" inputMode="decimal" ref={(element) => { fields.current[id] = element; }} value={scale[id]}
            onFocus={() => demo.focusField(id)} onChange={(event) => demo.setScaleField(id, event.target.value)}
            aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} />
        </label>
        {error && <p role="alert" id={`${id}-error`} className="field-error">{error}</p>}
      </div>
    );
  }

  return (
    <section className="screen-stack">
      <div className="page-heading">
        <h1>Пересчитать рецепт</h1>
        <p className="lead">{version.card.title.replace(/^Демо: /u, '')}</p>
      </div>
      <form className="panel screen-stack" onSubmit={submit}>
        <fieldset className="nested-fieldset">
          <legend>Способ пересчёта</legend>
          <div className="choice-grid">
            <label className="choice"><input type="radio" name="scale-method" checked={scale.method === 'servings'}
              onChange={() => demo.setScaleMethod('servings')} /><span>По порциям</span></label>
            <label className="choice"><input type="radio" name="scale-method" checked={scale.method === 'round-pan'}
              onChange={() => demo.setScaleMethod('round-pan')} /><span>По круглой форме</span></label>
          </div>
        </fieldset>
        {scale.method === 'servings'
          ? <>
            <p>Исходный выход · {formatPrecise(version.card.servings)} порц.</p>
            {field('targetServings', 'Новый выход, порции')}
          </>
          : <>
            <p>Подходит для переноса между круглыми формами при той же высоте слоя. Укажи оба диаметра.</p>
            <div className="field-grid">
              {field('baseDiameterCm', 'Исходный диаметр, см')}
              {field('targetDiameterCm', 'Новый диаметр, см')}
            </div>
          </>}
        <div className="actions">
          <button type="submit" className="button button-primary">Рассчитать</button>
          <button type="button" className="button button-secondary" onClick={() => demo.openVersion(version.id)}>К рецепту</button>
        </div>
      </form>
      {preview && (
        <section className="panel screen-stack" aria-labelledby="scale-heading">
          <h2 id="scale-heading">Результат пересчёта</h2>
          <dl className="metrics">
            <div><dt>Исходное значение</dt><dd>{formatPrecise(preview.base)} {preview.unit}</dd></div>
            <div><dt>Цель</dt><dd>{formatPrecise(preview.target)} {preview.unit}</dd></div>
            <div><dt>Коэффициент</dt><dd>× {formatPrecise(preview.factor)}</dd></div>
          </dl>
          <Ingredients items={preview.card.ingredients} />
          <p>Ориентир по времени и температуре остаётся в шагах исходного рецепта. Проверяй фактическую готовность.</p>
          <button type="button" className="button button-primary" onClick={demo.saveScale}>Сохранить пересчёт</button>
        </section>
      )}
      <Provenance card={version.card} />
    </section>
  );
}
