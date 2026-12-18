'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { Printer } from 'lucide-react';
import { useCutlistState } from '@/src/hooks/useCutlistState';
import {
  formatAreaM2,
  formatDimension,
  formatPercent,
} from '@/src/lib/formatters';
import type { CutPart, PlacedPart } from '@/src/types/cutlist';
import { PresetToolbar } from '@/src/components/inputs/PresetToolbar';
import { StockSheetForm } from '@/src/components/inputs/StockSheetForm';
import { CutPartList } from '@/src/components/inputs/CutPartList';
import { EfficiencyMetrics } from '@/src/components/summary/EfficiencyMetrics';
import { UnplacedAlert } from '@/src/components/summary/UnplacedAlert';
import { CutTableSummary } from '@/src/components/summary/CutTableSummary';
import { SheetPaginator } from '@/src/components/visualizer/SheetPaginator';
import { SheetCanvasSvg } from '@/src/components/visualizer/SheetCanvasSvg';
import { PartTooltip } from '@/src/components/visualizer/PartTooltip';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import {
  WorkspaceTabs,
  type WorkspaceTab,
} from '@/src/components/workspace/WorkspaceTabs';

const AssemblyWorkspace = dynamic(
  () =>
    import('@/src/components/assembly3d/AssemblyWorkspace').then(
      (mod) => mod.AssemblyWorkspace
    ),
  {
    ssr: false,
    loading: () => (
      <div className="p-10 text-center text-sm text-slate-500">
        Memuat desain 3D…
      </div>
    ),
  }
);

export function CutlistWorkspace() {
  const {
    state,
    activePresetId,
    isHydrated,
    stockValidation,
    optimizationResult,
    optimizationError,
    setProjectName,
    setDisplayUnit,
    updateStock,
    updateOptions,
    addPart,
    updatePart,
    removePart,
    duplicatePart,
    clearAllParts,
    setParts,
    loadPreset,
    resetProject,
  } = useCutlistState();

  const [activeTab, setActiveTab] = React.useState<WorkspaceTab>('cutlist');
  const [toast, setToast] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const handleSendAssemblyParts = React.useCallback(
    (parts: CutPart[]) => {
      const totalUnits = parts.reduce((sum, part) => sum + part.quantity, 0);
      setParts(parts);
      setActiveTab('cutlist');
      setToast(
        `${parts.length} jenis komponen (${totalUnits} unit) dikirim ke kalkulator potong`
      );
    },
    [setParts]
  );

  const [activeSheetIndex, setActiveSheetIndex] = React.useState(0);
  const [viewAllSheets, setViewAllSheets] = React.useState(false);

  // 2-way cross-highlight state shared across CutPartList, SheetCanvasSvg, and CutTableSummary
  const [hoveredPartId, setHoveredPartId] = React.useState<string | null>(null);
  const [hoveredInstanceId, setHoveredInstanceId] = React.useState<
    string | null
  >(null);

  // Floating tooltip state relative to SVG stage container
  const [tooltipPart, setTooltipPart] = React.useState<PlacedPart | null>(null);
  const [pointerPos, setPointerPos] = React.useState<{
    x: number;
    y: number;
  } | null>(null);
  const [containerSize, setContainerSize] = React.useState<{
    width: number;
    height: number;
  }>({ width: 0, height: 0 });
  const stageRef = React.useRef<HTMLDivElement | null>(null);

  const sheets = React.useMemo(
    () => optimizationResult?.sheets ?? [],
    [optimizationResult]
  );
  const safeSheetIndex =
    sheets.length > 0 ? Math.min(activeSheetIndex, sheets.length - 1) : 0;

  const updatePointerRelative = React.useCallback(
    (event?: React.MouseEvent<SVGGElement>) => {
      const container = stageRef.current;
      if (!event || !container) return;
      const rect = container.getBoundingClientRect();
      setContainerSize({ width: rect.width, height: rect.height });
      setPointerPos({
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
    },
    []
  );

  const handleSvgHoverPart = React.useCallback(
    (part: PlacedPart | null, event?: React.MouseEvent<SVGGElement>) => {
      if (!part) {
        setHoveredPartId(null);
        setHoveredInstanceId(null);
        setTooltipPart(null);
        setPointerPos(null);
        return;
      }
      setHoveredPartId(part.partId);
      setHoveredInstanceId(part.instanceId);
      setTooltipPart(part);
      if (event) {
        updatePointerRelative(event);
      } else if (stageRef.current) {
        const rect = stageRef.current.getBoundingClientRect();
        setContainerSize({ width: rect.width, height: rect.height });
        setPointerPos({ x: 16, y: 16 });
      }
    },
    [updatePointerRelative]
  );

  const handleTableHoverRow = React.useCallback(
    (partId: string | null, instanceId: string | null) => {
      setHoveredPartId(partId);
      setHoveredInstanceId(instanceId);
      setTooltipPart(null);
      setPointerPos(null);
    },
    []
  );

  const handleInputHoverPart = React.useCallback((partId: string | null) => {
    setHoveredPartId(partId);
    setHoveredInstanceId(null);
    setTooltipPart(null);
    setPointerPos(null);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col print:bg-white">
      {/* Top Bar: 3-zone contract */}
      <header className="sticky top-0 z-20 bg-white border-b border-slate-200 no-print">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-base sm:text-lg font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            CutBoard 3D
          </a>

          <nav
            aria-label="Navigasi bagian"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#bahan-baku"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Bahan Baku
            </a>
            <a
              href="#daftar-potongan"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Daftar Potongan
            </a>
            <a
              href="#ringkasan-hasil"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Ringkasan Hasil
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <Button
              variant="primary"
              size="sm"
              onClick={() => window.print()}
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cetak Laporan</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Navigasi tab utama (tidak ikut tercetak) */}
      <div className="sticky top-14 z-10 bg-white border-b border-slate-200 no-print">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
          <WorkspaceTabs activeTab={activeTab} onChange={setActiveTab} />
        </div>
      </div>

      {toast ? (
        <div
          role="status"
          className="no-print fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800 shadow-lg"
        >
          <div className="flex items-center gap-3">
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      ) : null}

      {activeTab === 'cabinet3d' ? (
        <main
          id="top"
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 py-5 no-print"
        >
          <AssemblyWorkspace
            displayUnit={state.displayUnit}
            hasExistingParts={state.parts.length > 0}
            onSendParts={handleSendAssemblyParts}
          />
        </main>
      ) : (
      /* Main 2-column Workspace */
      <main
        id="top"
        className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 py-5 print:px-0 print:py-0"
      >
        <div className="grid grid-cols-1 lg:grid-cols-[440px_minmax(0,1fr)] gap-5 items-start print-workspace-grid">
          {/* Left Panel: Inputs (hidden on print) */}
          <aside className="flex flex-col gap-4 no-print">
            <PresetToolbar
              projectName={state.projectName}
              activePresetId={activePresetId}
              displayUnit={state.displayUnit}
              onProjectNameChange={setProjectName}
              onLoadPreset={loadPreset}
              onDisplayUnitChange={setDisplayUnit}
              onResetProject={resetProject}
            />

            <StockSheetForm
              stock={state.stock}
              options={state.options}
              displayUnit={state.displayUnit}
              validation={stockValidation}
              onUpdateStock={updateStock}
              onUpdateOptions={updateOptions}
            />

            <CutPartList
              parts={state.parts}
              displayUnit={state.displayUnit}
              hoveredPartId={hoveredPartId}
              onHoverPart={handleInputHoverPart}
              onAddPart={addPart}
              onUpdatePart={updatePart}
              onRemovePart={removePart}
              onDuplicatePart={duplicatePart}
              onClearAllParts={clearAllParts}
            />
          </aside>

          {/* Right Panel: Visualization & Summary */}
          <div id="ringkasan-hasil" className="flex flex-col gap-4 min-w-0 print:gap-3">
            {/* Project Context Header */}
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-1 print:px-0 print:pb-2 print:border-b print:border-slate-300">
              <h1 className="text-lg font-display font-semibold text-slate-900">
                {state.projectName || 'Proyek Tanpa Nama'}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                <span>{state.stock.name || 'Material'}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {formatDimension(state.stock.width, state.displayUnit)} ×{' '}
                  {formatDimension(state.stock.height, state.displayUnit)}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Kerf {formatDimension(state.stock.kerf, state.displayUnit)}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Trim {formatDimension(state.stock.edgeTrim, state.displayUnit)}
                </span>
              </div>
            </div>

            {/* KPI Metrics */}
            <EfficiencyMetrics
              result={optimizationResult}
              isHydrated={isHydrated}
            />

            {/* Unplaced Parts & Validation Alerts */}
            <UnplacedAlert
              unplacedParts={optimizationResult?.unplacedParts ?? []}
              displayUnit={state.displayUnit}
              optimizationError={optimizationError}
            />

            {/* SVG Cutting Diagram Canvas Card (Single DOM render for all sheets — no duplicate SVG DOM) */}
            <Card padding="none" className="print:border-0 print:rounded-none">
              <div className="no-print">
                <SheetPaginator
                  sheets={sheets}
                  activeSheetIndex={safeSheetIndex}
                  viewAllSheets={viewAllSheets}
                  onSelectSheet={setActiveSheetIndex}
                  onToggleViewAll={setViewAllSheets}
                />
              </div>

              {!optimizationResult ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  Perbaiki konfigurasi bahan baku terlebih dahulu untuk menampilkan diagram pola potong.
                </div>
              ) : sheets.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  Belum ada potongan yang ditempatkan. Tambahkan item di Daftar Potongan sebelah kiri untuk melihat visualisasi pola potong.
                </div>
              ) : (
                <div ref={stageRef} className="relative p-4 sm:p-5 print:p-0">
                  <div
                    className={`grid gap-6 print-sheets-grid ${
                      viewAllSheets && sheets.length > 1
                        ? 'grid-cols-1 xl:grid-cols-2'
                        : 'grid-cols-1'
                    }`}
                  >
                    {sheets.map((sheet) => {
                      const isVisibleOnScreen =
                        viewAllSheets || sheet.sheetIndex === safeSheetIndex;
                      const usableRemnantsCount = sheet.wasteRects.filter(
                        (w) => w.isUsableRemnant
                      ).length;

                      return (
                        <div
                          key={sheet.sheetIndex}
                          data-testid={`sheet-page-${sheet.sheetIndex}`}
                          className={`${
                            isVisibleOnScreen
                              ? 'flex flex-col gap-3 min-w-0'
                              : 'hidden'
                          } print-sheet-page`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-900">
                              Lembar #{sheet.sheetIndex + 1} dari {sheets.length}
                            </span>
                            <span className="font-mono tabular-nums text-slate-500">
                              {sheet.placedParts.length} potongan · Terpakai{' '}
                              {formatAreaM2(sheet.usedArea)} (
                              {formatPercent(sheet.efficiencyPercent)})
                            </span>
                          </div>

                          <div className="rounded-md border border-slate-200 bg-white p-3 sm:p-4 flex items-center justify-center print-svg-frame">
                            <SheetCanvasSvg
                              sheet={sheet}
                              displayUnit={state.displayUnit}
                              hoveredPartId={hoveredPartId}
                              hoveredInstanceId={hoveredInstanceId}
                              onHoverPart={handleSvgHoverPart}
                              onMoveTooltip={updatePointerRelative}
                            />
                          </div>

                          {/* Print-only mini cut table paired with this sheet (1 sheet + mini-table per page) */}
                          <div className="print-only mt-1">
                            <table className="w-full text-left border border-slate-300 text-[10px]">
                              <thead>
                                <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
                                  <th className="py-1 px-2 font-semibold">Unit</th>
                                  <th className="py-1 px-2 font-semibold">Komponen</th>
                                  <th className="py-1 px-2 font-semibold text-right">
                                    Koordinat (X, Y)
                                  </th>
                                  <th className="py-1 px-2 font-semibold text-right">
                                    Ukuran Potong
                                  </th>
                                  <th className="py-1 px-2 font-semibold text-right">
                                    Orientasi
                                  </th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                                {sheet.placedParts.map((part) => (
                                  <tr key={`print-row-${part.instanceId}`}>
                                    <td className="py-1 px-2 text-slate-600">
                                      {part.instanceId}
                                    </td>
                                    <td className="py-1 px-2 font-sans font-medium text-slate-900">
                                      {part.label}
                                    </td>
                                    <td className="py-1 px-2 text-right text-slate-700">
                                      ({formatDimension(part.x, state.displayUnit)},{' '}
                                      {formatDimension(part.y, state.displayUnit)})
                                    </td>
                                    <td className="py-1 px-2 text-right text-slate-900">
                                      {formatDimension(part.width, state.displayUnit)}{' '}
                                      ×{' '}
                                      {formatDimension(
                                        part.height,
                                        state.displayUnit
                                      )}
                                    </td>
                                    <td className="py-1 px-2 text-right font-sans">
                                      {part.rotated ? 'Diputar 90°' : 'Normal'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                            <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-600 font-mono tabular-nums">
                              <span>
                                Sisa material: {formatAreaM2(sheet.wasteArea)} (
                                {usableRemnantsCount} sisa layak simpan ≥{' '}
                                {formatDimension(
                                  state.options.minRemnantSizeMm,
                                  state.displayUnit
                                )}
                                )
                              </span>
                              <span>
                                Kerf {formatDimension(sheet.stock.kerf, state.displayUnit)}{' '}
                                · Trim{' '}
                                {formatDimension(
                                  sheet.stock.edgeTrim,
                                  state.displayUnit
                                )}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Diagram Legend */}
                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 no-print">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-3 w-3 rounded-[2px] border border-blue-600 bg-blue-600/20"
                        aria-hidden="true"
                      />
                      <span>Potongan Terpasang</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-3 w-3 rounded-[2px] border border-amber-500 bg-amber-50"
                        aria-hidden="true"
                      />
                      <span>
                        Sisa Layak Simpan (≥{' '}
                        {formatDimension(
                          state.options.minRemnantSizeMm,
                          state.displayUnit
                        )}
                        )
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-3 w-3 rounded-[2px] border border-slate-300 bg-slate-100"
                        aria-hidden="true"
                      />
                      <span>Sisa Kecil / Scrap</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="h-3 w-3 rounded-[2px] border border-dashed border-slate-500 bg-slate-200/70"
                        aria-hidden="true"
                      />
                      <span>Margin Edge Trim &amp; Kerf</span>
                    </span>
                  </div>

                  {/* Floating Hover Tooltip */}
                  <div className="no-print">
                    <PartTooltip
                      part={tooltipPart}
                      pointerPos={pointerPos}
                      containerSize={containerSize}
                      displayUnit={state.displayUnit}
                    />
                  </div>
                </div>
              )}
            </Card>

            {/* Interactive Cutlist & Remnants Table (screen only; print renders per-sheet mini-tables above) */}
            {optimizationResult ? (
              <div className="no-print">
                <CutTableSummary
                  result={optimizationResult}
                  activeSheetIndex={safeSheetIndex}
                  viewAllSheets={viewAllSheets}
                  displayUnit={state.displayUnit}
                  minRemnantSizeMm={state.options.minRemnantSizeMm}
                  hoveredPartId={hoveredPartId}
                  hoveredInstanceId={hoveredInstanceId}
                  onHoverRow={handleTableHoverRow}
                />
              </div>
            ) : null}
          </div>
        </div>
      </main>
      )}
    </div>
  );
}
