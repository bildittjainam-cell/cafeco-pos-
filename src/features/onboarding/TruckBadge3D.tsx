import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, RoundedBox, Text } from '@react-three/drei';
import type * as THREE from 'three';

function BadgeTruck({ brandName }: { brandName: string }) {
  const ref = useRef<THREE.Group>(null);
  const displayTitle = (brandName.trim() || 'YOUR TRUCK').slice(0, 14).toUpperCase();

  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y = -0.35 + Math.sin(state.clock.getElapsedTime() * 0.8) * 0.18 + state.pointer.x * 0.2;
    }
  });

  return (
    <group ref={ref} position={[0, -0.2, 0]}>
      {/* Body */}
      <RoundedBox args={[2.3, 1.15, 1.1]} radius={0.07} position={[0, 0.65, 0]} castShadow>
        <meshStandardMaterial color="#FFFFFF" roughness={0.65} />
      </RoundedBox>
      {/* Cab */}
      <RoundedBox args={[0.65, 0.8, 1.04]} radius={0.06} position={[1.4, 0.48, 0]} castShadow>
        <meshStandardMaterial color="#FAF9F6" roughness={0.65} />
      </RoundedBox>
      {/* Live Roof Signage */}
      <RoundedBox args={[1.7, 0.3, 0.12]} radius={0.03} position={[-0.05, 1.38, 0.4]} castShadow>
        <meshStandardMaterial color="#1C1B1E" roughness={0.5} />
      </RoundedBox>
      <Text
        position={[-0.05, 1.38, 0.47]}
        fontSize={0.12}
        maxWidth={1.55}
        color="#FAF9F6"
        anchorX="center"
        anchorY="middle"
      >
        {displayTitle}
      </Text>
      {/* Terracotta Accent Awning */}
      <RoundedBox
        args={[1.5, 0.07, 0.44]}
        radius={0.02}
        position={[-0.1, 1.04, 0.68]}
        rotation={[0.35, 0, 0]}
        castShadow
      >
        <meshStandardMaterial color="#D96B27" roughness={0.5} />
      </RoundedBox>
      {/* Serving Window */}
      <mesh position={[-0.1, 0.72, 0.56]}>
        <boxGeometry args={[1.38, 0.5, 0.03]} />
        <meshStandardMaterial color="#1C1B1E" roughness={0.6} />
      </mesh>
      {/* Wheels */}
      {[
        [-0.7, 0.18, 0.55],
        [-0.7, 0.18, -0.55],
        [1.15, 0.18, 0.55],
        [1.15, 0.18, -0.55],
      ].map(([x, y, z], idx) => (
        <mesh key={idx} position={[x, y, z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 0.13, 20]} />
          <meshStandardMaterial color="#1C1B1E" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

export function TruckBadge3D({ brandName }: { brandName: string }) {
  return (
    <div className="relative h-52 w-full rounded-xl border border-border bg-canvas overflow-hidden">
      <div className="pointer-events-none absolute left-3 top-2.5 z-10 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[10px] font-mono font-semibold text-ink-muted">
        3D BRAND BADGE
      </div>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [2.5, 1.7, 3.4], fov: 35 }}>
        <color attach="background" args={['#FAF9F6']} />
        <ambientLight intensity={0.85} />
        <directionalLight position={[4, 6, 4]} intensity={1.05} castShadow />
        <BadgeTruck brandName={brandName} />
        <ContactShadows position={[0, -0.18, 0]} opacity={0.25} scale={6} blur={2} far={2} color="#1C1B1E" />
      </Canvas>
    </div>
  );
}
