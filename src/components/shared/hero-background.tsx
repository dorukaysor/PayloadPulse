"use client";

import {
  MotionGrid,
  MotionGridCells,
  type Frames,
} from "@animate-ui/react/primitives/motion-grid";

// 21x7 matrix drawing a calm oscilloscope pulse traveling left -> right
const COLS = 21;
const ROWS = 7;

function buildPulseFrames(): Frames {
  const frames: Frames = [];
  for (let head = -4; head < COLS + 4; head += 1) {
    const dots: Array<[number, number]> = [];
    for (let x = 0; x < COLS; x += 1) {
      const dist = x - head;
      let y = 3; // baseline center
      if (dist === 0) y = 1;
      else if (dist === -1) y = 2;
      else if (dist === 1) y = 5;
      else if (dist === 2) y = 4;

      if (Math.abs(dist) <= 3) {
        dots.push([x, y]);
      } else if (x % 2 === 0) {
        dots.push([x, 3]);
      }
    }
    frames.push(dots);
  }
  return frames;
}

const PULSE_FRAMES = buildPulseFrames();

/**
 * Quiet architectural oscilloscope matrix powered by @animate-ui/react MotionGrid.
 * Uses semantic accent/border tokens so it adapts cleanly across light/dark and accent themes.
 */
export function HeroBackground() {
  return (
    <div
      aria-hidden="true"
      className="motion-grid-mask pointer-events-none absolute inset-0 overflow-hidden opacity-75 dark:opacity-65"
    >
      <div className="flex h-full w-full items-center justify-end pr-0 sm:pr-8">
        <MotionGrid
          gridSize={[COLS, ROWS]}
          frames={PULSE_FRAMES}
          duration={260}
          className="grid gap-3 sm:gap-4"
        >
          <MotionGridCells
            className="h-2.5 w-2.5 rounded-[3px] sm:h-3 sm:w-3"
            inactiveProps={{
              style: {
                backgroundColor: "var(--border-subtle)",
                opacity: 0.65,
              },
            }}
            activeProps={{
              style: {
                backgroundColor: "var(--accent)",
                opacity: 0.38,
              },
            }}
          />
        </MotionGrid>
      </div>
    </div>
  );
}
