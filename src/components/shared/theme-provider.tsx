"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  GlassStyles,
  GlassSurfaceProvider,
  type GlassSurface,
} from "@/components/liquid-glass";
import { sweepFrom, sweepPage } from "@/components/liquid-glass/glass-sweep";

export type ThemeMode = "dark" | "light";
export type AccentTheme = "emerald" | "cobalt" | "amber" | "slate" | "coral";
export type ThemeTransition = "sweep-center" | "sweep-top";

export const ACCENT_OPTIONS: ReadonlyArray<{
  id: AccentTheme;
  label: string;
  swatchLight: string;
  swatchDark: string;
  wakeColors: readonly [string, string, string, string];
}> = [
  {
    id: "emerald",
    label: "Signal Green",
    swatchLight: "#059669",
    swatchDark: "#10b981",
    wakeColors: ["#064e3b", "#059669", "#34d399", "#d1fae5"],
  },
  {
    id: "cobalt",
    label: "Cobalt Blue",
    swatchLight: "#2563eb",
    swatchDark: "#60a5fa",
    wakeColors: ["#1e3a8a", "#2563eb", "#60a5fa", "#dbeafe"],
  },
  {
    id: "amber",
    label: "Ochre Amber",
    swatchLight: "#d97706",
    swatchDark: "#f59e0b",
    wakeColors: ["#78350f", "#d97706", "#fbbf24", "#fef3c7"],
  },
  {
    id: "slate",
    label: "Graphite Ink",
    swatchLight: "#3f434e",
    swatchDark: "#d4d4d8",
    wakeColors: ["#18181b", "#52525b", "#a1a1aa", "#f4f4f5"],
  },
  {
    id: "coral",
    label: "Vermilion",
    swatchLight: "#e11d48",
    swatchDark: "#fb7185",
    wakeColors: ["#881337", "#e11d48", "#fb7185", "#ffe4e6"],
  },
];

export const GLASS_OPTIONS: ReadonlyArray<{
  id: GlassSurface;
  label: string;
}> = [
  { id: "hybrid", label: "Hybrid" },
  { id: "frosted", label: "Frosted" },
  { id: "liquid", label: "Liquid" },
];

export const TRANSITION_OPTIONS: ReadonlyArray<{
  id: ThemeTransition;
  label: string;
  description: string;
}> = [
  {
    id: "sweep-center",
    label: "Glass ripple",
    description: "Liquid-glass ring from button",
  },
  {
    id: "sweep-top",
    label: "Glass sweep",
    description: "Liquid-glass wave from top",
  },
];

interface ThemeContextValue {
  mode: ThemeMode;
  accent: AccentTheme;
  glassSurface: GlassSurface;
  transition: ThemeTransition;
  setMode: (
    next: ThemeMode,
    sourceEl?: Element | null,
    overrideTransition?: ThemeTransition
  ) => void;
  setAccent: (next: AccentTheme, sourceEl?: Element | null) => void;
  setGlassSurface: (next: GlassSurface) => void;
  setTransition: (next: ThemeTransition) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const KEY_MODE = "pp-theme-mode";
const KEY_ACCENT = "pp-theme-accent";
const KEY_GLASS = "pp-glass-surface";
const KEY_TRANSITION = "pp-theme-transition";
const THEME_EVENT = "pp-theme-change";

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    window.dispatchEvent(new Event(THEME_EVENT));
  } catch {
    // ignore storage errors
  }
}

function getModeSnapshot(): ThemeMode {
  return readStorage(KEY_MODE) === "light" ? "light" : "dark";
}

function getAccentSnapshot(): AccentTheme {
  const val = readStorage(KEY_ACCENT);
  if (
    val === "emerald" ||
    val === "cobalt" ||
    val === "amber" ||
    val === "slate" ||
    val === "coral"
  ) {
    return val;
  }
  return "emerald";
}

function getGlassSnapshot(): GlassSurface {
  const val = readStorage(KEY_GLASS);
  if (val === "hybrid" || val === "frosted" || val === "liquid") {
    return val;
  }
  return "hybrid";
}

function getTransitionSnapshot(): ThemeTransition {
  const val = readStorage(KEY_TRANSITION);
  return val === "sweep-top" ? "sweep-top" : "sweep-center";
}

function applyDomTheme(mode: ThemeMode, accent: AccentTheme) {
  const root = document.documentElement;
  root.classList.toggle("dark", mode === "dark");
  root.setAttribute("data-accent", accent);
}

function runGlassSweep(
  kind: ThemeTransition,
  accent: AccentTheme,
  applyChange: () => void,
  sourceEl?: Element | null
) {
  if (typeof window === "undefined") {
    applyChange();
    return;
  }

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    applyChange();
    return;
  }

  const accentDef = ACCENT_OPTIONS.find((o) => o.id === accent) ?? ACCENT_OPTIONS[0];
  const anchor = sourceEl ?? document.body;
  const from = kind === "sweep-top" ? "top" : "center";
  const opts = sweepFrom(anchor, from);
  const started = sweepPage({
    ...opts,
    colors: accentDef.wakeColors,
    tune: {
      gather: 0,
      snap: 0,
      beat: 0,
      run: 950,
      letGo: 180,
      dusk: 0,
    },
    work: Promise.resolve(),
    change: applyChange,
  });

  if (!started) {
    applyChange();
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const mode = useSyncExternalStore<ThemeMode>(
    subscribe,
    getModeSnapshot,
    () => "dark"
  );
  const accent = useSyncExternalStore<AccentTheme>(
    subscribe,
    getAccentSnapshot,
    () => "emerald"
  );
  const glassSurface = useSyncExternalStore<GlassSurface>(
    subscribe,
    getGlassSnapshot,
    () => "hybrid"
  );
  const transition = useSyncExternalStore<ThemeTransition>(
    subscribe,
    getTransitionSnapshot,
    () => "sweep-center"
  );

  useEffect(() => {
    applyDomTheme(mode, accent);
  }, [mode, accent]);

  const setMode = useCallback(
    (
      next: ThemeMode,
      sourceEl?: Element | null,
      overrideTransition?: ThemeTransition
    ) => {
      if (next === mode) return;
      runGlassSweep(
        overrideTransition ?? transition,
        accent,
        () => {
          applyDomTheme(next, accent);
          writeStorage(KEY_MODE, next);
        },
        sourceEl
      );
    },
    [mode, accent, transition]
  );

  const setAccent = useCallback(
    (next: AccentTheme, sourceEl?: Element | null) => {
      if (next === accent) return;
      runGlassSweep(
        transition,
        next,
        () => {
          applyDomTheme(mode, next);
          writeStorage(KEY_ACCENT, next);
        },
        sourceEl
      );
    },
    [mode, accent, transition]
  );

  const setGlassSurface = useCallback((next: GlassSurface) => {
    writeStorage(KEY_GLASS, next);
  }, []);

  const setTransition = useCallback((next: ThemeTransition) => {
    writeStorage(KEY_TRANSITION, next);
  }, []);

  const value = useMemo(
    () => ({
      mode,
      accent,
      glassSurface,
      transition,
      setMode,
      setAccent,
      setGlassSurface,
      setTransition,
    }),
    [
      mode,
      accent,
      glassSurface,
      transition,
      setMode,
      setAccent,
      setGlassSurface,
      setTransition,
    ]
  );

  return (
    <ThemeContext.Provider value={value}>
      <GlassSurfaceProvider surface={glassSurface}>
        <GlassStyles />
        {children}
      </GlassSurfaceProvider>
    </ThemeContext.Provider>
  );
}

export function useThemeSettings() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useThemeSettings must be used inside ThemeProvider");
  }
  return ctx;
}
