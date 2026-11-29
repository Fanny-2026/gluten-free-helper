import type { RecipeVersion } from '../domain/types';
import type { VersionRepository } from '../domain/versions';

type VersionStatus = ReturnType<VersionRepository['getStorageStatus']>;

function safeSnapshot(version: RecipeVersion): RecipeVersion | null {
  if (!version || typeof version.id !== 'string' || typeof version.reason !== 'string'
    || typeof version.factor !== 'number' || !(version.factor > 0 && Number.isFinite(version.factor))
    || typeof version.createdAt !== 'string' || !Number.isFinite(Date.parse(version.createdAt))
    || !(version.parentId === null || typeof version.parentId === 'string')) return null;
  const { card } = version;
  if (!card || typeof card.title !== 'string' || typeof card.yieldLabel !== 'string'
    || !(card.servings > 0 && Number.isFinite(card.servings)) || !Number.isFinite(card.totalMinutes)
    || !Array.isArray(card.equipment) || !card.equipment.every((item) => typeof item === 'string')
    || !Array.isArray(card.kitchenWarnings) || !card.kitchenWarnings.every((item) => typeof item === 'string')
    || !Array.isArray(card.steps) || !card.steps.every((step) => step && typeof step.title === 'string'
      && typeof step.action === 'string' && typeof step.donenessCue === 'string' && Array.isArray(step.ingredientNames)
      && step.ingredientNames.every((name: unknown) => typeof name === 'string')
      && (step.minutes === undefined || (Number.isFinite(step.minutes) && step.minutes > 0)))
    || !card.source || typeof card.source.author !== 'string' || typeof card.source.title !== 'string'
    || typeof card.source.url !== 'string' || !card.source.url.startsWith('https://')
    || (card.appliedSubstitutions !== undefined && (!Array.isArray(card.appliedSubstitutions)
      || !card.appliedSubstitutions.every((change) => change && typeof change.original === 'string'
        && typeof change.replacement === 'string' && typeof change.explanation === 'string')))) return null;
  return version;
}

export function readVersions(
  repo: VersionRepository
): { entries: RecipeVersion[]; status: VersionStatus } {
  const versions = repo.listVersions();
  const status = repo.getStorageStatus();
  if (status !== 'ok') return { entries: [], status };
  const entries = versions.map(safeSnapshot).filter((version) => version !== null);
  return { entries, status: entries.length === versions.length ? 'ok' : 'corrupted' };
}
