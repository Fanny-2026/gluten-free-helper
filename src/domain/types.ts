export type Brand<T, Name extends string> = T & { readonly __brand: Name };

export type RecipeId = Brand<string, 'RecipeId'>;
export type VersionId = Brand<string, 'VersionId'>;
export type CookingSessionId = Brand<string, 'CookingSessionId'>;

export type SafetyStatus = 'allowed' | 'blocked' | 'unknown';
export type Allergen = 'wheat' | 'milk' | 'egg' | 'peanut' | 'tree-nut' | 'soy' | 'sesame';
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
  required: boolean;
  safetyStatus: SafetyStatus;
  containsGluten: boolean;
  containsWheat: boolean;
  allergens: readonly Allergen[];
  safetyNote?: string;
}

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
  provenance: 'adapted-demo';
  testStatus: 'not-cooked';
  marketStatus: 'market-required-before-pilot';
}

export interface MatchInput {
  availableProducts: readonly string[];
  availableEquipment?: readonly string[];
  restrictions: RestrictionSet;
  urgentSymptoms?: readonly SevereSymptom[];
}

export type MatchResult =
  | { kind: 'matched'; card: RecipeCard; reasons: readonly string[]; missing: readonly string[] }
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
}
