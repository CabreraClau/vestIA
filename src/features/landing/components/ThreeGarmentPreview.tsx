import { Canvas } from '@react-three/fiber';
import { Float, OrbitControls, Environment } from '@react-three/drei';

/**
 * Componente decorativo 3D AISLADO.
 *
 * Reglas de aislamiento:
 * - Es el ÚNICO archivo de la app que importa Three.js / React Three Fiber.
 * - Si se elimina este archivo (y su uso en HeroSection), el resto de la app
 *   sigue funcionando: se carga con React.lazy y tiene un fallback elegante.
 * - No participa del flujo principal del probador virtual.
 *
 * Para evolucionar: reemplazar el mesh por un modelo GLTF de una prenda
 * usando useGLTF de @react-three/drei.
 */
export default function ThreeGarmentPreview() {
  return (
    <Canvas
      camera={{ position: [0, 0, 4], fov: 45 }}
      dpr={[1, 2]}
      aria-hidden="true"
      style={{ touchAction: 'pan-y' }}
    >
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 4, 5]} intensity={1.2} />
      <Float speed={2} rotationIntensity={1} floatIntensity={1.5}>
        <mesh castShadow>
          <torusKnotGeometry args={[0.9, 0.28, 160, 32]} />
          <meshStandardMaterial color="#7c5cff" roughness={0.25} metalness={0.4} />
        </mesh>
      </Float>
      <Environment preset="city" />
      <OrbitControls
        enableZoom={false}
        enablePan={false}
        autoRotate
        autoRotateSpeed={1.5}
      />
    </Canvas>
  );
}
