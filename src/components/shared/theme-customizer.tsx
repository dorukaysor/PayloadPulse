"use client";

import { useRef } from "react";
import { Layers, Moon, Palette, Sparkles, Sun } from "lucide-react";
import { GlassButton, type GlassSurface } from "@/components/liquid-glass";
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuGroup,
  GlassMenuLabel,
  GlassMenuRadioGroup,
  GlassMenuRadioItem,
  GlassMenuSeparator,
  GlassMenuSub,
  GlassMenuSubContent,
  GlassMenuSubTrigger,
  GlassMenuTrigger,
} from "@/components/liquid-glass/glass-menu";
import {
  ACCENT_OPTIONS,
  GLASS_OPTIONS,
  TRANSITION_OPTIONS,
  useThemeSettings,
  type AccentTheme,
  type ThemeMode,
  type ThemeTransition,
} from "./theme-provider";

export function ThemeCustomizer() {
  const toggleRef = useRef<HTMLButtonElement>(null);
  const {
    mode,
    accent,
    glassSurface,
    transition,
    setMode,
    setAccent,
    setGlassSurface,
    setTransition,
  } = useThemeSettings();

  const currentAccent =
    ACCENT_OPTIONS.find((o) => o.id === accent) ?? ACCENT_OPTIONS[0];
  const currentTransition =
    TRANSITION_OPTIONS.find((o) => o.id === transition) ?? TRANSITION_OPTIONS[0];

  return (
    <div className="flex items-center gap-1.5">
      <GlassButton
        ref={toggleRef}
        size="sm"
        aria-label={mode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        className="h-8 w-8 rounded-full px-0"
        onClick={(e) =>
          setMode(mode === "dark" ? "light" : "dark", e.currentTarget)
        }
      >
        {mode === "dark" ? (
          <Sun className="h-3.5 w-3.5" strokeWidth={1.6} />
        ) : (
          <Moon className="h-3.5 w-3.5" strokeWidth={1.6} />
        )}
      </GlassButton>

      <GlassMenu tempo="quick">
        <GlassMenuTrigger
          aria-label="Customize theme"
          className="!h-8 !w-8 !rounded-full !px-0"
        >
          <Palette className="h-3.5 w-3.5" strokeWidth={1.6} />
        </GlassMenuTrigger>

        <GlassMenuContent align="end" className="min-w-52 text-[13px]">
          <GlassMenuGroup>
            <GlassMenuLabel>Appearance</GlassMenuLabel>
            <GlassMenuRadioGroup
              value={mode}
              onValueChange={(value) =>
                setMode(value as ThemeMode, toggleRef.current)
              }
            >
              <GlassMenuRadioItem value="light" className="h-9 rounded-xl text-[13px]">
                <Sun className="h-3.5 w-3.5 opacity-70" strokeWidth={1.5} />
                <span>Light</span>
              </GlassMenuRadioItem>
              <GlassMenuRadioItem value="dark" className="h-9 rounded-xl text-[13px]">
                <Moon className="h-3.5 w-3.5 opacity-70" strokeWidth={1.5} />
                <span>Dark</span>
              </GlassMenuRadioItem>
            </GlassMenuRadioGroup>
          </GlassMenuGroup>

          <GlassMenuSeparator />

          {/* Accent submenu */}
          <GlassMenuSub>
            <GlassMenuSubTrigger className="h-9 rounded-xl text-[13px]">
              <span
                className="h-3 w-3 shrink-0 rounded-full border border-black/15 dark:border-white/20"
                style={{
                  backgroundColor:
                    mode === "dark"
                      ? currentAccent.swatchDark
                      : currentAccent.swatchLight,
                }}
              />
              <span>Accent</span>
            </GlassMenuSubTrigger>
            <GlassMenuSubContent className="min-w-44 text-[13px]">
              <GlassMenuRadioGroup
                value={accent}
                onValueChange={(value) =>
                  setAccent(value as AccentTheme, toggleRef.current)
                }
              >
                {ACCENT_OPTIONS.map((opt) => (
                  <GlassMenuRadioItem
                    key={opt.id}
                    value={opt.id}
                    className="h-9 rounded-xl text-[13px]"
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15 dark:border-white/20"
                      style={{
                        backgroundColor:
                          mode === "dark" ? opt.swatchDark : opt.swatchLight,
                      }}
                    />
                    <span>{opt.label}</span>
                  </GlassMenuRadioItem>
                ))}
              </GlassMenuRadioGroup>
            </GlassMenuSubContent>
          </GlassMenuSub>

          {/* Glass material submenu */}
          <GlassMenuSub>
            <GlassMenuSubTrigger className="h-9 rounded-xl text-[13px]">
              <Layers className="h-3.5 w-3.5 opacity-70" strokeWidth={1.5} />
              <span>Glass</span>
            </GlassMenuSubTrigger>
            <GlassMenuSubContent className="min-w-40 text-[13px]">
              <GlassMenuRadioGroup
                value={glassSurface}
                onValueChange={(value) =>
                  setGlassSurface(value as GlassSurface)
                }
              >
                {GLASS_OPTIONS.map((opt) => (
                  <GlassMenuRadioItem
                    key={opt.id}
                    value={opt.id}
                    className="h-9 rounded-xl text-[13px]"
                  >
                    <span>{opt.label}</span>
                  </GlassMenuRadioItem>
                ))}
              </GlassMenuRadioGroup>
            </GlassMenuSubContent>
          </GlassMenuSub>

          {/* Switch animation submenu */}
          <GlassMenuSub>
            <GlassMenuSubTrigger className="h-9 rounded-xl text-[13px]">
              <Sparkles className="h-3.5 w-3.5 opacity-70" strokeWidth={1.5} />
              <span>Animation</span>
            </GlassMenuSubTrigger>
            <GlassMenuSubContent className="min-w-44 text-[13px]">
              <GlassMenuRadioGroup
                value={transition}
                onValueChange={(value) => {
                  const next = value as ThemeTransition;
                  setTransition(next);
                  setMode(
                    mode === "dark" ? "light" : "dark",
                    toggleRef.current,
                    next
                  );
                }}
              >
                {TRANSITION_OPTIONS.map((opt) => (
                  <GlassMenuRadioItem
                    key={opt.id}
                    value={opt.id}
                    className="h-9 rounded-xl text-[13px]"
                  >
                    <span className="truncate">{opt.label}</span>
                  </GlassMenuRadioItem>
                ))}
              </GlassMenuRadioGroup>
            </GlassMenuSubContent>
          </GlassMenuSub>

          <GlassMenuSeparator />
          <div className="px-3.5 py-1 text-[11px] opacity-55">
            {currentTransition.description}
          </div>
        </GlassMenuContent>
      </GlassMenu>
    </div>
  );
}
