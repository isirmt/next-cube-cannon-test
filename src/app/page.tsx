'use client';

import * as THREE from 'three';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { OrbitControls, Environment } from '@react-three/drei';
import { Physics, useBox, usePlane } from '@react-three/cannon';

type CubeData = {
  id: string;
  position: [number, number, number];
  color: string;
  impulse: [number, number, number];
  torque: [number, number, number];
};

function Ground() {
  const [ref] = usePlane(() => ({
    type: 'Static',
    rotation: [-Math.PI / 2, 0, 0],
    position: [0, 0, 0],
    material: { friction: 0.9, restitution: 0.05 },
  }));

  return (
    <mesh ref={ref} receiveShadow>
      <planeGeometry args={[50, 50]} />
      <meshStandardMaterial color="#eee" />
    </mesh>
  );
}

function Cube({ data }: { data: CubeData }) {
  const size = 0.6;
  const [hovered, setHovered] = useState(false);

  const [ref, api] = useBox(() => ({
    mass: 1,
    args: [size, size, size],
    position: data.position,
    material: { friction: 0.6, restitution: 0.1 },
    linearDamping: 0.05,
    angularDamping: 0.05,
  }));

  // 最初の1回だけインパルス・トルクの付与
  useEffect(() => {
    api.applyImpulse(data.impulse, [0, 0, 0]);
    api.applyTorque(data.torque);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <mesh
      ref={ref}
      castShadow
      onPointerOver={(event) => {
        event.stopPropagation();
        document.body.style.cursor = 'pointer';
        setHovered(true);
      }}
      onPointerOut={(event) => {
        event.stopPropagation();
        document.body.style.cursor = 'auto';
        setHovered(false);
      }}
    >
      <boxGeometry args={[size, size, size]} />
      <meshStandardMaterial color={hovered ? '#0000ff' : data.color} />
    </mesh>
  );
}

function CubeSpawner() {
  const { camera, gl } = useThree();
  const [cubes, setCubes] = useState<CubeData[]>([]);
  const raycaster = useRef(new THREE.Raycaster());
  const pointerCoordinates = useRef(new THREE.Vector2());
  const maxCubes = 200;

  const spawn = useCallback((clientX: number, clientY: number) => {
    const rect = gl.domElement.getBoundingClientRect();

    // 画面マウス座標を正規化された空間座標に変換
    pointerCoordinates.current.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -(((clientY - rect.top) / rect.height) * 2 - 1)
    );

    // カメラからクリック方向へのレイを作る
    raycaster.current.setFromCamera(pointerCoordinates.current, camera);

    // クリック方向の正規化
    const dir = raycaster.current.ray.direction.clone().normalize();

    // スポーン位置：カメラ前方
    const spawnPos = camera.position.clone().add(dir.clone().multiplyScalar(2.0));
    spawnPos.y = Math.max(spawnPos.y, 2.0); // 最低値の設定

    const power = 6.5;
    const impulse: [number, number, number] = [dir.x * power, dir.y * power + 2.0, dir.z * power];

    // ランダムな回転角度設定
    const torque: [number, number, number] = [
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6,
    ];

    // ランダムな色設定
    const color = new THREE.Color().setHSL(Math.random(), 0.8, 0.6).getStyle();

    const data: CubeData = {
      id: crypto.randomUUID(),
      position: [spawnPos.x, spawnPos.y, spawnPos.z],
      color,
      impulse,
      torque,
    };

    setCubes((prev) => {
      const next = [...prev, data];
      if (next.length > maxCubes) {
        next.splice(0, next.length - maxCubes);
      }
      return next;
    });
  }, [camera, gl.domElement, maxCubes]);

  const onPointerDown = useCallback((e: PointerEvent) => {
    spawn(e.clientX, e.clientY);
  }, [spawn]);

  useEffect(() => {
    const el = gl.domElement;
    el.addEventListener('pointerdown', onPointerDown);
    return () => el.removeEventListener('pointerdown', onPointerDown);
  }, [gl.domElement, onPointerDown]);

  return (
    <>
      {cubes.map((c) => (
        <Cube key={c.id} data={c} />
      ))}
    </>
  );
}

function Scene() {
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight
        position={[8, 12, 6]}
        intensity={1.2}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />
      <Environment preset="warehouse" />

      <Physics gravity={[0, -9.81, 0]} broadphase="SAP" allowSleep>
        <Ground />
        <CubeSpawner />
      </Physics>

      <OrbitControls makeDefault />
    </>
  );
}

export default function Page() {
  return (
    <div style={{ width: '100vw', height: '100vh', background: '#fff' }}>
      <Canvas
        camera={{ position: [6, 6, 10], fov: 50 }}
        gl={{ antialias: true }}
      >
        <Scene />
      </Canvas>

      <div className='fixed left-4 top-4 padding-3 bg-black/50 text-white rounded drop-shadow text-sm select-none p-1'>
        クリックでキューブ投擲（視点変更可）
      </div>
    </div>
  );
}
