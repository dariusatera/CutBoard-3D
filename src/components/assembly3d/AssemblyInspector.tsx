'use client';

import * as React from 'react';
import { Copy, RotateCw, Trash2 } from 'lucide-react';
import type { Vec3 } from '@/src/types/cabinet';
import type { AssemblyPart3D } from '@/src/types/assembly';
import { CABINET_MATERIALS } from '@/src/data/cabinetMaterials';
import { rotateBy, validateAssemblyPartErrors } from '@/src/lib/assembly';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';

export interface AssemblyInspectorProps {
  part: AssemblyPart3D | null;
  onChange: (id: string, patch: Partial<AssemblyPart3D>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

function parseNumber(raw: string): number {
  return raw.trim() === '' ? Number.NaN : Number(raw);
}

function toInputValue(value: number): string {
  return Number.isFinite(value) ? String(value) : '';
}

function replaceVec3(
  current: Vec3,
  index: 0 | 1 | 2,
  value: number
): Vec3 {
  const next: Vec3 = [current[0], current[1], current[2]];
  next[index] = value;
  return next;
}

export function AssemblyInspector({
  part,
  onChange,
  onDuplicate,
  onDelete,
}: AssemblyInspectorProps) {
  const errors = part ? validateAssemblyPartErrors(part) : [];

  return (
    <Card padding="sm" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">
          Inspector Papan
        </h3>
        {part ? (
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              onClick={onDuplicate}
              title="Duplikat (D)"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Duplikat</span>
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={onDelete}
              title="Hapus (Delete)"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hapus</span>
            </Button>
          </div>
        ) : null}
      </div>

      {!part ? (
        <p className="text-sm text-slate-500">
          Pilih papan di kanvas atau daftar komponen untuk mengedit propertinya.
        </p>
      ) : (
        <>
          {errors.length > 0 ? (
            <ul className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 space-y-0.5">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          ) : null}

          <Input
            label="Label"
            value={part.label}
            onChange={(e) => onChange(part.id, { label: e.target.value })}
          />

          <div className="grid grid-cols-3 gap-2">
            <Input
              label="Panjang"
              type="number"
              step="any"
              unitSuffix="mm"
              value={toInputValue(part.width)}
              error={
                !Number.isFinite(part.width) || part.width <= 0
                  ? 'Tidak valid'
                  : undefined
              }
              onChange={(e) =>
                onChange(part.id, { width: parseNumber(e.target.value) })
              }
            />
            <Input
              label="Lebar"
              type="number"
              step="any"
              unitSuffix="mm"
              value={toInputValue(part.height)}
              error={
                !Number.isFinite(part.height) || part.height <= 0
                  ? 'Tidak valid'
                  : undefined
              }
              onChange={(e) =>
                onChange(part.id, { height: parseNumber(e.target.value) })
              }
            />
            <Input
              label="Tebal"
              type="number"
              step="any"
              unitSuffix="mm"
              value={toInputValue(part.thickness)}
              error={
                !Number.isFinite(part.thickness) || part.thickness <= 0
                  ? 'Tidak valid'
                  : undefined
              }
              onChange={(e) =>
                onChange(part.id, { thickness: parseNumber(e.target.value) })
              }
            />
          </div>

          <div>
            <div className="mb-1.5 text-xs font-medium text-slate-700">
              Posisi Pusat (X / Y / Z)
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['X', 'Y', 'Z'] as const).map((axis, index) => (
                <Input
                  key={axis}
                  aria-label={`Posisi ${axis}`}
                  type="number"
                  step="any"
                  unitSuffix={axis}
                  value={toInputValue(part.position[index])}
                  onChange={(e) =>
                    onChange(part.id, {
                      position: replaceVec3(
                        part.position,
                        index as 0 | 1 | 2,
                        parseNumber(e.target.value)
                      ),
                    })
                  }
                />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-xs font-medium text-slate-700">
              Rotasi Euler XYZ (°)
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['RX', 'RY', 'RZ'] as const).map((axis, index) => (
                <Input
                  key={axis}
                  aria-label={`Rotasi ${axis}`}
                  type="number"
                  step="any"
                  unitSuffix="°"
                  value={toInputValue(part.rotation[index])}
                  onChange={(e) =>
                    onChange(part.id, {
                      rotation: replaceVec3(
                        part.rotation,
                        index as 0 | 1 | 2,
                        parseNumber(e.target.value)
                      ),
                    })
                  }
                />
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(['X', 'Y', 'Z'] as const).map((axis, index) => (
                <Button
                  key={axis}
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onChange(part.id, {
                      rotation: rotateBy(
                        part.rotation,
                        index as 0 | 1 | 2,
                        90
                      ),
                    })
                  }
                >
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                  <span>Putar {axis} 90°</span>
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="assembly-material-select"
              className="text-xs font-medium text-slate-700"
            >
              Material Kayu
            </label>
            <select
              id="assembly-material-select"
              value={part.materialId}
              onChange={(e) =>
                onChange(part.id, { materialId: e.target.value })
              }
              className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            >
              {CABINET_MATERIALS.map((mat) => (
                <option key={mat.id} value={mat.id}>
                  {mat.label}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={part.allowRotation}
              onChange={(e) =>
                onChange(part.id, { allowRotation: e.target.checked })
              }
              className="mt-0.5 h-4 w-4 accent-blue-700"
            />
            <span>
              Izinkan putar 90° saat optimasi 2D (matikan untuk kunci arah
              serat)
            </span>
          </label>
        </>
      )}
    </Card>
  );
}
