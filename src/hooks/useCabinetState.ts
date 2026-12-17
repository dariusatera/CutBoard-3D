'use client';

import * as React from 'react';
import type {
  CabinetBox,
  CabinetComponent,
  CabinetConfig,
  CabinetValidationResult,
  CabinetViewOptions,
} from '@/src/types/cabinet';
import type { CutPart } from '@/src/types/cutlist';
import {
  DEFAULT_CABINET_CONFIG,
  DEFAULT_CABINET_VIEW_OPTIONS,
  cabinetToBoxes,
  cabinetToComponents,
  componentsToCutParts,
  validateCabinetConfig,
} from '@/src/lib/cabinet';

export interface UseCabinetStateReturn {
  config: CabinetConfig;
  view: CabinetViewOptions;
  validation: CabinetValidationResult;
  components: CabinetComponent[];
  cutParts: CutPart[];
  boxes: CabinetBox[];
  updateConfig: (patch: Partial<CabinetConfig>) => void;
  resetConfig: () => void;
  updateView: (patch: Partial<CabinetViewOptions>) => void;
}

export function useCabinetState(): UseCabinetStateReturn {
  const [config, setConfig] = React.useState<CabinetConfig>(() => ({
    ...DEFAULT_CABINET_CONFIG,
  }));
  const [view, setView] = React.useState<CabinetViewOptions>(() => ({
    ...DEFAULT_CABINET_VIEW_OPTIONS,
  }));

  const updateConfig = React.useCallback((patch: Partial<CabinetConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetConfig = React.useCallback(() => {
    setConfig({ ...DEFAULT_CABINET_CONFIG });
  }, []);

  const updateView = React.useCallback((patch: Partial<CabinetViewOptions>) => {
    setView((prev) => ({ ...prev, ...patch }));
  }, []);

  const validation = React.useMemo(
    () => validateCabinetConfig(config),
    [config]
  );

  const components = React.useMemo<CabinetComponent[]>(() => {
    if (!validation.valid) return [];
    return cabinetToComponents(config);
  }, [config, validation.valid]);

  const cutParts = React.useMemo<CutPart[]>(() => {
    if (!validation.valid) return [];
    return componentsToCutParts(components);
  }, [components, validation.valid]);

  const boxes = React.useMemo<CabinetBox[]>(() => {
    if (!validation.valid) return [];
    return cabinetToBoxes(config);
  }, [config, validation.valid]);

  return {
    config,
    view,
    validation,
    components,
    cutParts,
    boxes,
    updateConfig,
    resetConfig,
    updateView,
  };
}
