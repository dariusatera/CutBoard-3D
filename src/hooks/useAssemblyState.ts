'use client';

import * as React from 'react';
import type { Vec3 } from '@/src/types/cabinet';
import type {
  AssemblyCutResult,
  AssemblyPart3D,
  AssemblyPresetId,
  AssemblyState,
  AssemblyViewOptions,
} from '@/src/types/assembly';
import {
  DEFAULT_MATERIAL_ID,
  assemblyToCutParts,
  createDefaultPart,
  createDuplicatePart,
  createPresetAssembly,
  snapPosition,
  snapRotation,
  validateAssembly,
} from '@/src/lib/assembly';

const STORAGE_KEY = 'cutlist_assembly_v1';

const EMPTY_STATE: AssemblyState = {
  name: 'Rakitan Baru',
  parts: [],
};

const DEFAULT_VIEW: AssemblyViewOptions = {
  gizmoMode: 'translate',
  snapStep: 1,
  showGrid: true,
  showEdges: true,
  resetToken: 0,
};

function isVec3(value: unknown): value is Vec3 {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((v) => typeof v === 'number' && Number.isFinite(v))
  );
}

function isStoredPart(value: unknown): value is AssemblyPart3D {
  if (typeof value !== 'object' || value === null) return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.id === 'string' &&
    typeof p.label === 'string' &&
    typeof p.width === 'number' &&
    Number.isFinite(p.width) &&
    typeof p.height === 'number' &&
    Number.isFinite(p.height) &&
    typeof p.thickness === 'number' &&
    Number.isFinite(p.thickness) &&
    isVec3(p.position) &&
    isVec3(p.rotation) &&
    typeof p.materialId === 'string' &&
    typeof p.allowRotation === 'boolean' &&
    (p.color === undefined || typeof p.color === 'string')
  );
}

function parseStoredAssembly(raw: string): AssemblyState | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const record = parsed as Record<string, unknown>;
    if (typeof record.name !== 'string' || !Array.isArray(record.parts)) {
      return null;
    }
    if (!record.parts.every(isStoredPart)) return null;
    const parts = record.parts as AssemblyPart3D[];
    if (!validateAssembly(parts).valid) return null;
    return {
      name: record.name,
      parts: parts.map((p) => ({
        ...p,
        position: [p.position[0], p.position[1], p.position[2]],
        rotation: [p.rotation[0], p.rotation[1], p.rotation[2]],
      })),
    };
  } catch {
    return null;
  }
}

export interface UseAssemblyStateReturn {
  state: AssemblyState;
  view: AssemblyViewOptions;
  selectedId: string | null;
  selectedPart: AssemblyPart3D | null;
  isValid: boolean;
  errors: string[];
  cutResult: AssemblyCutResult;
  selectPart: (id: string | null) => void;
  addPart: () => void;
  updatePart: (id: string, patch: Partial<AssemblyPart3D>) => void;
  commitTransform: (
    id: string,
    transform: { position: Vec3; rotation: Vec3 }
  ) => void;
  duplicateSelected: () => void;
  deleteSelected: () => void;
  applyPreset: (presetId: AssemblyPresetId) => void;
  setView: (patch: Partial<AssemblyViewOptions>) => void;
  resetAssembly: () => void;
}

export function useAssemblyState(): UseAssemblyStateReturn {
  const [state, setState] = React.useState<AssemblyState>(EMPTY_STATE);
  const [view, setViewState] = React.useState<AssemblyViewOptions>(DEFAULT_VIEW);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [hydrated, setHydrated] = React.useState(false);

  // Baca localStorage setelah mount agar tidak terjadi hydration mismatch.
  React.useEffect(() => {
    let loaded: AssemblyState | null = null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) loaded = parseStoredAssembly(raw);
    } catch {
      loaded = null;
    }
    if (loaded) {
      setState(loaded);
    }
    setHydrated(true);
  }, []);

  // Simpan otomatis setiap state berubah setelah hidrasi selesai.
  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Abaikan kegagalan penyimpanan (mis. kuota penuh / mode privat).
    }
  }, [state, hydrated]);

  const selectedPart = React.useMemo(
    () => state.parts.find((p) => p.id === selectedId) ?? null,
    [state.parts, selectedId]
  );

  const validation = React.useMemo(
    () => validateAssembly(state.parts),
    [state.parts]
  );

  const cutResult = React.useMemo(
    () => assemblyToCutParts(state.parts),
    [state.parts]
  );

  const selectPart = React.useCallback((id: string | null) => {
    setSelectedId(id);
  }, []);

  const addPart = React.useCallback(() => {
    setState((prev) => {
      const ids = new Set(prev.parts.map((p) => p.id));
      const nextNumber =
        prev.parts.reduce((max, p) => {
          const match = /^Papan Baru (\d+)$/.exec(p.label);
          return match ? Math.max(max, Number(match[1])) : max;
        }, 0) + 1;
      const materialId = DEFAULT_MATERIAL_ID;
      const newPart = createDefaultPart(ids, materialId, nextNumber);
      setSelectedId(newPart.id);
      return { ...prev, parts: [...prev.parts, newPart] };
    });
  }, []);

  const updatePart = React.useCallback(
    (id: string, patch: Partial<AssemblyPart3D>) => {
      setState((prev) => ({
        ...prev,
        parts: prev.parts.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      }));
    },
    []
  );

  const commitTransform = React.useCallback(
    (id: string, transform: { position: Vec3; rotation: Vec3 }) => {
      setState((prev) => {
        const snapStep = view.snapStep;
        return {
          ...prev,
          parts: prev.parts.map((p) =>
            p.id === id
              ? {
                  ...p,
                  position: snapPosition(transform.position, snapStep),
                  rotation: snapRotation(transform.rotation),
                }
              : p
          ),
        };
      });
    },
    [view.snapStep]
  );

  const duplicateSelected = React.useCallback(() => {
    setState((prev) => {
      if (!selectedId) return prev;
      const index = prev.parts.findIndex((p) => p.id === selectedId);
      if (index === -1) return prev;
      const original = prev.parts[index];
      const ids = new Set(prev.parts.map((p) => p.id));
      const copy = createDuplicatePart(original, ids, view.snapStep);
      const nextParts = [...prev.parts];
      nextParts.splice(index + 1, 0, copy);
      setSelectedId(copy.id);
      return { ...prev, parts: nextParts };
    });
  }, [selectedId, view.snapStep]);

  const deleteSelected = React.useCallback(() => {
    if (!selectedId) return;
    setState((prev) => ({
      ...prev,
      parts: prev.parts.filter((p) => p.id !== selectedId),
    }));
    setSelectedId(null);
  }, [selectedId]);

  const applyPreset = React.useCallback((presetId: AssemblyPresetId) => {
    setState((prev) => {
      const materialId =
        prev.parts.find((p) => p.id === selectedId)?.materialId ??
        DEFAULT_MATERIAL_ID;
      return createPresetAssembly(presetId, { materialId });
    });
    setSelectedId(null);
    setViewState((prev) => ({ ...prev, resetToken: prev.resetToken + 1 }));
  }, [selectedId]);

  const setView = React.useCallback((patch: Partial<AssemblyViewOptions>) => {
    setViewState((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetAssembly = React.useCallback(() => {
    setState({ name: 'Rakitan Baru', parts: [] });
    setSelectedId(null);
    setViewState((prev) => ({ ...prev, resetToken: prev.resetToken + 1 }));
  }, []);

  return {
    state,
    view,
    selectedId,
    selectedPart,
    isValid: validation.valid,
    errors: validation.errors,
    cutResult,
    selectPart,
    addPart,
    updatePart,
    commitTransform,
    duplicateSelected,
    deleteSelected,
    applyPreset,
    setView,
    resetAssembly,
  };
}
