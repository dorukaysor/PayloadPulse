"use client";

import Lenis from "lenis";
import { useEffect } from "react";
import "lenis/dist/lenis.css";

interface WindowWithLenis extends Omit<Window, "lenis"> {
  lenis?: Lenis;
}

export default function SmoothScroll() {
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cleanup = () => {};

    function setup() {
      cleanup();
      if (reducedMotion.matches) return;

      const lenis = new Lenis({
        // Automatically handles <a href="#section"> clicks
        anchors: {
          offset: -72, // Align with sticky header height (h-16 = 64px) + breathing room
        },
      });

      // Optional: Expose globally so buttons can call window.lenis?.scrollTo('#id')
      const win = window as unknown as WindowWithLenis;
      win.lenis = lenis;

      let frame: number;

      function raf(time: number) {
        lenis.raf(time);
        frame = requestAnimationFrame(raf);
      }

      frame = requestAnimationFrame(raf);
      cleanup = () => {
        cancelAnimationFrame(frame);
        lenis.destroy();
        delete win.lenis;
      };
    }

    setup();
    reducedMotion.addEventListener("change", setup);
    return () => {
      reducedMotion.removeEventListener("change", setup);
      cleanup();
    };
  }, []);

  return null;
}
