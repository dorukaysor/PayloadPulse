"use client";

import Link from "next/link";
import { ExternalLink, Menu as MenuIcon } from "lucide-react";
import { ArrowRightIcon } from "@animateicons/react/lucide";
import { Button } from "@/components/ui/button";
import {
  MenuContent,
  MenuLinkItem,
  MenuRoot,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/menu";
import { REPO_URL } from "@/lib/site";
import { BrandMark } from "./brand-mark";

const NAV_LINKS = [
  { href: "/#demo", label: "Diff bench" },
  { href: "/#redaction", label: "Redaction" },
  { href: "/docs", label: "Docs" },
  { href: "/tools/zod-generator", label: "Zod generator" },
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-sm font-medium tracking-tight text-foreground hover:opacity-90 transition-opacity"
        >
          <BrandMark className="h-5 w-5" />
          <span>PayloadPulse</span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-6 text-[13px] text-zinc-400 md:flex"
        >
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="hover:text-foreground transition-colors duration-150"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1 text-[13px] text-zinc-400 hover:text-foreground transition-colors sm:inline-flex"
          >
            <span>GitHub</span>
            <ExternalLink className="h-3 w-3 text-zinc-500" strokeWidth={1.5} />
          </a>

          <Link
            href="/dashboard"
            className="hidden text-[13px] text-zinc-300 hover:text-foreground transition-colors sm:inline-block"
          >
            Dashboard
          </Link>

          <Button
            size="sm"
            variant="secondary"
            render={<Link href="/tools/zod-generator" />}
            className="hidden sm:inline-flex"
          >
            <span>Zod tool</span>
            <ArrowRightIcon size={14} />
          </Button>

          <div className="md:hidden">
            <MenuRoot size="sm" variant="flat">
              <MenuTrigger>
                <Button variant="ghost" size="icon-sm" aria-label="Open menu">
                  <MenuIcon className="h-4 w-4" strokeWidth={1.5} />
                </Button>
              </MenuTrigger>
              <MenuContent align="end">
                <MenuLinkItem href="/#demo">Diff bench</MenuLinkItem>
                <MenuLinkItem href="/#redaction">Redaction</MenuLinkItem>
                <MenuLinkItem href="/docs">Docs</MenuLinkItem>
                <MenuSeparator />
                <MenuLinkItem href="/dashboard">Dashboard</MenuLinkItem>
                <MenuLinkItem href="/tools/zod-generator">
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
