"use client";

import { useRef, useMemo, useEffect, useState, useCallback } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, ChromaticAberration } from "@react-three/postprocessing";
import { Text } from "@react-three/drei";
import * as THREE from "three";
import { BlendFunction } from "postprocessing";

// ─── Types ───
type PortalData = {
  label: string;
  href: string;
  lane: number; // -1 = left, 0 = center, 1 = right
  z: number;
};

// ─── Keyboard state ───
const keys: Record<string, boolean> = {};
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => { keys[e.code] = true; });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });
}

// ─── Infinite Scrolling Grid (blue/purple) ───
function SynthGrid() {
  const gridMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying float vDist;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vDist = -mvPos.z;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying float vDist;

        void main() {
          vec2 uv = vUv;
          uv.y = fract(uv.y + uTime * 0.06);

          float gridX = smoothstep(0.02, 0.0, abs(fract(uv.x * 40.0) - 0.5) - 0.47);
          float gridY = smoothstep(0.02, 0.0, abs(fract(uv.y * 40.0) - 0.5) - 0.47);
          float grid = max(gridX, gridY);

          float fade = smoothstep(60.0, 5.0, vDist);

          vec3 color = mix(vec3(0.3, 0.1, 1.0), vec3(0.5, 0.0, 1.0), vUv.y);

          float glow = grid * fade * 0.9;
          gl_FragColor = vec4(color, glow);
        }
      `,
    });
  }, []);

  useFrame((_, delta) => {
    gridMaterial.uniforms.uTime.value += delta;
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, -20]}>
      <planeGeometry args={[80, 80, 1, 1]} />
      <primitive object={gridMaterial} attach="material" />
    </mesh>
  );
}

// ─── Road (dark center with cyan edge lines) ───
function Road() {
  const roadMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;

        void main() {
          vec2 uv = vUv;
          uv.y = fract(uv.y + uTime * 0.06);

          // Edge lines (cyan glow)
          float edgeL = smoothstep(0.02, 0.0, abs(uv.x - 0.0) - 0.005);
          float edgeR = smoothstep(0.02, 0.0, abs(uv.x - 1.0) - 0.005);

          // Center dashes
          float dashY = fract(uv.y * 10.0);
          float centerLine = smoothstep(0.02, 0.0, abs(uv.x - 0.5) - 0.003) * step(0.3, dashY);

          // Lane dividers
          float lane1 = smoothstep(0.015, 0.0, abs(uv.x - 0.333) - 0.002) * step(0.4, dashY) * 0.4;
          float lane2 = smoothstep(0.015, 0.0, abs(uv.x - 0.667) - 0.002) * step(0.4, dashY) * 0.4;

          vec3 roadColor = vec3(0.02, 0.0, 0.05);
          vec3 cyan = vec3(0.0, 0.94, 1.0);
          vec3 pink = vec3(1.0, 0.0, 0.6);

          vec3 color = roadColor;

          color += cyan * (edgeL + edgeR) * 2.0;
          color += pink * centerLine * 0.8;
          color += cyan * (lane1 + lane2);

          gl_FragColor = vec4(color, 0.95);
        }
      `,
    });
  }, []);

  useFrame((_, delta) => {
    roadMaterial.uniforms.uTime.value += delta;
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.49, -20]}>
      <planeGeometry args={[14, 80, 1, 1]} />
      <primitive object={roadMaterial} attach="material" />
    </mesh>
  );
}

// ─── Retro Sun ───
function RetroSun() {
  const sunMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {},
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;

        void main() {
          vec2 uv = vUv;
          float dist = length(uv - 0.5) * 2.0;

          float circle = smoothstep(1.0, 0.97, dist);

          vec3 topColor = vec3(1.0, 1.0, 0.4);
          vec3 midColor = vec3(1.0, 0.5, 0.0);
          vec3 botColor = vec3(1.0, 0.0, 0.5);

          vec3 color;
          if (uv.y > 0.5) {
            color = mix(midColor, topColor, (uv.y - 0.5) * 2.0);
          } else {
            color = mix(botColor, midColor, uv.y * 2.0);
          }

          // Horizontal stripe cutouts in bottom half
          float stripes = 1.0;
          if (uv.y < 0.48) {
            float stripeY = uv.y * 16.0;
            float stripe = step(0.45, fract(stripeY));
            float thickness = smoothstep(0.48, 0.0, uv.y);
            stripes = mix(1.0, stripe, thickness);
          }

          // Red/pink nebula glow
          float glow = smoothstep(1.4, 0.5, dist) * 0.6;
          vec3 glowColor = vec3(1.0, 0.05, 0.3);

          vec3 final = color * circle * stripes + glowColor * glow;
          float alpha = max(circle * stripes, glow * 0.8);

          gl_FragColor = vec4(final, alpha);
        }
      `,
    });
  }, []);

  return (
    <mesh position={[0, 6, -55]}>
      <planeGeometry args={[28, 28]} />
      <primitive object={sunMaterial} attach="material" />
    </mesh>
  );
}

// ─── Wireframe Mountains ───
function WireframeMountains({ side }: { side: "left" | "right" }) {
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(40, 12, 30, 15);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const noise1 = Math.sin(x * 0.3) * Math.cos(y * 0.5) * 4;
      const noise2 = Math.sin(x * 0.7 + 1) * Math.sin(y * 0.3 + 2) * 2.5;
      const noise3 = Math.cos(x * 1.2 + 3) * Math.sin(y * 0.8) * 1.5;
      const peak = Math.max(0, noise1 + noise2 + noise3);
      const edgeFade = Math.min(1, (20 - Math.abs(x)) / 8) * Math.min(1, (y + 6) / 4);
      pos.setZ(i, peak * Math.max(0, edgeFade));
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  const xOffset = side === "left" ? -22 : 22;

  return (
    <mesh
      geometry={geometry}
      rotation={[-Math.PI / 2.2, 0, 0]}
      position={[xOffset, 0.5, -35]}
    >
      <meshBasicMaterial color="#4020ff" wireframe transparent opacity={0.5} />
    </mesh>
  );
}

// ─── Stars ───
function Stars() {
  const pointsRef = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const count = 500;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 120;
      arr[i * 3 + 1] = Math.random() * 40 + 3;
      arr[i * 3 + 2] = -Math.random() * 60 - 10;
    }
    return arr;
  }, []);

  useFrame((state) => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y = state.clock.elapsedTime * 0.001;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.12} color="#ffffff" transparent opacity={0.8} sizeAttenuation />
    </points>
  );
}

// ─── Low-poly Retro Car ───
function RetroCar({ carRef }: {
  carRef: React.RefObject<THREE.Group | null>;
}) {
  useFrame(() => {
    if (!carRef.current) return;

    // Steering
    const speed = 0.1;
    if (keys["ArrowLeft"] || keys["KeyA"]) {
      carRef.current.position.x = Math.max(-6, carRef.current.position.x - speed);
    }
    if (keys["ArrowRight"] || keys["KeyD"]) {
      carRef.current.position.x = Math.min(6, carRef.current.position.x + speed);
    }

    // Slight tilt when turning
    const targetRotZ = (keys["ArrowLeft"] || keys["KeyA"]) ? 0.04 : (keys["ArrowRight"] || keys["KeyD"]) ? -0.04 : 0;
    carRef.current.rotation.z += (targetRotZ - carRef.current.rotation.z) * 0.1;

    // Subtle bob
    carRef.current.position.y = -0.15 + Math.sin(Date.now() * 0.003) * 0.01;
  });

  return (
    <group ref={carRef} position={[0, -0.15, 1.5]} scale={[0.55, 0.55, 0.55]}>
      {/* Main body */}
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[1.6, 0.4, 2.8]} />
        <meshStandardMaterial color="#2a1050" emissive="#1a0830" emissiveIntensity={0.5} metalness={0.7} roughness={0.4} />
      </mesh>
      {/* Cabin */}
      <mesh position={[0, 0.6, -0.2]}>
        <boxGeometry args={[1.3, 0.3, 1.5]} />
        <meshStandardMaterial color="#1a0a30" emissive="#0d0520" emissiveIntensity={0.3} metalness={0.8} roughness={0.3} />
      </mesh>
      {/* Hood (front raised section) */}
      <mesh position={[0, 0.35, 1.0]}>
        <boxGeometry args={[1.5, 0.12, 0.8]} />
        <meshStandardMaterial color="#2a1050" emissive="#1a0830" emissiveIntensity={0.5} metalness={0.7} roughness={0.4} />
      </mesh>
      {/* Windshield */}
      <mesh position={[0, 0.58, 0.6]} rotation={[0.5, 0, 0]}>
        <planeGeometry args={[1.2, 0.4]} />
        <meshStandardMaterial color="#203060" transparent opacity={0.5} metalness={1} roughness={0} side={THREE.DoubleSide} />
      </mesh>
      {/* Rear window */}
      <mesh position={[0, 0.58, -1.0]} rotation={[-0.4, Math.PI, 0]}>
        <planeGeometry args={[1.2, 0.35]} />
        <meshStandardMaterial color="#203060" transparent opacity={0.4} metalness={1} roughness={0} side={THREE.DoubleSide} />
      </mesh>

      {/* Taillights — bright pink */}
      <mesh position={[-0.6, 0.3, -1.41]}>
        <boxGeometry args={[0.25, 0.12, 0.02]} />
        <meshStandardMaterial color="#ff2d95" emissive="#ff2d95" emissiveIntensity={3} />
      </mesh>
      <mesh position={[0.6, 0.3, -1.41]}>
        <boxGeometry args={[0.25, 0.12, 0.02]} />
        <meshStandardMaterial color="#ff2d95" emissive="#ff2d95" emissiveIntensity={3} />
      </mesh>

      {/* Headlights — cyan */}
      <mesh position={[-0.6, 0.3, 1.41]}>
        <boxGeometry args={[0.2, 0.1, 0.02]} />
        <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={2} />
      </mesh>
      <mesh position={[0.6, 0.3, 1.41]}>
        <boxGeometry args={[0.2, 0.1, 0.02]} />
        <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={2} />
      </mesh>

      {/* Rear bumper neon stripe */}
      <mesh position={[0, 0.12, -1.41]}>
        <boxGeometry args={[1.4, 0.03, 0.02]} />
        <meshStandardMaterial color="#00f0ff" emissive="#00f0ff" emissiveIntensity={2} />
      </mesh>

      {/* Side neon trim */}
      <mesh position={[-0.81, 0.15, 0]}>
        <boxGeometry args={[0.02, 0.02, 2.6]} />
        <meshStandardMaterial color="#b347ea" emissive="#b347ea" emissiveIntensity={1.5} />
      </mesh>
      <mesh position={[0.81, 0.15, 0]}>
        <boxGeometry args={[0.02, 0.02, 2.6]} />
        <meshStandardMaterial color="#b347ea" emissive="#b347ea" emissiveIntensity={1.5} />
      </mesh>

      {/* Neon underglow */}
      <pointLight position={[0, -0.05, 0]} intensity={2} color="#00f0ff" distance={3} />

      {/* Wheels */}
      {[[-0.75, 0.05, 0.8], [0.75, 0.05, 0.8], [-0.75, 0.05, -0.9], [0.75, 0.05, -0.9]].map((pos, i) => (
        <mesh key={i} position={pos as [number, number, number]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.16, 0.16, 0.12, 8]} />
          <meshStandardMaterial color="#222" metalness={0.5} roughness={0.5} />
        </mesh>
      ))}

      {/* Car top light (illuminates the car from above) */}
      <pointLight position={[0, 2, 0]} intensity={4} color="#b347ea" distance={5} />
    </group>
  );
}

// ─── Portal / Link Gate ───
function Portal({ data, carX, onActivate }: {
  data: PortalData;
  carX: number;
  onActivate: (href: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const laneX = data.lane * 4;

  useFrame(() => {
    const dist = Math.abs(carX - laneX);
    const isNear = dist < 2;
    if (isNear !== hovered) setHovered(isNear);
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.code === "Space" && hovered) {
        e.preventDefault();
        onActivate(data.href);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [hovered, data.href, onActivate]);

  const color = hovered ? "#00f0ff" : "#b347ea";
  const emissiveIntensity = hovered ? 2.5 : 1;

  return (
    <group position={[laneX, -0.5, data.z]}>
      {/* Left pillar */}
      <mesh position={[-0.8, 1, 0]}>
        <boxGeometry args={[0.06, 2, 0.06]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={emissiveIntensity} />
      </mesh>
      {/* Right pillar */}
      <mesh position={[0.8, 1, 0]}>
        <boxGeometry args={[0.06, 2, 0.06]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={emissiveIntensity} />
      </mesh>
      {/* Top bar */}
      <mesh position={[0, 2, 0]}>
        <boxGeometry args={[1.7, 0.06, 0.06]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={emissiveIntensity} />
      </mesh>
      {/* Portal glow plane */}
      <mesh position={[0, 1, 0]}>
        <planeGeometry args={[1.6, 1.9]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={hovered ? 0.15 : 0.04}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Label */}
      <Text
        position={[0, 2.3, 0]}
        fontSize={0.25}
        color={hovered ? "#00f0ff" : "#ff2d95"}
        anchorX="center"
        anchorY="bottom"
        font="/fonts/orbitron-bold.ttf"
        outlineWidth={0.015}
        outlineColor="#000000"
      >
        {data.label}
      </Text>
      {/* "SPACE" hint */}
      {hovered && (
        <Text
          position={[0, 0.15, 0]}
          fontSize={0.15}
          color="#00f0ff"
          anchorX="center"
          anchorY="bottom"
        >
          [ SPACE ]
        </Text>
      )}
      {hovered && (
        <pointLight position={[0, 0, 0]} intensity={3} color="#00f0ff" distance={4} />
      )}
    </group>
  );
}

// ─── Sky gradient background ───
function SkyBackground() {
  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      depthWrite: false,
      side: THREE.BackSide,
      uniforms: {},
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorldPos, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vWorldPos;
        void main() {
          float y = normalize(vWorldPos).y;
          vec3 top = vec3(0.02, 0.0, 0.05);
          vec3 mid = vec3(0.2, 0.0, 0.3);
          vec3 horizon = vec3(0.4, 0.0, 0.3);
          vec3 bottom = vec3(0.02, 0.0, 0.05);

          vec3 color;
          if (y > 0.3) {
            color = mix(mid, top, (y - 0.3) / 0.7);
          } else if (y > 0.0) {
            color = mix(horizon, mid, y / 0.3);
          } else {
            color = mix(bottom, horizon, (y + 1.0));
          }
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    });
  }, []);

  return (
    <mesh>
      <sphereGeometry args={[80, 32, 32]} />
      <primitive object={skyMaterial} attach="material" />
    </mesh>
  );
}

// ─── Camera follow (behind and above the car) ───
function CameraFollow({ carRef }: { carRef: React.RefObject<THREE.Group | null> }) {
  const { camera } = useThree();

  useFrame(() => {
    if (!carRef.current) return;
    const carX = carRef.current.position.x;
    // Camera behind + above car, smooth follow
    camera.position.x += (carX * 0.4 - camera.position.x) * 0.05;
    camera.position.y = 2.5;
    camera.position.z = 7;
    camera.lookAt(carX * 0.2, 0, -10);
  });

  return null;
}

// ─── Portal data ───
const PORTALS: PortalData[] = [
  { label: "AI: THE GAME", href: "https://aithegame.xyz", lane: 0, z: -6 },
  { label: "FARCASTER", href: "https://warpcast.com/peth", lane: -1, z: -12 },
  { label: "GITHUB", href: "https://github.com/peth-eth", lane: 1, z: -18 },
  { label: "X / TWITTER", href: "https://x.com/peth_yursick", lane: 0, z: -24 },
  { label: "sCROW", href: "https://scrow.xyz", lane: -1, z: -30 },
  { label: "CASTOOORS", href: "#", lane: 1, z: -36 },
];

// ─── Main Scene ───
export default function SynthwaveScene({ onActivePortal }: { onActivePortal?: (label: string | null) => void }) {
  const carRef = useRef<THREE.Group>(null);
  const [carX, setCarX] = useState(0);
  const [activePortal, setActivePortal] = useState<string | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      if (carRef.current) {
        setCarX(carRef.current.position.x);

        const car = carRef.current.position;
        let found: string | null = null;
        for (const p of PORTALS) {
          const laneX = p.lane * 4;
          if (Math.abs(car.x - laneX) < 2) {
            found = p.label;
            break;
          }
        }
        if (found !== activePortal) {
          setActivePortal(found);
          onActivePortal?.(found);
        }
      }
    }, 100);
    return () => clearInterval(interval);
  }, [activePortal, onActivePortal]);

  const handleActivate = useCallback((href: string) => {
    window.open(href, "_blank", "noopener,noreferrer");
  }, []);

  return (
    <div className="fixed inset-0" style={{ zIndex: 0 }}>
      <Canvas
        camera={{ position: [0, 2.5, 7], fov: 70 }}
        gl={{ antialias: true }}
        dpr={[1, 2]}
      >
        <SkyBackground />
        <fog attach="fog" args={["#0a0015", 20, 60]} />

        <CameraFollow carRef={carRef} />

        {/* Lighting — brighter so car is visible */}
        <ambientLight intensity={0.3} />
        <directionalLight position={[0, 5, 5]} intensity={1} color="#b347ea" />
        <pointLight position={[0, 8, -30]} intensity={4} color="#ff2d95" distance={80} />
        <pointLight position={[-8, 4, -15]} intensity={2} color="#4020ff" distance={50} />
        <pointLight position={[8, 4, -15]} intensity={2} color="#4020ff" distance={50} />

        {/* Scene */}
        <RetroSun />
        <WireframeMountains side="left" />
        <WireframeMountains side="right" />
        <SynthGrid />
        <Road />
        <Stars />

        {/* Car */}
        <RetroCar carRef={carRef} />

        {/* Link portals */}
        {PORTALS.map((p) => (
          <Portal key={p.label} data={p} carX={carX} onActivate={handleActivate} />
        ))}

        {/* Post-processing */}
        <EffectComposer>
          <Bloom
            intensity={1.5}
            luminanceThreshold={0.2}
            luminanceSmoothing={0.9}
            mipmapBlur
          />
          <ChromaticAberration
            blendFunction={BlendFunction.NORMAL}
            offset={new THREE.Vector2(0.0005, 0.0005)}
            radialModulation={false}
            modulationOffset={0}
          />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
