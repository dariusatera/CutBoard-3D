'use client';

import * as React from 'react';
import { Canvas } from '@react-three/fiber';
import { Edges, OrbitControls } from '@react-three/drei';
import type { Vec3 } from '@/src/types/cabinet';
import type {
  AssemblyBoundingBox,
  AssemblyPart3D,
  AssemblyViewOptions,
} from '@/src/types/assembly';
import type { DisplayUnit } from '@/src/types/cutlist';
import { getCabinetMaterial } from '@/src/data/cabinetMaterials';
import { validateAssemblyPart } from '@/src/lib/assembly';
import { formatDimension } from '@/src/lib/formatters';
import { AssemblyPartMesh } from './AssemblyPartMesh';
import { AssemblyTransformGizmo } from './AssemblyTransformGizmo';

const DEG_TO_RAD = Math.PI / 180;

export interface AssemblyCanvas3DProps {
  parts: readonly AssemblyPart3D[];
  selectedId: string | null;
  view: AssemblyViewOptions;
  boundingBox: AssemblyBoundingBox;
  displayUnit: DisplayUnit;
  onSelectPart: (id: string | null) => void;
  onCommitTransform: (
    id: string,
    transform: { position: Vec3; rotation: Vec3 }
  ) => void;
}

interface AssemblySceneProps extends Omit<AssemblyCanvas3DProps, 'displayUnit'> {
  dragging: boolean;
  onDraggingChange: (dragging: boolean) => void;
  onGizmoActivity: () => void;
}

function AssemblyScene({
  parts,
  selectedId,
  view,
  boundingBox,
  onSelectPart,
  onCommitTransform,
  dragging,
  onDraggingChange,
  onGizmoActivity,
}: AssemblySceneProps) {
  const validParts = React.useMemo(
    () => parts.filter((p) => validateAssemblyPart(p).valid),
    [parts]
  );
  const selectedPart = validParts.find((p) => p.id === selectedId) ?? null;

  const hasParts = validParts.length > 0;
  const center: [number, number, number] = hasParts
    ? [
        (boundingBox.min[0] + boundingBox.max[0]) / 2,
        (boundingBox.min[1] + boundingBox.max[1]) / 2,
        (boundingBox.min[2] + boundingBox.max[2]) / 2,
      ]
    : [0, 0, 0];

  const baseSize = hasParts
    ? Math.max(boundingBox.length, boundingBox.height, boundingBox.width, 400)
    : 800;

  const gridSize = Math.max(
    2000,
    Math.round((Math.max(boundingBox.length, boundingBox.width) * 2) / 100) * 100
  );
  const gridDivisions = Math.min(200, Math.max(10, Math.round(gridSize / 100)));
  const gridCenter: [number, number, number] = [
    hasParts ? center[0] : 0,
    0,
    hasParts ? center[2] : 0,
  ];

  return (
    <>
      <color attach="background" args={['#f1f5f9']} />
      <ambientLight intensity={0.75} />
      <directionalLight
        position={[baseSize * 1.5, baseSize * 1.8, baseSize * 2]}
        intensity={1.5}
      />
      <directionalLight
        position={[-baseSize, baseSize * 0.8, -baseSize]}
        intensity={0.5}
      />

      {view.showGrid ? (
        <gridHelper
          args={[gridSize, gridDivisions, '#cbd5e1', '#e2e8f0']}
          position={gridCenter}
        />
      ) : null}

      {validParts.map((part) => {
        if (part.id === selectedId) return null;
        const materialPreset = getCabinetMaterial(part.materialId);
        return (
          <group
            key={part.id}
            position={[part.position[0], part.position[1], part.position[2]]}
            rotation={[
              part.rotation[0] * DEG_TO_RAD,
              part.rotation[1] * DEG_TO_RAD,
              part.rotation[2] * DEG_TO_RAD,
            ]}
          >
            <AssemblyPartMesh
              part={part}
              materialPreset={materialPreset}
              selected={false}
              showEdges={view.showEdges}
              onSelect={onSelectPart}
            />
          </group>
        );
      })}

      {selectedPart ? (
        <AssemblyTransformGizmo
          key={selectedPart.id}
          part={selectedPart}
          materialPreset={getCabinetMaterial(selectedPart.materialId)}
          mode={view.gizmoMode}
          snapStep={view.snapStep}
          showEdges={view.showEdges}
          onSelect={onSelectPart}
          onDraggingChange={onDraggingChange}
          onActivity={onGizmoActivity}
          onCommit={onCommitTransform}
        />
      ) : null}

      {hasParts ? (
        <mesh position={center}>
          <boxGeometry
            args={[
              Math.max(boundingBox.length, 1),
              Math.max(boundingBox.height, 1),
              Math.max(boundingBox.width, 1),
            ]}
          />
          <meshBasicMaterial visible={false} />
          <Edges color="#94a3b8" />
        </mesh>
      ) : null}

      <OrbitControls
        makeDefault
        target={center}
        enabled={!dragging}
        enableDamping
        dampingFactor={0.08}
        enableRotate
        enableZoom
        enablePan
        minDistance={baseSize * 0.35}
        maxDistance={baseSize * 6}
        minPolarAngle={0.05}
        maxPolarAngle={Math.PI / 2 - 0.02}
      />
    </>
  );
}

export function AssemblyCanvas3D({
  parts,
  selectedId,
  view,
  boundingBox,
  displayUnit,
  onSelectPart,
  onCommitTransform,
}: AssemblyCanvas3DProps) {
  const [dragging, setDragging] = React.useState(false);
  const lastGizmoActivityRef = React.useRef(0);

  const hasParts = React.useMemo(
    () => parts.some((p) => validateAssemblyPart(p).valid),
    [parts]
  );

  const baseSize = hasParts
    ? Math.max(boundingBox.length, boundingBox.height, boundingBox.width, 400)
    : 800;
  const center: [number, number, number] = hasParts
    ? [
        (boundingBox.min[0] + boundingBox.max[0]) / 2,
        (boundingBox.min[1] + boundingBox.max[1]) / 2,
        (boundingBox.min[2] + boundingBox.max[2]) / 2,
      ]
    : [0, 0, 0];

  const initialCamera: [number, number, number] = [
    center[0] + baseSize * 1.15,
    center[1] + baseSize * 0.45,
    center[2] + baseSize * 1.45,
  ];

  const handleGizmoActivity = React.useCallback(() => {
    lastGizmoActivityRef.current =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
  }, []);

  const handlePointerMissed = React.useCallback(() => {
    const now =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - lastGizmoActivityRef.current < 250) return;
    onSelectPart(null);
  }, [onSelectPart]);

  return (
    <div className="relative h-full w-full">
      {hasParts ? (
        <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-md border border-slate-200 bg-white/90 px-3 py-2 text-xs text-slate-700 shadow-sm backdrop-blur">
          <div className="font-semibold text-slate-900">Dimensi Total</div>
          <div className="mt-0.5 font-mono tabular-nums">
            {formatDimension(boundingBox.length, displayUnit)} (P) ×{' '}
            {formatDimension(boundingBox.width, displayUnit)} (L) ×{' '}
            {formatDimension(boundingBox.height, displayUnit)} (T)
          </div>
        </div>
      ) : (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6 text-center text-sm text-slate-500">
          Kanvas kosong — tambah papan atau pilih template.
        </div>
      )}

      <Canvas
        key={view.resetToken}
        className="no-print"
        dpr={[1, 2]}
        camera={{
          position: initialCamera,
          fov: 35,
          near: Math.max(1, baseSize * 0.01),
          far: baseSize * 40,
        }}
        onPointerMissed={handlePointerMissed}
      >
        <AssemblyScene
          parts={parts}
          selectedId={selectedId}
          view={view}
          boundingBox={boundingBox}
          onSelectPart={onSelectPart}
          onCommitTransform={onCommitTransform}
          dragging={dragging}
          onDraggingChange={setDragging}
          onGizmoActivity={handleGizmoActivity}
        />
      </Canvas>
    </div>
  );
}
