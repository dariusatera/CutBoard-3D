'use client';

import { Plus } from 'lucide-react';
import type { AssemblyPart3D } from '@/src/types/assembly';
import { formatNumberCompact } from '@/src/lib/formatters';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { cn } from '@/lib/utils';

export interface AssemblyPartListProps {
  parts: readonly AssemblyPart3D[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddPart: () => void;
}

export function AssemblyPartList({
  parts,
  selectedId,
  onSelect,
  onAddPart,
}: AssemblyPartListProps) {
  const totalUnits = parts.length;

  return (
    <Card padding="sm" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Daftar Komponen
          </h3>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {parts.length} papan · {totalUnits} unit
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={onAddPart}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tambah</span>
        </Button>
      </div>

      {parts.length === 0 ? (
        <p className="text-xs text-slate-500">
          Belum ada papan. Klik &quot;Tambah Papan&quot; atau muat template.
        </p>
      ) : (
        <ul className="flex flex-col gap-1 max-h-72 overflow-y-auto pr-1">
          {parts.map((part) => {
            const active = part.id === selectedId;
            return (
              <li key={part.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(part.id)}
                  className={cn(
                    'w-full rounded-md border px-2.5 py-1.5 text-left transition-colors cursor-pointer',
                    active
                      ? 'border-blue-600 bg-blue-50'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  )}
                >
                  <div className="text-xs font-medium text-slate-900 truncate">
                    {part.label || '(Tanpa label)'}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500">
                    {formatNumberCompact(part.width)} ×{' '}
                    {formatNumberCompact(part.height)} ×{' '}
                    {formatNumberCompact(part.thickness)} mm
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
