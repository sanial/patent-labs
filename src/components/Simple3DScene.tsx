
import { Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Stars, Float, Text, ContactShadows, Line } from '@react-three/drei';

interface Element3D {
  shape: 'box' | 'sphere' | 'cylinder';
  position: [number, number, number];
  color: string;
  label?: string;
}

type PrimitiveType = 'box' | 'sphere' | 'cylinder' | 'plate' | 'tube' | 'cone' | 'rod' | 'bracket' | 'channel';
type SceneMode = 'analytical' | 'representational';
type MaterialType = 'metal' | 'polymer' | 'glass' | 'ceramic' | 'composite';

interface PatentComponent {
  id: string;
  name: string;
  primitive: PrimitiveType;
  position: [number, number, number];
  rotation?: [number, number, number];
  dimensions?: [number, number, number];
  radius?: number;
  innerRadius?: number;
  height?: number;
  color?: string;
  material?: MaterialType;
  role?: string;
}

interface PatentConnection {
  from: string;
  to: string;
  kind: 'contains' | 'supports' | 'connects-to' | 'rotates-with' | 'flows-to' | 'hinges-on' | 'aligned-with' | 'mounted-on';
  label?: string;
}

interface PatentAnnotation {
  targetId?: string;
  text: string;
  position?: [number, number, number];
}

type CameraPreset = 'overview' | 'close' | 'top' | 'exploded';

interface SceneProps {
  mode?: SceneMode;
  title?: string;
  summary?: string;
  figureRefs?: string[];
  cameraPreset?: CameraPreset;
  accentColor?: string;
  components?: PatentComponent[];
  connections?: PatentConnection[];
  annotations?: PatentAnnotation[];
  elements?: Element3D[];
}

interface NormalizedScene {
  mode: SceneMode;
  title?: string;
  summary?: string;
  figureRefs: string[];
  cameraPreset: CameraPreset;
  accentColor: string;
  components: PatentComponent[];
  connections: PatentConnection[];
  annotations: PatentAnnotation[];
}

const MATERIAL_STYLE: Record<MaterialType, { metalness: number; roughness: number; opacity?: number; transparent?: boolean }> = {
  metal: { metalness: 0.8, roughness: 0.25 },
  polymer: { metalness: 0.1, roughness: 0.7 },
  glass: { metalness: 0.05, roughness: 0.1, opacity: 0.45, transparent: true },
  ceramic: { metalness: 0.15, roughness: 0.55 },
  composite: { metalness: 0.25, roughness: 0.45 },
};

function normalizeScene({ mode, title, summary, figureRefs, cameraPreset, accentColor, components, connections, annotations, elements }: SceneProps): NormalizedScene {
  const normalizedComponents: PatentComponent[] = components && components.length > 0
    ? components
    : (elements || []).map((element, index) => ({
        id: `element_${index + 1}`,
        name: element.label || `Element ${index + 1}`,
        primitive: element.shape,
        position: element.position,
        dimensions: element.shape === 'box' ? [1, 1, 1] : undefined,
        radius: element.shape === 'sphere' ? 0.7 : 0.5,
        height: element.shape === 'cylinder' ? 1 : undefined,
        color: element.color,
        material: 'metal',
      }));

  return {
    mode: mode || 'analytical',
    title,
    summary,
    figureRefs: figureRefs || [],
    cameraPreset: cameraPreset || 'overview',
    accentColor: accentColor || normalizedComponents[0]?.color || '#8AB4F8',
    components: normalizedComponents,
    connections: connections || [],
    annotations: annotations || [],
  };
}

function PatentMesh({ component }: { component: PatentComponent }) {
  const {
    primitive,
    position,
    rotation = [0, 0, 0],
    dimensions = [1.2, 0.3, 1.2],
    radius = 0.35,
    innerRadius = 0.18,
    height = 1.2,
    color = '#8AB4F8',
    material = 'metal',
    name,
    role,
  } = component;

  const materialStyle = MATERIAL_STYLE[material] || MATERIAL_STYLE.metal;
  const geometry = useMemo(() => {
    switch (primitive) {
      case 'sphere':
        return <sphereGeometry args={[radius, 32, 32]} />;
      case 'cylinder':
      case 'rod':
        return <cylinderGeometry args={[radius, radius, height, 32]} />;
      case 'cone':
        return <coneGeometry args={[radius, height, 32]} />;
      case 'tube':
        return <cylinderGeometry args={[radius, innerRadius, height, 32, 1, true]} />;
      case 'plate':
        return <boxGeometry args={[dimensions[0], Math.max(dimensions[1], 0.12), dimensions[2]]} />;
      case 'box':
      default:
        return <boxGeometry args={dimensions} />;
    }
  }, [primitive, radius, height, innerRadius, dimensions]);

  const thickness = Math.max(Math.min(dimensions[1], 0.35), 0.12);

  const compositeMesh = useMemo(() => {
    if (primitive === 'bracket') {
      return (
        <>
          <mesh castShadow receiveShadow position={[0, -dimensions[1] / 2 + thickness / 2, 0]}>
            <boxGeometry args={[dimensions[0], thickness, dimensions[2]]} />
            <meshStandardMaterial color={color} {...materialStyle} />
          </mesh>
          <mesh castShadow receiveShadow position={[-dimensions[0] / 2 + thickness / 2, 0, 0]}>
            <boxGeometry args={[thickness, dimensions[1], dimensions[2]]} />
            <meshStandardMaterial color={color} {...materialStyle} />
          </mesh>
        </>
      );
    }

    if (primitive === 'channel') {
      return (
        <>
          <mesh castShadow receiveShadow position={[0, -dimensions[1] / 2 + thickness / 2, 0]}>
            <boxGeometry args={[dimensions[0], thickness, dimensions[2]]} />
            <meshStandardMaterial color={color} {...materialStyle} />
          </mesh>
          <mesh castShadow receiveShadow position={[-dimensions[0] / 2 + thickness / 2, 0, 0]}>
            <boxGeometry args={[thickness, dimensions[1], dimensions[2]]} />
            <meshStandardMaterial color={color} {...materialStyle} />
          </mesh>
          <mesh castShadow receiveShadow position={[dimensions[0] / 2 - thickness / 2, 0, 0]}>
            <boxGeometry args={[thickness, dimensions[1], dimensions[2]]} />
            <meshStandardMaterial color={color} {...materialStyle} />
          </mesh>
        </>
      );
    }

    return null;
  }, [primitive, dimensions, thickness, color, materialStyle]);

  return (
    <Float speed={2} rotationIntensity={0.5} floatIntensity={0.5}>
      <group position={position} rotation={rotation}>
        {compositeMesh || (
          <mesh castShadow receiveShadow>
            {geometry}
            <meshStandardMaterial color={color} {...materialStyle} />
          </mesh>
        )}
        <Text
          position={[0, Math.max(height * 0.7, dimensions[1] * 0.75, 0.9), 0]}
          fontSize={0.17}
          color="white"
          anchorX="center"
          anchorY="middle"
          maxWidth={2.4}
        >
          {name}
        </Text>
        {role && (
          <Text
            position={[0, Math.max(height * 0.45, dimensions[1] * 0.45, 0.55), 0]}
            fontSize={0.11}
            color="#A7C7FF"
            anchorX="center"
            anchorY="middle"
            maxWidth={2.2}
          >
            {role}
          </Text>
        )}
      </group>
    </Float>
  );
}

function ConnectionLayer({ scene }: { scene: NormalizedScene }) {
  const positions = new Map(scene.components.map((component) => [component.id, component.position]));

  return (
    <>
      {scene.connections.map((connection, index) => {
        const from = positions.get(connection.from);
        const to = positions.get(connection.to);

        if (!from || !to) {
          return null;
        }

        const midPoint: [number, number, number] = [
          (from[0] + to[0]) / 2,
          (from[1] + to[1]) / 2 + 0.2,
          (from[2] + to[2]) / 2,
        ];

        return (
          <group key={`${connection.from}-${connection.to}-${index}`}>
            <Line points={[from, to]} color="#FDD663" lineWidth={1.5} dashed dashScale={8} gapSize={0.4} />
            <Text position={midPoint} fontSize={0.11} color="#FDD663" anchorX="center" anchorY="middle" maxWidth={2.5}>
              {connection.label || connection.kind}
            </Text>
          </group>
        );
      })}
    </>
  );
}

function AnnotationLayer({ scene }: { scene: NormalizedScene }) {
  const positions = new Map(scene.components.map((component) => [component.id, component.position]));

  return (
    <>
      {scene.annotations.map((annotation, index) => {
        const anchored = annotation.targetId ? positions.get(annotation.targetId) : undefined;
        const position = annotation.position || (anchored
          ? [anchored[0], anchored[1] + 1, anchored[2]] as [number, number, number]
          : [0, 1.6 + index * 0.25, 0] as [number, number, number]);

        return (
          <Text
            key={`${annotation.text}-${index}`}
            position={position}
            fontSize={0.13}
            color="#81C995"
            anchorX="center"
            anchorY="middle"
            maxWidth={3.2}
          >
            {annotation.text}
          </Text>
        );
      })}
    </>
  );
}

export function Simple3DScene(props: SceneProps) {
  const scene = useMemo(() => normalizeScene(props), [props]);
  const cameraPosition = useMemo<[number, number, number]>(() => {
    switch (scene.cameraPreset) {
      case 'close':
        return [3.6, 2.8, 3.8];
      case 'top':
        return [0.01, 8.5, 0.01];
      case 'exploded':
        return [6.8, 5.8, 6.6];
      case 'overview':
      default:
        return [5.5, 4.6, 5.8];
    }
  }, [scene.cameraPreset]);

  return (
    <div className="three-container" style={{ 
      width: '100%', 
      height: '460px', 
      marginTop: '1.5rem',
      background: 'radial-gradient(circle at 50% 50%, #111 0%, #050505 100%)',
      borderRadius: '16px',
      overflow: 'hidden',
      border: '1px solid rgba(255, 255, 255, 0.1)',
      position: 'relative'
    }}>
      <div style={{ position: 'absolute', top: '10px', left: '20px', fontSize: '0.7rem', opacity: 0.78, color: scene.accentColor, zIndex: 1, maxWidth: '55%' }}>
        <div>GEMMA SCENE • {scene.mode.toUpperCase()}</div>
        {scene.title && <div style={{ marginTop: '0.35rem', fontSize: '0.9rem', fontWeight: 600, color: '#E8EAED' }}>{scene.title}</div>}
        {scene.figureRefs.length > 0 && <div style={{ marginTop: '0.25rem', fontSize: '0.65rem', opacity: 0.8 }}>Refs: {scene.figureRefs.join(', ')}</div>}
      </div>
      {scene.summary && (
        <div style={{ position: 'absolute', top: '12px', right: '18px', width: '34%', fontSize: '0.68rem', lineHeight: 1.5, color: 'rgba(255,255,255,0.72)', zIndex: 1, textAlign: 'right' }}>
          {scene.summary}
        </div>
      )}
      <Canvas shadows>
        <fog attach="fog" args={['#050505', 8, 24]} />
        <PerspectiveCamera makeDefault position={cameraPosition} />
        <OrbitControls enablePan={true} enableZoom={true} enableRotate={true} maxPolarAngle={scene.cameraPreset === 'top' ? Math.PI / 2.05 : Math.PI} />
        <ambientLight intensity={0.65} />
        <pointLight position={[10, 10, 10]} intensity={1.1} castShadow />
        <spotLight position={[-10, 10, 10]} angle={0.18} penumbra={1} intensity={1.2} />
        
        <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
        <gridHelper args={[18, 18, '#22364f', '#122030']} position={[0, -2, 0]} />
        
        <Suspense fallback={null}>
          {scene.components.map((component) => (
            <PatentMesh key={component.id} component={component} />
          ))}
          <ConnectionLayer scene={scene} />
          <AnnotationLayer scene={scene} />
          <ContactShadows position={[0, -2, 0]} opacity={0.35} scale={24} blur={2.4} far={5.5} />
        </Suspense>
      </Canvas>
      <div style={{ position: 'absolute', bottom: '10px', left: '20px', fontSize: '0.62rem', opacity: 0.45, color: '#A7C7FF' }}>
        Components: {scene.components.length} | Connections: {scene.connections.length}
      </div>
      <div style={{ position: 'absolute', bottom: '10px', right: '20px', fontSize: '0.6rem', opacity: 0.38, color: scene.accentColor }}>
        Gemma Three.js Patent Scene
      </div>
    </div>
  );
}
