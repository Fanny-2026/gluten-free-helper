import { useEffect, useRef, useState } from 'react';
import { formatNumber } from '../app/scaling';
import type { useDemo } from '../app/useDemo';
import type { CookingSession, RecipeVersion } from '../domain/types';
import { Ingredients, Provenance, recipeTitle } from './RecipeDetails';

function StepTimer({ minutes, timer, change }: {
  minutes: number;
  timer: NonNullable<CookingSession['timers']>[number] | undefined;
  change: ReturnType<typeof useDemo>['changeTimer'];
}) {
  const [time, setTime] = useState(Date.now);
  const deadline = timer && 'deadline' in timer ? timer.deadline : null;
  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const now = Date.now();
      setTime(now);
      if (now >= deadline) window.clearInterval(interval);
    };
    const interval = window.setInterval(tick, 250);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', tick);
    };
  }, [deadline]);
  const ms = deadline === null ? (timer && 'remainingMs' in timer ? timer.remainingMs : minutes * 60_000)
    : Math.min(minutes * 60_000, Math.max(0, deadline - time));
  const seconds = Math.ceil(ms / 1000);
  const display = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const running = deadline !== null && seconds > 0;
  return <section className="panel step-timer">
    <h3>Таймер шага</h3>
    <p role="timer" aria-label="Оставшееся время">{display}</p>
    {seconds === 0 && <p role="status">Время вышло. Проверь готовность.</p>}
    <div className="actions">
      <button type="button" className="button button-secondary"
        onClick={() => { setTime(Date.now()); change(running ? 'pause' : 'start'); }}>
        {running ? 'Пауза' : timer && seconds > 0 ? 'Продолжить' : 'Запустить таймер'}
      </button>
      {timer && <button type="button" className="button button-subtle" onClick={() => change('reset')}>Сбросить таймер</button>}
    </div>
  </section>;
}

export function CookingScreen({ demo, version, session }: {
  demo: ReturnType<typeof useDemo>;
  version: RecipeVersion;
  session: CookingSession;
}) {
  const index = session.confirmedStepIndex + 1;
  const previousIndex = useRef(index);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const card = version.card;
  const step = card.steps[index];
  const ingredients = step ? step.ingredientNames.flatMap((name) => {
    const ingredient = card.ingredients.find((item) => item.name === name);
    return ingredient ? [ingredient] : [];
  }) : [];

  useEffect(() => {
    if (previousIndex.current !== index) {
      stepHeading.current?.focus();
      previousIndex.current = index;
    }
  }, [index]);

  return (
    <section className="screen-stack">
      <div className="page-heading">
        <h1>Готовка по шагам</h1>
        <p className="lead">{recipeTitle(card)}</p>
      </div>
      <div className="panel cooking-step">
        <p className="section-label">{step ? `Шаг ${index + 1} из ${card.steps.length}` : 'Готовка завершена'}</p>
        <progress value={index} max={card.steps.length} aria-label="Подтверждённые шаги" />
        {step ? (
          <>
            <h2 ref={stepHeading} tabIndex={-1}>{step.title}</h2>
            <p className="step-action">{step.action}</p>
            <h3>Ингредиенты шага</h3>
            {ingredients.length ? <Ingredients items={ingredients} /> : <p>На этом шаге ничего добавлять не нужно.</p>}
            <dl className="metrics">
              <div><dt>Время, ориентир</dt><dd>{step.minutes === undefined ? 'Нет данных' : `${formatNumber(step.minutes)} мин.`}</dd></div>
              <div><dt>Температура</dt><dd>{step.temperatureC === undefined ? 'Нет данных' : `${formatNumber(step.temperatureC)} °C`}</dd></div>
            </dl>
            {step.minutes !== undefined && <StepTimer key={index} minutes={step.minutes}
              timer={session.timers?.[index]} change={demo.changeTimer} />}
            <div className="doneness"><h3>Признак готовности</h3><p>{step.donenessCue}</p></div>
            <div className="actions cooking-actions">
              <button type="button" className="button button-primary" onClick={demo.advanceCooking}>Шаг готов, дальше</button>
              <button type="button" className="button button-secondary" disabled={index === 0}
                onClick={demo.previousCookingStep}>Предыдущий шаг</button>
            </div>
          </>
        ) : (
          <>
            <h2 ref={stepHeading} tabIndex={-1}>Все шаги подтверждены</h2>
            <div className="actions">
              <button type="button" className="button button-primary" onClick={() => demo.openVersion(version.id)}>К рецепту</button>
              <button type="button" className="button button-secondary" onClick={() => demo.openCooking(version, true)}>Начать заново</button>
              <button type="button" className="button button-secondary" onClick={demo.previousCookingStep}>Предыдущий шаг</button>
            </div>
          </>
        )}
      </div>
      <Provenance card={card} />
    </section>
  );
}
