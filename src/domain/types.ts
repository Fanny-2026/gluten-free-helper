export type Brand<T, Name extends string> = T & { readonly __brand: Name };

export type RecipeId = Brand<string, 'RecipeId'>;
export type VersionId = Brand<string, 'VersionId'>;
export type CookingSessionId = Brand<string, 'CookingSessionId'>;

export type SafetyStatus = 'allowed' | 'blocked' | 'unknown';
export const allergenLabels = {
  wheat: 'Пшеница', milk: 'Молоко', egg: 'Яйцо', peanut: 'Арахис', 'tree-nut': 'Орехи',
  soy: 'Соя', sesame: 'Кунжут', fish: 'Рыба', crustaceans: 'Ракообразные',
  molluscs: 'Моллюски', mustard: 'Горчица', celery: 'Сельдерей', lupin: 'Люпин', sulphites: 'Сульфиты'
} as const;
export type Allergen = keyof typeof allergenLabels;
export function isAllergen(value: unknown): value is Allergen {
  return typeof value === 'string' && Object.hasOwn(allergenLabels, value);
}
export type SevereSymptom = 'throat-swelling' | 'breathing-difficulty' | 'fainting';
export type SugarPreference = 'any' | 'no-added-sugar' | 'sugar-substitute';
export type GlutenMode = 'any' | 'ingredients' | 'strict';

export interface RestrictionSet {
  glutenMode: GlutenMode;
  wheatAllergy: boolean;
  allergens: readonly Exclude<Allergen, 'wheat'>[];
  sugarPreference?: SugarPreference;
  guestMode: boolean;
}

export interface Ingredient {
  name: string;
  normalizedName: string;
  grams: number | null;
  amount?: { value: number; unit: AmountUnit };
  required: boolean;
  safetyStatus: SafetyStatus;
  containsGluten: boolean;
  containsWheat: boolean;
  allergens: readonly Allergen[];
  safetyNote?: string;
  checkLabel?: boolean;
  uncertainAllergens?: boolean;
}

export const amountUnits = ['мл', 'шт.', 'зубч.', 'ч. л.', 'ст. л.', 'банка 400 г', 'щепотка', 'горсть', 'пучок', 'кусочек'] as const;
export type AmountUnit = typeof amountUnits[number];

export interface RecipeSource {
  author: string;
  title: string;
  url: string;
  checkedAt: string;
  usageNote: string;
}

export interface RecipeStep {
  title: string;
  action: string;
  ingredientNames: readonly string[];
  minutes?: number;
  temperatureC?: number;
  donenessCue: string;
}

export interface RecipeCard {
  id: RecipeId;
  title: string;
  servings: number;
  yieldLabel: string;
  totalMinutes: number;
  ingredients: readonly Ingredient[];
  sweetening?: Exclude<SugarPreference, 'any'> | 'added-sugar';
  equipment: readonly string[];
  steps: readonly RecipeStep[];
  kitchenWarnings: readonly string[];
  source: RecipeSource;
  provenance: 'adapted-demo' | 'source-checked';
  testStatus: 'not-cooked';
  marketStatus?: 'market-required-before-pilot';
  category?: 'Завтрак' | 'Основное' | 'Салат' | 'Выпечка' | 'Десерт';
  substitutions?: readonly { ingredient: string; replacement: Ingredient; explanation: string }[];
  appliedSubstitutions?: readonly { original: string; replacement: string; explanation: string }[];
}

export interface MatchInput {
  availableProducts: readonly string[];
  availableEquipment?: readonly string[];
  restrictions: RestrictionSet;
  urgentSymptoms?: readonly SevereSymptom[];
  preferredCardId?: RecipeId | null;
}

export type MatchResult =
  | { kind: 'matched'; card: RecipeCard; reasons: readonly string[]; missing: readonly string[]; alternatives?: readonly RecipeCard[] }
  | { kind: 'none'; blockedReasons: readonly string[]; suggestions: readonly string[] }
  | { kind: 'urgent'; message: string };

export interface ScaleBase {
  servings: number;
  ingredients: readonly Ingredient[];
  guidance: {
    timeMinutes: number;
    temperatureC?: number;
  };
}

export type ScaleResult =
  | {
      kind: 'scaled';
      factor: number;
      scaledIngredients: readonly Ingredient[];
      unchangedGuidance: ScaleBase['guidance'];
    }
  | { kind: 'error'; error: string; field: string };

export interface RecipeVersion {
  id: VersionId;
  card: RecipeCard;
  parentId: VersionId | null;
  factor: number;
  reason: string;
  createdAt: string;
  fingerprint: string;
}

export interface RecipeVersionDraft {
  card: RecipeCard;
  parentId?: VersionId | null;
  factor?: number;
  reason: string;
}

export type SaveResult =
  | { kind: 'saved'; version: RecipeVersion; duplicate: boolean }
  | { kind: 'error'; message: string };

export type DeleteResult =
  | { kind: 'deleted'; id: VersionId }
  | { kind: 'not-found'; id: VersionId }
  | { kind: 'error'; message: string };

export interface CookingSession {
  id: CookingSessionId;
  versionId: VersionId;
  stepCount: number;
  confirmedStepIndex: number;
  startedAt: string;
  updatedAt: string;
  timers?: Record<number, { deadline: number } | { remainingMs: number }>;
}
