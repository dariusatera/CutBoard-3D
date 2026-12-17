import type { CutlistProjectState } from '@/src/types/cutlist';

export const STORAGE_KEY = 'material-cutlist-optimizer:project:v1';
export const STORAGE_EVENT = 'cutlist-storage-update';
export const CURRENT_STATE_VERSION = 1;

let memoryFallbackRaw: string | null = null;

export function isValidProjectState(
  value: unknown
): value is CutlistProjectState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<CutlistProjectState>;
  if (
    typeof candidate.projectName !== 'string' ||
    (candidate.displayUnit !== 'mm' && candidate.displayUnit !== 'cm') ||
    !candidate.stock ||
    typeof candidate.stock !== 'object' ||
    !Array.isArray(candidate.parts) ||
    !candidate.options ||
    typeof candidate.options !== 'object'
  ) {
    return false;
  }

  return (
    typeof candidate.stock.width === 'number' &&
    typeof candidate.stock.height === 'number' &&
    typeof candidate.stock.kerf === 'number' &&
    typeof candidate.stock.edgeTrim === 'number'
  );
}

export function getRawProjectSnapshot(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? memoryFallbackRaw;
  } catch {
    return memoryFallbackRaw;
  }
}

export function subscribeProjectStorage(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleChange = () => callback();
  window.addEventListener('storage', handleChange);
  window.addEventListener(STORAGE_EVENT, handleChange);
  return () => {
    window.removeEventListener('storage', handleChange);
    window.removeEventListener(STORAGE_EVENT, handleChange);
  };
}

export function loadProjectState(): CutlistProjectState | null {
  const raw = getRawProjectSnapshot();
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isValidProjectState(parsed)) return null;
    return {
      ...parsed,
      version: CURRENT_STATE_VERSION,
    };
  } catch {
    return null;
  }
}

export function saveProjectState(state: CutlistProjectState): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify({
    ...state,
    version: CURRENT_STATE_VERSION,
  });
  memoryFallbackRaw = serialized;
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota / private mode errors gracefully
  }
  window.dispatchEvent(new Event(STORAGE_EVENT));
}

export function clearProjectState(): void {
  if (typeof window === 'undefined') return;
  memoryFallbackRaw = null;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(STORAGE_EVENT));
}
