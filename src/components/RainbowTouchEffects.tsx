import React, { useEffect, useRef, useState } from 'react';

interface RainbowTouchEffectsProps {
  active: boolean;
}

interface TouchRipple {
  id: number;
  x: number;
  y: number;
  palette: number;
}

const SPARK_ANGLES = [0, 60, 120, 180, 240, 300];
const SPARK_COLORS = [
  '#ff1744',
  '#ff9100',
  '#ffea00',
  '#00e676',
  '#00e5ff',
  '#d500f9',
];

const RING_GRADIENTS: Record<number, string> = {
  1: 'conic-gradient(from 0deg, #ff1744, #ff9100, #ffea00, #00e676, #00e5ff, #2979ff, #d500f9, #ff1744)',
  2: 'conic-gradient(from 45deg, #d500f9, #f50057, #ff9100, #ffea00, #00e676, #00e5ff, #d500f9)',
  3: 'conic-gradient(from 90deg, #00e5ff, #2979ff, #651fff, #f50057, #ff9100, #00e676, #00e5ff)',
  4: 'conic-gradient(from 135deg, #00e676, #00e5ff, #2979ff, #7c4dff, #f50057, #ffea00, #00e676)',
  5: 'conic-gradient(from 180deg, #f50057, #ff1744, #ff9100, #ffd600, #00e676, #00b0ff, #f50057)',
  6: 'conic-gradient(from 225deg, #ff9100, #ffea00, #00e676, #00e5ff, #2979ff, #d500f9, #ff1744, #ff9100)',
  7: 'conic-gradient(from 270deg, #7c4dff, #00e5ff, #00e676, #ffea00, #ff9100, #f50057, #7c4dff)',
};

export const RainbowTouchEffects: React.FC<RainbowTouchEffectsProps> = ({ active }) => {
  const [ripples, setRipples] = useState<TouchRipple[]>([]);
  const paletteRef = useRef<number>(0);
  const idRef = useRef<number>(0);
  const timersRef = useRef<WeakMap<HTMLElement, number>>(new WeakMap());
  const surfaceTimersRef = useRef<WeakMap<HTMLElement, number>>(new WeakMap());
  const litElementsRef = useRef<Set<HTMLElement>>(new Set());

  useEffect(() => {
    if (!active) {
      setRipples([]);
      litElementsRef.current.forEach((el) => {
        el.removeAttribute('data-rainbow-lit');
        el.removeAttribute('data-rainbow-surface');
      });
      litElementsRef.current.clear();
      return;
    }

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button === 2) return;

      const palette = (paletteRef.current % 7) + 1;
      paletteRef.current += 1;

      const rippleId = ++idRef.current;
      const x = e.clientX;
      const y = e.clientY;

      setRipples((prev) => {
        const next = [...prev, { id: rippleId, x, y, palette }];
        return next.length > 12 ? next.slice(next.length - 12) : next;
      });

      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== rippleId));
      }, 780);

      const target = e.target as HTMLElement | null;
      if (!target || typeof target.closest !== 'function') return;

      const interactive = target.closest(
        'button:not(:disabled), a, [role="button"], .neu-key, .rainbow-glass-key, .rainbow-glass-secondary, .rainbow-glass-operator, .rainbow-glass-equals'
      ) as HTMLElement | null;

      if (interactive) {
        interactive.setAttribute('data-rainbow-lit', String(palette));
        litElementsRef.current.add(interactive);

        const prevTimer = timersRef.current.get(interactive);
        if (prevTimer) window.clearTimeout(prevTimer);

        const timer = window.setTimeout(() => {
          interactive.removeAttribute('data-rainbow-lit');
          litElementsRef.current.delete(interactive);
          timersRef.current.delete(interactive);
        }, 850);
        timersRef.current.set(interactive, timer);
        return;
      }

      const surface = target.closest(
        '.rainbow-glass-display, .neu-card, .neu-surface, .rainbow-glass-chassis, input, select, textarea'
      ) as HTMLElement | null;

      if (surface) {
        surface.setAttribute('data-rainbow-surface', String(palette));
        litElementsRef.current.add(surface);

        const prevTimer = surfaceTimersRef.current.get(surface);
        if (prevTimer) window.clearTimeout(prevTimer);

        const timer = window.setTimeout(() => {
          surface.removeAttribute('data-rainbow-surface');
          litElementsRef.current.delete(surface);
          surfaceTimersRef.current.delete(surface);
        }, 850);
        surfaceTimersRef.current.set(surface, timer);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown, {
      passive: true,
      capture: true,
    });

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, {
        capture: true,
      });
    };
  }, [active]);

  if (!active || ripples.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-50 overflow-hidden select-none"
    >
      {ripples.map((r) => (
        <div
          key={r.id}
          className="rainbow-touch-anchor"
          style={{ left: `${r.x}px`, top: `${r.y}px` }}
        >
          {/* Expanding Prismatic Aura Bloom */}
          <div
            className="rainbow-touch-bloom"
            style={{
              background: RING_GRADIENTS[r.palette] || RING_GRADIENTS[1],
            }}
          />

          {/* Crisp Rainbow Shockwave Ring */}
          <div
            className="rainbow-touch-ring"
            style={{
              background: RING_GRADIENTS[r.palette] || RING_GRADIENTS[1],
            }}
          />

          {/* 6 Radial VIBGYOR Sparkles */}
          {SPARK_ANGLES.map((deg, idx) => {
            const color = SPARK_COLORS[(idx + r.palette) % SPARK_COLORS.length];
            const rad = (deg * Math.PI) / 180;
            const tx = Math.round(Math.cos(rad) * 44);
            const ty = Math.round(Math.sin(rad) * 44);
            return (
              <span
                key={deg}
                className="rainbow-touch-spark"
                style={
                  {
                    backgroundColor: color,
                    boxShadow: `0 0 10px ${color}`,
                    '--tx': `${tx}px`,
                    '--ty': `${ty}px`,
                  } as React.CSSProperties
                }
              />
            );
          })}
        </div>
      ))}
    </div>
  );
};
