"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

const SynthwaveScene = dynamic(() => import("@/components/SynthwaveScene"), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 flex items-center justify-center" style={{ background: "#0a0010" }}>
      <div className="font-orbitron text-2xl tracking-widest" style={{ color: "#ff2d95" }}>
        LOADING...
      </div>
    </div>
  ),
});

export default function Home() {
  const [activePortal, setActivePortal] = useState<string | null>(null);

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* 3D Scene */}
      <SynthwaveScene onActivePortal={setActivePortal} />

      {/* Top: Name + tagline */}
      <div className="fixed top-0 left-0 right-0 z-10 pointer-events-none">
        <div className="flex flex-col items-center pt-8">
          <h1
            className="font-orbitron text-4xl md:text-6xl font-black tracking-[0.3em] neon-text neon-flicker animate-fade-up"
            style={{ color: "var(--neon-pink)" }}
          >
            PETH
          </h1>
          <p
            className="font-rajdhani text-sm md:text-lg tracking-[0.4em] mt-2 animate-fade-up-delay-1"
            style={{ color: "var(--neon-cyan)", opacity: 0.7 }}
          >
            BUILDER &middot; DESIGNER &middot; DEGEN
          </p>
        </div>
      </div>

      {/* Active portal indicator */}
      {activePortal && (
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none">
          <div
            className="font-orbitron text-center px-8 py-3 animate-fade-up"
            style={{
              background: "rgba(0, 240, 255, 0.08)",
              border: "1px solid rgba(0, 240, 255, 0.4)",
              backdropFilter: "blur(8px)",
            }}
          >
            <div className="text-lg md:text-xl tracking-wider" style={{ color: "var(--neon-cyan)" }}>
              {activePortal}
            </div>
            <div className="text-xs tracking-widest mt-1" style={{ color: "rgba(0, 240, 255, 0.6)" }}>
              PRESS SPACE TO OPEN
            </div>
          </div>
        </div>
      )}

      {/* Bottom: Controls hint */}
      <div className="fixed bottom-0 left-0 right-0 z-10 pointer-events-none">
        <div className="flex flex-col items-center pb-8">
          <div
            className="font-rajdhani text-xs md:text-sm tracking-[0.3em] animate-fade-up-delay-3"
            style={{ color: "rgba(224, 208, 255, 0.4)" }}
          >
            &larr; &rarr; STEER &nbsp;&nbsp;&middot;&nbsp;&nbsp; SPACE INTERACT
          </div>
        </div>
        {/* Bottom gradient */}
        <div
          className="absolute bottom-0 left-0 right-0 h-24 pointer-events-none"
          style={{ background: "linear-gradient(transparent, rgba(10, 0, 16, 0.8))" }}
        />
      </div>
    </div>
  );
}
