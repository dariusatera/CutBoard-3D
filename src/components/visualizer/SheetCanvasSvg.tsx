'use client';

import * as React from 'react';
import {
  formatDimension,
  formatNumberCompact,
  toDisplayValue,
} from '@/src/lib/formatters';
import type {
  DisplayUnit,
  PlacedPart,
  SheetLayout,
} from '@/src/types/cutlist';

export interface SheetCanvasSvgProps {
  sheet: SheetLayout;
  displayUnit: DisplayUnit;
  hoveredPartId: string | null;
  hoveredInstanceId: string | null;
  onHoverPart: (
    part: PlacedPart | null,
    event?: React.MouseEvent<SVGGElement>
  ) => void;
  onMoveTooltip?: (event: React.MouseEvent<SVGGElement>) => void;
}

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  if (maxChars <= 2) return text.slice(0, maxChars);
  return `${text.slice(0, maxChars - 1)}…`;
}

export function SheetCanvasSvg({
  sheet,
  displayUnit,
  hoveredPartId,
  hoveredInstanceId,
  onHoverPart,
  onMoveTooltip,
}: SheetCanvasSvgProps) {
  const { stock, usableWidth, usableHeight, placedParts, wasteRects, sheetIndex } =
    sheet;

  const maxDim = Math.max(stock.width, stock.height, 1);
  // Normalize 1000-unit scale so labels keep legible visual size across any board dimensions
  const unitScale = maxDim / 1000;

  // Outer CAD dimension margin around (0, 0) .. (stock.width, stock.height)
  const padTop = Math.round(maxDim * 0.065);
  const padLeft = Math.round(maxDim * 0.052);
  const padRight = Math.round(maxDim * 0.018);
  const padBottom = Math.round(maxDim * 0.022);

  const viewBox = `${-padLeft} ${-padTop} ${
    stock.width + padLeft + padRight
  } ${stock.height + padTop + padBottom}`;

  // Unique SVG <defs> IDs scoped by sheetIndex to prevent collisions when multiple sheets render
  const wastePatternId = `waste-hatch-${sheetIndex}`;
  const remnantPatternId = `remnant-hatch-${sheetIndex}`;
  const trimPatternId = `trim-hatch-${sheetIndex}`;

  const hasActiveHover =
    hoveredPartId !== null || hoveredInstanceId !== null;

  const hoveredPartOnSheet = placedParts.find(
    (p) =>
      (hoveredInstanceId !== null && p.instanceId === hoveredInstanceId) ||
      (hoveredPartId !== null && p.partId === hoveredPartId)
  );

  const trimPathD =
    stock.edgeTrim > 0
      ? `M 0 0 H ${stock.width} V ${stock.height} H 0 Z M ${stock.edgeTrim} ${stock.edgeTrim} V ${
          stock.height - stock.edgeTrim
        } H ${stock.width - stock.edgeTrim} V ${stock.edgeTrim} Z`
      : '';

  const usableRight = stock.edgeTrim + usableWidth;
  const usableBottom = stock.edgeTrim + usableHeight;

  return (
    <svg
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      data-testid={`sheet-svg-${sheetIndex}`}
      role="img"
      aria-label={`Pola potong Lembar #${sheetIndex + 1}, ukuran ${formatDimension(
        stock.width,
        displayUnit
      )} kali ${formatDimension(stock.height, displayUnit)}, ${
        placedParts.length
      } potongan`}
      className="w-full h-auto max-h-[600px] select-none block"
    >
      <defs>
        {/* Unique scrap/waste hatch pattern per sheetIndex */}
        <pattern
          id={wastePatternId}
          width={14 * unitScale}
          height={14 * unitScale}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect
            width={14 * unitScale}
            height={14 * unitScale}
            fill="#F1F5F9"
          />
          <line
            x1={0}
            y1={0}
            x2={0}
            y2={14 * unitScale}
            stroke="#CBD5E1"
            strokeWidth={1.2}
            vectorEffect="non-scaling-stroke"
          />
        </pattern>

        {/* Unique usable remnant hatch pattern per sheetIndex */}
        <pattern
          id={remnantPatternId}
          width={12 * unitScale}
          height={12 * unitScale}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-45)"
        >
          <rect
            width={12 * unitScale}
            height={12 * unitScale}
            fill="#FEF3C7"
          />
          <line
            x1={0}
            y1={0}
            x2={0}
            y2={12 * unitScale}
            stroke="#F59E0B"
            strokeWidth={1.2}
            vectorEffect="non-scaling-stroke"
          />
        </pattern>

        {/* Unique edge-trim hatch pattern per sheetIndex */}
        <pattern
          id={trimPatternId}
          width={8 * unitScale}
          height={8 * unitScale}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect
            width={8 * unitScale}
            height={8 * unitScale}
            fill="#E2E8F0"
            fillOpacity={0.55}
          />
          <line
            x1={0}
            y1={0}
            x2={0}
            y2={8 * unitScale}
            stroke="#94A3B8"
            strokeWidth={0.8}
            vectorEffect="non-scaling-stroke"
          />
        </pattern>

        {/* Per-part clipPaths so labels can never overflow cut boxes */}
        {placedParts.map((part, idx) => (
          <clipPath
            key={`clip-${part.instanceId}-${idx}`}
            id={`part-clip-${sheetIndex}-${idx}`}
          >
            <rect
              x={part.x}
              y={part.y}
              width={part.width}
              height={part.height}
            />
          </clipPath>
        ))}

        {wasteRects.map((waste, idx) => (
          <clipPath
            key={`wclip-${waste.id}-${idx}`}
            id={`waste-clip-${sheetIndex}-${idx}`}
          >
            <rect
              x={waste.x}
              y={waste.y}
              width={waste.width}
              height={waste.height}
            />
          </clipPath>
        ))}
      </defs>

      {/* LAYER 0: Full raw stock sheet base */}
      <g data-layer="0-stock-base">
        <rect
          x={0}
          y={0}
          width={stock.width}
          height={stock.height}
          fill="#FFFFFF"
          stroke="#0F172A"
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
        />
      </g>

      {/* LAYER 1: Edge trim margin frame & usable cutting boundary */}
      <g data-layer="1-edge-trim">
        {stock.edgeTrim > 0 ? (
          <path
            d={trimPathD}
            fill={`url(#${trimPatternId})`}
            fillRule="evenodd"
            stroke="none"
          />
        ) : null}
        <rect
          x={stock.edgeTrim}
          y={stock.edgeTrim}
          width={usableWidth}
          height={usableHeight}
          fill="none"
          stroke="#64748B"
          strokeWidth={1}
          strokeDasharray="4 4"
          vectorEffect="non-scaling-stroke"
        />
      </g>

      {/* LAYER 2: Waste & usable remnant rectangles */}
      <g data-layer="2-waste-rects">
        {wasteRects.map((waste, idx) => {
          const nw = waste.width / unitScale;
          const nh = waste.height / unitScale;
          const showWasteLabel =
            waste.isUsableRemnant && nw >= 80 && nh >= 38;
          const wText = `${formatNumberCompact(
            toDisplayValue(waste.width, displayUnit)
          )}×${formatNumberCompact(toDisplayValue(waste.height, displayUnit))}`;

          return (
            <g key={waste.id}>
              <rect
                x={waste.x}
                y={waste.y}
                width={waste.width}
                height={waste.height}
                fill={
                  waste.isUsableRemnant
                    ? `url(#${remnantPatternId})`
                    : `url(#${wastePatternId})`
                }
                stroke={waste.isUsableRemnant ? '#F59E0B' : '#CBD5E1'}
                strokeWidth={0.8}
                vectorEffect="non-scaling-stroke"
              />
              {showWasteLabel ? (
                <g clipPath={`url(#waste-clip-${sheetIndex}-${idx})`}>
                  <text
                    x={waste.x + waste.width / 2}
                    y={waste.y + waste.height / 2}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={12 * unitScale}
                    fill="#B45309"
                    fontFamily="var(--font-mono), monospace"
                    opacity={0.9}
                  >
                    Sisa {wText}
                  </text>
                </g>
              ) : null}
            </g>
          );
        })}
      </g>

      {/* LAYER 3: Saw kerf channel guides */}
      {stock.kerf > 0 ? (
        <g data-layer="3-kerf-lines" pointerEvents="none">
          {placedParts.map((part) => {
            const hasRightKerf =
              part.x + part.width + stock.kerf <= usableRight + 1e-3;
            const hasBottomKerf =
              part.y + part.height + stock.kerf <= usableBottom + 1e-3;

            return (
              <g key={`kerf-${part.instanceId}`}>
                {hasRightKerf ? (
                  <rect
                    x={part.x + part.width}
                    y={part.y}
                    width={stock.kerf}
                    height={part.height}
                    fill="#E2E8F0"
                    opacity={0.75}
                  />
                ) : null}
                {hasBottomKerf ? (
                  <rect
                    x={part.x}
                    y={part.y + part.height}
                    width={part.width}
                    height={stock.kerf}
                    fill="#E2E8F0"
                    opacity={0.75}
                  />
                ) : null}
              </g>
            );
          })}
        </g>
      ) : null}

      {/* LAYER 4: Placed parts rectangles */}
      <g data-layer="4-placed-parts">
        {placedParts.map((part) => {
          const isExactInstanceMatch =
            hoveredInstanceId !== null &&
            part.instanceId === hoveredInstanceId;
          const isFamilyMatch =
            hoveredPartId !== null && part.partId === hoveredPartId;
          const isHighlighted = isExactInstanceMatch || isFamilyMatch;
          const isDimmed = hasActiveHover && !isHighlighted;

          return (
            <g
              key={part.instanceId}
              data-testid={`svg-part-${part.instanceId}`}
              data-part-id={part.partId}
              data-highlighted={isHighlighted ? 'true' : 'false'}
              tabIndex={0}
              role="button"
              aria-label={`${part.label} (${part.instanceId}), ${formatDimension(
                part.width,
                displayUnit
              )} kali ${formatDimension(part.height, displayUnit)}${
                part.rotated ? ', diputar 90 derajat' : ''
              }`}
              style={{
                opacity: isDimmed ? 0.35 : 1,
                transition: 'opacity 140ms ease',
              }}
              className="cursor-pointer focus:outline-none"
              onMouseEnter={(e) => onHoverPart(part, e)}
              onMouseMove={(e) => onMoveTooltip?.(e)}
              onMouseLeave={() => onHoverPart(null)}
              onFocus={() => onHoverPart(part)}
              onBlur={() => onHoverPart(null)}
            >
              <rect
                x={part.x}
                y={part.y}
                width={part.width}
                height={part.height}
                fill={part.color}
                fillOpacity={isHighlighted ? 0.34 : 0.18}
                stroke={part.color}
                strokeWidth={isHighlighted ? 2.5 : 1.25}
                vectorEffect="non-scaling-stroke"
              />
            </g>
          );
        })}
      </g>

      {/* LAYER 5: 3-tier anti-overflow part labels */}
      <g data-layer="5-part-labels" pointerEvents="none">
        {placedParts.map((part, idx) => {
          const nw = part.width / unitScale;
          const nh = part.height / unitScale;

          const isVerticalStrip = nh > nw * 2.1 && nw < 75 && nh >= 95;
          const effW = isVerticalStrip ? nh : nw;
          const effH = isVerticalStrip ? nw : nh;

          // Determine 3-tier label density
          let tier: 0 | 1 | 2 | 3 = 0;
          if (effW >= 115 && effH >= 50) {
            tier = 1;
          } else if (effW >= 60 && effH >= 28) {
            tier = 2;
          } else if (effW >= 28 && effH >= 16) {
            tier = 3;
          }

          if (tier === 0) return null;

          const isExactInstanceMatch =
            hoveredInstanceId !== null &&
            part.instanceId === hoveredInstanceId;
          const isFamilyMatch =
            hoveredPartId !== null && part.partId === hoveredPartId;
          const isHighlighted = isExactInstanceMatch || isFamilyMatch;
          const isDimmed = hasActiveHover && !isHighlighted;

          const cx = part.x + part.width / 2;
          const cy = part.y + part.height / 2;
          const rotateTransform = isVerticalStrip
            ? `rotate(-90 ${cx} ${cy})`
            : undefined;

          const wCompact = formatNumberCompact(
            toDisplayValue(part.width, displayUnit)
          );
          const hCompact = formatNumberCompact(
            toDisplayValue(part.height, displayUnit)
          );
          const dimTextFull = `${wCompact} × ${hCompact} ${displayUnit}`;
          const dimTextShort = `${wCompact}×${hCompact}`;

          const maxLabelChars = Math.max(
            5,
            Math.floor((effW - 18) / (tier === 1 ? 8.5 : 6.8))
          );
          const labelText = truncateText(part.label, maxLabelChars);

          const titleFontSize = Math.min(
            14.5 * unitScale,
            Math.max(9.5 * unitScale, effH * 0.2 * unitScale)
          );
          const subFontSize = Math.min(
            12 * unitScale,
            Math.max(8.5 * unitScale, titleFontSize * 0.82)
          );

          return (
            <g
              key={`label-${part.instanceId}`}
              clipPath={`url(#part-clip-${sheetIndex}-${idx})`}
              style={{
                opacity: isDimmed ? 0.35 : 1,
                transition: 'opacity 140ms ease',
              }}
            >
              {tier === 1 ? (
                <g transform={rotateTransform}>
                  <text
                    x={cx}
                    y={
                      part.rotated
                        ? cy - subFontSize * 1.1
                        : cy - subFontSize * 0.55
                    }
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={titleFontSize}
                    fontWeight={600}
                    fill="#0F172A"
                    fontFamily="var(--font-body), sans-serif"
                  >
                    {labelText}
                  </text>
                  <text
                    x={cx}
                    y={
                      part.rotated
                        ? cy + subFontSize * 0.15
                        : cy + subFontSize * 0.75
                    }
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={subFontSize}
                    fill="#334155"
                    fontFamily="var(--font-mono), monospace"
                  >
                    {dimTextFull}
                  </text>
                  {part.rotated ? (
                    <text
                      x={cx}
                      y={cy + subFontSize * 1.35}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={subFontSize * 0.9}
                      fontWeight={600}
                      fill="#1D4ED8"
                      fontFamily="var(--font-body), sans-serif"
                    >
                      ↻ Diputar 90°
                    </text>
                  ) : null}
                </g>
              ) : null}

              {tier === 2 ? (
                <g transform={rotateTransform}>
                  <text
                    x={cx}
                    y={effH >= 38 ? cy - 6.5 * unitScale : cy}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={12 * unitScale}
                    fontWeight={600}
                    fill="#0F172A"
                    fontFamily="var(--font-body), sans-serif"
                  >
                    {labelText}
                  </text>
                  {effH >= 38 ? (
                    <text
                      x={cx}
                      y={cy + 7.5 * unitScale}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={10.5 * unitScale}
                      fill="#334155"
                      fontFamily="var(--font-mono), monospace"
                    >
                      {dimTextShort}
                      {part.rotated ? ' ↻' : ''}
                    </text>
                  ) : null}
                </g>
              ) : null}

              {tier === 3 ? (
                <text
                  x={cx}
                  y={cy}
                  transform={rotateTransform}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={9.5 * unitScale}
                  fontWeight={500}
                  fill="#0F172A"
                  fontFamily="var(--font-mono), monospace"
                >
                  {dimTextShort}
                </text>
              ) : null}
            </g>
          );
        })}
      </g>

      {/* LAYER 6: Outer millimeter ruler annotations & active hover frame */}
      <g data-layer="6-annotations" pointerEvents="none">
        {/* Top width dimension line */}
        <line
          x1={0}
          y1={-padTop * 0.5}
          x2={stock.width}
          y2={-padTop * 0.5}
          stroke="#64748B"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={0}
          y1={-padTop * 0.7}
          x2={0}
          y2={-padTop * 0.25}
          stroke="#64748B"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={stock.width}
          y1={-padTop * 0.7}
          x2={stock.width}
          y2={-padTop * 0.25}
          stroke="#64748B"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
        <rect
          x={stock.width / 2 - 58 * unitScale}
          y={-padTop * 0.5 - 12 * unitScale}
          width={116 * unitScale}
          height={24 * unitScale}
          fill="#FFFFFF"
        />
        <text
          x={stock.width / 2}
          y={-padTop * 0.5}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={13 * unitScale}
          fontWeight={600}
          fill="#334155"
          fontFamily="var(--font-mono), monospace"
        >
          {formatDimension(stock.width, displayUnit)}
        </text>

        {/* Left height dimension line */}
        <line
          x1={-padLeft * 0.45}
          y1={0}
          x2={-padLeft * 0.45}
          y2={stock.height}
          stroke="#64748B"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={-padLeft * 0.65}
          y1={0}
          x2={-padLeft * 0.2}
          y2={0}
          stroke="#64748B"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={-padLeft * 0.65}
          y1={stock.height}
          x2={-padLeft * 0.2}
          y2={stock.height}
          stroke="#64748B"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
        <g transform={`rotate(-90 ${-padLeft * 0.45} ${stock.height / 2})`}>
          <rect
            x={-padLeft * 0.45 - 58 * unitScale}
            y={stock.height / 2 - 11 * unitScale}
            width={116 * unitScale}
            height={22 * unitScale}
            fill="#FFFFFF"
          />
          <text
            x={-padLeft * 0.45}
            y={stock.height / 2}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={13 * unitScale}
            fontWeight={600}
            fill="#334155"
            fontFamily="var(--font-mono), monospace"
          >
            {formatDimension(stock.height, displayUnit)}
          </text>
        </g>

        {/* Crisp top-layer outline for active hovered parts */}
        {hoveredPartOnSheet
          ? placedParts
              .filter(
                (p) =>
                  (hoveredInstanceId !== null &&
                    p.instanceId === hoveredInstanceId) ||
                  (hoveredPartId !== null && p.partId === hoveredPartId)
              )
              .map((p) => (
                <rect
                  key={`hl-${p.instanceId}`}
                  x={p.x}
                  y={p.y}
                  width={p.width}
                  height={p.height}
                  fill="none"
                  stroke="#0F172A"
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                />
              ))
          : null}
      </g>
    </svg>
  );
}
