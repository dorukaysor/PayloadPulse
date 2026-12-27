"use client";

import { Moon, Palette, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  MenuContent,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRoot,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import type { GlassSurface } from "@/components/liquid-glass";
import {
  ACCENT_OPTIONS,
  GLASS_OPTIONS,
  useThemeSettings,
  type AccentTheme,
  type ThemeMode,
} from "./theme-provider";

export function ThemeCustomizer() {
  const { mode, accent, glassSurface, setMode, setAccent, setGlassSurface } =
    useThemeSettings();

  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        onClick={() => setMode(mode === "dark" ? "light" : "dark")}
      >
        {mode === "dark" ? (
          <Sun className="h-4 w-4" strokeWidth={1.5} />
        ) : (
          <Moon className="h-4 w-4" strokeWidth={1.5} />
        )}
      </Button>

      <MenuRoot size="sm" variant="glass">
        <MenuTrigger>
          <Button variant="ghost" size="icon-sm" aria-label="Customize theme">
            <Palette className="h-4 w-4" strokeWidth={1.5} />
          </Button>
        </MenuTrigger>
        <MenuContent align="end" className="min-w-44">
          <MenuRadioGroup
            value={mode}
            onValueChange={(value) => setMode(value as ThemeMode)}
          >
            <MenuLabel>Appearance</MenuLabel>
            <MenuRadioItem value="light">Light</MenuRadioItem>
            <MenuRadioItem value="dark">Dark</MenuRadioItem>
          </MenuRadioGroup>

          <MenuSeparator />
          <MenuRadioGroup
            value={accent}
            onValueChange={(value) => setAccent(value as AccentTheme)}
          >
            <MenuLabel>Accent</MenuLabel>
            {ACCENT_OPTIONS.map((opt) => (
              <MenuRadioItem key={opt.id} value={opt.id}>
                <span className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/15 dark:border-white/20"
                    style={{
                      backgroundColor:
                        mode === "dark" ? opt.swatchDark : opt.swatchLight,
                    }}
                  />
                  <span>{opt.label}</span>
                </span>
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>

          <MenuSeparator />
          <MenuRadioGroup
            value={glassSurface}
            onValueChange={(value) => setGlassSurface(value as GlassSurface)}
          >
            <MenuLabel>Glass material</MenuLabel>
            {GLASS_OPTIONS.map((opt) => (
              <MenuRadioItem key={opt.id} value={opt.id}>
                {opt.label}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuContent>
      </MenuRoot>
    </div>
  );
}
