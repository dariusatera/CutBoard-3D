import type { CutlistProjectState } from '@/src/types/cutlist';
import { DEFAULT_OPTIMIZATION_OPTIONS } from '@/src/lib/optimizer';
import { CURRENT_STATE_VERSION } from '@/src/lib/storage';

export interface ProjectPreset {
  id: string;
  label: string;
  description: string;
  state: CutlistProjectState;
}

export const PROJECT_PRESETS: readonly ProjectPreset[] = [
  {
    id: 'rak-buku-minimalis',
    label: 'Rak Buku Minimalis',
    description: 'Plywood 18mm · 15 komponen rak & sekat',
    state: {
      version: CURRENT_STATE_VERSION,
      projectName: 'Rak Buku Minimalis',
      displayUnit: 'mm',
      stock: {
        id: 'plywood-18',
        name: 'Plywood Meranti 18mm',
        width: 1220,
        height: 2440,
        kerf: 3,
        edgeTrim: 10,
        pricePerSheet: 285000,
      },
      parts: [
        {
          id: 'rb-samping',
          label: 'Panel Samping',
          width: 320,
          height: 1800,
          quantity: 2,
          allowRotation: false,
          color: '#2563EB',
        },
        {
          id: 'rb-ambalan',
          label: 'Ambalan Rak',
          width: 320,
          height: 764,
          quantity: 5,
          allowRotation: true,
          color: '#0D9488',
        },
        {
          id: 'rb-top-bot',
          label: 'Tutup Atas & Bawah',
          width: 320,
          height: 800,
          quantity: 2,
          allowRotation: true,
          color: '#D97706',
        },
        {
          id: 'rb-sekat',
          label: 'Sekat Vertikal',
          width: 300,
          height: 340,
          quantity: 4,
          allowRotation: false,
          color: '#7C3AED',
        },
        {
          id: 'rb-plinth',
          label: 'Kaki Plinth Depan',
          width: 100,
          height: 764,
          quantity: 2,
          allowRotation: true,
          color: '#059669',
        },
      ],
      options: { ...DEFAULT_OPTIMIZATION_OPTIONS },
    },
  },
  {
    id: 'kabinet-dapur-modular',
    label: 'Kabinet Dapur Modular',
    description: 'Blockboard 18mm · 20 komponen kabinet bawah',
    state: {
      version: CURRENT_STATE_VERSION,
      projectName: 'Kabinet Dapur Modular',
      displayUnit: 'mm',
      stock: {
        id: 'blockboard-18',
        name: 'Blockboard 18mm',
        width: 1220,
        height: 2440,
        kerf: 3.2,
        edgeTrim: 10,
        pricePerSheet: 315000,
      },
      parts: [
        {
          id: 'kd-samping',
          label: 'Dinding Kabinet',
          width: 560,
          height: 720,
          quantity: 4,
          allowRotation: false,
          color: '#2563EB',
        },
        {
          id: 'kd-alas',
          label: 'Alas Dasar',
          width: 560,
          height: 1164,
          quantity: 2,
          allowRotation: true,
          color: '#0D9488',
        },
        {
          id: 'kd-pintu',
          label: 'Daun Pintu Kabinet',
          width: 595,
          height: 715,
          quantity: 4,
          allowRotation: false,
          color: '#E11D48',
        },
        {
          id: 'kd-rak',
          label: 'Rak Dalam',
          width: 520,
          height: 1164,
          quantity: 2,
          allowRotation: true,
          color: '#D97706',
        },
        {
          id: 'kd-laci-depan',
          label: 'Muka Laci',
          width: 180,
          height: 595,
          quantity: 4,
          allowRotation: false,
          color: '#7C3AED',
        },
        {
          id: 'kd-brace',
          label: 'Palang Penguat Atas',
          width: 100,
          height: 1164,
          quantity: 4,
          allowRotation: true,
          color: '#059669',
        },
      ],
      options: { ...DEFAULT_OPTIMIZATION_OPTIONS },
    },
  },
  {
    id: 'meja-kerja-workshop',
    label: 'Meja Kerja Workshop',
    description: 'Multiplek Birch 21mm · struktur & laci perkakas',
    state: {
      version: CURRENT_STATE_VERSION,
      projectName: 'Meja Kerja Workshop',
      displayUnit: 'mm',
      stock: {
        id: 'birch-21',
        name: 'Plywood Birch 21mm',
        width: 1220,
        height: 2440,
        kerf: 3,
        edgeTrim: 12,
        pricePerSheet: 460000,
      },
      parts: [
        {
          id: 'mw-top',
          label: 'Top Table Utama',
          width: 750,
          height: 1600,
          quantity: 2,
          allowRotation: false,
          color: '#2563EB',
        },
        {
          id: 'mw-apron',
          label: 'Apron Panjang',
          width: 140,
          height: 1480,
          quantity: 2,
          allowRotation: true,
          color: '#0D9488',
        },
        {
          id: 'mw-kaki',
          label: 'Papan Kaki Samping',
          width: 650,
          height: 820,
          quantity: 2,
          allowRotation: false,
          color: '#D97706',
        },
        {
          id: 'mw-rak-bawah',
          label: 'Rak Bawah Alat',
          width: 580,
          height: 1440,
          quantity: 1,
          allowRotation: true,
          color: '#7C3AED',
        },
        {
          id: 'mw-sekat-laci',
          label: 'Kotak Laci Samping',
          width: 150,
          height: 550,
          quantity: 6,
          allowRotation: true,
          color: '#059669',
        },
      ],
      options: { ...DEFAULT_OPTIMIZATION_OPTIONS },
    },
  },
];

export function clonePresetState(presetId?: string): CutlistProjectState {
  const found =
    PROJECT_PRESETS.find((preset) => preset.id === presetId) ??
    PROJECT_PRESETS[0];
  return {
    ...found.state,
    stock: { ...found.state.stock },
    parts: found.state.parts.map((part) => ({ ...part })),
    options: { ...found.state.options },
  };
}
