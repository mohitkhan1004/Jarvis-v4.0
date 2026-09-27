import React, { useEffect, useRef } from "react";

interface FluidOrbProps {
  status: "idle" | "listening" | "speaking" | "thinking" | "sleeping" | "processing" | "off";
  emotion?: string;
}

export default function FluidOrb({ status, emotion = "normal" }: FluidOrbProps) {
  const orbRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let animationFrameId: number;
    let currentSpeakerVolume = 0;
    let targetSpeakerVolume = 0;
    let currentMicVolume = 0;
    let targetMicVolume = 0;
    let idlePhase = 0;

    const handleSpeakerVolume = (e: any) => {
      if (e.detail && typeof e.detail.volume === "number") {
        targetSpeakerVolume = e.detail.volume;
      }
    };

    const handleMicVolume = (e: any) => {
      if (e.detail && typeof e.detail.volume === "number") {
        targetMicVolume = e.detail.volume;
      }
    };

    window.addEventListener("jarvis-speech-volume", handleSpeakerVolume);
    window.addEventListener("jarvis-mic-volume", handleMicVolume);

    const animate = () => {
      // Smooth interpolation
      currentSpeakerVolume += (targetSpeakerVolume - currentSpeakerVolume) * 0.2;
      currentMicVolume += (targetMicVolume - currentMicVolume) * 0.2;
      idlePhase += 0.03;

      if (orbRef.current && glowRef.current) {
        let scale = 1;
        let glowOpacity = 0.5;

        if (status === "off") {
          // Orb turns off during model fallback switch
          scale = 0.55;
          glowOpacity = 0.05;
          targetSpeakerVolume = 0;
          targetMicVolume = 0;
        } else if (status === "speaking") {
          // Speak pulse (active and aggressive)
          const normalizedVol = Math.min(Math.max(currentSpeakerVolume / 100, 0), 1);
          // Base scale 1, max scale 1.6
          scale = 1 + normalizedVol * 0.6;
          glowOpacity = 0.5 + normalizedVol * 0.7;
          targetMicVolume = 0;
        } else if (status === "listening") {
          // Mic pulse (listening to user)
          const normalizedVol = Math.min(Math.max(currentMicVolume / 100, 0), 1);
          // Base breathing + mic activity
          scale = 1 + Math.sin(idlePhase) * 0.05 + normalizedVol * 0.4;
          glowOpacity = 0.6 + Math.sin(idlePhase) * 0.1 + normalizedVol * 0.5;
          targetSpeakerVolume = 0;
        } else if (status === "thinking") {
          // Spin/pulse internally
          scale = 0.95 + Math.sin(idlePhase * 2) * 0.05;
          glowOpacity = 0.8 + Math.sin(idlePhase * 2) * 0.2;
          targetSpeakerVolume = 0;
          targetMicVolume = 0;
        } else {
          // Idle breathing
          scale = 1 + Math.sin(idlePhase) * 0.05;
          glowOpacity = 0.3 + Math.sin(idlePhase) * 0.1;
          targetSpeakerVolume = 0;
          targetMicVolume = 0;
        }

        // Apply via direct DOM manipulation (Zero React Re-renders)
        orbRef.current.style.transform = `scale(${scale})`;
        glowRef.current.style.opacity = glowOpacity.toString();
        glowRef.current.style.transform = `scale(${scale * 1.2})`;
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener("jarvis-speech-volume", handleSpeakerVolume);
      window.removeEventListener("jarvis-mic-volume", handleMicVolume);
      cancelAnimationFrame(animationFrameId);
    };
  }, [status]);

  // Determine colors based on emotion and status
  let orbColor1 = "#e2e8f0"; // Clean Pearl / Slate
  let orbColor2 = "#94a3b8";
  let glowColor = "rgba(226, 232, 240, 0.4)";

  if (status === "listening") {
    orbColor1 = "#10b981"; // Emerald
    orbColor2 = "#059669";
    glowColor = "rgba(16, 185, 129, 0.5)";
  } else if (status === "thinking") {
    orbColor1 = "#cbd5e1"; // Slate white/silver pulse
    orbColor2 = "#64748b";
    glowColor = "rgba(148, 163, 184, 0.5)";
  } else if (status === "speaking") {
    if (emotion === "happy" || emotion === "laughing") {
      orbColor1 = "#34d399";
      orbColor2 = "#059669";
      glowColor = "rgba(52, 211, 153, 0.5)";
    } else if (emotion === "angry") {
      orbColor1 = "#f87171";
      orbColor2 = "#dc2626";
      glowColor = "rgba(248, 113, 113, 0.5)";
    } else if (emotion === "love") {
      orbColor1 = "#f472b6";
      orbColor2 = "#db2777";
      glowColor = "rgba(244, 114, 182, 0.5)";
    } else if (emotion === "cry") {
      orbColor1 = "#94a3b8";
      orbColor2 = "#64748b";
      glowColor = "rgba(148, 163, 184, 0.5)";
    } else if (emotion === "surprised") {
      orbColor1 = "#fbbf24";
      orbColor2 = "#d97706";
      glowColor = "rgba(251, 191, 36, 0.5)";
    } else {
      // Default Speaking (Clean Minimalist Pearl / Slate Glow)
      orbColor1 = "#f8fafc"; // Soft white
      orbColor2 = "#94a3b8"; // Slate
      glowColor = "rgba(241, 245, 249, 0.5)";
    }
  }

  return (
    <div className="relative w-48 h-48 flex items-center justify-center">
      {/* Outer Glow */}
      <div 
        ref={glowRef}
        className="absolute inset-0 rounded-full blur-2xl transition-all duration-300 will-change-transform"
        style={{ background: glowColor, opacity: 0.5 }}
      />
      
      {/* Fluid Orb Core */}
      <div 
        ref={orbRef}
        className="relative w-32 h-32 will-change-transform transition-colors duration-500"
      >
        {/* Layer 1 */}
        <div 
          className="absolute inset-0 mix-blend-screen opacity-80 animate-blob"
          style={{
            background: `linear-gradient(45deg, ${orbColor1}, ${orbColor2})`,
            borderRadius: "40% 60% 70% 30% / 40% 50% 60% 50%",
            animation: "blob 8s ease-in-out infinite",
          }}
        />
        {/* Layer 2 */}
        <div 
          className="absolute inset-0 mix-blend-screen opacity-80 animate-blob"
          style={{
            background: `linear-gradient(135deg, ${orbColor2}, ${orbColor1})`,
            borderRadius: "60% 40% 30% 70% / 60% 30% 70% 40%",
            animation: "blob 10s ease-in-out infinite reverse",
          }}
        />
        {/* Inner Core */}
        <div 
          className="absolute inset-2 mix-blend-screen opacity-90 animate-blob"
          style={{
            background: "#ffffff",
            borderRadius: "50% 50% 50% 50% / 50% 50% 50% 50%",
            animation: "blob 6s linear infinite",
            filter: "blur(4px)"
          }}
        />
      </div>

      <style>{`
        @keyframes blob {
          0% { border-radius: 40% 60% 70% 30% / 40% 50% 60% 50%; transform: rotate(0deg); }
          33% { border-radius: 70% 30% 50% 50% / 30% 30% 70% 70%; transform: rotate(120deg); }
          66% { border-radius: 100% 60% 60% 100% / 100% 100% 60% 60%; transform: rotate(240deg); }
          100% { border-radius: 40% 60% 70% 30% / 40% 50% 60% 50%; transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
