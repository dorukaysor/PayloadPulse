'use client';

import {
  ScrollProgressProvider,
  ScrollProgress,
} from '@animate-ui/react/primitives/scroll-progress';

export default function ScrollProgressBar() {
  return (
    <ScrollProgressProvider global>
      <ScrollProgress className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-emerald-500/70" />
    </ScrollProgressProvider>
  );
}
