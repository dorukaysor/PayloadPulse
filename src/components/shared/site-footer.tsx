import Link from 'next/link';
import { REPO_URL } from '@/lib/site';
import { BrandMark } from './brand-mark';
import { link } from 'fs';

interface NavLinks {
  label: string;
  href: any;
  target?: string;
  rel?: string;
}

const navLinks: NavLinks[] = [
  { label: 'Diff bench', href: '/#demo' },
  { label: 'Docs', href: '/docs' },
  { label: 'Zod Generator', href: '/tools/zod-generator' },
  { label: 'Dashboard', href: '/dashboard' },
  {
    label: 'GitHub',
    href: { REPO_URL },
    target: '__blank',
    rel: 'noopener noreferrer',
  },
];

export function SiteFooter() {
  return (
    <footer className='border-t border-border bg-background'>
      <div className='mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6'>
        <div className='flex flex-col gap-1.5'>
          <Link
            href='/'
            className='inline-flex items-center gap-2 text-sm font-medium text-foreground'
          >
            <BrandMark className='h-5 w-5' />
            <span>PayloadPulse</span>
          </Link>
          <p className='text-xs text-muted'>
            Webhook and AI agent contract drift linter
          </p>
        </div>

        <div className='flex flex-col items-end gap-2'>
          <nav
            aria-label='Footer navigation'
            className='flex flex-wrap items-center gap-6 text-xs text-text-secondary'
          >
            {navLinks.map((elem) => (
              <Link
                key={elem.label}
                href={elem.href}
                className='group relative inline-block hover:text-foreground transition-colors duration-300 ease-in-out'
                target={elem.target ? elem.target : ''}
                rel={elem.rel ? elem.rel : ''}
              >
                <span>{elem.label}</span>
                <span className='absolute bottom-0 left-0 h-[0.4] w-full bg-accent origin-right scale-x-0 transition-transform duration-300 ease-out group-hover:origin-left group-hover:scale-x-100' />
              </Link>
            ))}
          </nav>

          <div className='flex items-center justify-center gap-2 text-xs text-text-secondary'>
            <span id='copyrights'>
              &copy; 2026
            </span>
            &bull;
            <span id='developer'>
              Developed by{' '}
              <Link
                href='https://github.com/dorukaysor'
                className='group relative inline-block'
              >
                <span>dorukaysor</span>
                <span className='absolute bottom-0 left-0 h-[0.4] w-full bg-accent origin-right scale-x-0 transition-transform duration-300 ease-out group-hover:origin-left group-hover:scale-x-100' />
              </Link>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
