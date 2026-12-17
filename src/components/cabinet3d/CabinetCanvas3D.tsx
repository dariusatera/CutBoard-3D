'use client';

import * as React from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type {
  CabinetBox,
  CabinetConfig,
  CabinetMaterialPreset,
} from '@/src/types/cabinet';
import { CabinetBoxMesh } from './CabinetBoxMesh';
import { CabinetDoorGroup } from './CabinetDoorGroup';

export interface CabinetCanvas3DProps {
  config: CabinetConfig;
  boxes: CabinetBox[];
  material: CabinetMaterialPreset;
  doorsOpen: boolean;
  explodeAmount: number;
  showBackPanel: boolean;
  resetToken: number;
  onToggleDoors: () => void;
}

/** Tekstur kayu prosedural deterministik (digambar di kanvas 2D, tanpa aset eksternal). */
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

  // LCG deterministik dari id material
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

function CabinetScene({
  config,
  boxes,
  material,
  doorsOpen,
  explodeAmount,
  showBackPanel,
  onToggleDoors,
}: Omit<CabinetCanvas3DProps, 'resetToken'>) {
  const baseSize = Math.max(config.width, config.height, config.depth);
  const center: [number, number, number] = [
    config.width / 2,
    config.height / 2,
    config.depth / 2,
  ];
  const { mainMaterial, backMaterial, texture } = React.useMemo(() => {
    const tex = createWoodTexture(material);
    const main = new THREE.MeshStandardMaterial({
      map: tex,
      color: tex ? new THREE.Color('#ffffff') : new THREE.Color(material.baseColor),
      roughness: material.roughness,
      metalness: material.metalness,
    });
    const back = new THREE.MeshStandardMaterial({
      map: tex,
      color: tex
        ? new THREE.Color('#c9ced6')
        : new THREE.Color(material.baseColor).multiplyScalar(0.75),
      roughness: material.roughness,
      metalness: material.metalness,
    });
    return { mainMaterial: main, backMaterial: back, texture: tex };
  }, [material]);

  React.useEffect(() => {
    return () => {
      mainMaterial.dispose();
      backMaterial.dispose();
      texture?.dispose();
    };
  }, [mainMaterial, backMaterial, texture]);

  const explodeDistance = baseSize * 0.18;
  const explodeTarget = Math.max(0, Math.min(1, explodeAmount));

  return (
    <>
      <color attach="background" args={['#f1f5f9']} />
      <ambientLight intensity={0.7} />
      <directionalLight
        position={[config.width * 1.5, config.height * 1.6, config.depth * 2.5]}
        intensity={1.6}
      />
      <directionalLight
        position={[-config.width, config.height * 0.8, -config.depth]}
        intensity={0.5}
      />

      <gridHelper
        args={[baseSize * 3, 12, '#cbd5e1', '#e2e8f0']}
        position={[config.width / 2, -0.5, config.depth / 2]}
      />

      {boxes.map((box) => {
        if (box.isBack && !showBackPanel) return null;
        if (box.partKey === 'door-left' || box.partKey === 'door-right') {
          return (
            <CabinetDoorGroup
              key={box.key}
              box={box}
              hingeX={box.partKey === 'door-left' ? 0 : config.width}
              material={mainMaterial}
              doorsOpen={doorsOpen}
              explodeTarget={explodeTarget}
              explodeDistance={explodeDistance}
              onToggleDoors={onToggleDoors}
            />
          );
        }
        return (
          <CabinetBoxMesh
            key={box.key}
            box={box}
            material={box.isBack ? backMaterial : mainMaterial}
            explodeTarget={explodeTarget}
            explodeDistance={explodeDistance}
          />
        );
      })}

      <OrbitControls
        makeDefault
        target={center}
        enableDamping
        dampingFactor={0.08}
        enableRotate
        enableZoom
        enablePan
        minDistance={baseSize * 0.6}
        maxDistance={baseSize * 6}
        minPolarAngle={0.05}
        maxPolarAngle={Math.PI - 0.05}
      />
    </>
  );
}

export function CabinetCanvas3D({
  config,
  boxes,
  material,
  doorsOpen,
  explodeAmount,
  showBackPanel,
  resetToken,
  onToggleDoors,
}: CabinetCanvas3DProps) {
  const baseSize = Math.max(config.width, config.height, config.depth);
  const center: [number, number, number] = [
    config.width / 2,
    config.height / 2,
    config.depth / 2,
  ];
  const initialCamera: [number, number, number] = [
    center[0] + baseSize * 1.15,
    center[1] + baseSize * 0.45,
    center[2] + baseSize * 1.45,
  ];

  return (
    <Canvas
      key={resetToken}
      dpr={[1, 2]}
      camera={{
        position: initialCamera,
        fov: 35,
        near: Math.max(1, baseSize * 0.01),
        far: baseSize * 40,
      }}
    >
      <CabinetScene
        config={config}
        boxes={boxes}
        material={material}
        doorsOpen={doorsOpen}
        explodeAmount={explodeAmount}
        showBackPanel={showBackPanel}
        onToggleDoors={onToggleDoors}
      />
    </Canvas>
  );
}
