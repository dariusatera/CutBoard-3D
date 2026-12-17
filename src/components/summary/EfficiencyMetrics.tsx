'use client';

import * as React from 'react';
import {
  formatAreaM2,
  formatCurrencyIDR,
  formatPercent,
} from '@/src/lib/formatters';
import type { OptimizationResult } from '@/src/types/cutlist';
import { Card } from '@/src/components/ui/Card';

export interface EfficiencyMetricsProps {
  result: OptimizationResult | null;
  isHydrated: boolean;
}

export function EfficiencyMetrics({
  result,
  isHydrated,
}: EfficiencyMetricsProps) {
  return (
    <Card padding="none">
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4 flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-500">
            Lembar Terpakai
          </span>
          <span
            data-testid="kpi-sheets-used"
            className="text-2xl font-display font-bold font-mono tabular-nums text-slate-900"
          >
            {result ? result.totalSheetsUsed : 0}
          </span>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {result?.estimatedTotalCost !== undefined
              ? formatCurrencyIDR(result.estimatedTotalCost)
              : 'Tanpa estimasi harga'}
          </span>
        </div>

        <div className="p-4 flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-500">
            Efisiensi Bahan
          </span>
          <span
            data-testid="kpi-efficiency"
            className="text-2xl font-display font-bold font-mono tabular-nums text-emerald-700"
          >
            {result ? formatPercent(result.overallEfficiencyPercent) : '0.0%'}
          </span>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {result
              ? `${formatAreaM2(result.totalUsedArea)} terpakai`
              : '0.00 m²'}
          </span>
        </div>

        <div className="p-4 flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-500">
            Total Sisa (Waste)
          </span>
          <span
            data-testid="kpi-waste"
            className="text-2xl font-display font-bold font-mono tabular-nums text-slate-900"
          >
            {result ? formatPercent(result.overallWastePercent) : '0.0%'}
          </span>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {result
              ? `${formatAreaM2(result.totalWasteArea)} sisa`
              : '0.00 m²'}
          </span>
        </div>

        <div className="p-4 flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-500">
            Potongan Terpasang
          </span>
          <span
            data-testid="kpi-parts-placed"
            className="text-2xl font-display font-bold font-mono tabular-nums text-slate-900"
          >
            {result
              ? `${result.totalPartsPlaced}/${result.totalPartsRequested}`
              : '0/0'}
          </span>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {isHydrated && result
              ? `${result.computationTimeMs.toFixed(2)} ms`
              : '—'}
          </span>
        </div>
      </div>
    </Card>
  );
}
