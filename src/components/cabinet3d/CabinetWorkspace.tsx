'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { Send } from 'lucide-react';
import type { CutPart, DisplayUnit } from '@/src/types/cutlist';
import { useCabinetState } from '@/src/hooks/useCabinetState';
import { getCabinetMaterial } from '@/src/data/cabinetMaterials';
import { formatAreaM2 } from '@/src/lib/formatters';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { CabinetConfigForm } from './CabinetConfigForm';
import { CabinetViewToolbar } from './CabinetViewToolbar';
import { CabinetPartsPreview } from './CabinetPartsPreview';

const CabinetCanvas3D = dynamic(
  () => import('./CabinetCanvas3D').then((mod) => mod.CabinetCanvas3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center text-sm text-slate-500">
        Memuat kanvas 3D…
      </div>
    ),
  }
);

export interface CabinetWorkspaceProps {
  displayUnit: DisplayUnit;
  hasExistingParts: boolean;
  onSendParts: (parts: CutPart[]) => void;
}

export function CabinetWorkspace({
  displayUnit,
  hasExistingParts,
  onSendParts,
}: CabinetWorkspaceProps) {
  const {
    config,
    view,
    validation,
    components,
    cutParts,
    boxes,
    updateConfig,
    resetConfig,
    updateView,
  } = useCabinetState();

  const [explodeAmount, setExplodeAmount] = React.useState(0);
  const [resetToken, setResetToken] = React.useState(0);
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  const material = getCabinetMaterial(view.materialId);
  const hasDoors = config.doorType !== 'none';
  const totalUnits = components.reduce((sum, c) => sum + c.quantity, 0);
  const totalAreaMm2 = components.reduce(
    (sum, c) => sum + c.width * c.height * c.quantity,
    0
  );

  const handleSendClick = () => {
    if (!validation.valid || cutParts.length === 0) return;
    if (hasExistingParts) {
      setConfirmOpen(true);
    } else {
      onSendParts(cutParts);
    }
  };

  const handleConfirmReplace = () => {
    setConfirmOpen(false);
    onSendParts(cutParts);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[420px_minmax(0,1fr)] gap-5 items-start">
      {/* Kolom kiri: form parameter */}
      <aside className="flex flex-col gap-4">
        <CabinetConfigForm
          config={config}
          validation={validation}
          displayUnit={displayUnit}
          onUpdate={updateConfig}
          onReset={resetConfig}
        />
        <Card padding="sm" className="text-xs text-slate-600 flex flex-col gap-1">
          <span className="font-semibold text-slate-900">
            Ringkasan Kabinet
          </span>
          <span className="font-mono tabular-nums">
            {components.length} jenis komponen · {totalUnits} total unit
          </span>
          <span className="font-mono tabular-nums">
            Estimasi luas papan: {formatAreaM2(totalAreaMm2)}
          </span>
        </Card>
      </aside>

      {/* Kolom kanan: kanvas 3D + toolbar + tabel + tombol kirim */}
      <div className="flex flex-col gap-4 min-w-0">
        <Card padding="none" className="overflow-hidden">
          <CabinetViewToolbar
            view={view}
            explodeAmount={explodeAmount}
            hasDoors={hasDoors}
            onUpdateView={updateView}
            onExplodeAmountChange={setExplodeAmount}
            onResetCamera={() => setResetToken((n) => n + 1)}
          />

          <div className="relative w-full h-[480px] lg:h-[calc(100vh-18rem)] min-h-[360px] bg-slate-100">
            {!validation.valid ? (
              <div className="flex h-full w-full items-center justify-center p-6 text-center text-sm text-slate-500">
                Perbaiki parameter kabinet di sebelah kiri untuk melihat model
                3D.
              </div>
            ) : (
              <CabinetCanvas3D
                config={config}
                boxes={boxes}
                material={material}
                doorsOpen={view.doorsOpen}
                explodeAmount={explodeAmount}
                showBackPanel={view.showBackPanel}
                resetToken={resetToken}
                onToggleDoors={() => updateView({ doorsOpen: !view.doorsOpen })}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-white">
            <p className="text-xs text-slate-500">
              Seret untuk memutar 360°, gulir untuk zoom. Klik pintu untuk
              membuka/menutup.
            </p>
            <Button
              variant="primary"
              onClick={handleSendClick}
              disabled={!validation.valid || cutParts.length === 0}
              title={
                !validation.valid
                  ? 'Perbaiki parameter kabinet terlebih dahulu'
                  : undefined
              }
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>Kirim ke Kalkulator Potong →</span>
            </Button>
          </div>
        </Card>

        <CabinetPartsPreview
          components={components}
          config={config}
          validation={validation}
          displayUnit={displayUnit}
        />
      </div>

      {/* Dialog konfirmasi ganti daftar potongan 2D */}
      {confirmOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-replace-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div className="w-full max-w-md rounded-lg bg-white p-5 shadow-xl">
            <h3
              id="confirm-replace-title"
              className="text-base font-semibold text-slate-900"
            >
              Ganti daftar potongan yang ada?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Kalkulator potong sudah berisi daftar potongan. Mengirim kabinet
              ini akan mengganti seluruh daftar tersebut dengan{' '}
              <span className="font-semibold text-slate-900">
                {cutParts.length} komponen
              </span>{' '}
              dari kabinet.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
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
