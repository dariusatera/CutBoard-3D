'use client';

import * as React from 'react';
import {
  formatAreaM2,
  formatDimension,
  formatPercent,
} from '@/src/lib/formatters';
import type {
  DisplayUnit,
  OptimizationResult,
  PlacedPart,
  SheetLayout,
} from '@/src/types/cutlist';
import { Card } from '@/src/components/ui/Card';
import { Badge } from '@/src/components/ui/Badge';

export interface CutTableSummaryProps {
  result: OptimizationResult;
  activeSheetIndex: number;
  viewAllSheets: boolean;
  displayUnit: DisplayUnit;
  minRemnantSizeMm: number;
  hoveredPartId: string | null;
  hoveredInstanceId: string | null;
  onHoverRow: (partId: string | null, instanceId: string | null) => void;
}

type TableTab = 'cuts' | 'remnants';

export function CutTableSummary({
  result,
  activeSheetIndex,
  viewAllSheets,
  displayUnit,
  minRemnantSizeMm,
  hoveredPartId,
  hoveredInstanceId,
  onHoverRow,
}: CutTableSummaryProps) {
  const [activeTab, setActiveTab] = React.useState<TableTab>('cuts');

  const sheetsToDisplay: SheetLayout[] = React.useMemo(() => {
    if (viewAllSheets) return result.sheets;
    const found = result.sheets[activeSheetIndex];
    return found ? [found] : result.sheets.slice(0, 1);
  }, [result.sheets, activeSheetIndex, viewAllSheets]);

  const totalDisplayedCuts = sheetsToDisplay.reduce(
    (sum, s) => sum + s.placedParts.length,
    0
  );
  const totalDisplayedRemnants = sheetsToDisplay.reduce(
    (sum, s) => sum + s.wasteRects.filter((w) => w.isUsableRemnant).length,
    0
  );

  if (result.sheets.length === 0) return null;

  const isRowHighlighted = (part: PlacedPart): boolean => {
    if (hoveredInstanceId !== null && part.instanceId === hoveredInstanceId) {
      return true;
    }
    if (hoveredPartId !== null && part.partId === hoveredPartId) {
      return true;
    }
    return false;
  };

  return (
    <Card padding="none">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200">
        <div
          role="tablist"
          aria-label="Rekap tabel potongan dan sisa"
          className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 p-0.5 print:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cuts'}
            onClick={() => setActiveTab('cuts')}
            className={`rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'cuts'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daftar Potongan ({totalDisplayedCuts})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'remnants'}
            onClick={() => setActiveTab('remnants')}
            className={`rounded px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'remnants'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sisa Layak Simpan ({totalDisplayedRemnants})
          </button>
        </div>

        <span className="text-xs text-slate-500">
          {viewAllSheets
            ? `Menampilkan seluruh ${result.sheets.length} lembar`
            : `Lembar #${(sheetsToDisplay[0]?.sheetIndex ?? 0) + 1} · Arahkan kursor untuk sorot di diagram`}
        </span>
      </div>

      {activeTab === 'cuts' ? (
        <div className="flex flex-col divide-y divide-slate-200">
          {sheetsToDisplay.map((sheet) => (
            <div key={sheet.sheetIndex} className="p-4 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-slate-900">
                  Lembar #{sheet.sheetIndex + 1}
                </h3>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {sheet.placedParts.length} potongan · Efisiensi{' '}
                  {formatPercent(sheet.efficiencyPercent)}
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="py-2 px-3 font-medium">Unit</th>
                      <th className="py-2 px-3 font-medium">Komponen</th>
                      <th className="py-2 px-3 font-medium text-right">
                        Koordinat (X, Y)
                      </th>
                      <th className="py-2 px-3 font-medium text-right">
                        Ukuran Potong
                      </th>
                      <th className="py-2 px-3 font-medium text-right">
                        Orientasi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {sheet.placedParts.map((part) => {
                      const highlighted = isRowHighlighted(part);
                      return (
                        <tr
                          key={part.instanceId}
                          data-testid={`cut-row-${part.instanceId}`}
                          data-highlighted={highlighted ? 'true' : 'false'}
                          onMouseEnter={() =>
                            onHoverRow(part.partId, part.instanceId)
                          }
                          onMouseLeave={() => onHoverRow(null, null)}
                          className={`transition-colors cursor-pointer ${
                            highlighted
                              ? 'bg-blue-50 text-slate-950'
                              : 'hover:bg-slate-50/80'
                          }`}
                        >
                          <td className="py-2 px-3 text-slate-500">
                            {part.instanceId}
                          </td>
                          <td className="py-2 px-3 font-sans font-medium text-slate-900">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 rounded-[2px] shrink-0"
                                style={{ backgroundColor: part.color }}
                                aria-hidden="true"
                              />
                              {part.label}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right text-slate-700">
                            ({formatDimension(part.x, displayUnit)},{' '}
                            {formatDimension(part.y, displayUnit)})
                          </td>
                          <td className="py-2 px-3 text-right text-slate-900">
                            {formatDimension(part.width, displayUnit)} ×{' '}
                            {formatDimension(part.height, displayUnit)}
                          </td>
                          <td className="py-2 px-3 text-right font-sans">
                            {part.rotated ? (
                              <span className="text-blue-700 font-medium">
                                Diputar 90°
                              </span>
                            ) : (
                              <span className="text-slate-500">Normal</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-slate-200">
          {sheetsToDisplay.map((sheet) => {
            const sortedWaste = [...sheet.wasteRects].sort(
              (a, b) => b.area - a.area
            );
            return (
              <div key={sheet.sheetIndex} className="p-4 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Sisa Lembar #{sheet.sheetIndex + 1}
                  </h3>
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    Batas simpan ≥ {formatDimension(minRemnantSizeMm, displayUnit)}
                  </span>
                </div>

                {sortedWaste.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    Tidak ada sisa potongan terukur pada lembar ini.
                  </p>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-md">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-2 px-3 font-medium">ID Sisa</th>
                          <th className="py-2 px-3 font-medium text-right">
                            Koordinat (X, Y)
                          </th>
                          <th className="py-2 px-3 font-medium text-right">
                            Dimensi Sisa
                          </th>
                          <th className="py-2 px-3 font-medium text-right">
                            Luas
                          </th>
                          <th className="py-2 px-3 font-medium text-right">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                        {sortedWaste.map((waste) => (
                          <tr key={waste.id} className="hover:bg-slate-50/80">
                            <td className="py-2 px-3 text-slate-500">
                              {waste.id}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-700">
                              ({formatDimension(waste.x, displayUnit)},{' '}
                              {formatDimension(waste.y, displayUnit)})
                            </td>
                            <td className="py-2 px-3 text-right text-slate-900">
                              {formatDimension(waste.width, displayUnit)} ×{' '}
                              {formatDimension(waste.height, displayUnit)}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-700">
                              {formatAreaM2(waste.area)}
                            </td>
                            <td className="py-2 px-3 text-right font-sans">
                              <Badge
                                tone={
                                  waste.isUsableRemnant ? 'success' : 'neutral'
                                }
                              >
                                {waste.isUsableRemnant
                                  ? 'Layak Simpan'
                                  : 'Sisa Kecil'}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
