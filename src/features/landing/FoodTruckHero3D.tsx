import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Float, RoundedBox, Text } from '@react-three/drei';
import type * as THREE from 'three';

function FoodTruckScene() {
  const groupRef = useRef<THREE.Group>(null);
  const ticketRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      // Subtle mouse parallax + gentle idle breathing
      const targetRotY = -0.45 + state.pointer.x * 0.28;
      const targetRotX = 0.08 - state.pointer.y * 0.12;
      groupRef.current.rotation.y += (targetRotY - groupRef.current.rotation.y) * Math.min(1, delta * 4);
      groupRef.current.rotation.x += (targetRotX - groupRef.current.rotation.x) * Math.min(1, delta * 4);
    }
    if (ticketRef.current) {
      // Live order ticket popping up gently from the counter
      ticketRef.current.position.y = 0.48 + Math.sin(t * 2.2) * 0.08;
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.25, 0]} rotation={[0.08, -0.45, 0]}>
      {/* Main Food Truck Chassis */}
      <RoundedBox args={[3.1, 1.55, 1.45]} radius={0.08} smoothness={4} position={[0, 0.85, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#FFFFFF" roughness={0.65} metalness={0.05} />
      </RoundedBox>

      {/* Cab Front */}
      <RoundedBox args={[0.85, 1.05, 1.38]} radius={0.08} smoothness={4} position={[1.85, 0.6, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#FAF9F6" roughness={0.65} metalness={0.05} />
      </RoundedBox>

      {/* Cab Windshield */}
      <RoundedBox args={[0.08, 0.48, 1.15]} radius={0.02} position={[2.26, 0.82, 0]}>
        <meshStandardMaterial color="#1C1B1E" roughness={0.25} metalness={0.1} />
      </RoundedBox>

      {/* Roof Signboard */}
      <RoundedBox args={[1.9, 0.34, 0.14]} radius={0.03} position={[-0.1, 1.8, 0.55]} castShadow>
        <meshStandardMaterial color="#1C1B1E" roughness={0.5} />
      </RoundedBox>
      <Text
        position={[-0.1, 1.8, 0.63]}
        fontSize={0.16}
        color="#FAF9F6"
        anchorX="center"
        anchorY="middle"
        letterSpacing={0.08}
      >
        CAFYCO
      </Text>

      {/* Serving Window Recess */}
      <mesh position={[-0.15, 0.92, 0.73]}>
        <boxGeometry args={[1.85, 0.75, 0.04]} />
        <meshStandardMaterial color="#1C1B1E" roughness={0.7} />
      </mesh>

      {/* Terracotta Awning (#D96B27) */}
      <group position={[-0.15, 1.36, 0.92]} rotation={[0.38, 0, 0]}>
        <RoundedBox args={[2.0, 0.08, 0.55]} radius={0.02} castShadow>
          <meshStandardMaterial color="#D96B27" roughness={0.55} />
        </RoundedBox>
      </group>

      {/* Serving Counter Shelf */}
      <RoundedBox args={[2.05, 0.07, 0.36]} radius={0.02} position={[-0.15, 0.52, 0.88]} castShadow>
        <meshStandardMaterial color="#E4E1E6" roughness={0.5} />
      </RoundedBox>

      {/* POS Tablet on Counter */}
      <group position={[-0.65, 0.72, 0.88]} rotation={[-0.25, 0.15, 0]}>
        <RoundedBox args={[0.42, 0.3, 0.03]} radius={0.02} castShadow>
          <meshStandardMaterial color="#1C1B1E" roughness={0.4} />
        </RoundedBox>
        <mesh position={[0, 0, 0.017]}>
          <planeGeometry args={[0.36, 0.24]} />
          <meshStandardMaterial color="#FFFFFF" roughness={0.3} />
        </mesh>
        {/* Active Accent Bar on Tablet Screen */}
        <mesh position={[0.1, 0, 0.019]}>
          <planeGeometry args={[0.11, 0.2]} />
          <meshStandardMaterial color="#D96B27" roughness={0.4} />
        </mesh>
      </group>

      {/* Live Order Ticket Popping Up (#42) */}
      <group ref={ticketRef} position={[0.45, 0.5, 0.88]}>
        <Float speed={2} rotationIntensity={0.08} floatIntensity={0.12}>
          <RoundedBox args={[0.38, 0.46, 0.025]} radius={0.02} castShadow>
            <meshStandardMaterial color="#FFFFFF" roughness={0.5} />
          </RoundedBox>
          <mesh position={[0, 0.15, 0.015]}>
            <planeGeometry args={[0.3, 0.08]} />
            <meshStandardMaterial color="#FFEDE6" />
          </mesh>
          <Text position={[0, 0.02, 0.016]} fontSize={0.12} color="#D96B27" anchorX="center" anchorY="middle">
            #42
          </Text>
          <Text position={[0, -0.12, 0.016]} fontSize={0.055} color="#2E7D32" anchorX="center" anchorY="middle">
            READY
          </Text>
        </Float>
      </group>

      {/* 4 Matte Wheels */}
      {[
        [-0.95, 0.22, 0.72],
        [-0.95, 0.22, -0.72],
        [1.55, 0.22, 0.72],
        [1.55, 0.22, -0.72],
      ].map(([x, y, z], i) => (
        <group key={i} position={[x, y, z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.26, 0.26, 0.16, 24]} />
          <meshStandardMaterial color="#1C1B1E" roughness={0.8} />
          <mesh>
            <cylinderGeometry args={[0.13, 0.13, 0.17, 16]} />
            <meshStandardMaterial color="#E4E1E6" roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* Chassis Trim */}
      <mesh position={[0.25, 0.18, 0]}>
        <boxGeometry args={[3.7, 0.1, 1.32]} />
        <meshStandardMaterial color="#E4E1E6" roughness={0.6} />
      </mesh>
    </group>
  );
}

export function FoodTruckHero3D() {
  return (
    <div className="relative h-[340px] sm:h-[420px] w-full rounded-2xl border border-border bg-canvas overflow-hidden">
      <div className="pointer-events-none absolute left-4 top-4 z-10 flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-[11px] font-mono font-semibold text-ink-muted">
        <span className="h-2 w-2 rounded-full bg-success" />
        LIVE 3D PREVIEW · MOVE CURSOR
      </div>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [3.2, 2.2, 4.4], fov: 36 }}
        gl={{ antialias: true, alpha: true }}
      >
        <color attach="background" args={['#FAF9F6']} />
        <ambientLight intensity={0.85} />
        <directionalLight
          position={[5, 8, 5]}
          intensity={1.1}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />
        <directionalLight position={[-4, 3, -3]} intensity={0.35} />
        <FoodTruckScene />
        <ContactShadows position={[0, -0.24, 0]} opacity={0.28} scale={9} blur={2.4} far={3} color="#1C1B1E" />
      </Canvas>
    </div>
  );
}
