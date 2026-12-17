'use client';

import type {
  CabinetComponent,
  CabinetConfig,
  CabinetValidationResult,
} from '@/src/types/cabinet';
import type { DisplayUnit } from '@/src/types/cutlist';
import { formatDimension } from '@/src/lib/formatters';
import { Card } from '@/src/components/ui/Card';
import { Badge } from '@/src/components/ui/Badge';

export interface CabinetPartsPreviewProps {
  components: CabinetComponent[];
  config: CabinetConfig;
  validation: CabinetValidationResult;
  displayUnit: DisplayUnit;
}

export function CabinetPartsPreview({
  components,
  config,
  validation,
  displayUnit,
}: CabinetPartsPreviewProps) {
  const totalUnits = components.reduce((sum, c) => sum + c.quantity, 0);

  return (
    <Card padding="none">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200">
        <h2 className="text-sm font-semibold text-slate-900">
          Daftar Komponen Kabinet
        </h2>
        <span className="text-xs font-mono tabular-nums text-slate-500">
          {components.length} jenis komponen · {totalUnits} total unit
        </span>
      </div>

      {!validation.valid ? (
        <div className="p-6 text-center text-sm text-slate-500">
          Pratinjau komponen tampil setelah parameter kabinet valid.
        </div>
      ) : components.length === 0 ? (
        <div className="p-6 text-center text-sm text-slate-500">
          Belum ada komponen.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2 px-3 font-semibold">Komponen</th>
                <th className="py-2 px-3 font-semibold text-right">
                  Ukuran ({displayUnit})
                </th>
                <th className="py-2 px-3 font-semibold text-right">Qty</th>
                <th className="py-2 px-3 font-semibold">Bahan</th>
                <th className="py-2 px-3 font-semibold">Rotasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {components.map((c) => (
                <tr key={c.key} className="hover:bg-slate-50">
                  <td className="py-2 px-3">
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-[2px] border border-slate-300 shrink-0"
                        style={{ backgroundColor: c.color }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-slate-900">
                        {c.label}
                      </span>
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {formatDimension(c.width, displayUnit)} ×{' '}
                    {formatDimension(c.height, displayUnit)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900">
                    {c.quantity}
                  </td>
                  <td className="py-2 px-3 whitespace-nowrap">
                    <Badge tone={c.boardKind === 'back' ? 'neutral' : 'success'}>
                      {formatDimension(
                        c.boardKind === 'back'
                          ? config.backPanelThickness
                          : config.boardThickness,
                        displayUnit
                      )}
                    </Badge>
                  </td>
                  <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                    {c.allowRotation ? 'Bebas' : 'Terkunci'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
