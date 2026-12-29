import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { useStore } from '../store/useStore.js';

/**
 * Drives a canvas (frameloop="never") at the frame rate the graphics settings aim for. A 144 Hz
 * screen would otherwise have every scene drawn 144 times a second to reach a target of 60: twice
 * the heat and power, which is what makes a laptop slow down. With the target 'off' every refresh draws.
 */
export default function FrameLoop({ paused = false }) {
  const advance = useThree((s) => s.advance), get = useThree((s) => s.get);
  const target = useStore((s) => (s.gfx.dynRes === 'off' || !s.gfx.dynRes ? 0 : Math.max(60, +s.gfx.dynRes)));
  useEffect(() => {
    if (paused) return undefined;
    const least = target ? (1000 / target) * 0.78 : 0; // a 75 Hz screen still draws every refresh
    let raf = 0, last = -1e9;
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const d = now - last; if (d < least) return;
      last = now;
      advance(get().clock.elapsedTime + (window.__towFreeze ? 0 : Math.min(d, 250) / 1000)); // after a hidden tab, carry on where it was
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [paused, target, advance, get]);
  return null;
}
