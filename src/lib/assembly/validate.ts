import type { AssemblyPart3D } from '@/src/types/assembly';

export interface AssemblyValidationResult {
  valid: boolean;
  errors: string[];
  invalidPartIds: string[];
}

/** Validasi satu papan. Mengembalikan daftar pesan error (kosong = valid). */
export function validateAssemblyPartErrors(
  part: AssemblyPart3D,
  options?: { allowEmptyLabel?: boolean }
): string[] {
  const errors: string[] = [];

  if (typeof part.id !== 'string' || part.id.trim() === '') {
    errors.push('ID papan tidak boleh kosong.');
  }
  if (
    !options?.allowEmptyLabel &&
    (typeof part.label !== 'string' || part.label.trim() === '')
  ) {
    errors.push('Label papan tidak boleh kosong.');
  }

  if (!Number.isFinite(part.width) || part.width <= 0) {
    errors.push('Lebar papan harus angka > 0 mm.');
  }
  if (!Number.isFinite(part.height) || part.height <= 0) {
    errors.push('Tinggi papan harus angka > 0 mm.');
  }
  if (!Number.isFinite(part.thickness) || part.thickness <= 0) {
    errors.push('Tebal papan harus angka > 0 mm.');
  }

  if (
    !Array.isArray(part.position) ||
    part.position.length !== 3 ||
    part.position.some((v) => !Number.isFinite(v))
  ) {
    errors.push('Posisi (x, y, z) harus tiga angka valid.');
  }
  if (
    !Array.isArray(part.rotation) ||
    part.rotation.length !== 3 ||
    part.rotation.some((v) => !Number.isFinite(v))
  ) {
    errors.push('Rotasi (rx, ry, rz) harus tiga angka valid.');
  }

  if (typeof part.materialId !== 'string' || part.materialId.trim() === '') {
    errors.push('Material papan tidak boleh kosong.');
  }
  if (typeof part.allowRotation !== 'boolean') {
    errors.push('Properti allowRotation harus true atau false.');
  }

  return errors;
}

/** Validasi satu papan: { valid, errors }. */
export function validateAssemblyPart(part: AssemblyPart3D): {
  valid: boolean;
  errors: string[];
} {
  const errors = validateAssemblyPartErrors(part);
  return { valid: errors.length === 0, errors };
}

/** Validasi seluruh rakitan termasuk ID duplikat. */
export function validateAssembly(
  parts: readonly AssemblyPart3D[]
): AssemblyValidationResult {
  const errors: string[] = [];
  const invalidPartIds: string[] = [];
  const seenIds = new Set<string>();

  parts.forEach((part, index) => {
    const partErrors = validateAssemblyPartErrors(part);
    if (seenIds.has(part.id)) {
      partErrors.push(`ID "${part.id}" duplikat.`);
    } else {
      seenIds.add(part.id);
    }
    if (partErrors.length > 0) {
      invalidPartIds.push(part.id || `#${index}`);
      const name = part.label?.trim() ? `"${part.label}"` : `#${index + 1}`;
      for (const err of partErrors) {
        errors.push(`Papan ${name}: ${err}`);
      }
    }
  });

  return {
    valid: errors.length === 0,
    errors,
    invalidPartIds,
  };
}
