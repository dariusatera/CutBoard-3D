'use client';

import * as React from 'react';
import { formatDimension } from '@/src/lib/formatters';
import type { DisplayUnit, PlacedPart } from '@/src/types/cutlist';

export interface PartTooltipProps {
  part: PlacedPart | null;
  pointerPos: { x: number; y: number } | null;
  containerSize: { width: number; height: number };
  displayUnit: DisplayUnit;
}

export function PartTooltip({
  part,
  pointerPos,
  containerSize,
  displayUnit,
}: PartTooltipProps) {
  if (!part || !pointerPos) return null;

  const tooltipWidth = 228;
  const tooltipHeight = 112;
  const offset = 14;

  const flipLeft =
    containerSize.width > 0 &&
    pointerPos.x + offset + tooltipWidth > containerSize.width - 8;
  const flipTop =
    containerSize.height > 0 &&
    pointerPos.y + offset + tooltipHeight > containerSize.height - 8;

  const left = flipLeft
    ? Math.max(8, pointerPos.x - tooltipWidth - offset)
    : pointerPos.x + offset;
  const top = flipTop
    ? Math.max(8, pointerPos.y - tooltipHeight - offset)
    : pointerPos.y + offset;

  return (
    <div
      role="tooltip"
      data-testid="part-tooltip"
      style={{
        transform: `translate3d(${left}px, ${top}px, 0)`,
      }}
      className="pointer-events-none absolute top-0 left-0 z-30 w-[228px] rounded-md border border-slate-300 bg-slate-900/95 px-3 py-2.5 text-xs text-slate-50 shadow-lg"
    >
      <div className="flex items-center gap-2 pb-1.5 border-b border-slate-700/80">
        <span
          className="h-2.5 w-2.5 rounded-[2px] shrink-0"
          style={{ backgroundColor: part.color }}
          aria-hidden="true"
        />
        <span className="font-semibold truncate flex-1">{part.label}</span>
        <span className="font-mono text-[10px] text-slate-400 shrink-0">
          {part.instanceId}
        </span>
      </div>

      <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 font-mono tabular-nums text-[11px]">
        <dt className="text-slate-400 font-sans">Ukuran:</dt>
        <dd className="text-right text-white">
          {formatDimension(part.width, displayUnit)} ×{' '}
          {formatDimension(part.height, displayUnit)}
        </dd>

        <dt className="text-slate-400 font-sans">Posisi:</dt>
        <dd className="text-right text-slate-200">
          ({formatDimension(part.x, displayUnit)},{' '}
          {formatDimension(part.y, displayUnit)})
        </dd>

        <dt className="text-slate-400 font-sans">Rotasi:</dt>
        <dd
          className={`text-right font-sans font-medium ${
            part.rotated ? 'text-sky-300' : 'text-slate-300'
          }`}
        >
          {part.rotated
            ? `Diputar 90° (asal ${formatDimension(
                part.originalWidth,
                displayUnit
              )} × ${formatDimension(part.originalHeight, displayUnit)})`
            : 'Normal'}
        </dd>
      </dl>
    </div>
  );
}
