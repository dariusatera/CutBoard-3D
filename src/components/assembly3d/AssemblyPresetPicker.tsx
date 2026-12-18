'use client';

import * as React from 'react';
import { LayoutTemplate } from 'lucide-react';
import type { AssemblyPresetId } from '@/src/types/assembly';
import { ASSEMBLY_PRESETS } from '@/src/lib/assembly';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { cn } from '@/lib/utils';

export interface AssemblyPresetPickerProps {
  hasParts: boolean;
  onApplyPreset: (presetId: AssemblyPresetId) => void;
}

export function AssemblyPresetPicker({
  hasParts,
  onApplyPreset,
}: AssemblyPresetPickerProps) {
  const [selected, setSelected] = React.useState<AssemblyPresetId>('empty');
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  const activePreset =
    ASSEMBLY_PRESETS.find((p) => p.id === selected) ?? ASSEMBLY_PRESETS[0];

  const handleLoadClick = () => {
    if (hasParts) {
      setConfirmOpen(true);
    } else {
      onApplyPreset(selected);
    }
  };

  const handleConfirm = () => {
    setConfirmOpen(false);
    onApplyPreset(selected);
  };

  return (
    <Card padding="sm" className="flex flex-col gap-3">
      <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
        <LayoutTemplate className="h-4 w-4 text-slate-500" aria-hidden="true" />
        <span>Template Awal</span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {ASSEMBLY_PRESETS.map((preset) => {
          const active = preset.id === selected;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              onClick={() => setSelected(preset.id)}
              className={cn(
                'rounded-md border px-2.5 py-1.5 text-xs font-medium text-left transition-colors cursor-pointer',
                active
                  ? 'border-blue-600 bg-blue-50 text-blue-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <p className="text-xs text-slate-500">{activePreset.description}</p>

      <Button variant="secondary" size="sm" onClick={handleLoadClick}>
        Muat Template
      </Button>

      {confirmOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-preset-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl">
            <h3
              id="confirm-preset-title"
              className="text-base font-semibold text-slate-900"
            >
              Ganti rakitan saat ini?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Rakitan saat ini berisi papan. Memuat template{' '}
              <span className="font-semibold text-slate-900">
                {activePreset.label}
              </span>{' '}
              akan mengganti seluruh papan di kanvas.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
                Batal
              </Button>
              <Button variant="primary" onClick={handleConfirm}>
                Ganti Rakitan
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
