import type { KeyValueStore } from '../storage/keyValueStore';
import type { RestrictionSet } from './types';

export interface ProfileRepository {
  getOwnerRestrictions(): RestrictionSet;
  setOwnerRestrictions(input: RestrictionSet): void;
  resetOwnerRestrictions(): RestrictionSet;
  getActiveRestrictions(): RestrictionSet;
  enterGuestMode(input: Omit<RestrictionSet, 'guestMode'>): void;
  leaveGuestMode(): void;
}

export class ProfileDataError extends Error {
  constructor(readonly code: 'PROFILE_DATA_CORRUPTED' | 'PROFILE_DATA_UNAVAILABLE' = 'PROFILE_DATA_CORRUPTED') {
    super(code === 'PROFILE_DATA_CORRUPTED'
      ? 'Сохранённые ограничения владельца повреждены. Можно сбросить их до стандартных.'
      : 'Не удалось прочитать ограничения владельца. Повтори чтение профиля.');
    this.name = 'ProfileDataError';
  }
}

const STORAGE_KEY = 'gf-demo:owner-profile:v1';

function ownerCopy(input: RestrictionSet): RestrictionSet {
  return { ...input, allergens: [...input.allergens], guestMode: false };
}

export function createProfileRepository(
  store: KeyValueStore,
  initialOwner: RestrictionSet = {
    glutenMode: 'strict',
    wheatAllergy: false,
    allergens: [],
    guestMode: false
  }
): ProfileRepository {
  let guest: RestrictionSet | null = null;

  function readOwner(): RestrictionSet {
    let raw: string | null;
    try {
      raw = store.getItem(STORAGE_KEY);
    } catch {
      throw new ProfileDataError('PROFILE_DATA_UNAVAILABLE');
    }
    if (raw === null) return ownerCopy(initialOwner);
    try {
      const { strictGlutenFree, ...parsed } = JSON.parse(raw) as RestrictionSet & { strictGlutenFree?: boolean };
      const glutenMode = parsed.glutenMode === undefined && typeof strictGlutenFree === 'boolean'
        ? (strictGlutenFree ? 'strict' : 'any')
        : parsed.glutenMode;
      if (
        !['any', 'ingredients', 'strict'].includes(glutenMode) ||
        typeof parsed.wheatAllergy !== 'boolean' ||
        (parsed.sugarPreference !== undefined && !['any', 'no-added-sugar', 'sugar-substitute'].includes(parsed.sugarPreference)) ||
        !Array.isArray(parsed.allergens) ||
        !parsed.allergens.every((item) =>
          ['milk', 'egg', 'peanut', 'tree-nut', 'soy', 'sesame'].includes(item)
        )
      ) {
        throw new ProfileDataError();
      }
      return ownerCopy({ ...parsed, glutenMode });
    } catch (error) {
      if (error instanceof ProfileDataError) throw error;
      throw new ProfileDataError();
    }
  }

  return {
    getOwnerRestrictions: readOwner,
    resetOwnerRestrictions() {
      try {
        return readOwner();
      } catch (error) {
        if (!(error instanceof ProfileDataError) || error.code !== 'PROFILE_DATA_CORRUPTED') throw error;
      }
      try {
        store.removeItem(STORAGE_KEY);
      } catch {
        throw new ProfileDataError('PROFILE_DATA_UNAVAILABLE');
      }
      return readOwner();
    },
    setOwnerRestrictions(input) {
      store.setItem(STORAGE_KEY, JSON.stringify(ownerCopy(input)));
    },
    getActiveRestrictions() {
      return guest ? { ...guest, allergens: [...guest.allergens] } : readOwner();
    },
    enterGuestMode(input) {
      guest = { ...input, allergens: [...input.allergens], guestMode: true };
    },
    leaveGuestMode() {
      guest = null;
    }
  };
}
