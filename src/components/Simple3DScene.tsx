
import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Stars, Float, Text, ContactShadows } from '@react-three/drei';

interface Element3D {
  shape: 'box' | 'sphere' | 'cylinder';
  position: [number, number, number];
  color: string;
  label?: string;
}

interface SceneProps {
  mode: 'analytical' | 'representational';
  elements: Element3D[];
}

function Shape({ shape, position, color, label }: Element3D) {
  return (
    <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
      <mesh position={position}>
        {shape === 'box' && <boxGeometry args={[1, 1, 1]} />}
        {shape === 'sphere' && <sphereGeometry args={[0.7, 32, 32]} />}
        {shape === 'cylinder' && <cylinderGeometry args={[0.5, 0.5, 1, 32]} />}
        <meshStandardMaterial color={color} metalness={0.5} roughness={0.2} />
        {label && (
          <Text
            position={[0, 1.2, 0]}
            fontSize={0.2}
            color="white"
            anchorX="center"
            anchorY="middle"
          >
            {label}
          </Text>
        )}
      </mesh>
    </Float>
  );
}

export function Simple3DScene({ mode, elements }: SceneProps) {
  return (
    <div className="three-container" style={{ 
      width: '100%', 
      height: '400px', 
      marginTop: '1.5rem',
      background: 'radial-gradient(circle at 50% 50%, #111 0%, #050505 100%)',
      borderRadius: '16px',
      overflow: 'hidden',
      border: '1px solid rgba(255, 255, 255, 0.1)',
      position: 'relative'
    }}>
      <div style={{ position: 'absolute', top: '10px', left: '20px', fontSize: '0.7rem', opacity: 0.5, color: '#8AB4F8', zIndex: 1 }}>
        MODE: {mode.toUpperCase()}
      </div>
      <Canvas shadows>
        <PerspectiveCamera makeDefault position={[5, 5, 5]} />
        <OrbitControls enablePan={true} enableZoom={true} enableRotate={true} />
        <ambientLight intensity={0.5} />
        <pointLight position={[10, 10, 10]} intensity={1} castShadow />
        <spotLight position={[-10, 10, 10]} angle={0.15} penumbra={1} intensity={1} />
        
        <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
        
        <Suspense fallback={null}>
          {elements.map((el, i) => (
            <Shape key={i} {...el} />
          ))}
          <ContactShadows position={[0, -2, 0]} opacity={0.4} scale={20} blur={2} far={4.5} />
        </Suspense>
      </Canvas>
      <div style={{ position: 'absolute', bottom: '10px', right: '20px', fontSize: '0.6rem', opacity: 0.3 }}>
        Interactive 3D View
      </div>
    </div>
  );
}
