import { Canvas } from '@react-three/fiber';
import { useOffice } from '../store/useOffice';
import { Office } from './Office';
import { AgentActor } from './AgentActor';
import { CameraRig } from './CameraRig';
import { WorkstationReadout } from './WorkstationReadout';

function Agents() {
  const order = useOffice((s) => s.order);
  const epoch = useOffice((s) => s.epoch);
  return (
    <>
      {order.map((id) => (
        <AgentActor key={`${epoch}-${id}`} id={id} />
      ))}
    </>
  );
}

function Lights() {
  return (
    <>
      <hemisphereLight args={['#e0f2fe', '#7c6a58', 0.75]} />
      <ambientLight intensity={0.25} />
      <directionalLight
        position={[15, 22, 12]}
        intensity={1.6}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-23}
        shadow-camera-right={23}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-near={1}
        shadow-camera-far={60}
      />
      <pointLight position={[7.5, 2.6, 5]} intensity={6} distance={9} color="#fde3b5" />
      <pointLight position={[-7.5, 2.6, 5]} intensity={4} distance={8} color="#dbeafe" />
      <pointLight position={[18, 2.6, -5]} intensity={4} distance={10} color="#e0f2fe" />
      <pointLight position={[18, 2.6, 5]} intensity={4} distance={10} color="#fef3c7" />
    </>
  );
}

export function OfficeScene() {
  const camera = useOffice((s) => s.camera);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 40, near: 0.05, far: 200, position: [13, 17, 19] }}
      gl={{ antialias: true }}
      onPointerMissed={() => camera === 'director' && useOffice.getState().select(undefined)}
    >
      <color attach="background" args={['#cfdbe6']} />
      <fog attach="fog" args={['#cfdbe6', 45, 95]} />
      <Lights />
      <Office />
      <Agents />
      <CameraRig />
      {camera === 'walk' && <WorkstationReadout />}
    </Canvas>
  );
}
