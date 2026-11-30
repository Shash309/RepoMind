'use client';

import { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Sparkles, MeshDistortMaterial } from '@react-three/drei';
import * as THREE from 'three';

// Floating node representing a file
const FileNode = ({
  position,
  color,
  size = 0.15,
  speed = 1,
}: {
  position: [number, number, number];
  color: string;
  size?: number;
  speed?: number;
}) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const initialY = position[1];

  useFrame((state) => {
    if (!meshRef.current) return;
    meshRef.current.rotation.x += 0.005 * speed;
    meshRef.current.rotation.y += 0.008 * speed;
    meshRef.current.position.y =
      initialY + Math.sin(state.clock.elapsedTime * speed * 0.5) * 0.1;
  });

  return (
    <mesh ref={meshRef} position={position}>
      <icosahedronGeometry args={[size, 1]} />
      <MeshDistortMaterial
        color={color}
        distort={0.3}
        speed={2}
        roughness={0.1}
        metalness={0.8}
        emissive={color}
        emissiveIntensity={0.3}
      />
    </mesh>
  );
};

// Glowing connection line between nodes
const Connection = ({
  start,
  end,
  color = '#7c3aed',
  opacity = 0.4,
}: {
  start: [number, number, number];
  end: [number, number, number];
  color?: string;
  opacity?: number;
}) => {
  const ref = useRef<THREE.Line>(null);

  const points = useMemo(() => {
    return [new THREE.Vector3(...start), new THREE.Vector3(...end)];
  }, [start, end]);

  const geometry = useMemo(() => {
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [points]);

  useFrame((state) => {
    if (!ref.current) return;
    (ref.current.material as THREE.LineBasicMaterial).opacity =
      opacity + Math.sin(state.clock.elapsedTime * 2) * 0.1;
  });

  return (
    // @ts-expect-error – react-three-fiber primitive
    <line ref={ref} geometry={geometry}>
      <lineBasicMaterial color={color} transparent opacity={opacity} linewidth={1} />
    </line>
  );
};

// Particle flowing along a connection
const FlowParticle = ({
  start,
  end,
  speed = 1,
  color = '#06b6d4',
}: {
  start: [number, number, number];
  end: [number, number, number];
  speed?: number;
  color?: string;
}) => {
  const ref = useRef<THREE.Mesh>(null);
  const startVec = useMemo(() => new THREE.Vector3(...start), [start]);
  const endVec = useMemo(() => new THREE.Vector3(...end), [end]);

  useFrame((state) => {
    if (!ref.current) return;
    const t = (Math.sin(state.clock.elapsedTime * speed) + 1) / 2;
    ref.current.position.lerpVectors(startVec, endVec, t);
  });

  return (
    <mesh ref={ref}>
      <sphereGeometry args={[0.04, 8, 8]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
};

type NodeDef = {
  pos: [number, number, number];
  color: string;
  size: number;
  label: string;
};

type ConnectionDef = { from: number; to: number };

// Main scene
const Scene = () => {
  const nodes: NodeDef[] = [
    { pos: [0, 0, 0],         color: '#7c3aed', size: 0.25, label: 'main' },
    { pos: [1.5, 0.8, -0.5],  color: '#06b6d4', size: 0.15, label: 'auth' },
    { pos: [-1.5, 0.5, 0.3],  color: '#7c3aed', size: 0.18, label: 'api' },
    { pos: [0.8, -1.2, 0.5],  color: '#06b6d4', size: 0.12, label: 'utils' },
    { pos: [-0.8, -1, -0.5],  color: '#a78bfa', size: 0.14, label: 'db' },
    { pos: [2, -0.5, 0.2],    color: '#a78bfa', size: 0.1,  label: 'hooks' },
    { pos: [-2, -0.3, -0.3],  color: '#7c3aed', size: 0.12, label: 'routes' },
    { pos: [0.3, 1.8, 0.1],   color: '#06b6d4', size: 0.13, label: 'types' },
    { pos: [-0.5, -2, 0.4],   color: '#a78bfa', size: 0.1,  label: 'tests' },
    { pos: [1.2, 1.5, -0.8],  color: '#7c3aed', size: 0.11, label: 'components' },
  ];

  const connections: ConnectionDef[] = [
    { from: 0, to: 1 }, { from: 0, to: 2 },
    { from: 0, to: 3 }, { from: 0, to: 4 },
    { from: 1, to: 5 }, { from: 2, to: 6 },
    { from: 3, to: 8 }, { from: 0, to: 7 },
    { from: 7, to: 9 }, { from: 1, to: 9 },
    { from: 4, to: 6 }, { from: 5, to: 3 },
  ];

  return (
    <>
      <ambientLight intensity={0.2} />
      <pointLight position={[2, 2, 2]} intensity={1} color="#7c3aed" />
      <pointLight position={[-2, -1, -1]} intensity={0.5} color="#06b6d4" />

      <Sparkles count={80} scale={6} size={1.5} speed={0.3} color="#7c3aed" opacity={0.5} />
      <Sparkles count={40} scale={6} size={1} speed={0.2} color="#06b6d4" opacity={0.3} />

      {nodes.map((node, i) => (
        <Float key={i} speed={1 + i * 0.1} rotationIntensity={0.3} floatIntensity={0.3}>
          <FileNode
            position={node.pos}
            color={node.color}
            size={node.size}
            speed={0.8 + i * 0.05}
          />
        </Float>
      ))}

      {connections.map((conn, i) => (
        <Connection
          key={i}
          start={nodes[conn.from].pos}
          end={nodes[conn.to].pos}
          color={i % 2 === 0 ? '#7c3aed' : '#06b6d4'}
          opacity={0.25 + (i % 3) * 0.1}
        />
      ))}

      {connections.slice(0, 6).map((conn, i) => (
        <FlowParticle
          key={i}
          start={nodes[conn.from].pos}
          end={nodes[conn.to].pos}
          speed={0.5 + i * 0.15}
          color={i % 2 === 0 ? '#06b6d4' : '#a78bfa'}
        />
      ))}
    </>
  );
};

export default function CodebaseScene() {
  return (
    <Canvas
      camera={{ position: [0, 0, 4], fov: 60 }}
      style={{ background: 'transparent' }}
      gl={{ alpha: true, antialias: true }}
    >
      <Scene />
    </Canvas>
  );
}
