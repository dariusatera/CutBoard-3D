import type {
  CabinetConfig,
  CabinetValidationResult,
} from '@/src/types/cabinet';
import {
  CABINET_LIMITS,
  DOOR_TYPES,
  EPS,
  PLINTH_MODES,
  TOP_BOTTOM_TYPES,
} from './constants.ts';
import { deriveCabinetDimensions } from './components.ts';

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Validasi konfigurasi kabinet sesuai SPEC_3D.md Bagian 3.2 & 4.
 */
export function validateCabinetConfig(
  config: CabinetConfig
): CabinetValidationResult {
  const errors: string[] = [];

  const numericFields: Array<[string, number, string]> = [
    ['width', config.width, 'Lebar kabinet'],
    ['height', config.height, 'Tinggi kabinet'],
    ['depth', config.depth, 'Kedalaman kabinet'],
    ['boardThickness', config.boardThickness, 'Tebal triplek utama'],
    ['backPanelThickness', config.backPanelThickness, 'Tebal papan belakang'],
    ['doorGap', config.doorGap, 'Celah pintu'],
    ['plinthHeight', config.plinthHeight, 'Tinggi plinth'],
    ['plinthRecess', config.plinthRecess, 'Kedalaman reses plinth'],
  ];

  for (const [field, value, label] of numericFields) {
    if (!isFiniteNumber(value)) {
      errors.push(`${label} (${field}) harus berupa angka yang valid.`);
    }
  }

  const widthOk = isFiniteNumber(config.width) && config.width > 0;
  if (isFiniteNumber(config.width) && !widthOk) {
    errors.push('Lebar kabinet harus lebih dari 0 mm.');
  }
  const heightOk = isFiniteNumber(config.height) && config.height > 0;
  if (isFiniteNumber(config.height) && !heightOk) {
    errors.push('Tinggi kabinet harus lebih dari 0 mm.');
  }
  const depthOk = isFiniteNumber(config.depth) && config.depth > 0;
  if (isFiniteNumber(config.depth) && !depthOk) {
    errors.push('Kedalaman kabinet harus lebih dari 0 mm.');
  }

  if (isFiniteNumber(config.boardThickness) && config.boardThickness <= 0) {
    errors.push('Tebal triplek utama harus lebih dari 0 mm.');
  }
  if (
    isFiniteNumber(config.backPanelThickness) &&
    config.backPanelThickness <= 0
  ) {
    errors.push('Tebal papan belakang harus lebih dari 0 mm.');
  }

  // Enumerasi & integer
  if (!TOP_BOTTOM_TYPES.includes(config.topBottomType)) {
    errors.push("Tipe konstruksi atas/bawah harus 'inset' atau 'overlay'.");
  }
  if (!DOOR_TYPES.includes(config.doorType)) {
    errors.push("Tipe pintu harus 'none', 'single', atau 'double'.");
  }
  if (!PLINTH_MODES.includes(config.plinthMode)) {
    errors.push("Mode plinth harus 'flush' atau 'recessed'.");
  }
  if (
    !Number.isInteger(config.shelfCount) ||
    config.shelfCount < CABINET_LIMITS.minShelfCount ||
    config.shelfCount > CABINET_LIMITS.maxShelfCount
  ) {
    errors.push(
      `Jumlah rak dalam harus bilangan bulat ${CABINET_LIMITS.minShelfCount}–${CABINET_LIMITS.maxShelfCount}.`
    );
  }
  if (typeof config.hasPlinth !== 'boolean') {
    errors.push('Opsi plinth harus bernilai true atau false.');
  }
  if (isFiniteNumber(config.doorGap) && config.doorGap < 0) {
    errors.push('Celah pintu tidak boleh negatif.');
  }

  // Plinth
  if (isFiniteNumber(config.plinthHeight)) {
    if (config.plinthHeight < 0) {
      errors.push('Tinggi plinth tidak boleh negatif.');
    }
    if (config.hasPlinth && config.plinthHeight <= 0) {
      errors.push('Tinggi plinth harus lebih dari 0 mm jika plinth aktif.');
    }
    if (
      config.hasPlinth &&
      heightOk &&
      config.plinthHeight >= config.height
    ) {
      errors.push('Tinggi plinth harus lebih kecil dari tinggi kabinet.');
    }
  }

  if (!widthOk || !heightOk || !depthOk) {
    return { valid: errors.length === 0, errors };
  }

  if (
    !isFiniteNumber(config.boardThickness) ||
    config.boardThickness <= 0 ||
    !isFiniteNumber(config.backPanelThickness) ||
    config.backPanelThickness <= 0
  ) {
    return { valid: errors.length === 0, errors };
  }

  const W = config.width;
  const H = config.height;
  const D = config.depth;
  const T = config.boardThickness;
  const Tb = config.backPanelThickness;
  const G = config.doorGap;

  if (!isFiniteNumber(G) || G < 0) {
    return { valid: errors.length === 0, errors };
  }

  const d = deriveCabinetDimensions(config);

  // Dimensi dalam & kerangka
  if (D <= T) {
    errors.push('Kedalaman kabinet harus lebih besar dari tebal triplek utama.');
  }
  if (D - Tb <= EPS) {
    errors.push(
      'Kedalaman kabinet harus lebih besar dari tebal papan belakang.'
    );
  }
  if (W - 2 * T <= EPS) {
    errors.push(
      'Lebar kabinet terlalu kecil: lebar luar harus lebih besar dari 2 × tebal triplek.'
    );
  }
  if (d.carcassHeight <= 2 * T + EPS) {
    errors.push(
      'Tinggi bodi kabinet (tinggi − plinth) harus lebih besar dari 2 × tebal triplek.'
    );
  }
  if (d.topBottomWidth <= EPS) {
    errors.push('Lebar papan atas/bawah harus lebih dari 0 mm.');
  }
  if (d.sideHeight <= EPS) {
    errors.push('Tinggi papan sisi harus lebih dari 0 mm.');
  }

  // Rak dalam
  if (config.shelfCount > 0 && d.innerWidth > EPS && d.innerHeight > EPS) {
    if (d.shelfWidth <= EPS) {
      errors.push('Lebar rak dalam harus lebih dari 0 mm.');
    }
    if (d.shelfDepth <= EPS) {
      errors.push(
        'Kedalaman rak dalam harus lebih dari 0 mm: kurangi tebal papan belakang atau tambah kedalaman.'
      );
    }
    if (d.shelfSpace < T - EPS) {
      errors.push(
        'Ruang dalam tidak cukup untuk jumlah rak yang diminta (jarak antar-rak lebih kecil dari tebal papan).'
      );
    }
  }

  // Pintu
  if (config.doorType === 'single') {
    if (d.singleDoorWidth <= EPS) {
      errors.push('Lebar pintu tunggal harus lebih dari 0 mm.');
    }
    if (d.doorHeight <= EPS) {
      errors.push('Tinggi pintu harus lebih dari 0 mm.');
    }
  } else if (config.doorType === 'double') {
    if (d.doubleDoorWidth <= EPS) {
      errors.push('Lebar satu daun pintu ganda harus lebih dari 0 mm.');
    }
    if (d.doorHeight <= EPS) {
      errors.push('Tinggi pintu harus lebih dari 0 mm.');
    }
  }

  // Plinth
  if (config.hasPlinth) {
    if (d.plinthSideWidth <= EPS) {
      errors.push('Lebar plinth sisi harus lebih dari 0 mm.');
    }
    if (config.plinthMode === 'recessed') {
      if (!isFiniteNumber(config.plinthRecess) || config.plinthRecess < 0) {
        errors.push('Kedalaman reses plinth tidak boleh negatif.');
      } else if (config.plinthRecess > (D - 2 * T) / 2 + EPS) {
        errors.push(
          'Kedalaman reses plinth terlalu besar: maksimal setengah dari (kedalaman − 2 × tebal triplek).'
        );
      }
    }
  } else if (
    isFiniteNumber(config.plinthRecess) &&
    config.plinthRecess < 0
  ) {
    errors.push('Kedalaman reses plinth tidak boleh negatif.');
  }

  return { valid: errors.length === 0, errors };
}
