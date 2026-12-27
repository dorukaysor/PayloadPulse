'use client';

import React, {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type HairlineOrientation = 'horizontal' | 'vertical';

export type HairlineVariant =
  | 'default'
  | 'strong'
  | 'subtle'
  | 'faded'
  | 'glint'
  | 'animated'
  | 'glowing'
  | 'under-glowing'
  | 'pulse'
  | 'beam'
  | 'gradient-accent'
  | 'dashed';

export interface HairlineProps {
  orientation?: HairlineOrientation;
  variant?: HairlineVariant;
  label?: string;
  showLabel?: boolean;
  /** Decorative lines are hidden from assistive tech. Ignored if onClick is set. */
  decorative?: boolean;

  // Colors (any valid CSS color)
  borderColor?: string;
  strongBorderColor?: string;
  accentColor?: string;
  foregroundColor?: string;
  mutedColor?: string;
  thickness?: number;
  glowIntensity?: number;

  // Animation
  /** Seconds per cycle */
  duration?: number;
  respectReducedMotion?: boolean;

  // Interactivity
  interactiveHover?: boolean;
  playOnlyOnHover?: boolean;
  hoverScaleGlow?: number;
  hoverSpeedMultiplier?: number;
  clickBurst?: boolean;
  onClick?: () => void;

  // Label
  labelStyle?: CSSProperties;
  labelGap?: number;

  className?: string;
  style?: CSSProperties;
}

// ---------------------------------------------------------------------------
// Static keyframes (identical for every instance, so duplicates are harmless)
// ---------------------------------------------------------------------------

const KEYFRAMES = `
@keyframes hairline-shimmer-h {
    0% { transform: translate3d(-120%, 0, 0); }
    100% { transform: translate3d(220%, 0, 0); }
}
@keyframes hairline-shimmer-v {
    0% { transform: translate3d(0, -120%, 0); }
    100% { transform: translate3d(0, 220%, 0); }
}
@keyframes hairline-beam-h {
    0% { transform: translate3d(-150%, 0, 0); opacity: 0; }
    8% { opacity: 1; }
    38% { opacity: 1; }
    45%, 100% { transform: translate3d(350%, 0, 0); opacity: 0; }
}
@keyframes hairline-beam-v {
    0% { transform: translate3d(0, -150%, 0); opacity: 0; }
    8% { opacity: 1; }
    38% { opacity: 1; }
    45%, 100% { transform: translate3d(0, 350%, 0); opacity: 0; }
}
@keyframes hairline-glint-sweep-h {
    0%, 12% { transform: translate3d(-160%, 0, 0); opacity: 0; }
    20% { opacity: 1; }
    55% { opacity: 1; }
    65%, 100% { transform: translate3d(360%, 0, 0); opacity: 0; }
}
@keyframes hairline-glint-sweep-v {
    0%, 12% { transform: translate3d(0, -160%, 0); opacity: 0; }
    20% { opacity: 1; }
    55% { opacity: 1; }
    65%, 100% { transform: translate3d(0, 360%, 0); opacity: 0; }
}
@keyframes hairline-glint-core {
    0%, 28%, 52%, 100% {
        transform: scale(0.85) rotate(45deg);
        opacity: 0.7;
        box-shadow: 0 0 4px var(--hl-accent);
    }
    38% {
        transform: scale(1.45) rotate(45deg);
        opacity: 1;
        box-shadow: 0 0 12px var(--hl-accent), 0 0 20px var(--hl-accent);
    }
}
@keyframes hairline-glint-flare-main {
    0%, 28%, 52%, 100% { transform: scale(0.75); opacity: 0.45; }
    38% { transform: scale(1.35); opacity: 1; }
}
@keyframes hairline-glint-flare-cross {
    0%, 28%, 52%, 100% { transform: scale(0.6); opacity: 0.3; }
    38% { transform: scale(1.5); opacity: 0.95; }
}
@keyframes hairline-pulse-aura {
    0%, 100% { opacity: 0.15; transform: scaleY(0.8); }
    50% { opacity: 0.85; transform: scaleY(1.3); }
}
@keyframes hairline-pulse-aura-v {
    0%, 100% { opacity: 0.15; transform: scaleX(0.8); }
    50% { opacity: 0.85; transform: scaleX(1.3); }
}
@keyframes hairline-pulse-core {
    0%, 100% { opacity: 0.35; }
    50% { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
    .hl-root[data-respect-motion="true"] .hl-anim { animation: none !important; }
    /* Traveling streaks have no resting position, so hide them entirely */
    .hl-root[data-respect-motion="true"] .hl-sweep { opacity: 0 !important; }
}
`;

const ANIMATED_VARIANTS: HairlineVariant[] = [
  'glint',
  'animated',
  'pulse',
  'beam',
];
const GLOW_LABEL_VARIANTS: HairlineVariant[] = [
  'glowing',
  'under-glowing',
  'pulse',
  'glint',
  'beam',
  'animated',
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function Hairline({
  orientation = 'horizontal',
  variant = 'glint',
  label = 'SECTION',
  showLabel = false,
  decorative = true,
  borderColor = 'rgba(255, 255, 255, 0.14)',
  strongBorderColor = 'rgba(255, 255, 255, 0.32)',
  accentColor = '#FF5500',
  foregroundColor = '#FFFFFF',
  mutedColor = 'rgba(255, 255, 255, 0.5)',
  thickness: thicknessProp = 1,
  glowIntensity = 1,
  duration = 3.6,
  respectReducedMotion = true,
  interactiveHover = true,
  playOnlyOnHover = false,
  hoverScaleGlow = 1.6,
  hoverSpeedMultiplier = 1.6,
  clickBurst = true,
  onClick,
  labelStyle,
  labelGap = 16,
  className,
  style,
}: HairlineProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const burstTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const [isHovered, setIsHovered] = useState(false);
  const [isBursting, setIsBursting] = useState(false);

  const thickness = Math.max(0.5, thicknessProp);
  const isH = orientation === 'horizontal';
  const hovering = isHovered && interactiveHover;
  const clickable = typeof onClick === 'function';
  const animated = ANIMATED_VARIANTS.includes(variant);

  useEffect(
    () => () => {
      if (burstTimer.current) clearTimeout(burstTimer.current);
    },
    [],
  );

  // Change speed via playbackRate so hover doesn't make the animation jump
  // (changing animation-duration mid-flight resets progress).
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof el.getAnimations !== 'function') return;
    const rate =
      hovering && hoverSpeedMultiplier > 0 ? hoverSpeedMultiplier : 1;
    el.getAnimations({ subtree: true }).forEach((a) => {
      try {
        a.updatePlaybackRate(rate);
      } catch {
        /* unsupported, ignore */
      }
    });
  }, [hovering, hoverSpeedMultiplier, variant, orientation, duration]);

  const activeGlow =
    (hovering ? glowIntensity * hoverScaleGlow : glowIntensity) *
    (isBursting ? 2.2 : 1);

  const playState: CSSProperties['animationPlayState'] =
    playOnlyOnHover && !isHovered && !isBursting ? 'paused' : 'running';

  const handleClick = () => {
    if (clickBurst) {
      setIsBursting(true);
      if (burstTimer.current) clearTimeout(burstTimer.current);
      burstTimer.current = setTimeout(() => setIsBursting(false), 450);
    }
    onClick?.();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    }
  };

  const gradDir = isH ? 'to right' : 'to bottom';
  const crossDir = isH ? 'to bottom' : 'to right';

  const a11yProps = clickable
    ? { role: 'button' as const, tabIndex: 0, onKeyDown: handleKeyDown }
    : decorative
      ? { 'aria-hidden': true as const }
      : {
          role: 'separator' as const,
          'aria-orientation': orientation,
        };

  const wrapperStyle = {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: isH ? '100%' : 'auto',
    height: isH ? 'auto' : '100%',
    minHeight: isH ? Math.max(thickness, 16) : undefined,
    minWidth: !isH ? Math.max(thickness, 16) : undefined,
    cursor: clickable ? 'pointer' : 'default',
    userSelect: 'none',
    boxSizing: 'border-box',
    ...style,
    '--hl-accent': accentColor,
  } as CSSProperties;

  // Thin line box shared by every variant
  const line = (extra?: CSSProperties): CSSProperties => ({
    width: isH ? '100%' : `${thickness}px`,
    height: isH ? `${thickness}px` : '100%',
    ...extra,
  });

  const root = (children: ReactNode, extraStyle?: CSSProperties) => (
    <div
      ref={rootRef}
      {...a11yProps}
      className={['hl-root', className].filter(Boolean).join(' ')}
      data-respect-motion={respectReducedMotion ? 'true' : 'false'}
      onPointerEnter={(e: PointerEvent) => {
        if (e.pointerType !== 'touch') setIsHovered(true);
      }}
      onPointerLeave={() => setIsHovered(false)}
      onClick={handleClick}
      style={{ ...wrapperStyle, ...extraStyle }}
    >
      {animated && <style>{KEYFRAMES}</style>}
      {children}
    </div>
  );

  // ── Label mode (static line segments on either side of a label) ─────────
  if (showLabel && label) {
    const isFaded = variant === 'faded' || variant === 'gradient-accent';
    const isGlow = GLOW_LABEL_VARIANTS.includes(variant);

    const segmentBg = (dir: string) => {
      if (variant === 'dashed') {
        const c = hovering ? accentColor : borderColor;
        return `repeating-linear-gradient(${isH ? '90deg' : '180deg'}, ${c} 0 4px, transparent 4px 8px)`;
      }
      if (isFaded) {
        const c =
          variant === 'gradient-accent' || hovering ? accentColor : borderColor;
        return `linear-gradient(${dir}, transparent, ${c})`;
      }
      if (isGlow) return accentColor;
      if (variant === 'strong') return strongBorderColor;
      return hovering ? accentColor : borderColor;
    };

    const segment = (dir: string): CSSProperties => ({
      flexGrow: 1,
      flexShrink: 1,
      height: isH ? `${thickness}px` : 'auto',
      width: isH ? 'auto' : `${thickness}px`,
      minWidth: isH ? 0 : undefined,
      minHeight: isH ? undefined : 0,
      background: segmentBg(dir),
      opacity: variant === 'subtle' ? 0.4 : 1,
      boxShadow: isGlow ? `0 0 ${8 * activeGlow}px ${accentColor}` : 'none',
      transition: 'all 0.3s ease',
    });

    return root(
      <>
        <span style={segment(isH ? 'to right' : 'to bottom')} />
        <span
          style={{
            color: hovering ? foregroundColor : mutedColor,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '10px',
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            flexShrink: 0,
            transition: 'color 0.25s ease, transform 0.25s ease',
            transform: hovering ? 'scale(1.04)' : 'scale(1)',
            ...labelStyle,
          }}
        >
          {label}
        </span>
        <span style={segment(isH ? 'to left' : 'to top')} />
      </>,
      {
        flexDirection: isH ? 'row' : 'column',
        gap: `${labelGap}px`,
      },
    );
  }

  // ── GLINT ───────────────────────────────────────────────────────────────
  if (variant === 'glint') {
    return root(
      <>
        <div
          style={line({
            position: 'relative',
            overflow: 'hidden',
            pointerEvents: 'none',
            background: `linear-gradient(${gradDir}, transparent, ${strongBorderColor}, transparent)`,
          })}
        >
          <div
            className='hl-anim hl-sweep'
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: isH ? '33.333%' : '100%',
              height: isH ? '100%' : '33.333%',
              background: `linear-gradient(${gradDir}, transparent, ${accentColor}, transparent)`,
              willChange: 'transform, opacity',
              animation: `${isH ? 'hairline-glint-sweep-h' : 'hairline-glint-sweep-v'} ${duration}s cubic-bezier(0.4, 0, 0.2, 1) infinite`,
              animationPlayState: playState,
            }}
          />
        </div>

        <div
          style={{
            position: 'absolute',
            zIndex: 10,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
            transform: `scale(${activeGlow})`,
            transition: 'transform 0.3s ease',
          }}
        >
          <div
            className='hl-anim'
            style={{
              position: 'absolute',
              width: isH ? '112px' : '1.5px',
              height: isH ? '1.5px' : '112px',
              background: `linear-gradient(${gradDir}, transparent, ${accentColor}, transparent)`,
              filter: 'blur(0.5px)',
              animation: `hairline-glint-flare-main ${duration}s ease-in-out infinite`,
              animationPlayState: playState,
            }}
          />
          <div
            className='hl-anim'
            style={{
              position: 'absolute',
              width: isH ? '1.5px' : '14px',
              height: isH ? '14px' : '1.5px',
              background: `linear-gradient(${crossDir}, transparent, ${accentColor}, transparent)`,
              filter: 'blur(0.5px)',
              animation: `hairline-glint-flare-cross ${duration}s ease-in-out infinite`,
              animationPlayState: playState,
            }}
          />
          <div
            className='hl-anim'
            style={{
              position: 'absolute',
              width: '20px',
              height: '20px',
              borderRadius: '9999px',
              backgroundColor: accentColor,
              opacity: 0.4,
              filter: 'blur(4px)',
              animation: `hairline-glint-flare-main ${duration}s ease-in-out infinite`,
              animationPlayState: playState,
            }}
          />
          <div
            className='hl-anim'
            style={{
              position: 'relative',
              width: '6px',
              height: '6px',
              backgroundColor: foregroundColor,
              transform: 'rotate(45deg)',
              animation: `hairline-glint-core ${duration}s ease-in-out infinite`,
              animationPlayState: playState,
            }}
          />
        </div>
      </>,
    );
  }

  // ── ANIMATED (shimmer) ──────────────────────────────────────────────────
  if (variant === 'animated') {
    return root(
      <div
        style={line({
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: borderColor,
        })}
      >
        <div
          className='hl-anim hl-sweep'
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: isH ? '50%' : '100%',
            height: isH ? '100%' : '50%',
            background: `linear-gradient(${gradDir}, transparent, ${accentColor}, transparent)`,
            willChange: 'transform',
            animation: `${isH ? 'hairline-shimmer-h' : 'hairline-shimmer-v'} ${duration}s cubic-bezier(0.4, 0, 0.2, 1) infinite`,
            animationPlayState: playState,
          }}
        />
      </div>,
    );
  }

  // ── GLOWING ─────────────────────────────────────────────────────────────
  if (variant === 'glowing') {
    return root(
      <>
        <div
          style={{
            position: 'absolute',
            pointerEvents: 'none',
            width: isH ? '100%' : `${4 * activeGlow}px`,
            height: isH ? `${4 * activeGlow}px` : '100%',
            background: `linear-gradient(${gradDir}, transparent, ${accentColor}, transparent)`,
            filter: `blur(${4 * activeGlow}px)`,
            opacity: 0.85,
            transition: 'all 0.3s ease',
          }}
        />
        <div
          style={line({
            position: 'relative',
            zIndex: 10,
            background: `linear-gradient(${gradDir}, transparent, ${accentColor}, transparent)`,
            boxShadow: `0 0 ${8 * activeGlow}px ${accentColor}`,
            transition: 'all 0.3s ease',
          })}
        />
      </>,
    );
  }

  // ── UNDER-GLOWING ───────────────────────────────────────────────────────
  if (variant === 'under-glowing') {
    return root(
      <div style={line({ position: 'relative' })}>
        <div
          style={{
            width: '100%',
            height: '100%',
            background: `linear-gradient(${gradDir}, transparent, ${accentColor}, transparent)`,
            opacity: 0.8,
          }}
        />
        <div
          style={{
            pointerEvents: 'none',
            position: 'absolute',
            left: isH ? '8%' : 0,
            right: isH ? '8%' : undefined,
            top: isH ? 0 : '8%',
            bottom: isH ? undefined : '8%',
            height: isH ? `${28 * activeGlow}px` : undefined,
            width: isH ? undefined : `${28 * activeGlow}px`,
            background: `linear-gradient(${crossDir}, ${accentColor}, transparent)`,
            opacity: Math.min(1, 0.3 * activeGlow),
            filter: 'blur(4px)',
            transition: 'all 0.3s ease',
          }}
        />
      </div>,
    );
  }

  // ── PULSE ───────────────────────────────────────────────────────────────
  if (variant === 'pulse') {
    return root(
      <>
        <div
          className='hl-anim'
          style={{
            position: 'absolute',
            pointerEvents: 'none',
            width: isH ? '100%' : `${3 * activeGlow}px`,
            height: isH ? `${3 * activeGlow}px` : '100%',
            background: `linear-gradient(${gradDir}, transparent, ${accentColor}, transparent)`,
            filter: `blur(${3 * activeGlow}px)`,
            opacity: 0.5,
            animation: `${isH ? 'hairline-pulse-aura' : 'hairline-pulse-aura-v'} ${duration}s ease-in-out infinite`,
            animationPlayState: playState,
          }}
        />
        <div
          className='hl-anim'
          style={line({
            position: 'relative',
            zIndex: 10,
            background: `linear-gradient(${gradDir}, transparent, ${accentColor}, transparent)`,
            animation: `hairline-pulse-core ${duration}s ease-in-out infinite`,
            animationPlayState: playState,
          })}
        />
      </>,
    );
  }

  // ── BEAM ────────────────────────────────────────────────────────────────
  if (variant === 'beam') {
    return root(
      <div
        style={line({
          position: 'relative',
          overflow: 'hidden',
          backgroundColor: borderColor,
        })}
      >
        <div
          className='hl-anim hl-sweep'
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: isH ? '35%' : '100%',
            height: isH ? '100%' : '35%',
            background: `linear-gradient(${gradDir}, transparent, ${accentColor} 80%, ${foregroundColor})`,
            boxShadow: `0 0 ${8 * activeGlow}px ${accentColor}`,
            willChange: 'transform, opacity',
            animation: `${isH ? 'hairline-beam-h' : 'hairline-beam-v'} ${duration}s cubic-bezier(0.22, 1, 0.36, 1) infinite`,
            animationPlayState: playState,
          }}
        />
      </div>,
    );
  }

  // ── GRADIENT-ACCENT ─────────────────────────────────────────────────────
  if (variant === 'gradient-accent') {
    return root(
      <div
        style={line({
          background: `linear-gradient(${gradDir}, transparent, ${accentColor}, transparent)`,
          boxShadow: hovering
            ? `0 0 ${6 * activeGlow}px ${accentColor}`
            : 'none',
          transition: 'all 0.3s ease',
        })}
      />,
    );
  }

  // ── DASHED ──────────────────────────────────────────────────────────────
  if (variant === 'dashed') {
    const c = hovering ? accentColor : borderColor;
    return root(
      <div
        style={{
          width: isH ? '100%' : 0,
          height: isH ? 0 : '100%',
          borderTop: isH ? `${thickness}px dashed ${c}` : 'none',
          borderLeft: !isH ? `${thickness}px dashed ${c}` : 'none',
          transition: 'border-color 0.3s ease',
        }}
      />,
    );
  }

  // ── Standard (default, strong, subtle, faded) ───────────────────────────
  let background: string =
    variant === 'strong' ? strongBorderColor : borderColor;
  if (variant === 'faded') {
    background = `linear-gradient(${gradDir}, transparent, ${hovering ? accentColor : borderColor}, transparent)`;
  } else if (hovering) {
    background = accentColor;
  }

  return root(
    <div
      style={line({
        background,
        opacity: variant === 'subtle' ? 0.4 : 1,
        transition: 'all 0.3s ease',
      })}
    />,
  );
}
