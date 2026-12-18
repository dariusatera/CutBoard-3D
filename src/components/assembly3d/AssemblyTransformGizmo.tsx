'use client';

import * as React from 'react';
import * as THREE from 'three';
import { TransformControls } from '@react-three/drei';
import type { Vec3 } from '@/src/types/cabinet';
import type { AssemblyPart3D, GizmoMode, SnapStep } from '@/src/types/assembly';
import type { CabinetMaterialPreset } from '@/src/types/cabinet';
import { ROTATION_SNAP_DEG } from '@/src/lib/assembly';
import { AssemblyPartMesh } from './AssemblyPartMesh';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export interface AssemblyTransformGizmoProps {
  part: AssemblyPart3D;
  materialPreset: CabinetMaterialPreset;
  mode: GizmoMode;
  snapStep: SnapStep;
  showEdges: boolean;
  onSelect: (id: string) => void;
  onDraggingChange: (dragging: boolean) => void;
  onActivity: () => void;
  onCommit: (
    id: string,
    transform: { position: Vec3; rotation: Vec3 }
  ) => void;
}

export function AssemblyTransformGizmo({
  part,
  materialPreset,
  mode,
  snapStep,
  showEdges,
  onSelect,
  onDraggingChange,
  onActivity,
  onCommit,
}: AssemblyTransformGizmoProps) {
  const anchorRef = React.useRef<THREE.Group | null>(null);

  const handleMouseDown = React.useCallback(() => {
    onDraggingChange(true);
    onActivity();
  }, [onActivity, onDraggingChange]);

  const handleMouseUp = React.useCallback(() => {
    onDraggingChange(false);
    onActivity();
    const object = anchorRef.current?.parent;
    if (!object) return;
    const position: Vec3 = [
      object.position.x,
      object.position.y,
      object.position.z,
    ];
    const rotation: Vec3 = [
      object.rotation.x * RAD_TO_DEG,
      object.rotation.y * RAD_TO_DEG,
      object.rotation.z * RAD_TO_DEG,
    ];
    onCommit(part.id, { position, rotation });
  }, [onActivity, onCommit, onDraggingChange, part.id]);

  const rotationRadians: [number, number, number] = [
    part.rotation[0] * DEG_TO_RAD,
    part.rotation[1] * DEG_TO_RAD,
    part.rotation[2] * DEG_TO_RAD,
  ];

  return (
    <TransformControls
      mode={mode}
      position={[part.position[0], part.position[1], part.position[2]]}
      rotation={rotationRadians}
      translationSnap={mode === 'translate' ? snapStep : null}
      rotationSnap={mode === 'rotate' ? ROTATION_SNAP_DEG * DEG_TO_RAD : null}
      space="world"
      size={0.9}
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
    >
      <group ref={anchorRef}>
        <AssemblyPartMesh
          part={part}
          materialPreset={materialPreset}
          selected
          showEdges={showEdges}
          onSelect={onSelect}
        />
      </group>
    </TransformControls>
  );
}
