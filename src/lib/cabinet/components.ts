import type { CabinetComponent, CabinetConfig } from '@/src/types/cabinet';
import { CABINET_PART_META, SHELF_TOLERANCE_MM } from './constants.ts';

/**
 * Dimensi turunan kabinet dari config (murni, tanpa validasi).
 * Rumus mengikuti SPEC_3D.md Bagian 4.
 */
export interface CabinetDerivedDimensions {
  /** Tinggi plinth efektif (0 jika tanpa plinth). */
  plinthHeight: number;
  /** Tinggi bodi kabinet termasuk atap & alas = height - plinthHeight. */
  carcassHeight: number;
  /** Tinggi papan sisi kiri/kanan. */
  sideHeight: number;
  /** Lebar papan atas/bawah. */
  topBottomWidth: number;
  /** Lebar ruang dalam (W - 2T). */
  innerWidth: number;
  /** Tinggi ruang dalam bodi (Hc - 2T). */
  innerHeight: number;
  /** Lebar potong rak dalam. */
  shelfWidth: number;
  /** Tinggi/kedalaman potong rak dalam. */
  shelfDepth: number;
  /** Jarak antar-batas ruang rak (untuk tata letak 3D). */
  shelfSpace: number;
  /** Lebar pintu tunggal. */
  singleDoorWidth: number;
  /** Lebar satu daun pintu ganda. */
  doubleDoorWidth: number;
  /** Tinggi pintu. */
  doorHeight: number;
  /** Lebar plinth sisi kiri/kanan. */
  plinthSideWidth: number;
}

export function deriveCabinetDimensions(
  config: CabinetConfig
): CabinetDerivedDimensions {
  const {
    width: W,
    height: H,
    depth: D,
    boardThickness: T,
    backPanelThickness: Tb,
    topBottomType,
    shelfCount,
    doorGap: G,
    hasPlinth,
    plinthHeight,
  } = config;

  const P = hasPlinth ? plinthHeight : 0;
  const Hc = H - P;
  const sideHeight = topBottomType === 'inset' ? Hc : Hc - 2 * T;
  const topBottomWidth = topBottomType === 'inset' ? W - 2 * T : W;
  const innerWidth = W - 2 * T;
  const innerHeight = Hc - 2 * T;

  return {
    plinthHeight: P,
    carcassHeight: Hc,
    sideHeight,
    topBottomWidth,
    innerWidth,
    innerHeight,
    shelfWidth: innerWidth - SHELF_TOLERANCE_MM,
    shelfDepth: D - Tb - SHELF_TOLERANCE_MM,
    shelfSpace: shelfCount > 0 ? innerHeight / (shelfCount + 1) : 0,
    singleDoorWidth: W - 2 * G,
    doubleDoorWidth: (W - 3 * G) / 2,
    doorHeight: Hc - 2 * G,
    plinthSideWidth: D - 2 * T,
  };
}

function makeComponent(
  key: CabinetComponent['key'],
  width: number,
  height: number,
  quantity: number,
  boardKind: CabinetComponent['boardKind'] = 'main'
): CabinetComponent {
  const meta = CABINET_PART_META[key];
  return {
    key,
    partId: meta.partId,
    label: meta.label,
    boardKind,
    width,
    height,
    quantity,
    allowRotation: meta.allowRotation,
    color: meta.color,
  };
}

/**
 * Memecah konfigurasi kabinet menjadi daftar komponen papan (belum diekspansi quantity).
 * Precondition: config sudah valid (lihat validateCabinetConfig).
 */
export function cabinetToComponents(
  config: CabinetConfig
): CabinetComponent[] {
  const d = deriveCabinetDimensions(config);
  const components: CabinetComponent[] = [];

  // 1-2. Sisi kiri & kanan (serat vertikal -> tidak boleh diputar)
  components.push(
    makeComponent('side-left', config.depth, d.sideHeight, 1),
    makeComponent('side-right', config.depth, d.sideHeight, 1)
  );

  // 3-4. Papan atas & bawah
  components.push(
    makeComponent('top', d.topBottomWidth, config.depth, 1),
    makeComponent('bottom', d.topBottomWidth, config.depth, 1)
  );

  // 5. Papan belakang (bahan papan belakang, serat vertikal)
  components.push(
    makeComponent('back', d.innerWidth, d.innerHeight, 1, 'back')
  );

  // 6. Rak dalam (hanya jika shelfCount > 0)
  if (config.shelfCount > 0) {
    components.push(
      makeComponent('shelf', d.shelfWidth, d.shelfDepth, config.shelfCount)
    );
  }

  // 7-8. Pintu
  if (config.doorType === 'single') {
    components.push(
      makeComponent('door-left', d.singleDoorWidth, d.doorHeight, 1)
    );
  } else if (config.doorType === 'double') {
    components.push(
      makeComponent('door-left', d.doubleDoorWidth, d.doorHeight, 1),
      makeComponent('door-right', d.doubleDoorWidth, d.doorHeight, 1)
    );
  }

  // 9-12. Plinth (hanya jika hasPlinth)
  if (config.hasPlinth) {
    components.push(
      makeComponent('plinth-front', config.width, d.plinthHeight, 1),
      makeComponent('plinth-back', config.width, d.plinthHeight, 1),
      makeComponent('plinth-side-left', d.plinthSideWidth, d.plinthHeight, 1),
      makeComponent('plinth-side-right', d.plinthSideWidth, d.plinthHeight, 1)
    );
  }

  return components;
}
