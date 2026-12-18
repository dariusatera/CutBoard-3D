'use client';

import * as React from 'react';
import * as THREE from 'three';
import { Edges } from '@react-three/drei';
import type { AssemblyPart3D } from '@/src/types/assembly';
import type { CabinetMaterialPreset } from '@/src/types/cabinet';
import { partToBoxGeometryArgs } from '@/src/lib/assembly';

/** Tekstur kayu prosedural deterministik per material (tanpa aset eksternal). */
const textureCache = new Map<string, THREE.Texture | null>();

function createWoodTexture(preset: CabinetMaterialPreset): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = preset.baseColor;
  ctx.fillRect(0, 0, size, size);

  let seed = 5381;
  for (let i = 0; i < preset.id.length; i += 1) {
    seed = (seed * 33 + preset.id.charCodeAt(i)) % 2147483647;
  }
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  ctx.strokeStyle = preset.grainColor;
  const lineCount = 64;
  for (let i = 0; i < lineCount; i += 1) {
    const x = (i / lineCount) * size + (rand() - 0.5) * 2;
    ctx.globalAlpha = 0.12 + rand() * 0.22;
    ctx.lineWidth = 0.6 + rand() * 1.8;
    const amp = 2 + rand() * 4;
    const phase = rand() * Math.PI * 2;
    ctx.beginPath();
    for (let y = 0; y <= size; y += 8) {
      const px = x + Math.sin((y / size) * Math.PI * 2 + phase) * amp;
      if (y === 0) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function getWoodTexture(
  preset: CabinetMaterialPreset
): THREE.Texture | null {
  if (!textureCache.has(preset.id)) {
    textureCache.set(preset.id, createWoodTexture(preset));
  }
  return textureCache.get(preset.id) ?? null;
}

/** Variasi kecerahan deterministik 0.92–1.0 dari hash ID papan. */
function brightnessFromId(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const normalized = (hash >>> 0) / 4294967295;
  return 0.92 + normalized * 0.08;
}

export interface AssemblyPartMeshProps {
  part: AssemblyPart3D;
  materialPreset: CabinetMaterialPreset;
  selected: boolean;
  showEdges: boolean;
  onSelect: (id: string) => void;
}

export function AssemblyPartMesh({
  part,
  materialPreset,
  selected,
  showEdges,
  onSelect,
}: AssemblyPartMeshProps) {
  const texture = getWoodTexture(materialPreset);

  const meshMaterial = React.useMemo(() => {
    const base = new THREE.Color(part.color ?? materialPreset.baseColor);
    base.multiplyScalar(brightnessFromId(part.id));
    return new THREE.MeshStandardMaterial({
      map: texture,
      color: texture ? (part.color ? base : new THREE.Color('#ffffff')) : base,
      roughness: materialPreset.roughness,
      metalness: materialPreset.metalness,
    });
  }, [part.color, part.id, materialPreset, texture]);

  React.useEffect(() => {
    return () => {
      meshMaterial.dispose();
    };
  }, [meshMaterial]);

  return (
    <mesh
      material={meshMaterial}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(part.id);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        if (typeof document !== 'undefined') {
          document.body.style.cursor = 'pointer';
        }
      }}
      onPointerOut={() => {
        if (typeof document !== 'undefined') {
          document.body.style.cursor = '';
        }
      }}
    >
      <boxGeometry args={partToBoxGeometryArgs(part)} />
      {showEdges || selected ? (
        <Edges threshold={30} color={selected ? '#2563EB' : '#334155'} />
      ) : null}
    </mesh>
  );
}
