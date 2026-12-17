'use client';

import * as React from 'react';
import type {
  CabinetConfig,
  CabinetValidationResult,
  DoorType,
  PlinthMode,
  TopBottomType,
} from '@/src/types/cabinet';
import type { DisplayUnit } from '@/src/types/cutlist';
import { fromDisplayValue, toDisplayValue } from '@/src/lib/formatters';
import { Input } from '@/src/components/ui/Input';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { cn } from '@/lib/utils';

export interface CabinetConfigFormProps {
  config: CabinetConfig;
  validation: CabinetValidationResult;
  displayUnit: DisplayUnit;
  onUpdate: (patch: Partial<CabinetConfig>) => void;
  onReset: () => void;
}

interface NumberFieldProps {
  label: string;
  valueMm: number;
  unit: DisplayUnit;
  onChange: (mm: number) => void;
  disabled?: boolean;
  placeholder?: string;
}

function NumberField({
  label,
  valueMm,
  unit,
  onChange,
  disabled,
  placeholder,
}: NumberFieldProps) {
  const [text, setText] = React.useState(() =>
    String(toDisplayValue(valueMm, unit))
  );

  React.useEffect(() => {
    setText(
      Number.isFinite(valueMm) ? String(toDisplayValue(valueMm, unit)) : ''
    );
  }, [valueMm, unit]);

  return (
    <Input
      label={label}
      type="number"
      inputMode="decimal"
      step="any"
      min={0}
      unitSuffix={unit}
      disabled={disabled}
      placeholder={placeholder}
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        const parsed = Number(raw.replace(',', '.'));
        if (raw.trim() !== '' && Number.isFinite(parsed)) {
          onChange(fromDisplayValue(parsed, unit));
        }
      }}
      onBlur={() => {
        const parsed = Number(text.replace(',', '.'));
        if (text.trim() === '' || !Number.isFinite(parsed)) {
          setText(
            Number.isFinite(valueMm) ? String(toDisplayValue(valueMm, unit)) : ''
          );
        }
      }}
      className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
    />
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex w-full rounded-md border border-slate-200 bg-slate-100 p-0.5"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'flex-1 h-8 px-2 rounded text-xs font-medium transition-colors cursor-pointer',
              active
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function CabinetConfigForm({
  config,
  validation,
  displayUnit,
  onUpdate,
  onReset,
}: CabinetConfigFormProps) {
  return (
    <Card padding="sm" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          Parameter Kabinet
        </h2>
        <Button size="sm" variant="ghost" onClick={onReset}>
          Reset
        </Button>
      </div>

      {!validation.valid ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          <p className="font-semibold mb-1">
            Perbaiki parameter berikut:
          </p>
          <ul className="list-disc pl-4 space-y-0.5">
            {validation.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Dimensi luar */}
      <div className="flex flex-col gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Dimensi Luar
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="Lebar (W)"
            valueMm={config.width}
            unit={displayUnit}
            onChange={(v) => onUpdate({ width: v })}
          />
          <NumberField
            label="Tinggi (H)"
            valueMm={config.height}
            unit={displayUnit}
            onChange={(v) => onUpdate({ height: v })}
          />
        </div>
        <NumberField
          label="Kedalaman (D)"
          valueMm={config.depth}
          unit={displayUnit}
          onChange={(v) => onUpdate({ depth: v })}
        />
      </div>

      {/* Papan */}
      <div className="flex flex-col gap-3 pt-1 border-t border-slate-100">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 pt-2">
          Tebal Papan
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="Tebal Triplek"
            valueMm={config.boardThickness}
            unit={displayUnit}
            onChange={(v) => onUpdate({ boardThickness: v })}
          />
          <NumberField
            label="Papan Belakang"
            valueMm={config.backPanelThickness}
            unit={displayUnit}
            onChange={(v) => onUpdate({ backPanelThickness: v })}
          />
        </div>
      </div>

      {/* Konstruksi & rak */}
      <div className="flex flex-col gap-3 pt-3 border-t border-slate-100">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-slate-700">
            Konstruksi Atas / Bawah
          </span>
          <Segmented<TopBottomType>
            ariaLabel="Tipe konstruksi atas dan bawah"
            value={config.topBottomType}
            onChange={(v) => onUpdate({ topBottomType: v })}
            options={[
              { value: 'inset', label: 'Inset' },
              { value: 'overlay', label: 'Overlay' },
            ]}
          />
        </div>
        <Input
          label="Jumlah Rak Dalam (0–5)"
          type="number"
          min={0}
          max={5}
          step={1}
          value={String(config.shelfCount)}
          onChange={(e) => {
            const parsed = Number(e.target.value);
            onUpdate({ shelfCount: parsed });
          }}
          className="[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
      </div>

      {/* Pintu */}
      <div className="flex flex-col gap-3 pt-3 border-t border-slate-100">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-slate-700">
            Tipe Pintu
          </span>
          <Segmented<DoorType>
            ariaLabel="Tipe pintu"
            value={config.doorType}
            onChange={(v) => onUpdate({ doorType: v })}
            options={[
              { value: 'none', label: 'Tanpa' },
              { value: 'single', label: '1 Pintu' },
              { value: 'double', label: '2 Pintu' },
            ]}
          />
        </div>
        <NumberField
          label="Celah Pintu"
          valueMm={config.doorGap}
          unit={displayUnit}
          disabled={config.doorType === 'none'}
          onChange={(v) => onUpdate({ doorGap: v })}
        />
      </div>

      {/* Plinth */}
      <div className="flex flex-col gap-3 pt-3 border-t border-slate-100">
        <label className="flex items-center justify-between gap-2 cursor-pointer">
          <span className="text-xs font-medium text-slate-700">
            Kaki / Plinth
          </span>
          <input
            type="checkbox"
            checked={config.hasPlinth}
            onChange={(e) => onUpdate({ hasPlinth: e.target.checked })}
            className="h-4 w-4 accent-blue-700"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <NumberField
            label="Tinggi Plinth"
            valueMm={config.plinthHeight}
            unit={displayUnit}
            disabled={!config.hasPlinth}
            onChange={(v) => onUpdate({ plinthHeight: v })}
          />
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-700">
              Posisi Plinth
            </span>
            <select
              aria-label="Posisi plinth"
              value={config.plinthMode}
              disabled={!config.hasPlinth}
              onChange={(e) =>
                onUpdate({ plinthMode: e.target.value as PlinthMode })
              }
              className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-500"
            >
              <option value="recessed">Masuk (recessed)</option>
              <option value="flush">Rata (flush)</option>
            </select>
          </div>
        </div>
        {config.hasPlinth && config.plinthMode === 'recessed' ? (
          <NumberField
            label="Kedalaman Reses Plinth"
            valueMm={config.plinthRecess}
            unit={displayUnit}
            onChange={(v) => onUpdate({ plinthRecess: v })}
          />
        ) : null}
      </div>
    </Card>
  );
}
