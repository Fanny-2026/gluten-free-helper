import { describe, expect, it } from 'vitest';
import { listRecipeCards } from '../../src/catalog/recipeCatalog';
import { createCookingRepository } from '../../src/domain/cooking';
import { createProfileRepository } from '../../src/domain/profile';
import { createVersionRepository } from '../../src/domain/versions';
import { MemoryKeyValueStore, type KeyValueStore } from '../../src/storage/keyValueStore';
import type { CookingSessionId, VersionId } from '../../src/domain/types';

const fixedDate = new Date('2026-11-26T12:00:00.000Z');

describe('version repository', () => {
  it('confirms persistence by reading the version and deduplicates the same logical save', () => {
    const store = new MemoryKeyValueStore();
    let sequence = 0;
    const repository = createVersionRepository(store, {
      now: () => fixedDate,
      createId: () => `version-${++sequence}` as VersionId
    });
    const draft = { card: listRecipeCards()[0]!, factor: 1, reason: 'Исходная карточка' };

    const first = repository.saveVersion(draft);
    const second = repository.saveVersion(draft);

    expect(first.kind).toBe('saved');
    expect(second).toMatchObject({ kind: 'saved', duplicate: true });
    expect(repository.listVersions()).toHaveLength(1);
    if (first.kind === 'saved') {
      expect(repository.loadVersion(first.version.id)).toEqual(first.version);
      expect(first.version.parentId).toBeNull();
    }
  });

  it('does not overwrite corrupted storage and reports its status', () => {
    const store = new MemoryKeyValueStore();
    store.setItem('gf-demo:versions:v1', '{broken json');
    const repository = createVersionRepository(store, {
      now: () => fixedDate,
      createId: () => 'unused' as VersionId
    });

    expect(repository.listVersions()).toEqual([]);
    expect(repository.getStorageStatus()).toBe('corrupted');
    expect(store.getItem('gf-demo:versions:v1')).toBe('{broken json');
    expect(repository.saveVersion({ card: listRecipeCards()[0]!, reason: 'Не затирать' })).toMatchObject({
      kind: 'error'
    });
  });

  it('rejects structurally corrupted version arrays without throwing or overwriting them', () => {
    const store = new MemoryKeyValueStore();
    const raw = JSON.stringify({ schemaVersion: 1, versions: [null] });
    store.setItem('gf-demo:versions:v1', raw);
    const repository = createVersionRepository(store, {
      now: () => fixedDate,
      createId: () => 'unused' as VersionId
    });

    expect(() => repository.listVersions()).not.toThrow();
    expect(repository.listVersions()).toEqual([]);
    expect(repository.getStorageStatus()).toBe('corrupted');
    expect(repository.saveVersion({ card: listRecipeCards()[0]!, reason: 'Не затирать' })).toMatchObject({
      kind: 'error'
    });
    expect(store.getItem('gf-demo:versions:v1')).toBe(raw);
  });

  it('reports failed storage writes instead of claiming success', () => {
    const store: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => undefined
    };
    const repository = createVersionRepository(store, {
      now: () => fixedDate,
      createId: () => 'version-failed' as VersionId
    });

    expect(repository.saveVersion({ card: listRecipeCards()[0]!, reason: 'Ошибка записи' })).toEqual({
      kind: 'error',
      message: 'Не удалось сохранить рецепт. Попробуй ещё раз.'
    });
    expect(repository.getStorageStatus()).toBe('unavailable');
  });

  it('rejects a null ingredient and preserves the original bytes on save and delete', () => {
    const store = new MemoryKeyValueStore();
    const repo = createVersionRepository(store, { now: () => fixedDate, createId: () => 'saved' as VersionId });
    const draft = { card: listRecipeCards()[0], reason: 'Исходная карточка' };
    const saved = repo.saveVersion(draft);
    if (saved.kind !== 'saved') throw new Error('setup failed');
    const raw = JSON.stringify({ schemaVersion: 1, versions: [
      { ...saved.version, card: { ...draft.card, ingredients: [null] } }
    ] });
    store.setItem('gf-demo:versions:v1', raw);
    repo.listVersions();
    expect(repo.getStorageStatus()).toBe('corrupted');
    expect(repo.saveVersion({ ...draft, reason: 'Пересчёт' }).kind).toBe('error');
    expect(repo.deleteVersion(saved.version.id).kind).toBe('error');
    expect(store.getItem('gf-demo:versions:v1')).toBe(raw);
  });

  it('deletes only the requested existing version', () => {
    const store = new MemoryKeyValueStore();
    let sequence = 0;
    const repository = createVersionRepository(store, {
      now: () => fixedDate,
      createId: () => `version-${++sequence}` as VersionId
    });
    const first = repository.saveVersion({ card: listRecipeCards()[0]!, reason: 'Первая' });
    const second = repository.saveVersion({ card: listRecipeCards()[1]!, reason: 'Вторая' });
    if (first.kind !== 'saved' || second.kind !== 'saved') throw new Error('setup failed');

    expect(repository.deleteVersion(first.version.id)).toEqual({
      kind: 'deleted',
      id: first.version.id
    });
    expect(repository.listVersions().map((version) => version.id)).toEqual([second.version.id]);
    expect(repository.deleteVersion('missing' as VersionId)).toEqual({
      kind: 'not-found',
      id: 'missing'
    });
  });
});

describe('profile repository', () => {
  it.each([[true, 'strict'], [false, 'any']] as const)('restores legacy gluten preference %s', (strictGlutenFree, glutenMode) => {
    const store = new MemoryKeyValueStore();
    const key = 'gf-demo:owner-profile:v1';
    store.setItem(key, JSON.stringify({ strictGlutenFree, wheatAllergy: true, allergens: ['milk'], sugarPreference: 'no-added-sugar' }));
    const profile = createProfileRepository(store);
    const saved = profile.getOwnerRestrictions();
    expect(saved).toEqual({ glutenMode, wheatAllergy: true, allergens: ['milk'], sugarPreference: 'no-added-sugar', guestMode: false });
    profile.setOwnerRestrictions({ ...saved, glutenMode: 'ingredients' });
    expect(createProfileRepository(store).getOwnerRestrictions().glutenMode).toBe('ingredients');
  });

  it('keeps a guest profile in session without modifying the persisted owner profile', () => {
    const store = new MemoryKeyValueStore();
    const repository = createProfileRepository(store, {
      glutenMode: 'ingredients',
      wheatAllergy: false,
      allergens: ['milk'],
      guestMode: false
    });

    repository.enterGuestMode({
      glutenMode: 'strict',
      wheatAllergy: true,
      allergens: ['egg']
    });
    expect(repository.getActiveRestrictions()).toMatchObject({
      glutenMode: 'strict',
      wheatAllergy: true,
      allergens: ['egg'],
      guestMode: true
    });
    expect(repository.getOwnerRestrictions()).toMatchObject({
      glutenMode: 'ingredients',
      wheatAllergy: false,
      allergens: ['milk'],
      guestMode: false
    });

    repository.leaveGuestMode();
    expect(repository.getActiveRestrictions()).toEqual(repository.getOwnerRestrictions());
  });

  it('fails in a controlled way when persisted owner restrictions are corrupted', () => {
    const store = new MemoryKeyValueStore();
    store.setItem('gf-demo:owner-profile:v1', '{broken');
    const repository = createProfileRepository(store);

    expect(() => repository.getActiveRestrictions()).toThrow(/поврежден/i);
    expect(store.getItem('gf-demo:owner-profile:v1')).toBe('{broken');
  });
});

describe('cooking repository', () => {
  it('restores only the last explicitly confirmed step and never advances with time alone', () => {
    const store = new MemoryKeyValueStore();
    let timestamp = Date.parse('2026-11-26T12:00:00.000Z');
    const repository = createCookingRepository(store, {
      now: () => new Date(timestamp),
      createId: () => 'session-1' as CookingSessionId
    });

    const started = repository.startCooking('version-1' as VersionId, 3);
    timestamp += 60 * 60 * 1000;
    expect(repository.resumeCooking()?.confirmedStepIndex).toBe(-1);

    const confirmed = repository.confirmStep(started.id, 0);
    expect(confirmed?.confirmedStepIndex).toBe(0);
    expect(repository.resumeCooking()?.confirmedStepIndex).toBe(0);
    expect(repository.confirmStep(started.id, 2)).toBeNull();
    expect(repository.goBack(started.id)?.confirmedStepIndex).toBe(-1);
  });
});
