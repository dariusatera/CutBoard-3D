import type { CabinetMaterialPreset } from '@/src/types/cabinet';

/**
 * Preset material kayu prosedural untuk kanvas 3D.
 * Tidak ada aset eksternal: tekstur digambar di kanvas 2D saat runtime.
 */
export const CABINET_MATERIALS: readonly CabinetMaterialPreset[] = [
  {
    id: 'plywood-meranti',
    label: 'Plywood Meranti',
    baseColor: '#E7C9A0',
    grainColor: '#C79A68',
    roughness: 0.78,
    metalness: 0,
  },
  {
    id: 'mdf-putih',
    label: 'MDF Putih',
    baseColor: '#F1EEE7',
    grainColor: '#D9D4C8',
    roughness: 0.85,
    metalness: 0,
  },
  {
    id: 'oak-natural',
    label: 'Oak Natural',
    baseColor: '#D9B27C',
    grainColor: '#B5884E',
    roughness: 0.7,
    metalness: 0,
  },
  {
    id: 'walnut-gelap',
    label: 'Walnut Gelap',
    baseColor: '#8B5A3C',
    grainColor: '#5C3823',
    roughness: 0.62,
    metalness: 0,
  },
];

export function getCabinetMaterial(materialId: string): CabinetMaterialPreset {
  return (
    CABINET_MATERIALS.find((m) => m.id === materialId) ?? CABINET_MATERIALS[0]
  );
}
