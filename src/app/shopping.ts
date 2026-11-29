import { missingIngredients } from '../domain/matching';
import type { Ingredient, RecipeCard } from '../domain/types';
import { amountUnits } from '../domain/types';
import type { KeyValueStore } from '../storage/keyValueStore';

export interface ShoppingList {
  id: string;
  title: string;
  yieldLabel: string;
  items: { ingredient: Ingredient; checked: boolean }[];
}

const key = 'gf-kitchen:shopping:v1';

export function readShopping(store: KeyValueStore): ShoppingList[] {
  const raw = store.getItem(key);
  if (raw === null) return [];
  const data = JSON.parse(raw) as { schemaVersion: number; lists: ShoppingList[] } | null;
  if (data?.schemaVersion !== 1 || !Array.isArray(data.lists)
    || !data.lists.every((list) => list && typeof list.id === 'string' && typeof list.title === 'string'
      && typeof list.yieldLabel === 'string' && Array.isArray(list.items)
      && list.items.every((row) => row && typeof row.checked === 'boolean' && typeof row.ingredient?.name === 'string'
        && typeof row.ingredient?.normalizedName === 'string'
        && (row.ingredient.grams === null || (Number.isFinite(row.ingredient.grams) && row.ingredient.grams > 0))
        && (row.ingredient.amount === undefined || (row.ingredient.amount && Number.isFinite(row.ingredient.amount.value)
          && row.ingredient.amount.value > 0 && amountUnits.includes(row.ingredient.amount.unit)))))) {
    throw new Error('Invalid shopping data');
  }
  return data.lists;
}

export function writeShopping(store: KeyValueStore, lists: ShoppingList[]): void {
  const data = JSON.stringify({ schemaVersion: 1, lists });
  store.setItem(key, data);
  if (store.getItem(key) !== data) throw new Error('Shopping data was not persisted');
}

export function shoppingFor(card: RecipeCard, products: readonly string[]): ShoppingList {
  const id = JSON.stringify([card.id, card.servings, card.ingredients.map((item) => [item.normalizedName, item.grams, item.amount])]);
  return {
    id, title: card.title, yieldLabel: card.yieldLabel,
    items: missingIngredients(card, products).map((ingredient) => ({ ingredient, checked: false }))
  };
}
