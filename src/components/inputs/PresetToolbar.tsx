'use client';

import * as React from 'react';
import { FolderOpen, RotateCcw } from 'lucide-react';
import { PROJECT_PRESETS } from '@/src/data/presets';
import type { DisplayUnit } from '@/src/types/cutlist';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';

export interface PresetToolbarProps {
  projectName: string;
  activePresetId: string;
  displayUnit: DisplayUnit;
  onProjectNameChange: (name: string) => void;
  onLoadPreset: (presetId: string) => void;
  onDisplayUnitChange: (unit: DisplayUnit) => void;
  onResetProject: () => void;
}

export function PresetToolbar({
  projectName,
  activePresetId,
  displayUnit,
  onProjectNameChange,
  onLoadPreset,
  onDisplayUnitChange,
  onResetProject,
}: PresetToolbarProps) {
  const activePreset = PROJECT_PRESETS.find((p) => p.id === activePresetId);

  return (
    <Card className="print:hidden" padding="sm">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <label
              htmlFor="project-name-input"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Nama Proyek
            </label>
            <input
              id="project-name-input"
              type="text"
              value={projectName}
              onChange={(e) => onProjectNameChange(e.target.value)}
              placeholder="Contoh: Rak Buku Dinding"
              className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="shrink-0">
            <span className="block text-xs font-medium text-slate-600 mb-1">
              Satuan
            </span>
            <div
              role="group"
              aria-label="Pilih satuan tampilan"
              className="inline-flex h-9 items-center rounded-md border border-slate-200 bg-slate-100 p-0.5"
            >
              <button
                type="button"
                onClick={() => onDisplayUnitChange('mm')}
                aria-pressed={displayUnit === 'mm'}
                className={`h-full rounded px-2.5 text-xs font-mono font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  displayUnit === 'mm'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                mm
              </button>
              <button
                type="button"
                onClick={() => onDisplayUnitChange('cm')}
                aria-pressed={displayUnit === 'cm'}
                className={`h-full rounded px-2.5 text-xs font-mono font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  displayUnit === 'cm'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                cm
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex-1 min-w-[200px]">
            <label
              htmlFor="preset-select"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-1"
            >
              <FolderOpen className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Muat Data Contoh</span>
            </label>
            <select
              id="preset-select"
              value={activePresetId}
              onChange={(e) => {
                if (e.target.value) onLoadPreset(e.target.value);
              }}
              className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            >
              <option value="" disabled>
                Pilih preset proyek...
              </option>
              {PROJECT_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={onResetProject}
            aria-label="Reset proyek ke setelan awal"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </Button>
        </div>

        {activePreset ? (
          <p className="text-xs text-slate-500">{activePreset.description}</p>
        ) : (
          <p className="text-xs text-slate-500">
            Proyek kustom · Tersimpan otomatis di browser
          </p>
        )}
      </div>
    </Card>
  );
}
