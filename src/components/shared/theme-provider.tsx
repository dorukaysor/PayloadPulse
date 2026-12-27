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

export type ThemeMode = "dark" | "light";
export type AccentTheme = "emerald" | "cobalt" | "amber" | "slate" | "coral";

export const ACCENT_OPTIONS: ReadonlyArray<{
  id: AccentTheme;
  label: string;
  swatchLight: string;
  swatchDark: string;
}> = [
  { id: "emerald", label: "Signal Green", swatchLight: "#059669", swatchDark: "#10b981" },
  { id: "cobalt", label: "Cobalt Blue", swatchLight: "#2563eb", swatchDark: "#60a5fa" },
  { id: "amber", label: "Ochre Amber", swatchLight: "#d97706", swatchDark: "#f59e0b" },
  { id: "slate", label: "Graphite Ink", swatchLight: "#3f434e", swatchDark: "#d4d4d8" },
  { id: "coral", label: "Vermilion", swatchLight: "#e11d48", swatchDark: "#fb7185" },
];

export const GLASS_OPTIONS: ReadonlyArray<{
  id: GlassSurface;
  label: string;
}> = [
  { id: "hybrid", label: "Hybrid" },
  { id: "frosted", label: "Frosted" },
  { id: "liquid", label: "Liquid" },
];

interface ThemeContextValue {
  mode: ThemeMode;
  accent: AccentTheme;
  glassSurface: GlassSurface;
  setMode: (next: ThemeMode) => void;
  setAccent: (next: AccentTheme) => void;
  setGlassSurface: (next: GlassSurface) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const KEY_MODE = "pp-theme-mode";
const KEY_ACCENT = "pp-theme-accent";
const KEY_GLASS = "pp-glass-surface";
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

function applyDomTheme(mode: ThemeMode, accent: AccentTheme) {
  const root = document.documentElement;
  root.classList.toggle("dark", mode === "dark");
  root.setAttribute("data-accent", accent);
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

  // Sync React state to external DOM root attributes (no setState in effect)
  useEffect(() => {
    applyDomTheme(mode, accent);
  }, [mode, accent]);

  const setMode = useCallback((next: ThemeMode) => {
    writeStorage(KEY_MODE, next);
  }, []);

  const setAccent = useCallback((next: AccentTheme) => {
    writeStorage(KEY_ACCENT, next);
  }, []);

  const setGlassSurface = useCallback((next: GlassSurface) => {
    writeStorage(KEY_GLASS, next);
  }, []);

  const value = useMemo(
    () => ({ mode, accent, glassSurface, setMode, setAccent, setGlassSurface }),
    [mode, accent, glassSurface, setMode, setAccent, setGlassSurface]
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
