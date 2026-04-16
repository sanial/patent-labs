import { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Center, ContactShadows, Float, OrbitControls, PerspectiveCamera, Text, useGLTF } from '@react-three/drei';

type Vec3 = [number, number, number];

interface AssemblyAssetProps {
  url: string;
  position: Vec3;
  rotation?: Vec3;
  scale?: number;
  label: string;
  labelOffset?: Vec3;
}

function AssemblyAsset({
  url,
  position,
  rotation = [0, 0, 0],
  scale = 1,
  label,
  labelOffset = [0, 0.7, 0],
}: AssemblyAssetProps) {
  const gltf = useGLTF(url);

  const scene = useMemo(() => {
    const cloned = gltf.scene.clone(true);
    cloned.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    return cloned;
  }, [gltf.scene]);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <Float speed={1.4} rotationIntensity={0.08} floatIntensity={0.1}>
        <Center>
          <primitive object={scene} />
        </Center>
      </Float>
      <Text
        position={labelOffset}
        fontSize={0.16}
        color="#E8EAED"
        anchorX="center"
        anchorY="middle"
        outlineColor="black"
        outlineWidth={0.01}
        maxWidth={2.5}
      >
        {label}
      </Text>
    </group>
  );
}

function Beam({ position, rotation, color }: { position: Vec3; rotation: Vec3; color: string }) {
  return (
    <mesh position={position} rotation={rotation}>
      <cylinderGeometry args={[0.04, 0.28, 2.2, 24, 1, true]} />
      <meshStandardMaterial color={color} transparent opacity={0.28} emissive={color} emissiveIntensity={0.45} side={THREE.DoubleSide} />
    </mesh>
  );
}

export function PatentAssemblyScene() {
  return (
    <div
      className="three-container"
      style={{
        width: '100%',
        height: '520px',
        marginTop: '1rem',
        background: 'radial-gradient(circle at top, #16191f 0%, #0a0c10 100%)',
        borderRadius: '16px',
        overflow: 'hidden',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        position: 'relative',
      }}
    >
      <div style={{ position: 'absolute', top: '10px', left: '16px', fontSize: '0.72rem', opacity: 0.72, color: '#81C995', zIndex: 1 }}>
        TRIPOSR ASSEMBLY • INDIVIDUAL PARTS COMPOSED INTO ONE SCENE
      </div>
      <Canvas shadows>
        <color attach="background" args={['#0a0c10']} />
        <fog attach="fog" args={['#0a0c10', 7, 20]} />
        <PerspectiveCamera makeDefault position={[4.6, 3.6, 6.4]} />
        <ambientLight intensity={1.1} />
        <directionalLight castShadow position={[5, 8, 4]} intensity={1.9} shadow-mapSize-width={2048} shadow-mapSize-height={2048} />
        <pointLight position={[-3, 3, 4]} intensity={0.8} color="#8AB4F8" />
        <pointLight position={[3, 3, 4]} intensity={0.75} color="#81C995" />

        <Suspense fallback={null}>
          <AssemblyAsset
            url="/triposr-assembly/planter.glb"
            position={[0, -0.95, 0.1]}
            rotation={[0, -0.55, 0]}
            scale={1.6}
            label="Plant canopy + base"
            labelOffset={[0, -0.2, 0.9]}
          />
          <AssemblyAsset
            url="/triposr-assembly/excitation_module.glb"
            position={[-2.1, 1.15, 0.55]}
            rotation={[0.1, 0.55, -0.15]}
            scale={0.9}
            label="Light excitation module"
            labelOffset={[0, 0.9, 0]}
          />
          <AssemblyAsset
            url="/triposr-assembly/detection_module.glb"
            position={[2.05, 1.15, 0.55]}
            rotation={[0.1, -0.55, 0.15]}
            scale={0.9}
            label="Detection module"
            labelOffset={[0, 0.9, 0]}
          />
          <AssemblyAsset
            url="/triposr-assembly/microcontroller.glb"
            position={[0, 2.2, -0.25]}
            rotation={[0, 0.2, 0]}
            scale={0.85}
            label="Microcontroller"
            labelOffset={[0, 0.7, 0]}
          />

          <Beam position={[-1.05, 0.4, 0.65]} rotation={[0.42, -0.42, 0.2]} color="#6EC8FF" />
          <Beam position={[1.05, 0.4, 0.65]} rotation={[0.42, 0.42, -0.2]} color="#8CF28B" />

          <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.55, 0]}>
            <planeGeometry args={[14, 14]} />
            <meshStandardMaterial color="#151922" roughness={0.95} metalness={0.05} />
          </mesh>
          <ContactShadows position={[0, -1.5, 0]} opacity={0.45} scale={12} blur={2.4} far={6} />
        </Suspense>

        <OrbitControls enablePan enableRotate enableZoom minDistance={3.5} maxDistance={10} />
      </Canvas>
    </div>
  );
}

useGLTF.preload('/triposr-assembly/planter.glb');
useGLTF.preload('/triposr-assembly/excitation_module.glb');
useGLTF.preload('/triposr-assembly/detection_module.glb');
useGLTF.preload('/triposr-assembly/microcontroller.glb');
