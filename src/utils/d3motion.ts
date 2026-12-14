import { useEffect, useRef, useState } from 'react';

export const SPRING_PRESETS = {
  follow: { stiffness: 900, damping: 50 },
  settle: { stiffness: 280, damping: 22 },
  soft: { stiffness: 260, damping: 24 },
  lead: { stiffness: 620, damping: 36 },
  trail: { stiffness: 190, damping: 19 },
  pop: { stiffness: 520, damping: 16 },
  fade: { stiffness: 420, damping: 32 },
} as const;

export type SpringPreset = keyof typeof SPRING_PRESETS;

export function createSpring(initial = 0, preset: SpringPreset = 'settle') {
  const cfg = { ...SPRING_PRESETS[preset] };
  let x = initial;
  let v = 0;
  let target = initial;

  return {
    get value() {
      return x;
    },
    setTarget(next: number) {
      target = next;
    },
    step(dt = 1 / 60) {
      const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        const force = -cfg.stiffness * (x - target) - cfg.damping * v;
        v += force * h;
        x += v * h;
      }
      return x;
    },
    isSettled(eps = 0.001) {
      return Math.abs(x - target) < eps && Math.abs(v) < eps;
    },
  };
}

export function useSpringNumber(target: number, preset: SpringPreset = 'settle'): number {
  const [val, setVal] = useState(target);
  const springRef = useRef(createSpring(target, preset));

  useEffect(() => {
    springRef.current.setTarget(target);
    let raf = 0;
    const tick = () => {
      const next = springRef.current.step(1 / 60);
      setVal(next);
      if (!springRef.current.isSettled(0.01)) {
        raf = requestAnimationFrame(tick);
      } else {
        setVal(target);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  return val;
}
