/*!
 * Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';

function ListeningFieldScene({ mode = 'drift' }: { mode?: 'hero' | 'drift' | 'settle' }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const groupRef = useRef<THREE.Group>(null);
  const count = 90;

  const { positions, phases, dummy, colors } = useMemo(() => {
    const pos: Array<[number, number, number]> = [];
    const ph: number[] = [];
    const cols: THREE.Color[] = [];
    const goodColor = new THREE.Color('#3FCB8B');
    const primaryColor = new THREE.Color('#5B9BFF');
    const agentColor = new THREE.Color('#7FD1C1');

    for (let i = 0; i < count; i++) {
      const r = 1.6 + (i % 5) * 0.55;
      const angle = (i / count) * Math.PI * 2 * 3;
      const y = ((i % 7) - 3) * 0.36;
      pos.push([Math.cos(angle) * r, y, Math.sin(angle) * r]);
      ph.push(i * 0.37);
      cols.push(i % 9 === 0 ? primaryColor : i % 3 === 0 ? agentColor : goodColor);
    }
    return { positions: pos, phases: ph, dummy: new THREE.Object3D(), colors: cols };
  }, []);

  const alertColor = useMemo(() => new THREE.Color('#FF6B6B'), []);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = t * (mode === 'hero' ? 0.12 : 0.08);
      if (mode === 'drift') {
        groupRef.current.rotation.x = THREE.MathUtils.clamp(state.pointer.y * 0.1, -0.1, 0.1);
      }
    }
    const mesh = meshRef.current;
    if (!mesh) return;

    const alertIdx = Math.floor(t * 0.6) % count;

    for (let i = 0; i < count; i++) {
      const [x, y, z] = positions[i];
      const bob = Math.sin(t * 0.9 + phases[i]) * 0.08;
      dummy.position.set(x, y + bob, z);
      const isAlert = i === alertIdx && mode !== 'settle';
      const s = isAlert ? 0.095 : 0.048;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, isAlert ? alertColor : colors[i]);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  return (
    <group ref={groupRef}>
      {/* Central 3 agent nodes */}
      {[
        [-0.7, 0.2, 0],
        [0.7, -0.15, 0.3],
        [0, 0.45, -0.5],
      ].map((pos, idx) => (
        <mesh key={idx} position={pos as [number, number, number]}>
          <sphereGeometry args={[0.16, 20, 20]} />
          <meshStandardMaterial color="#5B9BFF" roughness={0.35} metalness={0.2} />
        </mesh>
      ))}
      <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshBasicMaterial />
      </instancedMesh>
    </group>
  );
}

function StaticFieldFallback({ className = '' }: { className?: string }) {
  return (
    <div
      className={`relative w-full h-full rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--line)] overflow-hidden flex items-center justify-center ${className}`}
      aria-label="Kivi listening field visualization"
    >
      <svg viewBox="0 0 420 260" className="w-full h-full" fill="none">
        <circle cx="210" cy="130" r="95" stroke="var(--line)" strokeWidth="1" strokeDasharray="4 4" />
        <circle cx="210" cy="130" r="56" stroke="var(--line)" strokeWidth="1" />
        <line x1="165" y1="120" x2="255" y2="140" stroke="var(--primary)" strokeWidth="1" strokeOpacity="0.4" />
        <line x1="210" y1="90" x2="295" y2="95" stroke="var(--failing)" strokeWidth="1.25" strokeOpacity="0.7" />
        <circle cx="165" cy="120" r="7" fill="var(--primary)" />
        <circle cx="255" cy="140" r="7" fill="var(--primary)" />
        <circle cx="210" cy="90" r="7" fill="var(--primary)" />
        <circle cx="295" cy="95" r="5" fill="var(--failing)" />
        <circle cx="135" cy="160" r="4" fill="var(--good)" />
        <circle cx="280" cy="175" r="4" fill="var(--good)" />
        <circle cx="180" cy="65" r="4" fill="var(--agent)" />
        <circle cx="245" cy="70" r="4" fill="var(--good)" />
      </svg>
    </div>
  );
}

export function ListeningField3D({
  mode = 'drift',
  className = 'w-full h-[320px]',
}: {
  mode?: 'hero' | 'drift' | 'settle';
  className?: string;
}) {
  const [canUseWebGL, setCanUseWebGL] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lowMem = (navigator as any).deviceMemory && (navigator as any).deviceMemory <= 4;
    const saveData = (navigator as any).connection?.saveData;
    if (reduced || lowMem || saveData) {
      setCanUseWebGL(false);
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      setCanUseWebGL(Boolean(gl));
    } catch {
      setCanUseWebGL(false);
    }
  }, []);

  if (!canUseWebGL) {
    return <StaticFieldFallback className={className} />;
  }

  return (
    <div
      className={`relative rounded-[var(--radius-lg)] bg-[var(--surface)] border border-[var(--line)] overflow-hidden ${className}`}
      aria-label="Kivi 3D listening field"
    >
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 1.4, 5.2], fov: 42 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.7} />
        <directionalLight position={[4, 6, 4]} intensity={1.1} />
        <ListeningFieldScene mode={mode} />
      </Canvas>
    </div>
  );
}
