import type { RecipeId, VersionId } from '../domain/types';
import type { KeyValueStore } from '../storage/keyValueStore';

export type DemoScreen = 'start' | 'input' | 'result' | 'catalog' | 'catalog-detail' | 'shopping' | 'versions' | 'version' | 'scale' | 'cooking';
export type ScaleMethod = 'servings' | 'round-pan';
export type ScaleField = 'targetServings' | 'baseDiameterCm' | 'targetDiameterCm';

export interface ScaleForm {
  method: ScaleMethod;
  targetServings: string;
  baseDiameterCm: string;
  targetDiameterCm: string;
  calculated: boolean;
}

export interface AppViewModel {
  screen: DemoScreen;
  products: string[];
  customProducts?: string[];
  otherProducts: string;
  unavailableEquipment?: string[];
  cardId: RecipeId | null;
  versionId: VersionId | null;
  scale: ScaleForm;
  openField: 'otherProducts' | ScaleField | null;
}

const key = 'gf-demo:app-view:v1';
const screens: ReadonlySet<unknown> = new Set(['start', 'input', 'result', 'catalog', 'catalog-detail', 'shopping', 'versions', 'version', 'scale', 'cooking']);
const fields: ReadonlySet<unknown> = new Set([null, 'otherProducts', 'targetServings', 'baseDiameterCm', 'targetDiameterCm']);

export function blankScale(): ScaleForm {
  return { method: 'servings', targetServings: '', baseDiameterCm: '', targetDiameterCm: '', calculated: false };
}

function initialView(): AppViewModel {
  return {
    screen: 'start',
    products: [],
    otherProducts: '',
    cardId: null,
    versionId: null,
    scale: blankScale(),
    openField: null
  };
}

function validScale(scale?: ScaleForm): boolean {
  return Boolean(scale && (scale.method === 'servings' || scale.method === 'round-pan')
    && typeof scale.targetServings === 'string' && typeof scale.baseDiameterCm === 'string'
    && typeof scale.targetDiameterCm === 'string' && typeof scale.calculated === 'boolean');
}

export function readView(store: KeyValueStore): { view: AppViewModel; error: string | null } {
  try {
    const raw = store.getItem(key);
    if (raw === null) return { view: initialView(), error: null };
    const parsed = JSON.parse(raw) as AppViewModel;
    if (!parsed || !screens.has(parsed.screen) || !Array.isArray(parsed.products)
      || !parsed.products.every((item) => typeof item === 'string') || typeof parsed.otherProducts !== 'string'
      || (parsed.customProducts !== undefined && (!Array.isArray(parsed.customProducts)
        || !parsed.customProducts.every((item) => typeof item === 'string')))
      || (parsed.unavailableEquipment !== undefined && (!Array.isArray(parsed.unavailableEquipment)
        || !parsed.unavailableEquipment.every((item) => typeof item === 'string')))
      || !(parsed.cardId === null || typeof parsed.cardId === 'string')
      || !(parsed.versionId === null || typeof parsed.versionId === 'string')
      || !validScale(parsed.scale) || !fields.has(parsed.openField)) throw new Error('Invalid view');
    const products = [...new Set(parsed.products.map((product) =>
      product === 'активные сухие дрожжи' ? 'дрожжи' : product))];
    return { view: { ...parsed, products }, error: null };
  } catch {
    return {
      view: initialView(),
      error: 'Не удалось прочитать состояние приложения. Его можно восстановить отдельно от сохранённых рецептов.'
    };
  }
}

export function writeView(store: KeyValueStore, view: AppViewModel): void {
  const serialized = JSON.stringify(view);
  store.setItem(key, serialized);
  if (store.getItem(key) !== serialized) throw new Error('View storage write not confirmed');
}

export function resetView(store: KeyValueStore): AppViewModel {
  store.removeItem(key);
  if (store.getItem(key) !== null) throw new Error('View storage reset not confirmed');
  return initialView();
}
