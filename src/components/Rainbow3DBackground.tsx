import React from 'react';

interface Rainbow3DBackgroundProps {
  active: boolean;
}

/**
 * 3D Rainbow (इंद्रधनुष) Spatial Chromatic Background
 * Features rich, vibrant spectral colors (VIBGYOR), rotating chromatic conic aurora,
 * 4 floating 3D specular spheres, center 3D rainbow arc, and prismatic light shimmer.
 * Renders at z-0 without clipping behind HTML body.
 */
export const Rainbow3DBackground: React.FC<Rainbow3DBackgroundProps> = ({ active }) => {
  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none"
    >
      {/* Layer 1: Base Prismatic Ambient Aurora */}
      <div
        className="absolute -inset-[30%] opacity-85 dark:opacity-75 animate-rainbow-aurora blur-3xl"
        style={{
          background:
            'conic-gradient(from 0deg at 50% 50%, #ff1744 0deg, #ff9100 45deg, #ffea00 90deg, #00e676 135deg, #00e5ff 180deg, #2979ff 225deg, #7c4dff 270deg, #f50057 315deg, #ff1744 360deg)',
          willChange: 'transform',
        }}
      />

      {/* Layer 2: 3D Rainbow Arc (इंद्रधनुष चाप) in upper-middle perspective */}
      <div
        className="absolute left-1/2 -top-[10%] -translate-x-1/2 w-[160vw] max-w-[1300px] h-[650px] opacity-70 dark:opacity-60 rounded-[100%] blur-2xl pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 100%, transparent 42%, #ff1744 46%, #ff9100 50%, #ffd600 54%, #00e676 58%, #00e5ff 62%, #2979ff 66%, #d500f9 70%, transparent 74%)',
          transform: 'translate(-50%, 0) rotate(-6deg)',
        }}
      />

      {/* Layer 3: 3D Floating Chromatic Sphere 1 (Top-Left Violet/Royal Blue) */}
      <div
        className="absolute top-[6%] -left-[6%] sm:left-[4%] w-64 sm:w-96 h-64 sm:h-96 rounded-full rainbow-sphere-3d animate-rainbow-orb-1 opacity-90 dark:opacity-95 blur-[0.5px]"
        style={{
          background:
            'radial-gradient(circle at 30% 28%, #ffffff 0%, #00e5ff 18%, #7c4dff 45%, #2979ff 72%, #0d1b2a 100%)',
          willChange: 'transform',
        }}
      />

      {/* Layer 4: 3D Floating Chromatic Sphere 2 (Bottom-Right Crimson/Orange/Gold Fire) */}
      <div
        className="absolute bottom-[4%] -right-[8%] sm:right-[3%] w-72 sm:w-[420px] h-72 sm:h-[420px] rounded-full rainbow-sphere-3d animate-rainbow-orb-2 opacity-90 dark:opacity-95 blur-[0.5px]"
        style={{
          background:
            'radial-gradient(circle at 34% 26%, #ffffff 0%, #ffea00 20%, #ff9100 48%, #ff1744 76%, #4a0010 100%)',
          willChange: 'transform',
        }}
      />

      {/* Layer 5: 3D Floating Chromatic Sphere 3 (Top-Right Emerald Green/Aquamarine) */}
      <div
        className="absolute top-[16%] -right-[6%] sm:right-[12%] w-52 sm:w-72 h-52 sm:h-72 rounded-full rainbow-sphere-3d animate-rainbow-orb-3 opacity-85 dark:opacity-90 blur-[0.5px]"
        style={{
          background:
            'radial-gradient(circle at 32% 30%, #ffffff 0%, #b9f6ca 15%, #00e676 45%, #00b0ff 75%, #00334e 100%)',
          willChange: 'transform',
        }}
      />

      {/* Layer 6: 3D Floating Chromatic Sphere 4 (Bottom-Left Fuchsia/Magenta Glow) */}
      <div
        className="absolute bottom-[18%] -left-[8%] sm:left-[10%] w-48 sm:w-64 h-48 sm:h-64 rounded-full rainbow-sphere-3d animate-rainbow-orb-1 opacity-80 dark:opacity-85 blur-[0.5px]"
        style={{
          background:
            'radial-gradient(circle at 28% 30%, #ffffff 0%, #ff80ab 22%, #f50057 52%, #651fff 82%, #1a0033 100%)',
          willChange: 'transform',
        }}
      />

      {/* Layer 7: Secondary Rainbow Prism Wave (Bottom Curve) */}
      <div
        className="absolute left-1/2 bottom-[-15%] -translate-x-1/2 w-[150vw] max-w-[1200px] h-[500px] opacity-60 dark:opacity-50 rounded-[100%] blur-3xl pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at 50% 0%, transparent 45%, #ff1744 50%, #ff9100 54%, #ffea00 58%, #00e676 62%, #00e5ff 66%, #7c4dff 70%, transparent 75%)',
          transform: 'translate(-50%, 0) rotate(8deg)',
        }}
      />

      {/* Layer 8: Measured Scrim to ensure complete text and button contrast */}
      <div className="absolute inset-0 bg-gradient-to-b from-white/15 via-white/5 to-white/25 dark:from-black/25 dark:via-transparent dark:to-black/45" />
    </div>
  );
};
