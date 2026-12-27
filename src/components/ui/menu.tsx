'use client';

import {
  createContext,
  isValidElement,
  useContext,
  useMemo,
  type CSSProperties,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { Check, ChevronRight } from 'lucide-react';
import { Menu as M } from '@animate-ui/react/primitives/base-ui/menu';

// ============================================================================
// Style system
// ============================================================================

export type MenuSize = 'sm' | 'md' | 'lg';
export type MenuVariant = 'default' | 'glass' | 'flat';
export type MenuSide = 'top' | 'right' | 'bottom' | 'left' | 'inline-start' | 'inline-end';
export type MenuAlign = 'start' | 'center' | 'end';
export type MenuCheckAnimation = 'draw' | 'pop';

const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(' ');

const SIZES: Record<
  MenuSize,
  { popup: string; item: string; inset: string; indicator: string; label: string }
> = {
  sm: {
    popup: 'min-w-40',
    item: 'gap-2 px-2 py-1 text-xs [&_svg]:size-3.5',
    inset: 'pl-7.5',
    indicator: 'left-2 size-3.5',
    label: 'px-2 py-1 text-[0.65rem]',
  },
  md: {
    popup: 'min-w-48',
    item: 'gap-2.5 px-2.5 py-1.5 text-sm [&_svg]:size-4',
    inset: 'pl-9',
    indicator: 'left-2.5 size-4',
    label: 'px-2.5 py-1.5 text-xs',
  },
  lg: {
    popup: 'min-w-56',
    item: 'gap-3 px-3 py-2 text-base [&_svg]:size-[1.125rem]',
    inset: 'pl-10.5',
    indicator: 'left-3 size-[1.125rem]',
    label: 'px-3 py-2 text-sm',
  },
};

const SURFACES: Record<MenuVariant, string> = {
  default: 'border border-border/80 bg-popover/95 shadow-xl backdrop-blur-md text-popover-foreground',
  glass: 'border border-border/60 bg-popover/80 shadow-2xl backdrop-blur-xl text-popover-foreground',
  flat: 'border border-border-strong bg-popover text-popover-foreground',
};

// NOTE: Animate UI reads the highlighted background from `data-highlighted:bg-*`
// and animates one surface behind the highlighted row, so keep that class on
// every interactive row and don't add a transition on the row's own background.
const ITEM_BASE =
  'relative flex w-full cursor-pointer select-none items-center rounded-md font-sans outline-none ' +
  'data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:shrink-0 transition-colors duration-150';
const ITEM_NORMAL =
  'text-popover-foreground/90 hover:text-foreground hover:bg-accent/15 data-highlighted:bg-accent/15 data-highlighted:text-foreground';
const ITEM_DESTRUCTIVE =
  'text-red-500 hover:text-red-400 hover:bg-red-500/15 data-highlighted:bg-red-500/15 data-highlighted:text-red-400 dark:text-red-400 dark:hover:text-red-300 dark:data-highlighted:text-red-300';

interface StyleContextValue {
  size: MenuSize;
  variant: MenuVariant;
}
const StyleContext = createContext<StyleContextValue>({ size: 'md', variant: 'default' });
const useMenuStyle = () => useContext(StyleContext);

// ============================================================================
// Composable parts (use these directly for fully custom menus)
// ============================================================================

export interface MenuRootProps extends Partial<
  Pick<
    M.Root.Props,
    | 'open'
    | 'defaultOpen'
    | 'onOpenChange'
    | 'onOpenChangeComplete'
    | 'modal'
    | 'disabled'
    | 'loopFocus'
    | 'highlightItemOnHover'
    | 'children'
  >
> {
  size?: MenuSize;
  variant?: MenuVariant;
}

export function MenuRoot({ size = 'md', variant = 'default', ...props }: MenuRootProps) {
  const value = useMemo(() => ({ size, variant }), [size, variant]);
  return (
    <StyleContext value={value}>
      <M.Root {...props} />
    </StyleContext>
  );
}

export interface MenuTriggerProps {
  /** A single element (e.g. your <Button />) is used AS the trigger; anything else is wrapped in a styled button. */
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  openOnHover?: boolean;
  /** ms before a hover opens the menu. */
  hoverDelay?: number;
}

const DEFAULT_TRIGGER =
  'inline-flex items-center gap-2 rounded-md px-3 py-1.5 font-sans text-sm font-medium outline-none ' +
  'transition-colors hover:bg-muted data-popup-open:bg-muted focus-visible:ring-2 focus-visible:ring-ring ' +
  'disabled:pointer-events-none disabled:opacity-50';

export function MenuTrigger({
  children,
  className,
  disabled,
  openOnHover,
  hoverDelay,
}: MenuTriggerProps) {
  if (isValidElement(children)) {
    const element = children as ReactElement<{ children?: ReactNode }>;
    return (
      <M.Trigger
        render={element}
        disabled={disabled}
        openOnHover={openOnHover}
        delay={hoverDelay}
      >
        {/* Base UI replaces the element's children with ours, so pass them through */}
        {element.props.children}
      </M.Trigger>
    );
  }
  return (
    <M.Trigger
      className={cx(DEFAULT_TRIGGER, className)}
      disabled={disabled}
      openOnHover={openOnHover}
      delay={hoverDelay}
    >
      {children}
    </M.Trigger>
  );
}

export interface MenuContentProps {
  children?: ReactNode;
  side?: MenuSide;
  align?: MenuAlign;
  sideOffset?: number;
  alignOffset?: number;
  collisionPadding?: number;
  /** Fixed popup width (number = px). */
  width?: number | string;
  /** Popup is at least as wide as its trigger. */
  matchTriggerWidth?: boolean;
  /** Portal target. Defaults to document.body. */
  container?: HTMLElement | null;
  keepMounted?: boolean;
  /** Open/close transition of the popup (motion Transition). */
  transition?: M.Popup.Props['transition'];
  exitTransition?: M.Popup.Props['exitTransition'];
  className?: string;
  style?: CSSProperties;
}

export function MenuContent({
  children,
  side = 'bottom',
  align = 'start',
  sideOffset = 6,
  alignOffset = 0,
  collisionPadding = 8,
  width,
  matchTriggerWidth,
  container,
  keepMounted,
  transition,
  exitTransition,
  className,
  style,
}: MenuContentProps) {
  const { size, variant } = useMenuStyle();
  return (
    <M.Portal container={container} keepMounted={keepMounted}>
      <M.Positioner
        side={side}
        align={align}
        sideOffset={sideOffset}
        alignOffset={alignOffset}
        collisionPadding={collisionPadding}
        className='z-50 outline-none'
      >
        <M.Popup
          transition={transition}
          exitTransition={exitTransition}
          style={width === undefined ? style : { width, ...style }}
          className={cx(
            'max-h-(--available-height) overflow-y-auto overflow-x-hidden rounded-xl border p-1 font-sans text-popover-foreground outline-none',
            SIZES[size].popup,
            matchTriggerWidth && 'min-w-(--anchor-width)',
            SURFACES[variant],
            className,
          )}
        >
          {children}
        </M.Popup>
      </M.Positioner>
    </M.Portal>
  );
}

// ---- rows -------------------------------------------------------------------

interface RowContentProps {
  icon?: ReactNode;
  description?: ReactNode;
  shortcut?: string;
  children: ReactNode;
}

function RowContent({ icon, description, shortcut, children }: RowContentProps) {
  return (
    <>
      {icon && <span className='inline-flex shrink-0 items-center opacity-70'>{icon}</span>}
      <span className='flex min-w-0 flex-1 flex-col text-left'>
        <span className='truncate'>{children}</span>
        {description && (
          <span className='truncate text-[0.8em] text-muted-foreground'>{description}</span>
        )}
      </span>
      {shortcut && (
        <kbd className='ml-auto pl-4 font-mono text-[0.75em] tracking-wider text-muted-foreground'>
          {shortcut}
        </kbd>
      )}
    </>
  );
}

interface RowProps extends RowContentProps {
  className?: string;
  disabled?: boolean;
  destructive?: boolean;
  closeOnClick?: boolean;
  /** Text used for keyboard type-ahead. Defaults to `children` when it's a string. */
  textValue?: string;
}

function rowClass(size: MenuSize, destructive?: boolean, className?: string, inset?: boolean) {
  return cx(
    ITEM_BASE,
    SIZES[size].item,
    inset && SIZES[size].inset,
    destructive ? ITEM_DESTRUCTIVE : ITEM_NORMAL,
    className,
  );
}

const typeahead = (children: ReactNode, textValue?: string) =>
  textValue ?? (typeof children === 'string' ? children : undefined);

export interface MenuItemProps extends RowProps {
  onSelect?: (event: MouseEvent<HTMLElement>) => void;
}

export function MenuItem({
  icon,
  description,
  shortcut,
  children,
  className,
  destructive,
  textValue,
  onSelect,
  ...props
}: MenuItemProps) {
  const { size } = useMenuStyle();
  return (
    <M.Item
      label={typeahead(children, textValue)}
      onClick={onSelect}
      className={rowClass(size, destructive, className)}
      {...props}
    >
      <RowContent icon={icon} description={description} shortcut={shortcut}>
        {children}
      </RowContent>
    </M.Item>
  );
}

export interface MenuLinkItemProps extends RowProps {
  href: string;
  /** Force new-tab behaviour. External URLs (http, mailto, tel) always open a new tab. */
  external?: boolean;
  onSelect?: (event: MouseEvent<HTMLElement>) => void;
}

const isExternalHref = (href: string) => /^(https?:)?\/\/|^(mailto|tel):/i.test(href);

export function MenuLinkItem({
  href,
  external,
  icon,
  description,
  shortcut,
  children,
  className,
  destructive,
  textValue,
  onSelect,
  ...props
}: MenuLinkItemProps) {
  const { size } = useMenuStyle();
  const openNew = external ?? isExternalHref(href);
  const content = (
    <RowContent icon={icon} description={description} shortcut={shortcut}>
      {children}
    </RowContent>
  );
  const common = {
    label: typeahead(children, textValue),
    onClick: onSelect,
    className: rowClass(size, destructive, className),
    ...props,
  };

  // Internal links go through next/link (client-side navigation, prefetch)
  if (!openNew && !/^(mailto|tel):/i.test(href)) {
    return (
      <M.LinkItem render={<Link href={href} />} {...common}>
        {content}
      </M.LinkItem>
    );
  }
  return (
    <M.LinkItem href={href} target='_blank' rel='noopener noreferrer' {...common}>
      {content}
    </M.LinkItem>
  );
}

function Indicator({ children }: { children: ReactNode }) {
  const { size } = useMenuStyle();
  return (
    <span className={cx('absolute flex items-center justify-center', SIZES[size].indicator)}>
      {children}
    </span>
  );
}

export interface MenuCheckboxItemProps extends RowProps {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  checkAnimation?: MenuCheckAnimation;
}

export function MenuCheckboxItem({
  icon,
  description,
  shortcut,
  children,
  className,
  destructive,
  textValue,
  checkAnimation,
  onCheckedChange,
  ...props
}: MenuCheckboxItemProps) {
  const { size } = useMenuStyle();
  return (
    <M.CheckboxItem
      label={typeahead(children, textValue)}
      onCheckedChange={onCheckedChange ? (checked: boolean) => onCheckedChange(checked) : undefined}
      className={rowClass(size, destructive, className, true)}
      {...props}
    >
      <Indicator>
        <M.CheckboxItemIndicator animation={checkAnimation}>
          <Check />
        </M.CheckboxItemIndicator>
      </Indicator>
      <RowContent icon={icon} description={description} shortcut={shortcut}>
        {children}
      </RowContent>
    </M.CheckboxItem>
  );
}

export interface MenuRadioGroupProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  children: ReactNode;
}

export function MenuRadioGroup({ onValueChange, ...props }: MenuRadioGroupProps) {
  return (
    <M.RadioGroup
      onValueChange={onValueChange ? (value: unknown) => onValueChange(String(value)) : undefined}
      {...props}
    />
  );
}

export interface MenuRadioItemProps extends RowProps {
  value: string;
  checkAnimation?: MenuCheckAnimation;
}

export function MenuRadioItem({
  icon,
  description,
  shortcut,
  children,
  className,
  destructive,
  textValue,
  checkAnimation,
  ...props
}: MenuRadioItemProps) {
  const { size } = useMenuStyle();
  return (
    <M.RadioItem
      label={typeahead(children, textValue)}
      className={rowClass(size, destructive, className, true)}
      {...props}
    >
      <Indicator>
        <M.RadioItemIndicator animation={checkAnimation}>
          <Check />
        </M.RadioItemIndicator>
      </Indicator>
      <RowContent icon={icon} description={description} shortcut={shortcut}>
        {children}
      </RowContent>
    </M.RadioItem>
  );
}

export const MenuGroup = M.Group;

export function MenuLabel({ className, children }: { className?: string; children: ReactNode }) {
  const { size } = useMenuStyle();
  return (
    <M.GroupLabel
      className={cx(
        'select-none font-sans font-medium uppercase tracking-wider text-muted-foreground',
        SIZES[size].label,
        className,
      )}
    >
      {children}
    </M.GroupLabel>
  );
}

export function MenuSeparator({ className }: { className?: string }) {
  return <M.Separator className={cx('-mx-1 my-1 h-px bg-border', className)} />;
}

export const MenuSub = M.SubmenuRoot;

export interface MenuSubTriggerProps extends RowProps {}

export function MenuSubTrigger({
  icon,
  description,
  children,
  className,
  destructive,
  textValue,
  ...props
}: MenuSubTriggerProps) {
  const { size } = useMenuStyle();
  return (
    <M.SubmenuTrigger
      label={typeahead(children, textValue)}
      className={rowClass(size, destructive, className)}
      {...props}
    >
      <RowContent icon={icon} description={description}>
        {children}
      </RowContent>
      <ChevronRight className='ml-auto opacity-60' />
    </M.SubmenuTrigger>
  );
}

// ============================================================================
// Data-driven <Menu />
// ============================================================================

interface EntryBase {
  /** Stable key. Defaults to the array index. */
  id?: string;
  className?: string;
}

interface RowEntry extends EntryBase {
  label: ReactNode;
  icon?: ReactNode;
  description?: ReactNode;
  shortcut?: string;
  disabled?: boolean;
  destructive?: boolean;
  closeOnClick?: boolean;
  textValue?: string;
}

/** A clickable row. Give it `href` to make it a link. */
export interface MenuActionEntry extends RowEntry {
  type?: 'item';
  href?: string;
  external?: boolean;
  onSelect?: (event: MouseEvent<HTMLElement>) => void;
}

export interface MenuCheckboxEntry extends RowEntry {
  type: 'checkbox';
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}

export interface MenuRadioOption {
  value: string;
  label: ReactNode;
  icon?: ReactNode;
  description?: ReactNode;
  shortcut?: string;
  disabled?: boolean;
}

export interface MenuRadioGroupEntry extends EntryBase {
  type: 'radio-group';
  label?: ReactNode;
  options: MenuRadioOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
}

export interface MenuGroupEntry extends EntryBase {
  type: 'group';
  label?: ReactNode;
  items: MenuEntry[];
}

export interface MenuSubmenuEntry extends RowEntry {
  type: 'submenu';
  items: MenuEntry[];
}

export interface MenuLabelEntry extends EntryBase {
  type: 'label';
  label: ReactNode;
}

export interface MenuSeparatorEntry extends EntryBase {
  type: 'separator';
}

export type MenuEntry =
  | MenuActionEntry
  | MenuCheckboxEntry
  | MenuRadioGroupEntry
  | MenuGroupEntry
  | MenuSubmenuEntry
  | MenuLabelEntry
  | MenuSeparatorEntry;

interface RenderConfig {
  closeOnClick?: boolean;
  checkAnimation?: MenuCheckAnimation;
  content: Omit<MenuContentProps, 'children' | 'side' | 'align' | 'sideOffset' | 'alignOffset' | 'width' | 'matchTriggerWidth' | 'className' | 'style'>;
}

function renderEntries(entries: MenuEntry[], cfg: RenderConfig): ReactNode {
  return entries.map((entry, index) => {
    const key = entry.id ?? index;

    switch (entry.type) {
      case 'separator':
        return <MenuSeparator key={key} className={entry.className} />;

      case 'label':
        return (
          <MenuGroup key={key}>
            <MenuLabel className={entry.className}>{entry.label}</MenuLabel>
          </MenuGroup>
        );

      case 'group':
        return (
          <MenuGroup key={key}>
            {entry.label && <MenuLabel className={entry.className}>{entry.label}</MenuLabel>}
            {renderEntries(entry.items, cfg)}
          </MenuGroup>
        );

      case 'checkbox': {
        const { type: _type, id: _id, label, closeOnClick, ...rest } = entry;
        return (
          <MenuCheckboxItem
            key={key}
            closeOnClick={closeOnClick ?? cfg.closeOnClick}
            checkAnimation={cfg.checkAnimation}
            {...rest}
          >
            {label}
          </MenuCheckboxItem>
        );
      }

      case 'radio-group': {
        const group = (
          <MenuRadioGroup
            value={entry.value}
            defaultValue={entry.defaultValue}
            onValueChange={entry.onValueChange}
            disabled={entry.disabled}
          >
            {entry.options.map((option) => (
              <MenuRadioItem
                key={option.value}
                value={option.value}
                icon={option.icon}
                description={option.description}
                shortcut={option.shortcut}
                disabled={option.disabled}
                closeOnClick={cfg.closeOnClick}
                checkAnimation={cfg.checkAnimation}
                className={entry.className}
              >
                {option.label}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        );
        return entry.label ? (
          <MenuGroup key={key}>
            <MenuLabel>{entry.label}</MenuLabel>
            {group}
          </MenuGroup>
        ) : (
          <div key={key} role='presentation'>
            {group}
          </div>
        );
      }

      case 'submenu': {
        const { type: _type, id: _id, label, items, ...rest } = entry;
        return (
          <MenuSub key={key}>
            <MenuSubTrigger {...rest}>{label}</MenuSubTrigger>
            <MenuContent
              side='right'
              align='start'
              sideOffset={4}
              alignOffset={-5}
              {...cfg.content}
            >
              {renderEntries(items, cfg)}
            </MenuContent>
          </MenuSub>
        );
      }

      default: {
        const { type: _type, id: _id, label, href, external, closeOnClick, ...rest } = entry;
        const common = { closeOnClick: closeOnClick ?? cfg.closeOnClick, ...rest };
        return href ? (
          <MenuLinkItem key={key} href={href} external={external} {...common}>
            {label}
          </MenuLinkItem>
        ) : (
          <MenuItem key={key} {...common}>
            {label}
          </MenuItem>
        );
      }
    }
  });
}

export interface MenuProps
  extends Omit<MenuRootProps, 'children'>,
    Omit<MenuContentProps, 'children'> {
  /**
   * The thing that opens the menu. Pass an element (e.g. `<Button variant='ghost' size='icon' aria-label='Menu'>`)
   * to use it as the trigger itself, or text/nodes to get a default styled button.
   */
  trigger: ReactNode;
  triggerClassName?: string;
  /** Data-driven content. */
  items?: MenuEntry[];
  /** Custom content rendered after `items`, built from the exported parts. */
  children?: ReactNode;
  /** Default `closeOnClick` for every row. Individual entries can override it. */
  closeOnClick?: boolean;
  /** Animation of the check marks in checkbox / radio rows. */
  checkAnimation?: MenuCheckAnimation;
  openOnHover?: boolean;
  hoverDelay?: number;
}

export function Menu({
  trigger,
  triggerClassName,
  items = [],
  children,
  closeOnClick,
  checkAnimation,
  openOnHover,
  hoverDelay,
  // root
  size,
  variant,
  open,
  defaultOpen,
  onOpenChange,
  onOpenChangeComplete,
  modal,
  disabled,
  loopFocus,
  highlightItemOnHover,
  // content
  ...content
}: MenuProps) {
  const { container, keepMounted, transition, exitTransition } = content;

  return (
    <MenuRoot
      size={size}
      variant={variant}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
      modal={modal}
      disabled={disabled}
      loopFocus={loopFocus}
      highlightItemOnHover={highlightItemOnHover}
    >
      <MenuTrigger
        className={triggerClassName}
        disabled={disabled}
        openOnHover={openOnHover}
        hoverDelay={hoverDelay}
      >
        {trigger}
      </MenuTrigger>
      <MenuContent {...content}>
        {renderEntries(items, {
          closeOnClick,
          checkAnimation,
          content: { container, keepMounted, transition, exitTransition },
        })}
        {children}
      </MenuContent>
    </MenuRoot>
  );
}

export default Menu;