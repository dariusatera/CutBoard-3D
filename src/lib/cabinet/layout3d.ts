import type {
  CabinetBox,
  CabinetConfig,
  Vec3,
} from '@/src/types/cabinet';
import { deriveCabinetDimensions } from './components.ts';
import { validateCabinetConfig } from './validator.ts';

/**
 * Menghitung tata letak 3D tiap papan (1 box per unit, mm).
 * Sumbu: X = kiri→kanan, Y = bawah→atas, Z = belakang→depan.
 * Origin (0,0,0) di pojok kiri-belakang-bawah kabinet luar.
 * Precondition: config sudah valid.
 */
export function cabinetToBoxes(config: CabinetConfig): CabinetBox[] {
  const validation = validateCabinetConfig(config);
  if (!validation.valid) {
    throw new Error(
      `Konfigurasi kabinet tidak valid: ${validation.errors.join(' ')}`
    );
  }

  const W = config.width;
  const D = config.depth;
  const T = config.boardThickness;
  const Tb = config.backPanelThickness;
  const d = deriveCabinetDimensions(config);
  const P = d.plinthHeight;
  const Hc = d.carcassHeight;

  const boxes: CabinetBox[] = [];

  // Sisi kiri & kanan: selalu berpusat di tengah bodi (P + Hc/2)
  // Inset: menempati P..P+Hc; Overlay: menempati P+T..P+Hc-T.
  boxes.push(
    {
      key: 'side-left',
      partKey: 'side-left',
      position: [T / 2, P + Hc / 2, D / 2],
      size: [T, d.sideHeight, D],
      isPlinth: false,
      isBack: false,
    },
    {
      key: 'side-right',
      partKey: 'side-right',
      position: [W - T / 2, P + Hc / 2, D / 2],
      size: [T, d.sideHeight, D],
      isPlinth: false,
      isBack: false,
    }
  );

  // Papan atas & bawah (posisi Y sama untuk inset maupun overlay)
  boxes.push(
    {
      key: 'top',
      partKey: 'top',
      position: [W / 2, P + Hc - T / 2, D / 2],
      size: [d.topBottomWidth, T, D],
      isPlinth: false,
      isBack: false,
    },
    {
      key: 'bottom',
      partKey: 'bottom',
      position: [W / 2, P + T / 2, D / 2],
      size: [d.topBottomWidth, T, D],
      isPlinth: false,
      isBack: false,
    }
  );

  // Papan belakang (menempel di sisi belakang, z = 0..Tb)
  boxes.push({
    key: 'back',
    partKey: 'back',
    position: [W / 2, P + Hc / 2, Tb / 2],
    size: [d.innerWidth, d.innerHeight, Tb],
    isPlinth: false,
    isBack: true,
  });

  // Rak dalam ke-i (i = 1..shelfCount) di batas ruang yang dibagi rata
  for (let i = 1; i <= config.shelfCount; i += 1) {
    const shelfKey = `shelf-${i}` as const;
    boxes.push({
      key: shelfKey,
      partKey: 'shelf',
      position: [W / 2, P + T + i * d.shelfSpace, Tb + (D - Tb) / 2],
      size: [d.shelfWidth, T, d.shelfDepth],
      isPlinth: false,
      isBack: false,
    });
  }

  // Pintu (overlay di muka depan, z = D .. D + T)
  const doorZ = D + T / 2;
  const doorY = P + Hc / 2;
  if (config.doorType === 'single') {
    boxes.push({
      key: 'door-left',
      partKey: 'door-left',
      position: [W / 2, doorY, doorZ],
      size: [d.singleDoorWidth, d.doorHeight, T],
      isPlinth: false,
      isBack: false,
    });
  } else if (config.doorType === 'double') {
    const doorW = d.doubleDoorWidth;
    const G = config.doorGap;
    boxes.push(
      {
        key: 'door-left',
        partKey: 'door-left',
        position: [G + doorW / 2, doorY, doorZ],
        size: [doorW, d.doorHeight, T],
        isPlinth: false,
        isBack: false,
      },
      {
        key: 'door-right',
        partKey: 'door-right',
        position: [W - G - doorW / 2, doorY, doorZ],
        size: [doorW, d.doorHeight, T],
        isPlinth: false,
        isBack: false,
      }
    );
  }

  // Plinth
  if (config.hasPlinth) {
    const recess =
      config.plinthMode === 'recessed' ? config.plinthRecess : 0;
    const sideDepth = D - 2 * recess - 2 * T;
    boxes.push(
      {
        key: 'plinth-front',
        partKey: 'plinth-front',
        position: [W / 2, P / 2, D - recess - T / 2],
        size: [W, P, T],
        isPlinth: true,
        isBack: false,
      },
      {
        key: 'plinth-back',
        partKey: 'plinth-back',
        position: [W / 2, P / 2, recess + T / 2],
        size: [W, P, T],
        isPlinth: true,
        isBack: false,
      },
      {
        key: 'plinth-side-left',
        partKey: 'plinth-side-left',
        position: [T / 2, P / 2, D / 2],
        size: [T, P, sideDepth],
        isPlinth: true,
        isBack: false,
      },
      {
        key: 'plinth-side-right',
        partKey: 'plinth-side-right',
        position: [W - T / 2, P / 2, D / 2],
        size: [T, P, sideDepth],
        isPlinth: true,
        isBack: false,
      }
    );
  }

  return boxes;
}

/** Titik pusat kabinet (mm) untuk target kamera/OrbitControls. */
export function cabinetCenterPoint(config: CabinetConfig): Vec3 {
  return [config.width / 2, config.height / 2, config.depth / 2];
}
