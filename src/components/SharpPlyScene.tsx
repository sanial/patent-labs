import { Suspense, useMemo } from 'react';
import * as THREE from 'three';
import { Canvas, useLoader } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, ContactShadows } from '@react-three/drei';
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader.js';

interface SharpPlySceneProps {
  plyUrl: string;
}

function PLYPoints({ plyUrl }: SharpPlySceneProps) {
  const geometry = useLoader(PLYLoader, plyUrl);

  const pointsMaterial = useMemo(() => {
    const hasColor = Boolean(geometry.getAttribute('red') || geometry.getAttribute('color'));
    return new THREE.PointsMaterial({
      size: 0.01,
      vertexColors: hasColor,
      color: hasColor ? '#ffffff' : '#8AB4F8',
      sizeAttenuation: true,
    });
  }, [geometry]);

  const points = useMemo(() => {
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return new THREE.Points(geometry, pointsMaterial);
  }, [geometry, pointsMaterial]);

  return <primitive object={points} />;
}

export function SharpPlyScene({ plyUrl }: SharpPlySceneProps) {
  return (
    <div
      className="three-container"
      style={{
        width: '100%',
        height: '360px',
        marginTop: '1rem',
        background: 'radial-gradient(circle at 50% 50%, #111 0%, #050505 100%)',
        borderRadius: '16px',
        overflow: 'hidden',
        border: '1px solid rgba(255, 255, 255, 0.1)',
        position: 'relative',
      }}
    >
      <div style={{ position: 'absolute', top: '10px', left: '16px', fontSize: '0.72rem', opacity: 0.6, color: '#8AB4F8', zIndex: 1 }}>
        SHARP 3D POINT CLOUD
      </div>
      <Canvas>
        <PerspectiveCamera makeDefault position={[0, 0.8, 2.5]} />
        <ambientLight intensity={0.8} />
        <directionalLight position={[2, 3, 2]} intensity={0.8} />
        <Suspense fallback={null}>
          <PLYPoints plyUrl={plyUrl} />
          <ContactShadows position={[0, -0.5, 0]} opacity={0.35} scale={8} blur={1.5} far={2} />
        </Suspense>
        <OrbitControls enablePan enableZoom enableRotate />
      </Canvas>
    </div>
  );
}
