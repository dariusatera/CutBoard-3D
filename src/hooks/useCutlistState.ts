'use client';

import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { clonePresetState, PROJECT_PRESETS } from '@/src/data/presets';
import { DEFAULT_PART_PALETTE } from '@/src/lib/optimizer/guillotine';
import {
  runCutlistOptimization,
  validateStockSheet,
  type StockValidationResult,
} from '@/src/lib/optimizer';
import {
  clearProjectState,
  CURRENT_STATE_VERSION,
  getRawProjectSnapshot,
  isValidProjectState,
  loadProjectState,
  saveProjectState,
  subscribeProjectStorage,
} from '@/src/lib/storage';
import type {
  CutlistProjectState,
  CutPart,
  DisplayUnit,
  OptimizationOptions,
  OptimizationResult,
  StockSheet,
} from '@/src/types/cutlist';

const DEFAULT_PRESET_ID = 'rak-buku-minimalis';
const DEFAULT_STATE = clonePresetState(DEFAULT_PRESET_ID);

function createUniquePartId(): string {
  return `part-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

function getServerSnapshot(): string | null {
  return null;
}

function migrateLegacySplitRule(
  state: CutlistProjectState
): CutlistProjectState {
  if (state.options.splitRule === 'MAXIMIZE_SINGLE_REMNANT') return state;
  return {
    ...state,
    options: { ...state.options, splitRule: 'MAXIMIZE_SINGLE_REMNANT' },
  };
}

export interface UseCutlistStateReturn {
  state: CutlistProjectState;
  activePresetId: string;
  isHydrated: boolean;
  stockValidation: StockValidationResult;
  optimizationResult: OptimizationResult | null;
  optimizationError: string | null;
  setProjectName: (name: string) => void;
  setDisplayUnit: (unit: DisplayUnit) => void;
  updateStock: (patch: Partial<StockSheet>) => void;
  updateOptions: (patch: Partial<OptimizationOptions>) => void;
  addPart: (input?: Partial<Omit<CutPart, 'id'>>) => void;
  updatePart: (partId: string, patch: Partial<CutPart>) => void;
  removePart: (partId: string) => void;
  duplicatePart: (partId: string) => void;
  clearAllParts: () => void;
  setParts: (parts: CutPart[]) => void;
  loadPreset: (presetId: string) => void;
  resetProject: () => void;
}

export function useCutlistState(): UseCutlistStateReturn {
  // Hydrates client localStorage safely post-SSR via useSyncExternalStore (zero hydration mismatch)
  const rawSnapshot = useSyncExternalStore(
    subscribeProjectStorage,
    getRawProjectSnapshot,
    getServerSnapshot
  );

  const isHydrated = useSyncExternalStore(
    subscribeProjectStorage,
    () => true,
    () => false
  );

  const state = useMemo<CutlistProjectState>(() => {
    if (!rawSnapshot) return DEFAULT_STATE;
    try {
      const parsed: unknown = JSON.parse(rawSnapshot);
      if (isValidProjectState(parsed)) {
        return migrateLegacySplitRule({
          ...parsed,
          version: CURRENT_STATE_VERSION,
        });
      }
    } catch {
      // Fallback to default state
    }
    return DEFAULT_STATE;
  }, [rawSnapshot]);

  // Persist migrated legacy splitRule back to localStorage once hydrated
  useEffect(() => {
    if (!isHydrated || !rawSnapshot) return;
    try {
      const parsed: unknown = JSON.parse(rawSnapshot);
      if (
        isValidProjectState(parsed) &&
        parsed.options.splitRule !== 'MAXIMIZE_SINGLE_REMNANT'
      ) {
        saveProjectState(
          migrateLegacySplitRule({
            ...parsed,
            version: CURRENT_STATE_VERSION,
          })
        );
      }
    } catch {
      // Ignore invalid storage data
    }
  }, [isHydrated, rawSnapshot]);

  const activePresetId = useMemo(() => {
    const matched = PROJECT_PRESETS.find(
      (preset) =>
        preset.state.projectName === state.projectName &&
        preset.state.stock.id === state.stock.id &&
        preset.state.stock.width === state.stock.width &&
        preset.state.stock.height === state.stock.height &&
        preset.state.stock.kerf === state.stock.kerf &&
        preset.state.stock.edgeTrim === state.stock.edgeTrim &&
        preset.state.parts.length === state.parts.length &&
        preset.state.parts.every(
          (pp, idx) =>
            pp.id === state.parts[idx]?.id &&
            pp.width === state.parts[idx]?.width &&
            pp.height === state.parts[idx]?.height &&
            pp.quantity === state.parts[idx]?.quantity &&
            pp.allowRotation === state.parts[idx]?.allowRotation
        )
    );
    return matched?.id ?? '';
  }, [state]);

  const commitState = useCallback(
    (updater: (prev: CutlistProjectState) => CutlistProjectState) => {
      const current = migrateLegacySplitRule(
        loadProjectState() ?? DEFAULT_STATE
      );
      const next = updater(current);
      saveProjectState(next);
    },
    []
  );

  const setProjectName = useCallback(
    (projectName: string) => {
      commitState((prev) => ({ ...prev, projectName }));
    },
    [commitState]
  );

  const setDisplayUnit = useCallback(
    (displayUnit: DisplayUnit) => {
      commitState((prev) => ({ ...prev, displayUnit }));
    },
    [commitState]
  );

  const updateStock = useCallback(
    (patch: Partial<StockSheet>) => {
      commitState((prev) => ({
        ...prev,
        stock: { ...prev.stock, ...patch },
      }));
    },
    [commitState]
  );

  const updateOptions = useCallback(
    (patch: Partial<OptimizationOptions>) => {
      commitState((prev) => ({
        ...prev,
        options: { ...prev.options, ...patch },
      }));
    },
    [commitState]
  );

  const addPart = useCallback(
    (input?: Partial<Omit<CutPart, 'id'>>) => {
      commitState((prev) => {
        const nextIndex = prev.parts.length;
        const defaultColor =
          DEFAULT_PART_PALETTE[nextIndex % DEFAULT_PART_PALETTE.length];
        const newPart: CutPart = {
          id: createUniquePartId(),
          label: input?.label?.trim() || `Komponen ${nextIndex + 1}`,
          width: input?.width ?? 400,
          height: input?.height ?? 600,
          quantity: input?.quantity ?? 1,
          allowRotation: input?.allowRotation ?? true,
          color: input?.color ?? defaultColor,
        };
        return {
          ...prev,
          parts: [...prev.parts, newPart],
        };
      });
    },
    [commitState]
  );

  const updatePart = useCallback(
    (partId: string, patch: Partial<CutPart>) => {
      commitState((prev) => ({
        ...prev,
        parts: prev.parts.map((p) =>
          p.id === partId ? { ...p, ...patch } : p
        ),
      }));
    },
    [commitState]
  );

  const removePart = useCallback(
    (partId: string) => {
      commitState((prev) => ({
        ...prev,
        parts: prev.parts.filter((p) => p.id !== partId),
      }));
    },
    [commitState]
  );

  const duplicatePart = useCallback(
    (partId: string) => {
      commitState((prev) => {
        const targetIndex = prev.parts.findIndex((p) => p.id === partId);
        if (targetIndex === -1) return prev;
        const original = prev.parts[targetIndex];
        const copy: CutPart = {
          ...original,
          id: createUniquePartId(),
          label: `${original.label} (Salinan)`,
          color:
            DEFAULT_PART_PALETTE[
              (prev.parts.length + 1) % DEFAULT_PART_PALETTE.length
            ],
        };
        const nextParts = [...prev.parts];
        nextParts.splice(targetIndex + 1, 0, copy);
        return {
          ...prev,
          parts: nextParts,
        };
      });
    },
    [commitState]
  );

  const clearAllParts = useCallback(() => {
    commitState((prev) => ({ ...prev, parts: [] }));
  }, [commitState]);

  const setParts = useCallback(
    (parts: CutPart[]) => {
      commitState((prev) => ({
        ...prev,
        parts: parts.map((p) => ({ ...p })),
      }));
    },
    [commitState]
  );

  const loadPreset = useCallback((presetId: string) => {
    const nextState = clonePresetState(presetId);
    saveProjectState(nextState);
  }, []);

  const resetProject = useCallback(() => {
    clearProjectState();
  }, []);

  const stockValidation = useMemo(
    () => validateStockSheet(state.stock),
    [state.stock]
  );

  const { optimizationResult, optimizationError } = useMemo(() => {
    if (!stockValidation.valid) {
      return {
        optimizationResult: null,
        optimizationError: stockValidation.errors.join(' '),
      };
    }

    try {
      const result = runCutlistOptimization(
        state.stock,
        state.parts,
        state.options
      );
      return {
        optimizationResult: result,
        optimizationError: null,
      };
    } catch (err) {
      return {
        optimizationResult: null,
        optimizationError:
          err instanceof Error ? err.message : 'Gagal menghitung optimasi.',
      };
    }
  }, [state.stock, state.parts, state.options, stockValidation]);

  return {
    state,
    activePresetId,
    isHydrated,
    stockValidation,
    optimizationResult,
    optimizationError,
    setProjectName,
    setDisplayUnit,
    updateStock,
    updateOptions,
    addPart,
    updatePart,
    removePart,
    duplicatePart,
    clearAllParts,
    setParts,
    loadPreset,
    resetProject,
  };
}
