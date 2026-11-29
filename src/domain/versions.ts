import type { KeyValueStore } from '../storage/keyValueStore';
import type {
  DeleteResult,
  Ingredient,
  RecipeVersion,
  RecipeVersionDraft,
  SaveResult,
  VersionId
} from './types';
import { amountUnits, isAllergen } from './types';

export interface VersionRepositoryDependencies {
  now: () => Date;
  createId: () => VersionId;
}

export interface VersionRepository {
  saveVersion(draft: RecipeVersionDraft): SaveResult;
  listVersions(): RecipeVersion[];
  loadVersion(id: VersionId): RecipeVersion | null;
  deleteVersion(id: VersionId): DeleteResult;
  getStorageStatus(): 'ok' | 'corrupted' | 'unavailable';
}

const STORAGE_KEY = 'gf-demo:versions:v1';

interface VersionEnvelope {
  schemaVersion: 1;
  versions: RecipeVersion[];
}

function isIngredient(value: unknown): value is Ingredient {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<Ingredient>;
  return typeof item.name === 'string' && typeof item.normalizedName === 'string'
    && (item.grams === null || (typeof item.grams === 'number' && Number.isFinite(item.grams) && item.grams >= 0))
    && typeof item.required === 'boolean' && typeof item.containsGluten === 'boolean'
    && typeof item.containsWheat === 'boolean' && (item.safetyNote === undefined || typeof item.safetyNote === 'string')
    && (item.safetyStatus === 'allowed' || item.safetyStatus === 'blocked' || item.safetyStatus === 'unknown')
    && Array.isArray(item.allergens)
    && item.allergens.every(isAllergen)
    && (item.amount === undefined || (item.amount !== null && Number.isFinite(item.amount.value)
      && item.amount.value > 0 && amountUnits.includes(item.amount.unit)));
}

function isRecipeVersion(value: unknown): value is RecipeVersion {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<RecipeVersion>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.createdAt === 'string' &&
    typeof candidate.fingerprint === 'string' &&
    typeof candidate.factor === 'number' &&
    Number.isFinite(candidate.factor) &&
    typeof candidate.reason === 'string' &&
    (candidate.parentId === null || typeof candidate.parentId === 'string') &&
    !!candidate.card &&
    typeof candidate.card === 'object' &&
    typeof candidate.card.id === 'string' &&
    Array.isArray(candidate.card.ingredients) && candidate.card.ingredients.every(isIngredient)
  );
}

function fingerprint(draft: RecipeVersionDraft): string {
  return JSON.stringify({
    cardId: draft.card.id,
    parentId: draft.parentId ?? null,
    factor: draft.factor ?? 1,
    reason: draft.reason,
    ingredients: draft.card.ingredients.map((item) => item.amount
      ? [item.normalizedName, item.grams, item.amount]
      : [item.normalizedName, item.grams]),
    ...(draft.card.appliedSubstitutions && { substitutions: draft.card.appliedSubstitutions }),
    ...(draft.card.provenance === 'source-checked' && {
      instructions: draft.card.steps.map((step) => [step.title, step.action, step.minutes, step.temperatureC])
    })
  });
}

export function createVersionRepository(
  store: KeyValueStore,
  dependencies: VersionRepositoryDependencies
): VersionRepository {
  let status: 'ok' | 'corrupted' | 'unavailable' = 'ok';

  function read(): VersionEnvelope | null {
    try {
      const raw = store.getItem(STORAGE_KEY);
      if (raw === null) {
        status = 'ok';
        return { schemaVersion: 1, versions: [] };
      }
      const parsed = JSON.parse(raw) as Partial<VersionEnvelope>;
      if (
        parsed.schemaVersion !== 1 ||
        !Array.isArray(parsed.versions) ||
        !parsed.versions.every(isRecipeVersion)
      ) {
        status = 'corrupted';
        return null;
      }
      status = 'ok';
      return { schemaVersion: 1, versions: parsed.versions };
    } catch {
      status = 'corrupted';
      return null;
    }
  }

  function write(envelope: VersionEnvelope): boolean {
    try {
      store.setItem(STORAGE_KEY, JSON.stringify(envelope));
      const confirmation = store.getItem(STORAGE_KEY);
      if (confirmation === null) throw new Error('missing confirmation');
      const parsed = JSON.parse(confirmation) as VersionEnvelope;
      if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.versions)) {
        throw new Error('invalid confirmation');
      }
      status = 'ok';
      return true;
    } catch {
      status = 'unavailable';
      return false;
    }
  }

  return {
    saveVersion(draft) {
      const envelope = read();
      if (!envelope) {
        return { kind: 'error', message: 'Локальные данные повреждены. Список сохранённых рецептов остался прежним.' };
      }
      const draftFingerprint = fingerprint(draft);
      const duplicate = envelope.versions.find((item) => item.fingerprint === draftFingerprint);
      if (duplicate) {
        return { kind: 'saved', version: structuredClone(duplicate), duplicate: true };
      }
      const version: RecipeVersion = {
        id: dependencies.createId(),
        card: structuredClone(draft.card),
        parentId: draft.parentId ?? null,
        factor: draft.factor ?? 1,
        reason: draft.reason,
        createdAt: dependencies.now().toISOString(),
        fingerprint: draftFingerprint
      };
      if (!write({ schemaVersion: 1, versions: [...envelope.versions, version] })) {
        return { kind: 'error', message: 'Не удалось сохранить рецепт. Попробуй ещё раз.' };
      }
      const confirmed = read()?.versions.find((item) => item.id === version.id);
      if (!confirmed) {
        status = 'unavailable';
        return { kind: 'error', message: 'Не удалось подтвердить сохранение рецепта.' };
      }
      return { kind: 'saved', version: structuredClone(confirmed), duplicate: false };
    },
    listVersions() {
      const envelope = read();
      return envelope ? structuredClone(envelope.versions) : [];
    },
    loadVersion(id) {
      const envelope = read();
      const version = envelope?.versions.find((item) => item.id === id);
      return version ? structuredClone(version) : null;
    },
    deleteVersion(id) {
      const envelope = read();
      if (!envelope) {
        return { kind: 'error', message: 'Локальные данные повреждены. Удаление не выполнено.' };
      }
      const exists = envelope.versions.some((item) => item.id === id);
      if (!exists) return { kind: 'not-found', id };
      const next = envelope.versions.filter((item) => item.id !== id);
      return write({ schemaVersion: 1, versions: next })
        ? { kind: 'deleted', id }
        : { kind: 'error', message: 'Не удалось удалить рецепт.' };
    },
    getStorageStatus() {
      return status;
    }
  };
}
