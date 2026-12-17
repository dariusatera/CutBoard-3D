'use client';

import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import { formatDimension } from '@/src/lib/formatters';
import type { DisplayUnit, UnplacedPart } from '@/src/types/cutlist';

export interface UnplacedAlertProps {
  unplacedParts: UnplacedPart[];
  displayUnit: DisplayUnit;
  optimizationError?: string | null;
}

export function UnplacedAlert({
  unplacedParts,
  displayUnit,
  optimizationError,
}: UnplacedAlertProps) {
  if (!optimizationError && unplacedParts.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-3">
      {optimizationError ? (
        <div
          role="alert"
          data-testid="stock-error-alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <AlertTriangle
            className="h-4 w-4 text-red-600 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <p className="font-semibold">
              Kalkulasi dihentikan — konfigurasi bahan baku tidak valid
            </p>
            <p className="text-xs text-red-800 mt-1">{optimizationError}</p>
          </div>
        </div>
      ) : null}

      {unplacedParts.length > 0 ? (
        <div
          role="alert"
          data-testid="unplaced-alert"
          className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <AlertTriangle
            className="h-4 w-4 text-amber-700 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-amber-900">
              {unplacedParts.length} jenis potongan tidak dapat ditempatkan
            </p>
            <ul className="mt-2 flex flex-col gap-1 text-xs text-amber-900 font-mono tabular-nums">
              {unplacedParts.map((up) => (
                <li key={`${up.partId}-${up.reason}`}>
                  {up.label} ({formatDimension(up.width, displayUnit)} ×{' '}
                  {formatDimension(up.height, displayUnit)}, qty {up.quantity}) —{' '}
                  {up.reason === 'EXCEEDS_USABLE_SHEET_DIMENSIONS'
                    ? up.allowRotation
                      ? 'Melebihi area efektif papan'
                      : 'Melebihi area efektif papan (rotasi terkunci)'
                    : 'Dimensi atau jumlah tidak valid'}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}
