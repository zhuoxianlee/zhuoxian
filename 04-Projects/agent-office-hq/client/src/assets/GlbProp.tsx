import { Component, Suspense, useMemo, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';
import { PROP_MODELS, type PropKind } from './modelRegistry';

class Fallback extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.warn('[agent-office] .glb failed to load, using procedural model:', err);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Loaded({ url, scale = 1, rotY = 0, y = 0 }: { url: string; scale?: number; rotY?: number; y?: number }) {
  const { scene } = useGLTF(url);
  const clone = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((o) => {
      o.castShadow = true;
      o.receiveShadow = true;
    });
    return c;
  }, [scene]);
  return <primitive object={clone} scale={scale} rotation={[0, rotY, 0]} position={[0, y, 0]} />;
}

/** Renders the registered .glb for `kind` if enabled, else the procedural `fallback`. */
export function GlbProp({ kind, fallback }: { kind: PropKind; fallback: ReactNode }) {
  const m = PROP_MODELS[kind];
  if (!m?.enabled) return <>{fallback}</>;
  return (
    <Fallback fallback={fallback}>
      <Suspense fallback={fallback}>
        <Loaded url={m.url} scale={m.scale} rotY={m.rotY} y={m.y} />
      </Suspense>
    </Fallback>
  );
}
