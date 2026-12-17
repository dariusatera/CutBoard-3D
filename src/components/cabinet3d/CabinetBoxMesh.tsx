'use client';

import * as React from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Edges } from '@react-three/drei';
import type { CabinetBox, CabinetPartKey } from '@/src/types/cabinet';

/** Vektor arah exploded view per jenis komponen (deterministik). */
export function explodeVector(partKey: CabinetPartKey): [number, number, number] {
  switch (partKey) {
    case 'side-left':
      return [-1, 0, 0];
    case 'side-right':
      return [1, 0, 0];
    case 'top':
      return [0, 1, 0];
    case 'bottom':
      return [0, -1, 0];
    case 'back':
      return [0, 0, -1];
    case 'shelf':
      return [0, 0, 0.7];
    case 'door-left':
      return [-0.35, 0, 1.4];
    case 'door-right':
      return [0.35, 0, 1.4];
    case 'plinth-front':
      return [0, 0, 1];
    case 'plinth-back':
      return [0, 0, -1];
    case 'plinth-side-left':
      return [-1, 0, 0];
    case 'plinth-side-right':
      return [1, 0, 0];
  }
}

export interface CabinetBoxMeshProps {
  box: CabinetBox;
  material: THREE.Material;
  explodeTarget: number;
  explodeDistance: number;
}

export function CabinetBoxMesh({
  box,
  material,
  explodeTarget,
  explodeDistance,
}: CabinetBoxMeshProps) {
  const groupRef = React.useRef<THREE.Group>(null);
  const progressRef = React.useRef(0);

  useFrame((_, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const next =
      progressRef.current +
      (explodeTarget - progressRef.current) *
        (1 - Math.exp(-delta * 8));
    progressRef.current = next;
    const v = explodeVector(box.partKey);
    const d = explodeDistance * next;
    group.position.set(
      box.position[0] + v[0] * d,
      box.position[1] + v[1] * d,
      box.position[2] + v[2] * d
    );
  });

  return (
    <group
      ref={groupRef}
      position={[box.position[0], box.position[1], box.position[2]]}
    >
      <mesh material={material}>
        <boxGeometry args={[box.size[0], box.size[1], box.size[2]]} />
        <Edges threshold={30} color="#334155" />
      </mesh>
    </group>
  );
}
