'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import { formatPercent } from '@/src/lib/formatters';
import type { SheetLayout } from '@/src/types/cutlist';
import { Button } from '@/src/components/ui/Button';

export interface SheetPaginatorProps {
  sheets: SheetLayout[];
  activeSheetIndex: number;
  viewAllSheets: boolean;
  onSelectSheet: (index: number) => void;
  onToggleViewAll: (viewAll: boolean) => void;
}

export function SheetPaginator({
  sheets,
  activeSheetIndex,
  viewAllSheets,
  onSelectSheet,
  onToggleViewAll,
}: SheetPaginatorProps) {
  if (sheets.length === 0) return null;

  const canPrev = !viewAllSheets && activeSheetIndex > 0;
  const canNext = !viewAllSheets && activeSheetIndex < sheets.length - 1;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/70 print:hidden">
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          variant="secondary"
          size="sm"
          disabled={!canPrev}
          onClick={() => onSelectSheet(Math.max(0, activeSheetIndex - 1))}
          aria-label="Lembar sebelumnya"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>

        <div
          role="tablist"
          aria-label="Pilih lembar papan"
          className="flex flex-wrap items-center gap-1"
        >
          {sheets.map((sheet) => {
            const isSelected =
              !viewAllSheets && sheet.sheetIndex === activeSheetIndex;
            return (
              <button
                key={sheet.sheetIndex}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  onToggleViewAll(false);
                  onSelectSheet(sheet.sheetIndex);
                }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'border-blue-700 bg-blue-700 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>Lembar #{sheet.sheetIndex + 1}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    isSelected ? 'text-blue-100' : 'text-slate-500'
                  }`}
                >
                  {formatPercent(sheet.efficiencyPercent)}
                </span>
              </button>
            );
          })}
        </div>

        <Button
          variant="secondary"
          size="sm"
          disabled={!canNext}
          onClick={() =>
            onSelectSheet(Math.min(sheets.length - 1, activeSheetIndex + 1))
          }
          aria-label="Lembar berikutnya"
        >
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>

      {sheets.length > 1 ? (
        <button
          type="button"
          onClick={() => onToggleViewAll(!viewAllSheets)}
          aria-pressed={viewAllSheets}
          className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            viewAllSheets
              ? 'border-slate-900 bg-slate-900 text-white'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{viewAllSheets ? 'Mode 1 Lembar' : 'Lihat Semua Lembar'}</span>
        </button>
      ) : null}
    </div>
  );
}
