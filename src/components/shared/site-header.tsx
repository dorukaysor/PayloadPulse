'use client';

import Link from 'next/link';
import { ExternalLink, Menu as MenuIcon } from 'lucide-react';
import { ArrowRightIcon } from '@animateicons/react/lucide';
import { GlassButton } from '@/components/liquid-glass';
import { Button } from '@/components/ui/button';
import {
  MenuContent,
  MenuLinkItem,
  MenuRoot,
  MenuSeparator,
  MenuTrigger,
} from '@/components/ui/menu';
import { REPO_URL } from '@/lib/site';
import { BrandMark } from './brand-mark';
import { ThemeCustomizer } from './theme-customizer';

const NAV_LINKS = [
  { href: '/#demo', label: 'Diff bench' },
  { href: '/#redaction', label: 'Redaction' },
  { href: '/docs', label: 'Docs' },
  {
    href: '/tools/zod-generator',
    label: 'Zod generator',
  },
] as const;

export function SiteHeader() {
  return (
    <header className='sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-xl'>
      <div className='mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6'>
        <div className='flex items-center gap-4'>
          <Link
            href='/'
            className='flex items-center gap-2.5 text-sm font-medium tracking-tight text-foreground hover:opacity-85 transition-opacity'
          >
            <BrandMark className='h-5 w-5' />
            <span>PayloadPulse</span>
          </Link>

          <nav
            aria-label='Primary navigation'
            className='hidden items-center gap-6 text-[13px] text-text-secondary md:flex'
          >
            {NAV_LINKS.map((elem) => (
              <Link
                key={elem.label}
                href={elem.href}
                className='group relative inline-block hover:text-foreground transition-colors duration-300 ease-in-out'
                // target={elem.target ? elem.target : ''}
                // rel={elem.rel ? elem.rel : ''}
              >
                <span>{elem.label}</span>
                <span className='absolute bottom-0 left-0 h-[0.4] w-full bg-accent origin-right scale-x-0 transition-transform duration-300 ease-out group-hover:origin-left group-hover:scale-x-100' />
              </Link>
            ))}
          </nav>
        </div>

        <div className='flex items-center gap-2'>
          <ThemeCustomizer />

          <a
            href={REPO_URL}
            target='_blank'
            rel='noopener noreferrer'
            className='hidden items-center gap-1 px-2 text-[13px] text-text-secondary hover:text-foreground transition-colors lg:inline-flex'
          >
            <span>GitHub</span>
            <ExternalLink className='h-3 w-3 text-muted' strokeWidth={1.5} />
          </a>

          <GlassButton
            size='sm'
            asChild
            icon={<ArrowRightIcon size={13} />}
            className='hidden rounded-full font-medium sm:inline-flex'
          >
            <Link href='/dashboard'>Dashboard</Link>
          </GlassButton>

          <div className='md:hidden'>
            <MenuRoot size='sm' variant='glass'>
              <MenuTrigger>
                <Button variant='ghost' size='icon-sm' aria-label='Open menu'>
                  <MenuIcon className='h-4 w-4' strokeWidth={1.5} />
                </Button>
              </MenuTrigger>
              <MenuContent align='end'>
                <MenuLinkItem href='/#demo'>Diff bench</MenuLinkItem>
                <MenuLinkItem href='/#redaction'>Redaction</MenuLinkItem>
                <MenuLinkItem href='/docs'>Docs</MenuLinkItem>
                <MenuSeparator />
                <MenuLinkItem href='/dashboard'>Dashboard</MenuLinkItem>
                <MenuLinkItem href='/tools/zod-generator'>
                  cURL / JSON to Zod
                </MenuLinkItem>
                <MenuLinkItem href={REPO_URL}>GitHub source</MenuLinkItem>
              </MenuContent>
            </MenuRoot>
          </div>
        </div>
      </div>
    </header>
  );
}
