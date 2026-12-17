'use client';

import * as React from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import type { CabinetBox } from '@/src/types/cabinet';
import { explodeVector } from './CabinetBoxMesh';

export interface CabinetDoorGroupProps {
  box: CabinetBox;
  /** Titik engsel (x = 0 untuk kiri, x = width untuk kanan), mm. */
  hingeX: number;
  material: THREE.Material;
  doorsOpen: boolean;
  explodeTarget: number;
  explodeDistance: number;
  onToggleDoors: () => void;
}

const OPEN_ANGLE = Math.PI * 0.55;

export function CabinetDoorGroup({
  box,
  hingeX,
  material,
  doorsOpen,
  explodeTarget,
  explodeDistance,
  onToggleDoors,
}: CabinetDoorGroupProps) {
  const side: 'left' | 'right' =
    box.partKey === 'door-right' ? 'right' : 'left';
  const pivotRef = React.useRef<THREE.Group>(null);
  const progressRef = React.useRef(0);
  const angleRef = React.useRef(0);
  const targetAngle = doorsOpen ? (side === 'left' ? -OPEN_ANGLE : OPEN_ANGLE) : 0;

  useFrame((_, delta) => {
    const pivot = pivotRef.current;
    if (!pivot) return;

    const k = 1 - Math.exp(-delta * 8);
    progressRef.current += (explodeTarget - progressRef.current) * k;
    angleRef.current += (targetAngle - angleRef.current) * k;

    const v = explodeVector(box.partKey);
    const d = explodeDistance * progressRef.current;
    pivot.position.set(
      hingeX + v[0] * d,
      box.position[1] + v[1] * d,
      box.position[2] - box.size[2] / 2 + v[2] * d
    );
    pivot.rotation.y = angleRef.current;
  });

  // Posisi mesh relatif terhadap pivot engsel
  const relX = box.position[0] - hingeX;
  const relZ = box.size[2] / 2;

  return (
    <group
      ref={pivotRef}
      position={[hingeX, box.position[1], box.position[2] - box.size[2] / 2]}
    >
      <mesh
        position={[relX, 0, relZ]}
        material={material}
        onClick={(e) => {
          e.stopPropagation();
          onToggleDoors();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
        }}
      >
        <boxGeometry args={[box.size[0], box.size[1], box.size[2]]} />
        <Edges threshold={30} color="#334155" />
      </mesh>
    </group>
  );
}
