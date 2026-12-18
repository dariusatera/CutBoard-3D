'use client';

import * as React from 'react';
import {
  Grid3x3,
  Move3d,
  Plus,
  Rotate3d,
  RotateCcw,
  Square,
} from 'lucide-react';
import type {
  AssemblyPart3D,
  AssemblyViewOptions,
  SnapStep,
} from '@/src/types/assembly';
import { SNAP_STEPS } from '@/src/lib/assembly';
import { CABINET_MATERIALS } from '@/src/data/cabinetMaterials';
import { Button } from '@/src/components/ui/Button';
import { cn } from '@/lib/utils';

export interface AssemblyToolbarProps {
  view: AssemblyViewOptions;
  selectedPart: AssemblyPart3D | null;
  onSetView: (patch: Partial<AssemblyViewOptions>) => void;
  onAddPart: () => void;
  onApplyMaterial: (materialId: string, all: boolean) => void;
  onResetCamera: () => void;
}

export function AssemblyToolbar({
  view,
  selectedPart,
  onSetView,
  onAddPart,
  onApplyMaterial,
  onResetCamera,
}: AssemblyToolbarProps) {
  const [chosenMaterial, setChosenMaterial] = React.useState<string>(
    CABINET_MATERIALS[0].id
  );

  React.useEffect(() => {
    if (selectedPart) {
      setChosenMaterial(selectedPart.materialId);
    }
  }, [selectedPart]);

  return (
    <div className="flex flex-col gap-3 px-4 py-3 border-b border-slate-200">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" size="sm" onClick={onAddPart}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tambah Papan</span>
        </Button>

        <div className="inline-flex rounded-md border border-slate-300 overflow-hidden">
          <button
            type="button"
            aria-pressed={view.gizmoMode === 'translate'}
            onClick={() => onSetView({ gizmoMode: 'translate' })}
            className={cn(
              'inline-flex items-center gap-1.5 h-9 px-2.5 text-xs font-medium cursor-pointer transition-colors',
              view.gizmoMode === 'translate'
                ? 'bg-blue-700 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-50'
            )}
            title="Mode geser (G)"
          >
            <Move3d className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Geser</span>
          </button>
          <button
            type="button"
            aria-pressed={view.gizmoMode === 'rotate'}
            onClick={() => onSetView({ gizmoMode: 'rotate' })}
            className={cn(
              'inline-flex items-center gap-1.5 h-9 px-2.5 text-xs font-medium cursor-pointer transition-colors border-l border-slate-300',
              view.gizmoMode === 'rotate'
                ? 'bg-blue-700 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-50'
            )}
            title="Mode putar (R) - snap 90°"
          >
            <Rotate3d className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Putar</span>
          </button>
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
          <span className="font-medium">Snap</span>
          {SNAP_STEPS.map((step: SnapStep) => (
            <button
              key={step}
              type="button"
              aria-pressed={view.snapStep === step}
              onClick={() => onSetView({ snapStep: step })}
              className={cn(
                'h-8 rounded-md border px-2 text-xs font-medium cursor-pointer transition-colors',
                view.snapStep === step
                  ? 'border-blue-600 bg-blue-50 text-blue-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              )}
            >
              {step} mm
            </button>
          ))}
        </div>

        <Button
          size="sm"
          variant={view.showGrid ? 'secondary' : 'ghost'}
          aria-pressed={view.showGrid}
          onClick={() => onSetView({ showGrid: !view.showGrid })}
        >
          <Grid3x3 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Grid</span>
        </Button>

        <Button
          size="sm"
          variant={view.showEdges ? 'secondary' : 'ghost'}
          aria-pressed={view.showEdges}
          onClick={() => onSetView({ showEdges: !view.showEdges })}
        >
          <Square className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Garis Tepi</span>
        </Button>

        <Button size="sm" variant="ghost" onClick={onResetCamera}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset Kamera</span>
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-600">Material:</span>
        {CABINET_MATERIALS.map((mat) => {
          const active = chosenMaterial === mat.id;
          return (
            <button
              key={mat.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setChosenMaterial(mat.id);
                if (selectedPart) {
                  onApplyMaterial(mat.id, false);
                }
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                active
                  ? 'border-blue-600 bg-blue-50 text-blue-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              )}
              title={
                selectedPart
                  ? 'Terapkan ke papan terpilih'
                  : 'Pilih lalu klik Terapkan ke Semua'
              }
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
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onApplyMaterial(chosenMaterial, true)}
        >
          Terapkan ke Semua
        </Button>
      </div>
    </div>
  );
}
