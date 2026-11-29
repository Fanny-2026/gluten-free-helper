import type { KeyValueStore } from '../storage/keyValueStore';
import type { CookingSession, CookingSessionId, VersionId } from './types';

export interface CookingRepositoryDependencies {
  now: () => Date;
  createId: () => CookingSessionId;
}

export interface CookingRepository {
  startCooking(versionId: VersionId, stepCount: number): CookingSession;
  confirmStep(sessionId: CookingSessionId, stepIndex: number): CookingSession | null;
  goBack(sessionId: CookingSessionId): CookingSession | null;
  resumeCooking(): CookingSession | null;
  changeTimer(sessionId: CookingSessionId, stepIndex: number, action: 'start' | 'pause' | 'reset', durationMs: number): CookingSession | null;
}

const STORAGE_KEY = 'gf-demo:cooking-session:v1';

export function createCookingRepository(
  store: KeyValueStore,
  dependencies: CookingRepositoryDependencies
): CookingRepository {
  function read(): CookingSession | null {
    try {
      const raw = store.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CookingSession;
      if (
        typeof parsed.id !== 'string' ||
        typeof parsed.versionId !== 'string' ||
        !Number.isInteger(parsed.stepCount) ||
        !Number.isInteger(parsed.confirmedStepIndex) ||
        (parsed.timers !== undefined && (typeof parsed.timers !== 'object' || parsed.timers === null
          || Object.entries(parsed.timers).some(([key, timer]) => !/^\d+$/u.test(key)
            || Number(key) >= parsed.stepCount || !timer
            || ('deadline' in timer ? !Number.isFinite(timer.deadline) : !Number.isFinite(timer.remainingMs)))))
      ) {
        return null;
      }
      return structuredClone(parsed);
    } catch {
      return null;
    }
  }

  function write(session: CookingSession): CookingSession {
    store.setItem(STORAGE_KEY, JSON.stringify(session));
    return structuredClone(session);
  }

  return {
    startCooking(versionId, stepCount) {
      if (!Number.isInteger(stepCount) || stepCount <= 0) {
        throw new Error('stepCount must be a positive integer');
      }
      const now = dependencies.now().toISOString();
      return write({
        id: dependencies.createId(),
        versionId,
        stepCount,
        confirmedStepIndex: -1,
        startedAt: now,
        updatedAt: now
      });
    },
    confirmStep(sessionId, stepIndex) {
      const current = read();
      if (
        !current ||
        current.id !== sessionId ||
        stepIndex !== current.confirmedStepIndex + 1 ||
        stepIndex >= current.stepCount
      ) {
        return null;
      }
      return write({
        ...current,
        confirmedStepIndex: stepIndex,
        updatedAt: dependencies.now().toISOString()
      });
    },
    goBack(sessionId) {
      const current = read();
      if (!current || current.id !== sessionId) return null;
      return write({
        ...current,
        confirmedStepIndex: Math.max(-1, current.confirmedStepIndex - 1),
        updatedAt: dependencies.now().toISOString()
      });
    },
    changeTimer(sessionId, stepIndex, action, durationMs) {
      const current = read();
      if (!current || current.id !== sessionId || stepIndex !== current.confirmedStepIndex + 1
        || stepIndex >= current.stepCount || !Number.isFinite(durationMs) || durationMs <= 0) return null;
      const timers = { ...current.timers };
      const timer = timers[stepIndex];
      const now = dependencies.now();
      if (action === 'reset') delete timers[stepIndex];
      if (action === 'start') {
        const remainingMs = timer && 'remainingMs' in timer && timer.remainingMs > 0 ? timer.remainingMs : durationMs;
        if (!timer || !('deadline' in timer) || timer.deadline <= now.getTime()) {
          timers[stepIndex] = { deadline: now.getTime() + remainingMs };
        }
      }
      if (action === 'pause' && timer && 'deadline' in timer) {
        timers[stepIndex] = { remainingMs: Math.max(0, timer.deadline - now.getTime()) };
      }
      return write({ ...current, timers, updatedAt: now.toISOString() });
    },
    resumeCooking: read
  };
}
