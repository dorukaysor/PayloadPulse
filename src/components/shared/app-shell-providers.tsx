"use client";

import type { ReactNode } from "react";
import SmoothScroll from "@/components/animations/SmoothScroll";
import { ScrollAnimatorProvider } from "@/components/animations/ScrollAnimator";
import ScrollProgressBar from "@/components/ui/scroll-progress";
import { ThemeProvider } from "./theme-provider";

export function AppShellProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <ScrollAnimatorProvider
        once
        amount={0.1}
        duration={0.45}
        ease={[0.22, 1, 0.36, 1]}
      >
        <SmoothScroll />
        <ScrollProgressBar />
        {children}
      </ScrollAnimatorProvider>
    </ThemeProvider>
  );
}
