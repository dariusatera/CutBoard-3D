'use client';

import * as React from 'react';
import {
  Copy,
  Lock,
  Minus,
  Plus,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { fromDisplayValue, toDisplayValue } from '@/src/lib/formatters';
import type { CutPart, DisplayUnit } from '@/src/types/cutlist';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';

interface InlinePartDimensionInputProps {
  valueMm: number;
  displayUnit: DisplayUnit;
  ariaLabel: string;
  onChangeMm: (mm: number) => void;
}

function InlinePartDimensionInput({
  valueMm,
  displayUnit,
  ariaLabel,
  onChangeMm,
}: InlinePartDimensionInputProps) {
  const [isFocused, setIsFocused] = React.useState(false);
  const [draft, setDraft] = React.useState('');

  const formatted = Number.isFinite(valueMm)
    ? String(toDisplayValue(valueMm, displayUnit))
    : '';

  return (
    <input
      type="number"
      step="any"
      min={0}
      aria-label={ariaLabel}
      value={isFocused ? draft : formatted}
      onFocus={() => {
        setDraft(formatted);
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
      onBlur={() => setIsFocused(false)}
      className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
    />
  );
}

export interface CutPartListProps {
  parts: CutPart[];
  displayUnit: DisplayUnit;
  hoveredPartId?: string | null;
  onHoverPart?: (partId: string | null) => void;
  onAddPart: (input?: Partial<Omit<CutPart, 'id'>>) => void;
  onUpdatePart: (partId: string, patch: Partial<CutPart>) => void;
  onRemovePart: (partId: string) => void;
  onDuplicatePart: (partId: string) => void;
  onClearAllParts: () => void;
}

export function CutPartList({
  parts,
  displayUnit,
  hoveredPartId = null,
  onHoverPart,
  onAddPart,
  onUpdatePart,
  onRemovePart,
  onDuplicatePart,
  onClearAllParts,
}: CutPartListProps) {
  const [newLabel, setNewLabel] = React.useState('');
  const [newWidth, setNewWidth] = React.useState(() =>
    String(toDisplayValue(400, displayUnit))
  );
  const [newHeight, setNewHeight] = React.useState(() =>
    String(toDisplayValue(600, displayUnit))
  );
  const [newQuantity, setNewQuantity] = React.useState('1');
  const [newAllowRotation, setNewAllowRotation] = React.useState(true);
  const [formError, setFormError] = React.useState<string | null>(null);

  const prevUnitRef = React.useRef<DisplayUnit>(displayUnit);
  React.useEffect(() => {
    if (prevUnitRef.current !== displayUnit) {
      const wParsed = Number(newWidth);
      const hParsed = Number(newHeight);
      if (Number.isFinite(wParsed) && wParsed > 0) {
        const wMm = fromDisplayValue(wParsed, prevUnitRef.current);
        setNewWidth(String(toDisplayValue(wMm, displayUnit)));
      }
      if (Number.isFinite(hParsed) && hParsed > 0) {
        const hMm = fromDisplayValue(hParsed, prevUnitRef.current);
        setNewHeight(String(toDisplayValue(hMm, displayUnit)));
      }
      prevUnitRef.current = displayUnit;
    }
  }, [displayUnit, newWidth, newHeight]);

  const totalUnits = parts.reduce(
    (sum, part) => sum + (Number.isFinite(part.quantity) ? part.quantity : 0),
    0
  );

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const wNum = Number(newWidth);
    const hNum = Number(newHeight);
    const qNum = Number(newQuantity);

    if (!Number.isFinite(wNum) || wNum <= 0 || !Number.isFinite(hNum) || hNum <= 0) {
      setFormError('Lebar dan panjang potongan harus lebih dari 0.');
      return;
    }
    if (!Number.isInteger(qNum) || qNum < 1) {
      setFormError('Jumlah unit (Qty) harus bilangan bulat minimal 1.');
      return;
    }

    setFormError(null);
    onAddPart({
      label: newLabel.trim() || `Komponen ${parts.length + 1}`,
      width: fromDisplayValue(wNum, displayUnit),
      height: fromDisplayValue(hNum, displayUnit),
      quantity: qNum,
      allowRotation: newAllowRotation,
    });
    setNewLabel('');
  };

  return (
    <Card id="daftar-potongan" padding="sm">
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Daftar Potongan (Cutlist)
            </h2>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              {parts.length} jenis · {totalUnits} unit total
            </p>
          </div>
          {parts.length > 0 ? (
            <button
              type="button"
              onClick={onClearAllParts}
              className="text-xs font-medium text-slate-500 hover:text-red-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Kosongkan
            </button>
          ) : null}
        </div>

        {/* Inline Add Part Form */}
        <form
          onSubmit={handleAddSubmit}
          className="flex flex-col gap-2.5 rounded-md border border-slate-200 bg-slate-50/70 p-3"
        >
          <div className="flex flex-col gap-2">
            <div>
              <label
                htmlFor="new-part-label"
                className="block text-[11px] font-medium text-slate-600 mb-1"
              >
                Nama Komponen
              </label>
              <input
                id="new-part-label"
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="Mis. Pintu Kabinet"
                className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label
                  htmlFor="new-part-width"
                  className="block text-[11px] font-medium text-slate-600 mb-1"
                >
                  Lebar ({displayUnit})
                </label>
                <input
                  id="new-part-width"
                  type="number"
                  step="any"
                  min={0}
                  value={newWidth}
                  onChange={(e) => setNewWidth(e.target.value)}
                  className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="new-part-height"
                  className="block text-[11px] font-medium text-slate-600 mb-1"
                >
                  Panjang ({displayUnit})
                </label>
                <input
                  id="new-part-height"
                  type="number"
                  step="any"
                  min={0}
                  value={newHeight}
                  onChange={(e) => setNewHeight(e.target.value)}
                  className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="new-part-qty"
                  className="block text-[11px] font-medium text-slate-600 mb-1"
                >
                  Qty
                </label>
                <input
                  id="new-part-qty"
                  type="number"
                  min={1}
                  step={1}
                  value={newQuantity}
                  onChange={(e) => setNewQuantity(e.target.value)}
                  className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs font-mono tabular-nums text-center text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={newAllowRotation}
                onChange={(e) => setNewAllowRotation(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Izinkan rotasi 90°</span>
            </label>

            <Button type="submit" variant="primary" size="sm">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah Potongan</span>
            </Button>
          </div>

          {formError ? (
            <p role="alert" className="text-xs text-red-600">
              {formError}
            </p>
          ) : null}
        </form>

        {/* Parts List */}
        {parts.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 py-8 px-4 text-center">
            <p className="text-sm font-medium text-slate-700">
              Belum ada potongan dalam daftar
            </p>
            <p className="text-xs text-slate-500 max-w-xs">
              Tambahkan dimensi potongan di form atas atau muat preset contoh untuk langsung menghitung pola potong.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                onAddPart({
                  label: 'Panel Contoh',
                  width: 400,
                  height: 600,
                  quantity: 2,
                  allowRotation: true,
                })
              }
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah Potongan Pertama</span>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-slate-200 border border-slate-200 rounded-md overflow-hidden">
            {parts.map((part) => {
              const partName = part.label || 'Komponen';
              const isHighlighted =
                hoveredPartId !== null && hoveredPartId === part.id;
              return (
                <div
                  key={part.id}
                  data-testid={`input-part-${part.id}`}
                  data-highlighted={isHighlighted ? 'true' : 'false'}
                  onMouseEnter={() => onHoverPart?.(part.id)}
                  onMouseLeave={() => onHoverPart?.(null)}
                  className={`flex flex-col gap-2 p-2.5 transition-colors ${
                    isHighlighted
                      ? 'bg-blue-50/80 ring-1 ring-inset ring-blue-300'
                      : 'bg-white hover:bg-slate-50/70'
                  }`}
                >
                  {/* Row 1: Color marker + Label + Actions */}
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-[2px] shrink-0 border border-black/10"
                      style={{ backgroundColor: part.color ?? '#2563EB' }}
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={part.label}
                      aria-label={`Nama komponen ${partName}`}
                      onChange={(e) =>
                        onUpdatePart(part.id, { label: e.target.value })
                      }
                      className="h-7 min-w-0 flex-1 rounded border border-transparent bg-transparent px-1.5 text-xs font-medium text-slate-900 hover:border-slate-300 focus:border-blue-600 focus:bg-white focus:outline-none"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onDuplicatePart(part.id)}
                        aria-label={`Duplikasi ${partName}`}
                        title="Duplikasi baris"
                        className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemovePart(part.id)}
                        aria-label={`Hapus ${partName}`}
                        title="Hapus potongan"
                        className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Row 2: Width x Height + Qty + Rotation toggle */}
                  <div className="flex items-center gap-1.5 pl-5">
                    <div className="flex-1 min-w-0">
                      <InlinePartDimensionInput
                        valueMm={part.width}
                        displayUnit={displayUnit}
                        ariaLabel={`Lebar ${partName} (${displayUnit})`}
                        onChangeMm={(width) =>
                          onUpdatePart(part.id, { width })
                        }
                      />
                    </div>
                    <span className="shrink-0 text-xs text-slate-400 select-none">
                      ×
                    </span>
                    <div className="flex-1 min-w-0">
                      <InlinePartDimensionInput
                        valueMm={part.height}
                        displayUnit={displayUnit}
                        ariaLabel={`Panjang ${partName} (${displayUnit})`}
                        onChangeMm={(height) =>
                          onUpdatePart(part.id, { height })
                        }
                      />
                    </div>

                    {/* Quantity Stepper */}
                    <div className="w-[88px] shrink-0 flex items-center h-8 rounded border border-slate-300 bg-white overflow-hidden">
                      <button
                        type="button"
                        aria-label={`Kurangi jumlah ${partName}`}
                        onClick={() =>
                          onUpdatePart(part.id, {
                            quantity: Math.max(1, part.quantity - 1),
                          })
                        }
                        className="h-full w-6 shrink-0 inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        aria-label={`Jumlah unit ${partName}`}
                        value={part.quantity}
                        onChange={(e) => {
                          const parsed = Number(e.target.value);
                          if (Number.isInteger(parsed) && parsed >= 1) {
                            onUpdatePart(part.id, { quantity: parsed });
                          }
                        }}
                        className="h-full flex-1 min-w-0 border-x border-slate-200 text-center text-xs font-mono tabular-nums text-slate-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label={`Tambah jumlah ${partName}`}
                        onClick={() =>
                          onUpdatePart(part.id, {
                            quantity: part.quantity + 1,
                          })
                        }
                        className="h-full w-6 shrink-0 inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>

                    {/* Rotation Lock Toggle */}
                    <div className="shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdatePart(part.id, {
                            allowRotation: !part.allowRotation,
                          })
                        }
                        aria-pressed={!part.allowRotation}
                        aria-label={
                          part.allowRotation
                            ? `Kunci arah serat untuk ${partName}`
                            : `Izinkan rotasi untuk ${partName}`
                        }
                        title={
                          part.allowRotation
                            ? 'Rotasi 90° diizinkan (klik untuk kunci serat)'
                            : 'Orientasi terkunci mengikuti serat (klik untuk izinkan rotasi)'
                        }
                        className={`inline-flex h-8 w-8 xl:w-[70px] items-center justify-center gap-1 rounded border px-1.5 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          part.allowRotation
                            ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                        }`}
                      >
                        {part.allowRotation ? (
                          <>
                            <RotateCw
                              className="h-3 w-3 text-slate-500"
                              aria-hidden="true"
                            />
                            <span className="hidden xl:inline">Putar</span>
                          </>
                        ) : (
                          <>
                            <Lock
                              className="h-3 w-3 text-amber-700"
                              aria-hidden="true"
                            />
                            <span className="hidden xl:inline">Kunci</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Card>
  );
}
