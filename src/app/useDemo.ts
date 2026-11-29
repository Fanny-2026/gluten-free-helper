import { useState } from 'react';
import { listRecipeCards } from '../catalog/recipeCatalog';
import { createCookingRepository } from '../domain/cooking';
import { ingredientKey, matchRecipe, recipeConflicts } from '../domain/matching';
import { createProfileRepository, ProfileDataError } from '../domain/profile';
import type {
  CookingSession, CookingSessionId, MatchResult, RecipeCard, RecipeVersion, RecipeVersionDraft,
  RecipeId, RestrictionSet, SevereSymptom, VersionId
} from '../domain/types';
import { createVersionRepository } from '../domain/versions';
import type { KeyValueStore } from '../storage/keyValueStore';
import { parseProducts } from './products';
import { readVersions } from './readVersions';
import { previewScale } from './scaling';
import { readShopping, shoppingFor, writeShopping } from './shopping';
import type { ShoppingList } from './shopping';
import { blankScale, readView, resetView, writeView } from './viewState';
import type { AppViewModel, ScaleField, ScaleForm, ScaleMethod } from './viewState';

export type Feedback = { kind: 'error' | 'success'; message: string };
export type InputField = 'products' | 'otherProducts';

function readOwner(read: () => RestrictionSet) {
  try {
    return { owner: read(), error: null };
  } catch (error) {
    if (!(error instanceof ProfileDataError)) throw error;
    return { owner: null, error };
  }
}

function validSession(session: CookingSession | null, version: RecipeVersion | undefined): session is CookingSession {
  return Boolean(session && version && session.versionId === version.id
    && session.stepCount === version.card.steps.length && session.stepCount > 0
    && session.confirmedStepIndex >= -1 && session.confirmedStepIndex < session.stepCount);
}

function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function findMatch(cards: readonly RecipeCard[], view: AppViewModel,
  restrictions: RestrictionSet, severe: readonly SevereSymptom[]
): MatchResult {
  const availableProducts = [...view.products, ...parseProducts(view.otherProducts)];
  return matchRecipe({ availableProducts, restrictions, urgentSymptoms: severe, preferredCardId: view.cardId }, cards);
}

export function useDemo(store: KeyValueStore) {
  const [cards] = useState(listRecipeCards);
  const [profile] = useState(() => createProfileRepository(store));
  const [versionRepo] = useState(() => createVersionRepository(store, {
    now: () => new Date(), createId: () => newId() as VersionId
  }));
  const [cookingRepo] = useState(() => createCookingRepository(store, {
    now: () => new Date(), createId: () => newId() as CookingSessionId
  }));
  const [initial] = useState(() => readView(store));
  const [profileRead, setProfileRead] = useState(() => readOwner(profile.getOwnerRestrictions));
  const [view, setView] = useState<AppViewModel>(() =>
    profileRead.error ? { ...initial.view, screen: 'input' } : initial.view);
  const [versionRead, setVersionRead] = useState(() => readVersions(versionRepo));
  const [session, setSession] = useState(() => cookingRepo.resumeCooking());
  const [deletion, setDeletion] = useState<VersionId | null>(null);
  const [scaleError, setScaleError] = useState<Extract<ReturnType<typeof previewScale>, { kind: 'error' }> | null>(null);
  const owner = profileRead.owner;
  const [restrictions, setRestrictions] = useState(owner);
  const [severe, setSevere] = useState<SevereSymptom[]>([]);
  const [inputError, setInputError] = useState<{ field: InputField; message: string } | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [viewError, setViewError] = useState(initial.error);
  const [shopping, setShopping] = useState(() => {
    try { return { lists: readShopping(store), error: false }; }
    catch { return { lists: [] as ShoppingList[], error: true }; }
  });

  const match = view.screen === 'result' && restrictions ? findMatch(cards, view, restrictions, severe) : null;
  const productOptions = new Map(cards.flatMap((card) =>
    card.ingredients.map((item) => [item.normalizedName, item.name] as const)));
  productOptions.delete('безглютеновая хлебная смесь');
  productOptions.set('безглютеновая закваска', 'Безглютеновая закваска');
  // These pantry choices remain inputs to the existing matcher; they do not create recipes.
  for (const [id, name] of [
    ['куриное филе', 'Куриное филе'], ['кабачок', 'Кабачок'], ['морковь', 'Морковь'],
    ['сыр', 'Сыр'], ['рис', 'Рис'], ['помидор', 'Помидор'],
    ['безглютеновая мучная смесь', 'Безглютеновая мучная смесь'],
    ['разрыхлитель', 'Разрыхлитель'], ['дрожжи', 'Дрожжи']
  ]) productOptions.set(id, name);
  const products = [...productOptions];
  const customProducts = view.customProducts ?? [];
  const availableProducts = [...view.products, ...parseProducts(view.otherProducts)];
  const catalogCard = cards.find((item) => item.id === view.cardId);
  const version = versionRead.entries.find((item) => item.id === view.versionId);
  const cookingVersion = versionRead.entries.find((item) => item.id === session?.versionId);
  const canResumeCooking = validSession(session, cookingVersion);
  const scalePreview = view.screen === 'scale' && view.scale.calculated && version
    ? previewScale(version.card, view.scale) : null;

  function updateView(next: AppViewModel) {
    setView(next);
    // Guest and urgent scenarios end with this page session.
    const temporaryResult = next.screen === 'result' && (restrictions?.guestMode || severe.length > 0);
    try {
      writeView(store, temporaryResult ? { ...next, screen: 'input', cardId: null } : next);
      setViewError(null);
    } catch {
      setViewError('Не удалось записать состояние приложения. Введённое остаётся на этой странице.');
    }
  }

  function goTo(screen: AppViewModel['screen']) {
    setFeedback(null);
    setInputError(null);
    setDeletion(null);
    updateView({ ...view, screen, openField: null });
  }

  function toggleProduct(product: string) {
    setInputError(null);
    const selected = view.products.includes(product)
      ? view.products.filter((item) => item !== product) : [...view.products, product];
    updateView({ ...view, products: selected, openField: null });
  }

  function addCustomProduct(name: string): string | null {
    const cleaned = name.trim().replace(/\s+/g, ' ');
    if (!/\p{L}/u.test(cleaned) || cleaned.length > 80) return 'Введи название продукта, до 80 символов.';
    const key = ingredientKey(cleaned);
    const predefined = products.find(([id]) => ingredientKey(id) === key);
    const existing = customProducts.find((item) => ingredientKey(item) === key);
    const next = predefined || existing ? customProducts : [...customProducts, cleaned];
    const id = predefined?.[0] ?? key;
    setInputError(null);
    setFeedback(null);
    updateView({ ...view, customProducts: next, products: [...new Set([...view.products, id])], openField: null });
    return null;
  }

  function removeCustomProduct(name: string) {
    updateView({ ...view, customProducts: customProducts.filter((item) => item !== name),
      products: view.products.filter((item) => item !== ingredientKey(name)) });
  }

  function editShopping(edit: (current: ShoppingList[]) => ShoppingList[]): boolean {
    try {
      const lists = edit(readShopping(store));
      writeShopping(store, lists);
      setShopping({ lists, error: false });
      return true;
    } catch {
      setShopping((previous) => ({ ...previous, error: true }));
      setFeedback({ kind: 'error', message: 'Не удалось обновить список покупок. Повтори действие.' });
      return false;
    }
  }

  function addShopping(card: RecipeCard) {
    if (severe.length || !restrictions || recipeConflicts(card, restrictions).length) return;
    const list = shoppingFor(card, availableProducts);
    if (!list.items.length) {
      setFeedback({ kind: 'success', message: 'Все обязательные ингредиенты отмечены в продуктах.' });
      return;
    }
    if (editShopping((current) => {
      const previous = current.find((item) => item.id === list.id);
      if (previous) list.items = list.items.map((row) => ({
        ...row, checked: previous.items.some((item) => item.checked && item.ingredient.normalizedName === row.ingredient.normalizedName)
      }));
      return [...current.filter((item) => item.id !== list.id), list];
    })) {
      goTo('shopping');
      setFeedback({ kind: 'success', message: 'Недостающие ингредиенты добавлены в покупки.' });
    }
  }

  function toggleShoppingItem(id: string, name: string, checked: boolean) {
    editShopping((lists) => lists.map((list) => list.id === id ? {
      ...list, items: list.items.map((row) => row.ingredient.normalizedName === name ? { ...row, checked } : row)
    } : list));
  }

  function removeShoppingList(id: string) {
    if (editShopping((lists) => lists.filter((list) => list.id !== id))) setFeedback(null);
  }

  function setOtherProducts(otherProducts: string) {
    setInputError(null);
    updateView({ ...view, otherProducts, openField: 'otherProducts' });
  }

  function setRestriction(next: RestrictionSet) {
    setRestrictions(next);
    setFeedback(null);
    if (next.guestMode) {
      profile.enterGuestMode(next);
      return;
    }
    setProfileRead({ owner: next, error: null });
    try {
      profile.setOwnerRestrictions(next);
      const saved = profile.getOwnerRestrictions();
      if (JSON.stringify(saved) !== JSON.stringify(next)) throw new Error('Profile write not confirmed');
    } catch {
      setFeedback({ kind: 'error', message: 'Не удалось записать ограничения. Текущий выбор остаётся на этой странице.' });
    }
  }

  function toggleGuestMode() {
    if (!restrictions) return;
    setFeedback(null);
    if (restrictions.guestMode) {
      profile.leaveGuestMode();
      setRestrictions(owner);
    } else {
      profile.enterGuestMode({ glutenMode: 'strict', wheatAllergy: false, allergens: [] });
      setRestrictions(profile.getActiveRestrictions());
    }
  }

  function toggleSymptom(symptom: SevereSymptom) {
    setInputError(null);
    setSevere(severe.includes(symptom) ? severe.filter((item) => item !== symptom) : [...severe, symptom]);
  }

  function submitMatch(): InputField | null {
    if (!restrictions) return null;
    const extra = parseProducts(view.otherProducts);
    const error = severe.length > 0 ? null
      : extra.some((item) => !/\p{L}/u.test(item))
        ? { field: 'otherProducts' as const, message: 'Введи названия продуктов буквами, через запятую.' }
        : view.products.length === 0 && extra.length === 0
          ? { field: 'products' as const, message: 'Отметь хотя бы один продукт или введи его название.' }
          : null;
    setInputError(error);
    if (error) return error.field;

    const result = findMatch(cards, { ...view, cardId: null }, restrictions, severe);
    setFeedback(null);
    updateView({ ...view, screen: 'result', cardId: result.kind === 'matched' ? result.card.id : null });
    return null;
  }

  function recoverView() {
    try {
      setView(resetView(store));
      setViewError(null);
      setFeedback(null);
    } catch {
      setViewError('Не удалось восстановить состояние приложения. Повтори попытку.');
    }
  }

  function recoverProfile() {
    const reset = profileRead.error?.code === 'PROFILE_DATA_CORRUPTED';
    const reading = readOwner(reset ? profile.resetOwnerRestrictions : profile.getOwnerRestrictions);
    setProfileRead(reading);
    setRestrictions(reading.owner);
  }

  function refreshVersions() {
    const reading = readVersions(versionRepo);
    setVersionRead((previous) => ({
      status: reading.status,
      entries: reading.status === 'ok' || reading.entries.length > 0 ? reading.entries : previous.entries
    }));
    return reading;
  }

  function openVersion(id: VersionId) {
    const selected = versionRead.entries.find((item) => item.id === id);
    if (!selected) return;
    setFeedback(null);
    setDeletion(null);
    updateView({ ...view, screen: 'version', cardId: selected.card.id, versionId: id, openField: null });
  }

  function saveVersion(draft: RecipeVersionDraft) {
    if (refreshVersions().status !== 'ok') {
      setFeedback({ kind: 'error', message: 'Не удалось сохранить рецепт. Список сохранённых рецептов остался прежним.' });
      return;
    }
    const result = versionRepo.saveVersion(draft);
    if (result.kind === 'error') {
      setFeedback({ kind: 'error', message: result.message });
      return;
    }
    const saved = refreshVersions().entries.find((item) => item.id === result.version.id);
    if (!saved) {
      setFeedback({ kind: 'error', message: 'Не удалось подтвердить сохранение. Повтори попытку.' });
      return;
    }
    updateView({ ...view, screen: 'version', cardId: saved.card.id, versionId: saved.id, openField: null });
    setFeedback({ kind: 'success', message: result.duplicate ? 'Этот вариант уже сохранён.' : 'Рецепт сохранён.' });
  }

  function openCatalogCard(id: RecipeId) {
    setFeedback(null);
    updateView({ ...view, screen: 'catalog-detail', cardId: id, openField: null });
  }

  function pickMatch(id: RecipeId) {
    setFeedback(null);
    updateView({ ...view, screen: 'result', cardId: id });
    document.scrollingElement?.scrollTo(0, 0);
  }

  function saveSelectedCard(card: RecipeCard) {
    if (severe.length || !restrictions || recipeConflicts(card, restrictions).length) return;
    saveVersion({ card, reason: card.appliedSubstitutions?.length ? 'Вариант с заменой' : 'Из каталога' });
  }

  function deleteVersion() {
    if (!deletion || refreshVersions().status !== 'ok') return;
    const result = versionRepo.deleteVersion(deletion);
    if (result.kind === 'error') {
      setFeedback({ kind: 'error', message: result.message });
      return;
    }
    const reading = refreshVersions();
    if (reading.status !== 'ok' || reading.entries.some((item) => item.id === deletion)) {
      setFeedback({ kind: 'error', message: 'Не удалось подтвердить удаление. Повтори попытку.' });
      return;
    }
    updateView({ ...view, screen: 'versions', versionId: view.versionId === deletion ? null : view.versionId, openField: null });
    setDeletion(null);
    setFeedback(result.kind === 'deleted' ? { kind: 'success', message: 'Рецепт удалён.' } : null);
  }

  function openScale() {
    if (!version) return;
    setFeedback(null);
    setScaleError(null);
    updateView({ ...view, screen: 'scale', scale: blankScale(), openField: null });
  }

  function editScale(next: ScaleForm, openField: AppViewModel['openField']) {
    setScaleError(null);
    setFeedback(null);
    updateView({ ...view, scale: { ...next, calculated: false }, openField });
  }

  function calculateScale(): ScaleField | null {
    if (!version) return null;
    const result = previewScale(version.card, view.scale);
    if (result.kind === 'error') {
      setScaleError(result);
      return result.field;
    }
    setScaleError(null);
    updateView({ ...view, scale: { ...view.scale, calculated: true }, openField: null });
    return null;
  }

  function saveScale() {
    if (version && scalePreview?.kind === 'scaled') {
      saveVersion({ card: scalePreview.card, parentId: version.id, factor: scalePreview.factor, reason: scalePreview.reason });
    }
  }

  function applyCookingUpdate(update: () => CookingSession | null, selected: RecipeVersion) {
    try {
      const next = update();
      const confirmation = cookingRepo.resumeCooking();
      if (!next || !validSession(confirmation, selected) || next.id !== confirmation.id
        || next.confirmedStepIndex !== confirmation.confirmedStepIndex
        || JSON.stringify(next.timers) !== JSON.stringify(confirmation.timers)) throw new Error('Cooking session not confirmed');
      setSession(confirmation);
      setFeedback(null);
      return true;
    } catch {
      setFeedback({ kind: 'error', message: 'Не удалось записать шаг готовки. Повтори действие.' });
      return false;
    }
  }

  function openCooking(selected: RecipeVersion, restart = false) {
    if (severe.length || !restrictions || recipeConflicts(selected.card, restrictions).length) {
      setFeedback({ kind: 'error', message: 'Этот сохранённый вариант расходится с текущими ограничениями. Проверь профиль и состав.' });
      return;
    }
    const recent = cookingRepo.resumeCooking();
    if (!restart && validSession(recent, selected)) {
      setSession(recent);
      setFeedback(null);
    } else if (!applyCookingUpdate(() => cookingRepo.startCooking(selected.id, selected.card.steps.length), selected)) {
      return;
    }
    updateView({ ...view, screen: 'cooking', versionId: selected.id, cardId: selected.card.id, openField: null });
  }

  function advanceCooking() {
    if (validSession(session, version)) {
      applyCookingUpdate(() => cookingRepo.confirmStep(session.id, session.confirmedStepIndex + 1), version!);
    }
  }

  function previousCookingStep() {
    if (validSession(session, version)) applyCookingUpdate(() => cookingRepo.goBack(session.id), version!);
  }

  function changeTimer(action: 'start' | 'pause' | 'reset') {
    if (!version || !validSession(session, version)) return;
    const index = session.confirmedStepIndex + 1;
    const minutes = version.card.steps[index]?.minutes;
    if (minutes) applyCookingUpdate(() => cookingRepo.changeTimer(session.id, index, action, minutes * 60_000), version);
  }

  return {
    view, owner, profileError: profileRead.error, recoverProfile, restrictions, severe, inputError, feedback, viewError, match, products,
    customProducts, availableProducts, addCustomProduct, removeCustomProduct, cards, catalogCard, openCatalogCard, pickMatch,
    shopping, addShopping, toggleShoppingItem, removeShoppingList,
    versions: versionRead.entries, versionStatus: versionRead.status, version, deletion,
    cookingVersion: canResumeCooking ? cookingVersion : undefined,
    session: validSession(session, version) ? session : null, scaleError, scalePreview,
    goTo, toggleProduct, setOtherProducts, setRestriction, toggleGuestMode, toggleSymptom, submitMatch,
    recoverView, refreshVersions, openVersion, saveSelectedCard, deleteVersion,
    requestDeletion: (id: VersionId | null) => { setFeedback(null); setDeletion(id); },
    openScale, calculateScale, saveScale,
    setScaleMethod: (method: ScaleMethod) => editScale({ ...view.scale, method }, null),
    setScaleField: (field: ScaleField, value: string) => editScale({ ...view.scale, [field]: value }, field),
    openCooking, advanceCooking, previousCookingStep, changeTimer,
    focusField: (openField: AppViewModel['openField']) => {
      if (openField !== view.openField) updateView({ ...view, openField });
    }
  };
}
