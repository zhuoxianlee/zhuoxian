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
        position={[9, 20, 12]}
        intensity={1.6}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-17}
        shadow-camera-right={17}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={1}
        shadow-camera-far={60}
      />
      <pointLight position={[7.5, 2.6, 5]} intensity={6} distance={9} color="#fde3b5" />
      <pointLight position={[-7.5, 2.6, 5]} intensity={4} distance={8} color="#dbeafe" />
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
