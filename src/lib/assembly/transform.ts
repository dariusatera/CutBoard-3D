import type { Vec3 } from '@/src/types/cabinet';
import type {
  AssemblyBoundingBox,
  AssemblyPart3D,
  GizmoMode,
  SnapStep,
} from '@/src/types/assembly';
import { DEFAULT_NEW_PART_SIZE, EPS, ROTATION_SNAP_DEG } from './constants.ts';

export const GIZMO_MODES: readonly GizmoMode[] = ['translate', 'rotate'];

/** Membulatkan nilai ke kelipatan step. */
export function snapValue(value: number, step: SnapStep): number {
  return Math.round(value / step) * step;
}

/** Membulatkan posisi (x, y, z) ke kelipatan step (mm). */
export function snapPosition(position: Vec3, step: SnapStep): Vec3 {
  return [
    snapValue(position[0], step),
    snapValue(position[1], step),
    snapValue(position[2], step),
  ];
}

/** Menormalisasi sudut derajat ke rentang [0, 360). */
export function normalizeAngleDegrees(deg: number): number {
  const mod = ((deg % 360) + 360) % 360;
  // Hindari -0 dan nilai yang sangat dekat 360 akibat floating point
  const rounded = Math.abs(mod - 360) <= EPS ? 0 : mod;
  return Math.abs(rounded) <= EPS ? 0 : Number(rounded.toFixed(6));
}

/** Menormalisasi rotasi Euler (derajat) setiap sumbu ke [0, 360). */
export function normalizeRotation(rotation: Vec3): Vec3 {
  return [
    normalizeAngleDegrees(rotation[0]),
    normalizeAngleDegrees(rotation[1]),
    normalizeAngleDegrees(rotation[2]),
  ];
}

/** Membulatkan rotasi ke kelipatan stepDeg (default 90°) lalu menormalisasi. */
export function snapRotation(
  rotation: Vec3,
  stepDeg: number = ROTATION_SNAP_DEG
): Vec3 {
  const snapOne = (deg: number) =>
    normalizeAngleDegrees(Math.round(deg / stepDeg) * stepDeg);
  return [snapOne(rotation[0]), snapOne(rotation[1]), snapOne(rotation[2])];
}

/** Menambah 90° (atau degrees) pada satu sumbu rotasi. */
export function rotateBy(
  rotation: Vec3,
  axis: 0 | 1 | 2,
  degrees: number = ROTATION_SNAP_DEG
): Vec3 {
  const next: Vec3 = [rotation[0], rotation[1], rotation[2]];
  next[axis] = normalizeAngleDegrees(rotation[axis] + degrees);
  return next;
}

/** Matriks rotasi Euler XYZ (derajat) yang identik dengan konvensi Three.js. */
export function eulerXyzToMatrix(rotation: Vec3): number[] {
  const [rx, ry, rz] = rotation.map((d) => (d * Math.PI) / 180) as Vec3;
  const a = Math.cos(rx);
  const b = Math.sin(rx);
  const c = Math.cos(ry);
  const d = Math.sin(ry);
  const e = Math.cos(rz);
  const f = Math.sin(rz);

  const ae = a * e;
  const af = a * f;
  const be = b * e;
  const bf = b * f;

  // Row-major 3x3: R = Rx * Ry * Rz
  return [
    c * e,
    -c * f,
    d,
    af + be * d,
    ae - bf * d,
    -b * c,
    bf - ae * d,
    be + af * d,
    a * c,
  ];
}

interface WorldAabb {
  min: Vec3;
  max: Vec3;
}

/**
 * Axis-aligned bounding box dunia untuk satu papan.
 * Precondition: dimensi papan finite dan > 0.
 */
export function getPartWorldAabb(part: AssemblyPart3D): WorldAabb {
  const hx = part.width / 2;
  const hy = part.height / 2;
  const hz = part.thickness / 2;
  const m = eulerXyzToMatrix(part.rotation);

  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];

  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const lx = sx * hx;
        const ly = sy * hy;
        const lz = sz * hz;
        const wx = m[0] * lx + m[1] * ly + m[2] * lz + part.position[0];
        const wy = m[3] * lx + m[4] * ly + m[5] * lz + part.position[1];
        const wz = m[6] * lx + m[7] * ly + m[8] * lz + part.position[2];
        min[0] = Math.min(min[0], wx);
        min[1] = Math.min(min[1], wy);
        min[2] = Math.min(min[2], wz);
        max[0] = Math.max(max[0], wx);
        max[1] = Math.max(max[1], wy);
        max[2] = Math.max(max[2], wz);
      }
    }
  }

  return { min, max };
}

/** Bounding box gabungan seluruh papan valid. Array kosong menghasilkan nol. */
export function getAssemblyBoundingBox(
  parts: readonly AssemblyPart3D[]
): AssemblyBoundingBox {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  let count = 0;

  for (const part of parts) {
    if (
      !Number.isFinite(part.width) ||
      !Number.isFinite(part.height) ||
      !Number.isFinite(part.thickness) ||
      part.width <= 0 ||
      part.height <= 0 ||
      part.thickness <= 0 ||
      part.position.some((v) => !Number.isFinite(v)) ||
      part.rotation.some((v) => !Number.isFinite(v))
    ) {
      continue;
    }
    const aabb = getPartWorldAabb(part);
    for (let i = 0; i < 3; i += 1) {
      min[i] = Math.min(min[i], aabb.min[i]);
      max[i] = Math.max(max[i], aabb.max[i]);
    }
    count += 1;
  }

  if (count === 0) {
    return {
      length: 0,
      width: 0,
      height: 0,
      min: [0, 0, 0],
      max: [0, 0, 0],
    };
  }

  return {
    length: max[0] - min[0],
    width: max[2] - min[2],
    height: max[1] - min[1],
    min,
    max,
  };
}

/** Membuat ID unik berbasis timestamp + counter (deterministik kecuali waktu). */
export function createPartId(existingIds: ReadonlySet<string>): string {
  let counter = 1;
  let id = `asm-${Date.now().toString(36)}-${counter}`;
  while (existingIds.has(id)) {
    counter += 1;
    id = `asm-${Date.now().toString(36)}-${counter}`;
  }
  return id;
}

/** Argumen BoxGeometry untuk papan: [width, height, thickness]. */
export function partToBoxGeometryArgs(
  part: AssemblyPart3D
): [number, number, number] {
  return [part.width, part.height, part.thickness];
}

/**
 * Membuat papan baru default di dekat titik tengah lantai.
 * Dipakai aksi "+ Tambah Papan".
 */
export function createDefaultPart(
  existingIds: ReadonlySet<string>,
  materialId: string,
  index: number
): AssemblyPart3D {
  return {
    id: createPartId(existingIds),
    label: `Papan Baru ${index}`,
    width: DEFAULT_NEW_PART_SIZE.width,
    height: DEFAULT_NEW_PART_SIZE.height,
    thickness: DEFAULT_NEW_PART_SIZE.thickness,
    position: [0, DEFAULT_NEW_PART_SIZE.thickness / 2, 0],
    rotation: [0, 0, 0],
    materialId,
    allowRotation: true,
  };
}

/**
 * Menduplikasi papan dengan ID baru, offset di sumbu X agar tidak menumpuk,
 * dan label bersufiks " (Salinan)".
 */
export function createDuplicatePart(
  part: AssemblyPart3D,
  existingIds: ReadonlySet<string>,
  snapStep: SnapStep
): AssemblyPart3D {
  const offset = Math.max(snapStep, part.thickness + 10);
  return {
    ...part,
    id: createPartId(existingIds),
    label: `${part.label} (Salinan)`,
    position: [part.position[0] + offset, part.position[1], part.position[2]],
    rotation: [part.rotation[0], part.rotation[1], part.rotation[2]],
  };
}
