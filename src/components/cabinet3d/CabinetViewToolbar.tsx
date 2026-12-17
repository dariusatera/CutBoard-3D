'use client';

import * as React from 'react';
import { DoorOpen, DoorClosed, Layers, RotateCcw } from 'lucide-react';
import type { CabinetViewOptions } from '@/src/types/cabinet';
import { CABINET_MATERIALS } from '@/src/data/cabinetMaterials';
import { Button } from '@/src/components/ui/Button';
import { cn } from '@/lib/utils';

export interface CabinetViewToolbarProps {
  view: CabinetViewOptions;
  explodeAmount: number;
  hasDoors: boolean;
  onUpdateView: (patch: Partial<CabinetViewOptions>) => void;
  onExplodeAmountChange: (value: number) => void;
  onResetCamera: () => void;
}

export function CabinetViewToolbar({
  view,
  explodeAmount,
  hasDoors,
  onUpdateView,
  onExplodeAmountChange,
  onResetCamera,
}: CabinetViewToolbarProps) {
  const explodedActive = explodeAmount > 0.05;

  return (
    <div className="flex flex-col gap-3 px-4 py-3 border-b border-slate-200">
      <div className="flex flex-wrap items-center gap-2">
        {hasDoors ? (
          <Button
            size="sm"
            variant={view.doorsOpen ? 'primary' : 'secondary'}
            aria-pressed={view.doorsOpen}
            aria-label={
              view.doorsOpen ? 'Tutup pintu kabinet' : 'Buka pintu kabinet'
            }
            onClick={() => onUpdateView({ doorsOpen: !view.doorsOpen })}
          >
            {view.doorsOpen ? (
              <DoorClosed className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <DoorOpen className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{view.doorsOpen ? 'Tutup Pintu' : 'Buka Pintu'}</span>
          </Button>
        ) : null}

        <Button
          size="sm"
          variant={explodedActive ? 'primary' : 'secondary'}
          aria-pressed={explodedActive}
          onClick={() => onExplodeAmountChange(explodedActive ? 0 : 1)}
        >
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Exploded View</span>
        </Button>

        <Button
          size="sm"
          variant={view.showBackPanel ? 'secondary' : 'ghost'}
          aria-pressed={view.showBackPanel}
          onClick={() => onUpdateView({ showBackPanel: !view.showBackPanel })}
        >
          {view.showBackPanel ? 'Sembunyikan Belakang' : 'Tampilkan Belakang'}
        </Button>

        <Button size="sm" variant="ghost" onClick={onResetCamera}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Kamera</span>
        </Button>
      </div>

      <label className="flex items-center gap-2 text-xs text-slate-600">
        <span className="whitespace-nowrap font-medium">Exploded</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={explodeAmount}
          aria-label="Tingkat exploded view"
          onChange={(e) => onExplodeAmountChange(Number(e.target.value))}
          className="flex-1 accent-blue-700"
        />
        <span className="w-9 text-right font-mono tabular-nums">
          {Math.round(explodeAmount * 100)}%
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-600">Material:</span>
        {CABINET_MATERIALS.map((mat) => {
          const active = view.materialId === mat.id;
          return (
            <button
              key={mat.id}
              type="button"
              aria-pressed={active}
              onClick={() => onUpdateView({ materialId: mat.id })}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                active
                  ? 'border-blue-600 bg-blue-50 text-blue-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              )}
            >
              <span
                className="h-3 w-3 rounded-full border border-slate-300"
                style={{ backgroundColor: mat.baseColor }}
                aria-hidden="true"
              />
              {mat.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
