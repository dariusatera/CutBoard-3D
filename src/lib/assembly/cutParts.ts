import type { AssemblyPart3D } from '@/src/types/assembly';
import type { CutPart } from '@/src/types/cutlist';
import { validateAssemblyPartErrors } from './validate.ts';
import { getAssemblyBoundingBox } from './transform.ts';
import type {
  AssemblyCutGroup,
  AssemblyCutResult,
} from '@/src/types/assembly';
import { EPS } from './constants.ts';

/** Format angka ringkas untuk kunci/ID: maksimal 6 desimal, tanpa nol di belakang. */
function keyNumber(value: number): string {
  return String(Number(value.toFixed(6)));
}

/** Format angka untuk ID: maksimal 4 desimal, titik desimal menjadi 'p'. */
function idNumber(value: number): string {
  return Number(value.toFixed(4)).toString().replace('.', 'p');
}

function labelNumber(value: number): string {
  return Number(value.toFixed(4)).toString();
}

interface InternalGroup {
  groupKey: string;
  width: number;
  height: number;
  thickness: number;
  allowRotation: boolean;
  label: string;
  color?: string;
  partIds: string[];
}

/**
 * Mengonversi rakitan 3D bebas menjadi daftar potong 2D.
 * Aturan lengkap: SPEC_FREEFORM_3D.md Bagian 6.
 */
export function assemblyToCutParts(
  parts: readonly AssemblyPart3D[]
): AssemblyCutResult {
  const warnings: string[] = [];
  const accepted: AssemblyPart3D[] = [];
  const seenIds = new Set<string>();
  const groups = new Map<string, InternalGroup>();

  parts.forEach((part, index) => {
    const name = part.label?.trim() ? `"${part.label}"` : `#${index + 1}`;

    // Part dengan ID duplikat dilewati (kemunculan pertama dipertahankan)
    if (part.id && seenIds.has(part.id)) {
      warnings.push(`Papan ${name} dilewati: ID "${part.id}" duplikat.`);
      return;
    }

    const errors = validateAssemblyPartErrors(part, { allowEmptyLabel: true });
    if (errors.length > 0) {
      warnings.push(`Papan ${name} dilewati: ${errors.join(' ')}`);
      return;
    }

    if (part.id) seenIds.add(part.id);

    const label = part.label?.trim()
      ? part.label
      : `Papan ${labelNumber(part.width)}×${labelNumber(part.height)}`;
    if (!part.label?.trim()) {
      warnings.push(
        `Papan #${index + 1} tidak punya label; memakai "${label}".`
      );
    }

    accepted.push(part);

    const groupKey = `${keyNumber(part.width)}|${keyNumber(part.height)}|${keyNumber(
      part.thickness
    )}`;

    const existing = groups.get(groupKey);
    if (existing) {
      existing.partIds.push(part.id);
      existing.allowRotation = existing.allowRotation && part.allowRotation;
      if (!existing.color && part.color) {
        existing.color = part.color;
      }
    } else {
      groups.set(groupKey, {
        groupKey,
        width: part.width,
        height: part.height,
        thickness: part.thickness,
        allowRotation: part.allowRotation,
        label,
        color: part.color,
        partIds: [part.id],
      });
    }
  });

  // Hitung berapa banyak tebal berbeda untuk tiap pasangan lebar x tinggi
  const thicknessesByFootprint = new Map<string, Set<string>>();
  for (const group of groups.values()) {
    const footprint = `${keyNumber(group.width)}|${keyNumber(group.height)}`;
    const set = thicknessesByFootprint.get(footprint) ?? new Set<string>();
    set.add(keyNumber(group.thickness));
    thicknessesByFootprint.set(footprint, set);
  }

  const sortedGroups = [...groups.values()].sort((a, b) => {
    if (Math.abs(a.width - b.width) > EPS) return b.width - a.width;
    if (Math.abs(a.height - b.height) > EPS) return b.height - a.height;
    if (Math.abs(a.thickness - b.thickness) > EPS) {
      return b.thickness - a.thickness;
    }
    const labelCmp = a.label.localeCompare(b.label);
    if (labelCmp !== 0) return labelCmp;
    return a.groupKey.localeCompare(b.groupKey);
  });

  const usedPartIds = new Set<string>();
  const cutParts: CutPart[] = [];
  const cutGroups: AssemblyCutGroup[] = [];

  for (const group of sortedGroups) {
    const footprint = `${keyNumber(group.width)}|${keyNumber(group.height)}`;
    const hasMultipleThickness =
      (thicknessesByFootprint.get(footprint)?.size ?? 0) > 1;
    const label = hasMultipleThickness
      ? `${group.label} · ${labelNumber(group.thickness)} mm`
      : group.label;

    const baseId = `asm-${idNumber(group.width)}x${idNumber(group.height)}x${idNumber(
      group.thickness
    )}`;
    let id = baseId;
    let suffix = 2;
    while (usedPartIds.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }
    usedPartIds.add(id);

    const cutPart: CutPart = {
      id,
      label,
      width: group.width,
      height: group.height,
      quantity: group.partIds.length,
      allowRotation: group.allowRotation,
      ...(group.color ? { color: group.color } : {}),
    };
    cutParts.push(cutPart);

    cutGroups.push({
      groupKey: group.groupKey,
      width: group.width,
      height: group.height,
      thickness: group.thickness,
      quantity: group.partIds.length,
      allowRotation: group.allowRotation,
      label,
      partIds: [...group.partIds],
    });
  }

  return {
    parts: cutParts,
    groups: cutGroups,
    warnings,
    boundingBox: getAssemblyBoundingBox(accepted),
  };
}
