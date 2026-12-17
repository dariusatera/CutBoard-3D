import type { DisplayUnit } from '@/src/types/cutlist';

export function toDisplayValue(mm: number, unit: DisplayUnit): number {
  if (!Number.isFinite(mm)) return 0;
  const converted = unit === 'cm' ? mm / 10 : mm;
  return Number(converted.toFixed(2));
}

export function fromDisplayValue(value: number, unit: DisplayUnit): number {
  if (!Number.isFinite(value)) return 0;
  const mm = unit === 'cm' ? value * 10 : value;
  return Number(mm.toFixed(4));
}

export function formatNumberCompact(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value)) return '0';
  return Number(value.toFixed(maxDecimals)).toString();
}

export function formatDimension(mm: number, unit: DisplayUnit): string {
  return `${formatNumberCompact(toDisplayValue(mm, unit))} ${unit}`;
}

export function formatAreaM2(mmSquared: number): string {
  if (!Number.isFinite(mmSquared)) return '0 m²';
  const m2 = mmSquared / 1_000_000;
  return `${m2.toFixed(2)} m²`;
}

export function formatPercent(percent: number): string {
  if (!Number.isFinite(percent)) return '0.0%';
  return `${percent.toFixed(1)}%`;
}

export function formatCurrencyIDR(amount: number): string {
  if (!Number.isFinite(amount)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
