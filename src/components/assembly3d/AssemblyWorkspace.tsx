'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { Send } from 'lucide-react';
import type { AssemblyPresetId } from '@/src/types/assembly';
import type { CutPart, DisplayUnit } from '@/src/types/cutlist';
import { useAssemblyState } from '@/src/hooks/useAssemblyState';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { AssemblyPresetPicker } from './AssemblyPresetPicker';
import { AssemblyToolbar } from './AssemblyToolbar';
import { AssemblyInspector } from './AssemblyInspector';
import { AssemblyPartList } from './AssemblyPartList';

const AssemblyCanvas3D = dynamic(
  () =>
    import('./AssemblyCanvas3D').then((mod) => mod.AssemblyCanvas3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center text-sm text-slate-500">
        Memuat kanvas 3D…
      </div>
    ),
  }
);

export interface AssemblyWorkspaceProps {
  displayUnit: DisplayUnit;
  hasExistingParts: boolean;
  onSendParts: (parts: CutPart[]) => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    target.isContentEditable
  );
}

export function AssemblyWorkspace({
  displayUnit,
  hasExistingParts,
  onSendParts,
}: AssemblyWorkspaceProps) {
  const {
    state,
    view,
    selectedId,
    selectedPart,
    errors,
    cutResult,
    selectPart,
    addPart,
    updatePart,
    commitTransform,
    duplicateSelected,
    deleteSelected,
    applyPreset,
    setView,
  } = useAssemblyState();

  const [confirmSendOpen, setConfirmSendOpen] = React.useState(false);

  const totalUnits = cutResult.parts.reduce(
    (sum, part) => sum + part.quantity,
    0
  );

  const handleApplyPreset = React.useCallback(
    (presetId: AssemblyPresetId) => {
      applyPreset(presetId);
    },
    [applyPreset]
  );

  const handleApplyMaterial = React.useCallback(
    (materialId: string, all: boolean) => {
      if (all) {
        state.parts.forEach((p) => {
          if (p.materialId !== materialId) {
            updatePart(p.id, { materialId });
          }
        });
      } else if (selectedId) {
        updatePart(selectedId, { materialId });
      }
    },
    [selectedId, state.parts, updatePart]
  );

  // Shortcut keyboard: hanya saat fokus tidak di input dan tidak ada modal.
  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;
      if (
        typeof document !== 'undefined' &&
        document.querySelector('[role="dialog"][aria-modal="true"]')
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'delete' || key === 'backspace') {
        if (selectedId) {
          event.preventDefault();
          deleteSelected();
        }
      } else if (key === 'g') {
        setView({ gizmoMode: 'translate' });
      } else if (key === 'r') {
        setView({ gizmoMode: 'rotate' });
      } else if (key === 'd') {
        if (selectedId) {
          event.preventDefault();
          duplicateSelected();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteSelected, duplicateSelected, selectedId, setView]);

  const handleSendClick = () => {
    if (cutResult.parts.length === 0) return;
    if (hasExistingParts) {
      setConfirmSendOpen(true);
    } else {
      onSendParts(cutResult.parts);
    }
  };

  const handleConfirmReplace = () => {
    setConfirmSendOpen(false);
    onSendParts(cutResult.parts);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[420px_minmax(0,1fr)] gap-5 items-start">
      {/* Kolom kiri: template, inspector, daftar komponen */}
      <aside className="flex flex-col gap-4 lg:max-h-[calc(100vh-9rem)] lg:overflow-y-auto lg:pr-1">
        <AssemblyPresetPicker
          hasParts={state.parts.length > 0}
          onApplyPreset={handleApplyPreset}
        />
        <AssemblyInspector
          part={selectedPart}
          onChange={updatePart}
          onDuplicate={duplicateSelected}
          onDelete={deleteSelected}
        />
        <AssemblyPartList
          parts={state.parts}
          selectedId={selectedId}
          onSelect={selectPart}
          onAddPart={addPart}
        />
      </aside>

      {/* Kolom kanan: toolbar + kanvas 3D + ringkasan + kirim */}
      <div className="flex flex-col gap-4 min-w-0">
        <Card padding="none" className="overflow-hidden">
          <AssemblyToolbar
            view={view}
            selectedPart={selectedPart}
            onSetView={setView}
            onAddPart={addPart}
            onApplyMaterial={handleApplyMaterial}
            onResetCamera={() =>
              setView({ resetToken: view.resetToken + 1 })
            }
          />

          <div className="relative w-full h-[480px] lg:h-[calc(100vh-20rem)] min-h-[360px] bg-slate-100">
            <AssemblyCanvas3D
              parts={state.parts}
              selectedId={selectedId}
              view={view}
              boundingBox={cutResult.boundingBox}
              displayUnit={displayUnit}
              onSelectPart={selectPart}
              onCommitTransform={commitTransform}
            />
          </div>

          <div className="flex flex-col gap-2 px-4 py-3 border-t border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                <span className="font-mono tabular-nums text-slate-700">
                  {cutResult.parts.length} jenis komponen · {totalUnits} unit
                </span>
                <span className="mx-1.5" aria-hidden="true">
                  ·
                </span>
                <span>
                  {state.parts.length} papan di kanvas. Seret untuk memutar,
                  gulir untuk zoom, klik papan untuk memilih.
                </span>
              </div>
              <Button
                variant="primary"
                onClick={handleSendClick}
                disabled={cutResult.parts.length === 0}
                title={
                  cutResult.parts.length === 0
                    ? 'Belum ada papan valid untuk dikirim'
                    : undefined
                }
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Kirim ke Kalkulator Potong →</span>
              </Button>
            </div>

            {cutResult.parts.length === 0 && state.parts.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada papan valid untuk dikirim.
              </p>
            ) : null}

            {cutResult.warnings.length > 0 ? (
              <ul className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 space-y-0.5">
                {cutResult.warnings.map((warning, index) => (
                  <li key={`${index}-${warning}`}>{warning}</li>
                ))}
              </ul>
            ) : null}

            {errors.length > 0 && cutResult.warnings.length === 0 ? (
              <ul className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 space-y-0.5">
                {errors.map((err, index) => (
                  <li key={`${index}-${err}`}>{err}</li>
                ))}
              </ul>
            ) : null}
          </div>
        </Card>
      </div>

      {confirmSendOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-send-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl">
            <h3
              id="confirm-send-title"
              className="text-base font-semibold text-slate-900"
            >
              Ganti daftar potongan yang ada?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Kalkulator potong sudah berisi daftar potongan. Mengirim rakitan
              ini akan mengganti seluruh daftar tersebut dengan{' '}
              <span className="font-semibold text-slate-900">
                {cutResult.parts.length} jenis komponen ({totalUnits} unit)
              </span>
              .
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setConfirmSendOpen(false)}
              >
                Batal
              </Button>
              <Button variant="primary" onClick={handleConfirmReplace}>
                Ganti Semua Potongan
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
