import type { RecipeCard, RecipeVersion } from '../domain/types';
import type { VersionRepository } from '../domain/versions';

type VersionStatus = ReturnType<VersionRepository['getStorageStatus']>;

function safeSnapshot(version: RecipeVersion, cards: readonly RecipeCard[]): RecipeVersion | null {
  if (!version || typeof version.id !== 'string' || typeof version.reason !== 'string'
    || typeof version.factor !== 'number' || !(version.factor > 0 && Number.isFinite(version.factor))
    || typeof version.createdAt !== 'string' || !Number.isFinite(Date.parse(version.createdAt))
    || !(version.parentId === null || typeof version.parentId === 'string')) return null;
  const card = cards.find((item) => item.id === version.card?.id);
  if (!card || !Array.isArray(version.card.ingredients) || version.card.ingredients.length !== card.ingredients.length
    || typeof version.card.servings !== 'number' || !(version.card.servings > 0 && Number.isFinite(version.card.servings))
    || typeof version.card.yieldLabel !== 'string' || typeof version.fingerprint !== 'string') return null;

  const amounts = version.card.ingredients;
  if (!amounts.every((item, index) => item?.normalizedName === card.ingredients[index].normalizedName
    && (item.grams === null || (typeof item.grams === 'number' && item.grams >= 0 && Number.isFinite(item.grams))))) return null;

  return {
    ...version,
    card: {
      ...card,
      servings: version.card.servings,
      yieldLabel: version.card.yieldLabel,
      ingredients: card.ingredients.map((item, index) => ({ ...item, grams: amounts[index].grams }))
    }
  };
}

export function readVersions(
  repo: VersionRepository, cards: readonly RecipeCard[]
): { entries: RecipeVersion[]; status: VersionStatus } {
  const versions = repo.listVersions();
  const status = repo.getStorageStatus();
  if (status !== 'ok') return { entries: [], status };
  const entries = versions.map((version) => safeSnapshot(version, cards)).filter((version) => version !== null);
  return { entries, status: entries.length === versions.length ? 'ok' : 'corrupted' };
}
