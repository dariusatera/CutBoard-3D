'use client';

import * as React from 'react';
import { AlertCircle, SlidersHorizontal } from 'lucide-react';
import {
  formatDimension,
  fromDisplayValue,
  toDisplayValue,
} from '@/src/lib/formatters';
import type { StockValidationResult } from '@/src/lib/optimizer';
import type {
  DisplayUnit,
  OptimizationOptions,
  StockSheet,
} from '@/src/types/cutlist';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';

interface UnitNumberFieldProps {
  id: string;
  label: string;
  valueMm: number;
  displayUnit: DisplayUnit;
  step?: string;
  min?: number;
  onChangeMm: (mm: number) => void;
  ariaLabel?: string;
}

function UnitNumberField({
  id,
  label,
  valueMm,
  displayUnit,
  step = 'any',
  min = 0,
  onChangeMm,
  ariaLabel,
}: UnitNumberFieldProps) {
  const [isFocused, setIsFocused] = React.useState(false);
  const [draft, setDraft] = React.useState('');

  const formattedValue = Number.isFinite(valueMm)
    ? String(toDisplayValue(valueMm, displayUnit))
    : '';

  return (
    <Input
      id={id}
      label={label}
      type="number"
      step={step}
      min={min}
      unitSuffix={displayUnit}
      aria-label={ariaLabel}
      value={isFocused ? draft : formattedValue}
      onFocus={() => {
        setDraft(formattedValue);
        setIsFocused(true);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === '') return;
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          onChangeMm(fromDisplayValue(parsed, displayUnit));
        }
      }}
      onBlur={() => {
        setIsFocused(false);
      }}
    />
  );
}

export interface StockSheetFormProps {
  stock: StockSheet;
  options: OptimizationOptions;
  displayUnit: DisplayUnit;
  validation: StockValidationResult;
  onUpdateStock: (patch: Partial<StockSheet>) => void;
  onUpdateOptions: (patch: Partial<OptimizationOptions>) => void;
}

export function StockSheetForm({
  stock,
  options,
  displayUnit,
  validation,
  onUpdateStock,
  onUpdateOptions,
}: StockSheetFormProps) {
  const [showAdvanced, setShowAdvanced] = React.useState(false);

  return (
    <Card id="bahan-baku" padding="sm">
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Bahan Baku Lembaran
            </h2>
            <p className="text-xs text-slate-500">
              Ukuran papan utuh, kerf gergaji, dan trim tepi
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            aria-expanded={showAdvanced}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Heuristik</span>
          </button>
        </div>

        <Input
          id="stock-name"
          label="Nama Material"
          type="text"
          value={stock.name}
          onChange={(e) => onUpdateStock({ name: e.target.value })}
          placeholder="Mis. Plywood 18mm"
        />

        <div className="grid grid-cols-2 gap-3">
          <UnitNumberField
            id="stock-width"
            label="Lebar Papan (X)"
            valueMm={stock.width}
            displayUnit={displayUnit}
            min={1}
            onChangeMm={(width) => onUpdateStock({ width })}
          />
          <UnitNumberField
            id="stock-height"
            label="Panjang Papan (Y)"
            valueMm={stock.height}
            displayUnit={displayUnit}
            min={1}
            onChangeMm={(height) => onUpdateStock({ height })}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <UnitNumberField
            id="stock-kerf"
            label="Tebal Mata Gergaji (Kerf)"
            valueMm={stock.kerf}
            displayUnit={displayUnit}
            min={0}
            onChangeMm={(kerf) => onUpdateStock({ kerf })}
          />
          <UnitNumberField
            id="stock-edge-trim"
            label="Trim Tepi (4 Sisi)"
            valueMm={stock.edgeTrim}
            displayUnit={displayUnit}
            min={0}
            onChangeMm={(edgeTrim) => onUpdateStock({ edgeTrim })}
          />
        </div>

        <Input
          id="stock-price"
          label="Harga per Lembar (Opsional)"
          type="number"
          min={0}
          step="1000"
          unitSuffix="Rp"
          value={
            stock.pricePerSheet !== undefined ? String(stock.pricePerSheet) : ''
          }
          onChange={(e) => {
            const val = e.target.value.trim();
            if (val === '') {
              onUpdateStock({ pricePerSheet: undefined });
              return;
            }
            const parsed = Number(val);
            if (Number.isFinite(parsed) && parsed >= 0) {
              onUpdateStock({ pricePerSheet: parsed });
            }
          }}
          placeholder="0"
        />

        {showAdvanced ? (
          <div className="flex flex-col gap-3 pt-3 border-t border-slate-100">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="opt-heuristic"
                className="text-xs font-medium text-slate-700"
              >
                Strategi Pemilihan Ruang Kosong
              </label>
              <select
                id="opt-heuristic"
                value={options.heuristic}
                onChange={(e) =>
                  onUpdateOptions({
                    heuristic: e.target
                      .value as OptimizationOptions['heuristic'],
                  })
                }
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="BEST_SHORT_SIDE_FIT">
                  Best Short Side Fit (Rekomendasi)
                </option>
                <option value="BEST_AREA_FIT">Best Area Fit</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="opt-split-rule"
                className="text-xs font-medium text-slate-700"
              >
                Aturan Belah Guillotine
              </label>
              <select
                id="opt-split-rule"
                value={options.splitRule}
                onChange={(e) =>
                  onUpdateOptions({
                    splitRule: e.target
                      .value as OptimizationOptions['splitRule'],
                  })
                }
                className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="MAXIMIZE_SINGLE_REMNANT">
                  Maximize Single Remnant (Sisa Terbesar Utuh)
                </option>
                <option value="SHORTER_LEFTOVER_AXIS">
                  Shorter Leftover Axis (Sisa Besar Utuh)
                </option>
                <option value="LONGER_LEFTOVER_AXIS">
                  Longer Leftover Axis
                </option>
              </select>
            </div>

            <UnitNumberField
              id="opt-min-remnant"
              label="Batas Minimal Sisa Layak Simpan"
              valueMm={options.minRemnantSizeMm}
              displayUnit={displayUnit}
              min={0}
              onChangeMm={(minRemnantSizeMm) =>
                onUpdateOptions({ minRemnantSizeMm })
              }
            />
          </div>
        ) : null}

        {validation.valid ? (
          <div className="flex items-center justify-between pt-2.5 border-t border-slate-100 text-xs text-slate-600">
            <span>Area potong efektif</span>
            <span className="font-mono tabular-nums font-medium text-slate-900">
              {formatDimension(validation.usableWidth, displayUnit)} ×{' '}
              {formatDimension(validation.usableHeight, displayUnit)}
            </span>
          </div>
        ) : (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-2.5 text-xs text-red-800"
          >
            <AlertCircle
              className="h-4 w-4 text-red-600 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-0.5">
              {validation.errors.map((err, idx) => (
                <p key={idx}>{err}</p>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
