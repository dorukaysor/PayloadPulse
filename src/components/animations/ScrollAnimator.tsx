'use client';

/**
 * ScrollAnimator: scroll-triggered and scroll-linked animation in one file.
 * Requires: react, react-dom, motion, tailwindcss and shadcn's `cn`.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ElementType,
  type ReactNode,
  type Ref,
  type RefObject,
  type CSSProperties,
} from 'react';
import { createPortal } from 'react-dom';
import {
  motion,
  motionValue,
  stagger as staggerDelay,
  transform,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionProps,
  type MotionValue,
  type SpringOptions,
  type Transition,
  useMotionValue,
  animate,
  useInView,
  useAnimationFrame,
  useVelocity,
  wrap,
} from 'motion/react';
import { cn } from '@/lib/utils';

export type ViewDirection = 'up' | 'down' | 'left' | 'right' | 'none';

export type ViewPreset =
  | 'fade'
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'zoom-in'
  | 'zoom-out'
  | 'blur'
  | 'rotate'
  | 'skew'
  | 'flip-x'
  | 'flip-y'
  | 'clip-up'
  | 'clip-down'
  | 'clip-left'
  | 'clip-right'
  | 'circle';

/** Any animatable style, including CSS variables such as '--progress'. */
export type StyleTarget = Record<string, number | string>;
export type Keyframes = Record<string, Array<number | string>>;

type ScrollOffset = NonNullable<Parameters<typeof useScroll>[0]>['offset'];

/**
 * Which part of the scroll drives progress 0 -> 1.
 * enter: while entering | center: until centred | exit: while leaving
 * cross: whole pass through the viewport | contain: while a tall element covers it
 * page: the whole document / scroll container
 */
export type OffsetPreset =
  | 'enter'
  | 'center'
  | 'exit'
  | 'cross'
  | 'contain'
  | 'page';

const OFFSETS: Record<Exclude<OffsetPreset, 'page'>, ScrollOffset> = {
  enter: ['start end', 'start 0.6'],
  center: ['start end', 'center center'],
  exit: ['end 0.4', 'end start'],
  cross: ['start end', 'end start'],
  contain: ['start start', 'end end'],
};

export interface ProgressOptions {
  offset?: OffsetPreset | ScrollOffset;
  /** Measure this element instead of the animated one. */
  target?: RefObject<HTMLElement | null>;
  /** Scroll container. Default: the window. */
  root?: RefObject<Element | null>;
  axis?: 'x' | 'y';
  /** Smooth the progress. true = sensible default spring. */
  spring?: boolean | SpringOptions;
}

/** A distance from a viewport edge: px (80) or a share of the viewport height ('50%'). */
export type Edge = number | `${number}%`;

export interface ZoneOptions {
  /** How far inside the incoming edge an element must be before it enters. Default 60. */
  enterAt?: Edge;
  /** With outView: distance from the leaving edge at which it exits. Default '50%'. */
  exitAt?: Edge;
  /** Which part of the element must cross the exit line. Use 'end' for tall blocks. */
  exitOn?: 'start' | 'center' | 'end';
  /** Scroll directions that trigger the exit. Default 'both'. */
  exitWhen?: 'both' | 'down' | 'up';
  /** Share of the element (0-1) that must be visible, when there is no outView. */
  amount?: number;
  /** Without outView: play the entry only once. Default true. */
  once?: boolean;
  /** Draw the enter and exit lines on screen. */
  debug?: boolean;
}

export type ViewState = 'hidden' | 'visible' | 'exit';

export interface AnimatorOwnProps extends ProgressOptions, ZoneOptions {
  as?: ElementType;
  disabled?: boolean;
  children?: ReactNode;

  /** Entry animation: a preset name, or a custom start state. */
  inView?: ViewPreset | StyleTarget;
  /** Leave animation: a preset name, or a custom end state. */
  outView?: ViewPreset | StyleTarget;
  direction?: ViewDirection;
  distance?: number;
  scale?: number;
  blur?: number;
  rotate?: number;
  /** Custom resting state. */
  to?: StyleTarget;
  /** Mirror the vertical entry offset while scrolling up. */
  flipOnScrollUp?: boolean;

  delay?: number;
  duration?: number;
  ease?: Transition['ease'];
  exitDelay?: number;
  exitDuration?: number;
  exitEase?: Transition['ease'];
  exitTransition?: Transition;
  exitDistance?: number;
  onStateChange?: (state: ViewState) => void;

  /** Tie the inView animation to the scrollbar. outView is ignored in this mode. */
  scrub?: boolean;
  keyframes?: Keyframes;
  at?: number[];
  parallax?: number | { x?: number; y?: number };
  onProgress?: (progress: number) => void;

  /** Prop overrides per media query, e.g. { '(max-width: 768px)': { distance: 16 } } */
  responsive?: Record<
    string,
    Partial<Omit<AnimatorOwnProps, 'responsive' | 'children' | 'as'>>
  >;
}

export type ScrollAnimatorProps<T extends ElementType = 'div'> =
  AnimatorOwnProps & {
    as?: T;
  } & Omit<
      ComponentPropsWithoutRef<T>,
      keyof AnimatorOwnProps | keyof MotionProps
    > &
    Omit<MotionProps, keyof AnimatorOwnProps>;

const DEFAULT_EASE: NonNullable<Transition['ease']> = [0.25, 0.1, 0.25, 1];
const DEFAULT_SPRING: SpringOptions = {
  stiffness: 120,
  damping: 30,
  restDelta: 0.001,
};
export const DEFAULT_MARGIN = '0px 0px -60px 0px';

const ConfigContext = createContext<Partial<AnimatorOwnProps>>({});

/** Default props for every ScrollAnimator and group below it. */
export function ScrollAnimatorProvider({
  children,
  ...defaults
}: Partial<AnimatorOwnProps>) {
  return (
    <ConfigContext.Provider value={defaults}>{children}</ConfigContext.Provider>
  );
}

const motionCache = new Map<ElementType, ElementType>();
function getMotionComponent(as: ElementType): ElementType {
  let component = motionCache.get(as);
  if (!component) {
    component = motion.create(as as any) as unknown as ElementType;
    motionCache.set(as, component);
  }
  return component;
}

export const SceneContext = createContext<MotionValue<number> | null>(null);
export const useSceneProgress = () => useContext(SceneContext);

function useMergedRef<T>(...refs: Array<Ref<T> | undefined>) {
  return useCallback((node: T | null) => {
    refs.forEach((ref) => {
      if (typeof ref === 'function') ref(node);
      else if (ref) (ref as { current: T | null }).current = node;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, refs);
}

/** Scroll progress (0-1) of an element, or of the page when offset is 'page'. */
export function useScrollProgress(
  ref: RefObject<HTMLElement | null>,
  { offset = 'cross', target, root, axis = 'y', spring }: ProgressOptions = {},
): MotionValue<number> {
  const isPage = offset === 'page';
  const { scrollXProgress, scrollYProgress } = useScroll({
    target: isPage ? undefined : (target ?? ref),
    container: root as RefObject<HTMLElement | null> | undefined,
    offset: isPage
      ? undefined
      : typeof offset === 'string'
        ? OFFSETS[offset]
        : offset,
    axis,
  });
  const raw = axis === 'x' ? scrollXProgress : scrollYProgress;
  const smooth = useSpring(
    raw,
    typeof spring === 'object' ? spring : DEFAULT_SPRING,
  );
  return spring ? smooth : raw;
}

/** One motion value per animated property, so any number of keys is allowed. */
function useKeyframeStyle(
  progress: MotionValue<number>,
  keyframes: Keyframes,
  at?: number[],
): Record<string, MotionValue> {
  const signature = JSON.stringify([keyframes, at]);

  const { values, update } = useMemo(() => {
    const entries = Object.entries(keyframes).map(([key, output]) => {
      const input =
        at?.length === output.length
          ? at
          : output.map((_, i) => i / Math.max(output.length - 1, 1));
      const map = transform(input, output as any) as (v: number) => any;
      return [key, motionValue(map(progress.get())), map] as const;
    });
    return {
      values: Object.fromEntries(entries.map(([key, value]) => [key, value])),
      update: (v: number) =>
        entries.forEach(([, value, map]) => value.set(map(v))),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress, signature]);

  useEffect(() => {
    update(progress.get());
    return progress.on('change', update);
  }, [progress, update]);

  return values;
}

/** Properties that are safe to keep animating under prefers-reduced-motion. */
const CALM = /^(opacity|color|backgroundColor|borderColor|fill|stroke)$/;
const calm = <V,>(obj: Record<string, V>) =>
  Object.fromEntries(Object.entries(obj).filter(([key]) => CALM.test(key)));

// Clip presets keep a 0.1% sliver: a fully clipped element never "intersects",
// so IntersectionObserver would never fire and it would stay hidden forever.
const PRESETS: Record<Exclude<ViewPreset, ViewDirection>, StyleTarget> = {
  fade: { opacity: 0 },
  'zoom-in': { opacity: 0, scale: 0.85 },
  'zoom-out': { opacity: 0, scale: 1.15 },
  blur: { opacity: 0, filter: 'blur(12px)' },
  rotate: { opacity: 0, rotate: -8 },
  skew: { opacity: 0, skewY: 6, y: 32 },
  'flip-x': { opacity: 0, rotateX: 75, transformPerspective: 900 },
  'flip-y': { opacity: 0, rotateY: 75, transformPerspective: 900 },
  'clip-up': { clipPath: 'inset(99.9% 0% 0% 0%)' },
  'clip-down': { clipPath: 'inset(0% 0% 99.9% 0%)' },
  'clip-left': { clipPath: 'inset(0% 0% 0% 99.9%)' },
  'clip-right': { clipPath: 'inset(0% 99.9% 0% 0%)' },
  circle: { clipPath: 'circle(0.5% at 50% 50%)' },
};

const NEUTRAL: StyleTarget = {
  opacity: 1,
  x: 0,
  y: 0,
  scale: 1,
  rotate: 0,
  rotateX: 0,
  rotateY: 0,
  skewX: 0,
  skewY: 0,
  filter: 'blur(0px)',
  transformPerspective: 900,
};

function resolveStates({
  inView,
  direction,
  distance = 24,
  scale,
  blur = 0,
  rotate,
  to,
}: AnimatorOwnProps) {
  const preset = typeof inView === 'string' ? inView : undefined;
  const from = typeof inView === 'object' ? inView : undefined;
  let hidden: StyleTarget = {};
  let dir = direction;

  if (
    preset === 'up' ||
    preset === 'down' ||
    preset === 'left' ||
    preset === 'right'
  ) {
    dir = preset;
  } else if (preset) {
    hidden = { ...PRESETS[preset] };
    dir ??= 'none';
  } else if (!from) {
    dir ??= 'up';
  }

  if (dir) {
    hidden.opacity ??= 0;
    if (dir === 'up') hidden.y = distance;
    if (dir === 'down') hidden.y = -distance;
    if (dir === 'left') hidden.x = distance;
    if (dir === 'right') hidden.x = -distance;
  }
  if (scale !== undefined && scale !== 1) hidden.scale = scale;
  if (blur > 0) hidden.filter = `blur(${blur}px)`;
  if (rotate) hidden.rotate = rotate;
  Object.assign(hidden, from);

  const visible: StyleTarget = { ...restingState(hidden), ...to };
  return { hidden, visible };
}

/** The "untouched" value of every property found in a state. */
function restingState(state: StyleTarget) {
  const visible: StyleTarget = {};
  for (const key of Object.keys(state)) {
    if (key === 'clipPath') {
      visible[key] = String(state[key]).startsWith('circle')
        ? 'circle(150% at 50% 50%)'
        : 'inset(0% 0% 0% 0%)';
    } else if (key in NEUTRAL) {
      visible[key] = NEUTRAL[key];
    }
  }
  return visible;
}

// ===========================================================================
// Trigger zones
// ===========================================================================

const toPx = (edge: Edge, height: number) =>
  typeof edge === 'number' ? edge : (parseFloat(edge) / 100) * height;

/** Layout position, which ignores transforms, so animations cannot retrigger themselves. */
function pageTop(node: HTMLElement | null) {
  let top = 0;
  while (node) {
    top += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return top;
}

function useViewState(
  ref: RefObject<HTMLElement | null>,
  zoned: boolean,
  enabled: boolean,
  {
    enterAt = 60,
    exitAt = '50%',
    exitOn = 'start',
    exitWhen = 'both',
    amount = 0,
    once = true,
    root,
  }: ZoneOptions & { root?: RefObject<Element | null> },
) {
  const [view, setView] = useState<{
    state: ViewState;
    scrolling: 'down' | 'up';
  }>({
    state: 'hidden',
    scrolling: 'down',
  });
  const last = useRef<number | null>(null);
  const moved = useRef<'down' | 'up' | null>(null);
  const seen = useRef(false);
  const { scrollY } = useScroll({
    container: root as RefObject<HTMLElement | null> | undefined,
  });

  const measure = useCallback(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    const container = root?.current as HTMLElement | undefined;
    const height = container ? container.clientHeight : window.innerHeight;
    const y = container ? container.scrollTop : window.scrollY;
    const max = (container ?? document.documentElement).scrollHeight - height;
    if (last.current !== null && y !== last.current)
      moved.current = y > last.current ? 'down' : 'up';
    last.current = y;

    const top = pageTop(element) - (container ? pageTop(container) + y : y);
    const size = element.offsetHeight;
    const bottom = top + size;
    const enter = toPx(enterAt, height);
    const visiblePart = Math.min(bottom, height) - Math.max(top, 0);
    const onScreen =
      visiblePart > 0 && visiblePart >= amount * Math.min(size, height);
    let state: ViewState;

    if (!zoned) {
      state = onScreen && top < height - enter ? 'visible' : 'hidden';
      if (state === 'visible') seen.current = true;
      if (once && seen.current) state = 'visible';
    } else if (!moved.current || y <= 0 || y >= max - 1) {
      // Page load and both ends of the page: whatever is on screen is shown.
      state = onScreen ? 'visible' : top < 0 ? 'exit' : 'hidden';
    } else {
      const down = moved.current === 'down';
      const exits = exitWhen === 'both' || exitWhen === moved.current;
      const point =
        exitOn === 'center'
          ? top + size / 2
          : (exitOn === 'start') === down
            ? top
            : bottom;
      const line = toPx(exitAt, height);
      if (exits && (down ? point < line : point > height - line))
        state = 'exit';
      else if (down) state = top < height - enter ? 'visible' : 'hidden';
      else state = bottom > enter ? 'visible' : 'hidden';
    }

    const scrolling = moved.current ?? 'down';
    setView((previous) =>
      previous.state === state && previous.scrolling === scrolling
        ? previous
        : { state, scrolling },
    );
  }, [
    ref,
    root,
    enabled,
    zoned,
    enterAt,
    exitAt,
    exitOn,
    exitWhen,
    amount,
    once,
  ]);

  useLayoutEffect(() => {
    if (!enabled) return;
    measure();
    window.addEventListener('resize', measure);
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    return () => {
      window.removeEventListener('resize', measure);
      observer.disconnect();
    };
  }, [measure, enabled]);
  useMotionValueEvent(scrollY, 'change', measure);

  return view;
}

function DebugLines({
  scrolling,
  enterAt = 60,
  exitAt = '50%',
  zoned,
}: ZoneOptions & {
  scrolling: 'down' | 'up';
  zoned: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  const css = (edge: Edge) => (typeof edge === 'number' ? `${edge}px` : edge);
  const [from, to] =
    scrolling === 'down' ? ['bottom', 'top'] : ['top', 'bottom'];
  const line = (label: string, side: string, edge: Edge, tone: string) => (
    <div
      data-debug={label}
      className={cn(
        'pointer-events-none fixed inset-x-0 z-999 border-t border-dashed font-mono text-xs',
        tone,
      )}
      style={{ [side]: css(edge) }}
    >
      {label} ({scrolling})
    </div>
  );
  return createPortal(
    <>
      {line('enter', from, enterAt, 'border-primary text-primary')}
      {zoned && line('exit', to, exitAt, 'border-destructive text-destructive')}
    </>,
    document.body,
  );
}

function useResponsive<P extends AnimatorOwnProps>(props: P): P {
  const defaults = useContext(ConfigContext);
  const queries = Object.keys(props.responsive ?? defaults.responsive ?? {});
  const signature = queries.join('|');
  const [matches, setMatches] = useState('');
  useEffect(() => {
    if (!signature) return;
    const lists = signature.split('|').map((query) => window.matchMedia(query));
    const update = () =>
      setMatches(
        lists
          .filter((l) => l.matches)
          .map((l) => l.media)
          .join('|'),
      );
    update();
    lists.forEach((l) => l.addEventListener('change', update));
    return () => lists.forEach((l) => l.removeEventListener('change', update));
  }, [signature]);

  const merged = { ...defaults, ...props } as P;
  queries.forEach((query) => {
    if (
      typeof window !== 'undefined' &&
      matches &&
      matches.split('|').includes(window.matchMedia(query).media)
    ) {
      Object.assign(merged, merged.responsive?.[query]);
    }
  });
  return merged;
}

// ===========================================================================
// ScrollAnimator
// ===========================================================================

interface Group {
  state: ViewState;
  scrolling: 'down' | 'up';
  register: (node: HTMLElement, hasExit: boolean) => () => void;
  delayFor: (node: HTMLElement | null, exiting: boolean) => number;
}
const GroupContext = createContext<Group | null>(null);

export default function ScrollAnimator<T extends ElementType = 'div'>(
  props: ScrollAnimatorProps<T>,
) {
  const merged = useResponsive(props as AnimatorOwnProps);
  const { scrub, keyframes, parallax, onProgress, disabled } = merged;
  if (!disabled && (scrub || keyframes))
    return <Scrubbed {...(merged as any)} />;
  if (!disabled && (parallax || onProgress))
    return <Tracked {...(merged as any)} />;
  return <Triggered {...(merged as any)} />;
}

/** Strips every ScrollAnimator-only prop so nothing leaks to the DOM. */
function splitProps(props: any) {
  const {
    as,
    disabled,
    children,
    inView,
    outView,
    direction,
    distance,
    scale,
    blur,
    rotate,
    to,
    flipOnScrollUp,
    delay,
    duration,
    ease,
    exitDelay,
    exitDuration,
    exitEase,
    exitTransition,
    exitDistance,
    onStateChange,
    once,
    amount,
    enterAt,
    exitAt,
    exitOn,
    exitWhen,
    debug,
    scrub,
    keyframes,
    at,
    parallax,
    onProgress,
    offset,
    target,
    root,
    axis,
    spring,
    responsive,
    style,
    ref,
    transition,
    ...rest
  } = props;
  return {
    rest,
    style,
    ref,
    children,
    transition,
    Component: getMotionComponent(as ?? 'div') as any,
  };
}

function exitState(
  outView: ViewPreset | ViewDirection | StyleTarget,
  distance: number,
): StyleTarget {
  if (typeof outView !== 'string') return outView;
  // Here a direction is where the element travels TO.
  if (outView === 'up') return { opacity: 0, y: -distance };
  if (outView === 'down') return { opacity: 0, y: distance };
  if (outView === 'left') return { opacity: 0, x: -distance };
  if (outView === 'right') return { opacity: 0, x: distance };
  if (outView === 'none') return { opacity: 0 };
  return PRESETS[outView];
}

function Triggered(props: AnimatorOwnProps & Record<string, any>) {
  const {
    outView,
    delay = 0,
    duration = 0.5,
    ease = DEFAULT_EASE,
    exitDelay = 0,
    distance = 24,
    disabled,
    debug,
    flipOnScrollUp,
    onStateChange,
  } = props;
  const {
    rest,
    style,
    ref: userRef,
    children,
    transition,
    Component,
  } = splitProps(props);
  const localRef = useRef<HTMLElement>(null);
  const ref = useMergedRef<HTMLElement>(localRef, userRef);
  const group = useContext(GroupContext);
  const reduce = useReducedMotion() ?? false;

  const own = useViewState(localRef, !!outView, !group && !disabled, props);
  const view = group ?? own;

  const register = group?.register;
  useLayoutEffect(() => {
    if (register && localRef.current && !disabled)
      return register(localRef.current, !!outView);
  }, [register, !!outView, disabled]);

  const changed = useRef(onStateChange);
  changed.current = onStateChange;
  useEffect(() => changed.current?.(view.state), [view.state]);

  let { hidden, visible } = resolveStates(props);
  let exit = outView ? exitState(outView, props.exitDistance ?? distance) : {};
  if (
    flipOnScrollUp &&
    view.scrolling === 'up' &&
    typeof hidden.y === 'number'
  ) {
    hidden = { ...hidden, y: -hidden.y };
  }
  if (reduce) {
    hidden = { opacity: 0 };
    visible = { opacity: 1 };
    exit = outView ? { opacity: 0 } : {};
  }
  const rest_ = restingState(exit);
  const states = {
    hidden: { ...rest_, ...hidden },
    visible: { ...rest_, ...visible },
    exit: { ...rest_, ...visible, ...exit },
  };

  const exiting = view.state === 'exit' && !!outView;
  const key: ViewState =
    view.state === 'exit' && !outView ? 'visible' : view.state;
  const stagger = group ? group.delayFor(localRef.current, exiting) : 0;
  const timing: Transition = exiting
    ? {
        duration: props.exitDuration ?? duration,
        ease: props.exitEase ?? ease,
        delay: exitDelay + stagger,
        ...props.exitTransition,
      }
    : {
        duration,
        ease,
        delay: key === 'visible' ? delay + stagger : 0,
        ...transition,
      };

  return (
    <>
      <Component
        {...(disabled
          ? { initial: false }
          : {
              initial: states.hidden,
              animate: states[key],
              transition: reduce ? { duration: 0.2 } : timing,
            })}
        {...rest}
        ref={ref}
        style={style}
      >
        {children}
      </Component>
      {debug && !group && (
        <DebugLines {...props} scrolling={own.scrolling} zoned={!!outView} />
      )}
    </>
  );
}

function useParallaxStyle(
  progress: MotionValue<number>,
  parallax: AnimatorOwnProps['parallax'],
) {
  const { x = 0, y = 0 } =
    typeof parallax === 'number' ? { y: parallax } : (parallax ?? {});
  const translate = useTransform(
    progress,
    (p) => `${x * (1 - 2 * p)}px ${y * (1 - 2 * p)}px`,
  );
  const reduce = useReducedMotion();
  return (x || y) && !reduce ? { translate } : null;
}

function Tracked(props: AnimatorOwnProps & Record<string, any>) {
  const localRef = useRef<HTMLElement>(null);
  const ref = useMergedRef<HTMLElement>(localRef, props.ref);
  const progress = useScrollProgress(localRef, {
    ...props,
    offset: props.offset ?? 'cross',
  });
  useMotionValueEvent(progress, 'change', (v) => props.onProgress?.(v));
  const parallaxStyle = useParallaxStyle(progress, props.parallax);
  return (
    <Triggered
      {...props}
      ref={ref}
      style={{ ...props.style, ...parallaxStyle }}
    />
  );
}

function Scrubbed(props: AnimatorOwnProps & Record<string, any>) {
  const { keyframes, at, offset, target, parallax, onProgress } = props;
  const { rest, style, ref: userRef, children, Component } = splitProps(props);
  const localRef = useRef<HTMLElement>(null);
  const ref = useMergedRef<HTMLElement>(localRef, userRef);
  const reduce = useReducedMotion() ?? false;

  const own = useScrollProgress(localRef, {
    ...props,
    offset: offset ?? (keyframes ? 'cross' : 'enter'),
  });
  const scene = useContext(SceneContext);
  const progress = scene && !offset && !target ? scene : own;
  useMotionValueEvent(progress, 'change', (v) => onProgress?.(v));

  let frames: Keyframes = keyframes ?? {};
  if (!keyframes) {
    const { hidden, visible } = resolveStates(props);
    frames = Object.fromEntries(
      Object.keys(hidden)
        .filter((k) => k in visible)
        .map((k) => [k, [hidden[k], visible[k]]]),
    );
  }
  const values = useKeyframeStyle(progress, reduce ? calm(frames) : frames, at);
  const parallaxStyle = useParallaxStyle(own, parallax);

  return (
    <Component
      {...rest}
      ref={ref}
      style={{ ...style, ...values, ...parallaxStyle }}
    >
      {children}
    </Component>
  );
}

// ===========================================================================
// Group: one trigger, staggered children
// ===========================================================================

export type ScrollAnimatorGroupProps<T extends ElementType = 'div'> =
  ZoneOptions & {
    as?: T;
    stagger?: number;
    delay?: number;
    /** Seconds between children while exiting. */
    exitStagger?: number;
    staggerFrom?: 'first' | 'center' | 'last' | number;
    root?: RefObject<Element | null>;
    disabled?: boolean;
    onStateChange?: (state: ViewState) => void;
    children?: ReactNode;
  } & Omit<
      ComponentPropsWithoutRef<T>,
      keyof MotionProps | 'as' | keyof ZoneOptions
    > &
    MotionProps;

export function ScrollAnimatorGroup<T extends ElementType = 'div'>(
  props: ScrollAnimatorGroupProps<T>,
) {
  const defaults = useContext(ConfigContext);
  const {
    as,
    stagger = 0.08,
    delay = 0,
    exitStagger = 0,
    staggerFrom = 'first',
    once,
    amount,
    enterAt,
    exitAt,
    exitOn,
    exitWhen,
    debug,
    root,
    disabled = false,
    onStateChange,
    children,
    ref: userRef,
    ...rest
  } = { ...defaults, ...props } as any;
  const Component = getMotionComponent(as ?? 'div') as any;
  const parent = useContext(GroupContext);
  const localRef = useRef<HTMLElement>(null);
  const ref = useMergedRef<HTMLElement>(localRef, userRef);

  const nodes = useRef(new Map<HTMLElement, boolean>());
  const [exits, setExits] = useState(0);
  const register = useCallback((node: HTMLElement, hasExit: boolean) => {
    nodes.current.set(node, hasExit);
    if (hasExit) setExits((n) => n + 1);
    return () => {
      nodes.current.delete(node);
      if (hasExit) setExits((n) => n - 1);
    };
  }, []);

  const zones = { once, amount, enterAt, exitAt, exitOn, exitWhen, root };
  const own = useViewState(localRef, exits > 0, !parent && !disabled, zones);
  const view = parent ?? own;

  const changed = useRef(onStateChange);
  changed.current = onStateChange;
  useEffect(() => changed.current?.(view.state), [view.state]);

  const delayFor = (node: HTMLElement | null, exiting: boolean) => {
    const ordered = [...nodes.current.keys()].sort((a, b) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    );
    const index = node ? Math.max(ordered.indexOf(node), 0) : 0;
    const offset = staggerDelay(exiting ? exitStagger : stagger, {
      from: staggerFrom,
    })(index, ordered.length);
    return (exiting ? 0 : delay) + offset;
  };

  return (
    <GroupContext.Provider
      value={
        disabled
          ? null
          : { state: view.state, scrolling: view.scrolling, register, delayFor }
      }
    >
      <Component {...rest} ref={ref}>
        {children}
      </Component>
      {debug && !parent && (
        <DebugLines
          enterAt={enterAt}
          exitAt={exitAt}
          scrolling={own.scrolling}
          zoned={exits > 0}
        />
      )}
    </GroupContext.Provider>
  );
}

// ===========================================================================
// Scroll scenes
// ===========================================================================

export interface ScrollSceneProps extends Omit<
  ComponentPropsWithoutRef<'div'>,
  'children' | 'onProgress'
> {
  /** Total scroll length, in viewports. */
  length?: number;
  height?: string;
  /** Gap between the viewport top and the pinned stage, e.g. a navbar height. */
  pinTop?: number | string;
  root?: RefObject<Element | null>;
  spring?: boolean | SpringOptions;
  stageClassName?: string;
  stageStyle?: CSSProperties;
  onProgress?: (progress: number) => void;
  children?: ReactNode | ((progress: MotionValue<number>) => ReactNode);
}

export function ScrollScene({
  length = 3,
  height = '100svh',
  pinTop = 0,
  root,
  spring,
  className,
  stageClassName,
  stageStyle,
  onProgress,
  style,
  children,
  ...rest
}: ScrollSceneProps) {
  const ref = useRef<HTMLDivElement>(null);
  const progress = useScrollProgress(ref, { offset: 'contain', root, spring });
  useMotionValueEvent(progress, 'change', (v) => onProgress?.(v));
  return (
    <div
      ref={ref}
      className={cn('relative', className)}
      style={{ height: `calc(${height} * ${length})`, ...style }}
      {...rest}
    >
      <div
        className={cn('sticky overflow-hidden', stageClassName)}
        style={{ top: pinTop, height, ...stageStyle }}
      >
        <SceneContext.Provider value={progress}>
          {typeof children === 'function' ? children(progress) : children}
        </SceneContext.Provider>
      </div>
    </div>
  );
}

export function ScrollHorizontal({
  children,
  className,
  trackClassName,
  height = '100svh',
  reverse = false,
  speed = 1,
  root,
  spring,
}: {
  children: ReactNode;
  className?: string;
  trackClassName?: string;
  height?: string;
  /** Move left to right instead. */
  reverse?: boolean;
  /** Above 1 needs less vertical scrolling; below 1 needs more. */
  speed?: number;
  root?: RefObject<Element | null>;
  spring?: boolean | SpringOptions;
}) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [travel, setTravel] = useState(0);
  const reduce = useReducedMotion();

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!stage || !track) return;
    const measure = () =>
      setTravel(Math.max(track.scrollWidth - stage.clientWidth, 0));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(track);
    return () => observer.disconnect();
  }, [reduce]);

  const progress = useScrollProgress(sectionRef, {
    offset: 'contain',
    root,
    spring,
  });
  const distance = useMotionValue(0);
  useEffect(() => distance.set(travel), [travel, distance]);
  const x = useTransform(
    () => -(reverse ? 1 - progress.get() : progress.get()) * distance.get(),
  );

  return (
    <div
      ref={sectionRef}
      className={cn('relative', className)}
      style={
        reduce ? undefined : { height: `calc(${height} + ${travel / speed}px)` }
      }
    >
      <div
        ref={stageRef}
        className={cn(
          'flex items-center',
          reduce ? 'overflow-x-auto' : 'sticky top-0 overflow-hidden',
        )}
        style={{ height }}
      >
        <motion.div
          ref={trackRef}
          className={cn('flex w-max gap-6', trackClassName)}
          style={reduce ? undefined : { x }}
        >
          {children}
        </motion.div>
      </div>
    </div>
  );
}

export function ScrollSequence({
  frames,
  fit = 'cover',
  reverse = false,
  offset,
  root,
  className,
  label,
}: {
  frames: string[];
  fit?: 'cover' | 'contain';
  reverse?: boolean;
  offset?: ProgressOptions['offset'];
  root?: RefObject<Element | null>;
  className?: string;
  label: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const images = useRef<HTMLImageElement[]>([]);
  const own = useScrollProgress(ref as unknown as RefObject<HTMLElement>, {
    offset: offset ?? 'cross',
    root,
  });
  const scene = useContext(SceneContext);
  const progress = scene && !offset ? scene : own;
  const reduce = useReducedMotion();

  const draw = useCallback(() => {
    const canvas = ref.current;
    const raw = reduce ? 0 : progress.get();
    const p = reverse ? 1 - raw : raw;
    const image = images.current[Math.round(p * (images.current.length - 1))];
    if (!canvas || !image?.complete || !image.naturalWidth) return;
    const dpr = window.devicePixelRatio || 1;
    const width = Math.round(canvas.clientWidth * dpr);
    const height = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const pick = fit === 'cover' ? Math.max : Math.min;
    const scale = pick(
      width / image.naturalWidth,
      height / image.naturalHeight,
    );
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    const context = canvas.getContext('2d');
    context?.clearRect(0, 0, width, height);
    context?.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  }, [progress, reduce, fit, reverse]);

  const signature = frames.join('|');
  useEffect(() => {
    images.current = frames.map((src) => {
      const image = new Image();
      image.onload = draw;
      image.src = src;
      return image;
    });
    const observer = new ResizeObserver(draw);
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, draw]);
  useMotionValueEvent(progress, 'change', draw);

  return (
    <canvas
      ref={ref}
      role='img'
      aria-label={label}
      className={cn('h-full w-full', className)}
    />
  );
}

function StackCard({
  children,
  index,
  total,
  progress,
  top,
  gap,
  shrink,
  fade,
}: {
  children: ReactNode;
  index: number;
  total: number;
  progress: MotionValue<number>;
  top: number;
  gap: number;
  shrink: number;
  fade: number;
}) {
  const reduce = useReducedMotion();
  const behind = total - 1 - index;
  const scale = useTransform(
    progress,
    [index / total, 1],
    [1, 1 - behind * shrink],
  );
  const filter = useTransform(
    progress,
    [index / total, 1],
    ['brightness(1)', `brightness(${1 - behind * fade})`],
  );
  return (
    <motion.div
      className='sticky origin-top'
      style={{ top: top + index * gap, ...(reduce ? {} : { scale, filter }) }}
    >
      {children}
    </motion.div>
  );
}

export function ScrollStack({
  children,
  top = 80,
  gap = 16,
  shrink = 0.04,
  fade = 0,
  spacing = '40vh',
  root,
  className,
}: {
  children: ReactNode[];
  top?: number;
  gap?: number;
  shrink?: number;
  /** Darkening per card stacked on top, 0-1. */
  fade?: number;
  /** Scroll distance between cards. */
  spacing?: string;
  root?: RefObject<Element | null>;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const progress = useScrollProgress(ref, { offset: 'contain', root });
  return (
    <div
      ref={ref}
      className={cn('flex flex-col pb-[20vh]', className)}
      style={{ rowGap: spacing }}
    >
      {children.map((child, i) => (
        <StackCard
          key={i}
          index={i}
          total={children.length}
          progress={progress}
          top={top}
          gap={gap}
          shrink={shrink}
          fade={fade}
        >
          {child}
        </StackCard>
      ))}
    </div>
  );
}

// ===========================================================================
// Text and counters
// ===========================================================================

function ScrubToken({
  children,
  progress,
  range,
  dim,
  blur,
}: {
  children: string;
  progress: MotionValue<number>;
  range: [number, number];
  dim: number;
  blur: number;
}) {
  const opacity = useTransform(progress, range, [dim, 1]);
  const filter = useTransform(progress, range, [
    `blur(${blur}px)`,
    'blur(0px)',
  ]);
  return (
    <motion.span className='inline-block' style={{ opacity, filter }}>
      {children}
    </motion.span>
  );
}

export function ScrollText({
  text,
  as = 'p',
  by = 'word',
  scrub = false,
  dim = 0.15,
  blur = 0,
  y = '0.5em',
  stagger,
  delay = 0,
  duration = 0.4,
  ease,
  offset = ['start 0.85', 'start 0.35'],
  margin = DEFAULT_MARGIN,
  root,
  once = true,
  className,
}: {
  text: string;
  as?: ElementType;
  by?: 'word' | 'char';
  scrub?: boolean;
  dim?: number;
  blur?: number;
  y?: number | string;
  stagger?: number;
  delay?: number;
  duration?: number;
  ease?: Transition['ease'];
  offset?: ProgressOptions['offset'];
  margin?: string;
  root?: RefObject<Element | null>;
  once?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const progress = useScrollProgress(ref, { offset, root });
  const inView = useInView(ref, {
    once,
    margin: margin as any,
    root: root as any,
  });
  const reduce = useReducedMotion();
  const Component = as as any;

  const words = text.split(' ');
  const total = by === 'char' ? words.join('').length : words.length;
  const step = stagger ?? (by === 'char' ? 0.02 : 0.06);
  const hidden = { opacity: 0, y, filter: `blur(${blur}px)` };
  let index = 0;

  const token = (value: string, key: number) => {
    const i = index++;
    if (scrub) {
      return (
        <ScrubToken
          key={key}
          progress={progress}
          range={[i / total, (i + 1) / total]}
          dim={dim}
          blur={blur}
        >
          {value}
        </ScrubToken>
      );
    }
    return (
      <motion.span
        key={key}
        className='inline-block'
        initial={hidden}
        animate={inView ? { opacity: 1, y: 0, filter: 'blur(0px)' } : hidden}
        transition={{ delay: delay + i * step, duration, ease }}
      >
        {value}
      </motion.span>
    );
  };

  return (
    <Component ref={ref} className={className}>
      {reduce ? (
        text
      ) : (
        <>
          <span className='sr-only'>{text}</span>
          <span aria-hidden='true'>
            {words.map((word, w) => (
              <span key={w}>
                <span className='inline-block whitespace-nowrap'>
                  {by === 'char' ? Array.from(word).map(token) : token(word, 0)}
                </span>
                {w < words.length - 1 && ' '}
              </span>
            ))}
          </span>
        </>
      )}
    </Component>
  );
}

export function ScrollCounter({
  from = 0,
  to,
  scrub = false,
  duration = 1.5,
  delay = 0,
  once = true,
  decimals = 0,
  prefix = '',
  suffix = '',
  locale = 'en-IN',
  offset = 'center',
  root,
  className,
  format,
}: {
  from?: number;
  to: number;
  scrub?: boolean;
  duration?: number;
  delay?: number;
  once?: boolean;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  locale?: string;
  offset?: ProgressOptions['offset'];
  root?: RefObject<Element | null>;
  className?: string;
  format?: (value: number) => string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const progress = useScrollProgress(ref, { offset, root });
  const inView = useInView(ref, { once, root: root as any });
  const reduce = useReducedMotion();
  const count = useMotionValue(from);
  const show =
    format ??
    ((n: number) =>
      prefix +
      n.toLocaleString(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }) +
      suffix);
  const value = useTransform(() =>
    scrub ? from + (to - from) * progress.get() : count.get(),
  );
  const text = useTransform(value, show);

  useEffect(() => {
    if (scrub) return;
    if (!inView) {
      count.set(from);
      return;
    }
    const controls = animate(count, to, { duration, delay });
    return () => controls.stop();
  }, [scrub, inView, from, to, duration, delay, count]);

  return (
    <motion.span ref={ref} className={cn('tabular-nums', className)}>
      {reduce ? show(to) : text}
    </motion.span>
  );
}

// ===========================================================================
// Progress and SVG paths
// ===========================================================================

const BARS = {
  top: 'inset-x-0 top-0 origin-left',
  bottom: 'inset-x-0 bottom-0 origin-left',
  left: 'inset-y-0 left-0 origin-top',
  right: 'inset-y-0 right-0 origin-top',
};

export function ScrollProgressBar({
  variant = 'bar',
  position = 'top',
  thickness = 4,
  size = 48,
  trackOpacity = 0.15,
  root,
  spring = true,
  className,
}: {
  variant?: 'bar' | 'ring';
  position?: keyof typeof BARS;
  thickness?: number;
  size?: number;
  trackOpacity?: number;
  root?: RefObject<Element | null>;
  spring?: boolean | SpringOptions;
  className?: string;
}) {
  const unused = useRef<HTMLElement>(null);
  const progress = useScrollProgress(unused, { offset: 'page', root, spring });

  if (variant === 'ring') {
    const r = (size - thickness) / 2;
    const circle = {
      cx: size / 2,
      cy: size / 2,
      r,
      strokeWidth: thickness,
      stroke: 'currentColor',
    };
    return (
      <svg
        width={size}
        height={size}
        aria-hidden='true'
        className={cn(
          'fixed bottom-6 right-6 z-50 -rotate-90 fill-none text-primary',
          className,
        )}
      >
        <circle {...circle} opacity={trackOpacity} />
        <motion.circle
          {...circle}
          strokeLinecap='round'
          style={{ pathLength: progress }}
        />
      </svg>
    );
  }
  const vertical = position === 'left' || position === 'right';
  return (
    <motion.div
      aria-hidden='true'
      className={cn('fixed z-50 bg-primary', BARS[position], className)}
      style={
        vertical
          ? { width: thickness, scaleY: progress }
          : { height: thickness, scaleX: progress }
      }
    />
  );
}

export function ScrollPath({
  d,
  viewBox,
  strokeWidth = 2,
  reverse = false,
  trackOpacity = 0,
  offset = ['start 0.8', 'end 0.6'],
  root,
  spring,
  className,
}: ProgressOptions & {
  d: string | string[];
  viewBox: string;
  strokeWidth?: number;
  reverse?: boolean;
  trackOpacity?: number;
  className?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const progress = useScrollProgress(ref as unknown as RefObject<HTMLElement>, {
    offset,
    root,
    spring,
  });
  const length = useTransform(progress, (p) => (reverse ? 1 - p : p));
  const reduce = useReducedMotion();
  return (
    <svg
      ref={ref}
      viewBox={viewBox}
      aria-hidden='true'
      className={cn('w-full fill-none text-primary', className)}
    >
      {[d].flat().map((path, i) => (
        <g
          key={i}
          stroke='currentColor'
          strokeWidth={strokeWidth}
          strokeLinecap='round'
        >
          {trackOpacity > 0 && <path d={path} opacity={trackOpacity} />}
          <motion.path
            d={path}
            style={reduce ? undefined : { pathLength: length }}
          />
        </g>
      ))}
    </svg>
  );
}

// ===========================================================================
// Velocity effects
// ===========================================================================

export function ScrollVelocity({
  children,
  effect = 'marquee',
  speed = 4,
  boost = 5,
  maxSkew = 8,
  copies = 4,
  followScroll = true,
  pauseOnHover = false,
  spring = { damping: 50, stiffness: 400 },
  className,
}: {
  children: ReactNode;
  effect?: 'marquee' | 'skew';
  speed?: number;
  boost?: number;
  maxSkew?: number;
  copies?: number;
  /** Marquee reverses with the scroll direction. */
  followScroll?: boolean;
  pauseOnHover?: boolean;
  spring?: SpringOptions;
  className?: string;
}) {
  const { scrollY } = useScroll();
  const velocity = useSpring(useVelocity(scrollY), spring);
  const skewY = useTransform(
    velocity,
    [-2000, 0, 2000],
    [-maxSkew, 0, maxSkew],
  );
  const base = useMotionValue(0);
  const direction = useRef(1);
  const hovered = useRef(false);
  const x = useTransform(base, (v) => `${wrap(-100 / copies, 0, v)}%`);
  const reduce = useReducedMotion();

  useAnimationFrame((_, delta) => {
    if (reduce || effect !== 'marquee' || (pauseOnHover && hovered.current))
      return;
    const v = velocity.get();
    if (followScroll && Math.abs(v) > 5) direction.current = v > 0 ? 1 : -1;
    const rate = (speed / copies) * (1 + (Math.abs(v) / 1000) * boost);
    base.set(
      base.get() - direction.current * rate * (Math.min(delta, 64) / 1000),
    );
  });

  if (effect === 'skew') {
    return (
      <motion.div className={className} style={reduce ? undefined : { skewY }}>
        {children}
      </motion.div>
    );
  }
  return (
    <div
      className={cn('overflow-hidden whitespace-nowrap', className)}
      onPointerEnter={() => (hovered.current = true)}
      onPointerLeave={() => (hovered.current = false)}
    >
      <motion.div className='flex w-max' style={{ x }}>
        {Array.from({ length: copies }, (_, i) => (
          <div key={i} className='shrink-0 pr-8' aria-hidden={i > 0}>
            {children}
          </div>
        ))}
      </motion.div>
    </div>
  );
}

// ===========================================================================
// Navigation
// ===========================================================================

export function useScrollDirection(
  threshold = 8,
  root?: RefObject<HTMLElement | null>,
  showAtTop = 0,
) {
  const { scrollY } = useScroll({ container: root });
  const [direction, setDirection] = useState<'up' | 'down'>('up');
  const last = useRef(0);
  useMotionValueEvent(scrollY, 'change', (y) => {
    if (Math.abs(y - last.current) < threshold) return;
    setDirection(y > last.current && y > showAtTop ? 'down' : 'up');
    last.current = y;
  });
  return direction;
}

export function ScrollHide({
  children,
  className,
  threshold,
  showAtTop = 0,
  edge = 'top',
  duration = 0.25,
  root,
}: {
  children: ReactNode;
  className?: string;
  threshold?: number;
  /** Always visible within this many px of the page top. */
  showAtTop?: number;
  edge?: 'top' | 'bottom';
  duration?: number;
  root?: RefObject<HTMLElement | null>;
}) {
  const direction = useScrollDirection(threshold, root, showAtTop);
  const [focused, setFocused] = useState(false);
  const reduce = useReducedMotion();
  const hidden = direction === 'down' && !focused;
  return (
    <motion.div
      className={cn(
        'sticky z-40',
        edge === 'top' ? 'top-0' : 'bottom-0',
        className,
      )}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={() => setFocused(false)}
      animate={{ y: hidden ? (edge === 'top' ? '-100%' : '100%') : '0%' }}
      transition={{ duration: reduce ? 0 : duration }}
    >
      {children}
    </motion.div>
  );
}

export function useActiveSection(
  ids: string[],
  rootMargin = '-50% 0px -50% 0px',
) {
  const [active, setActive] = useState<string | null>(null);
  const signature = ids.join('|');
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin },
    );
    signature.split('|').forEach((id) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [signature, rootMargin]);
  return active;
}
