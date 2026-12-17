import type { CutPart } from '@/src/types/cutlist';
import type { CabinetComponent, CabinetConfig } from '@/src/types/cabinet';
import { cabinetToComponents } from './components.ts';
import { validateCabinetConfig } from './validator.ts';

/**
 * Mengonversi daftar komponen kabinet menjadi CutPart[] tanpa pembulatan.
 */
export function componentsToCutParts(
  components: readonly CabinetComponent[]
): CutPart[] {
  return components.map((c) => ({
    id: c.partId,
    label: c.label,
    width: c.width,
    height: c.height,
    quantity: c.quantity,
    allowRotation: c.allowRotation,
    color: c.color,
  }));
}

/**
 * Entry point publik: memecah config kabinet menjadi CutPart[] siap pakai.
 * Melempar Error jika config tidak valid.
 */
export function cabinetToCutParts(config: CabinetConfig): CutPart[] {
  const validation = validateCabinetConfig(config);
  if (!validation.valid) {
    throw new Error(
      `Konfigurasi kabinet tidak valid: ${validation.errors.join(' ')}`
    );
  }
  return componentsToCutParts(cabinetToComponents(config));
}
