import Link from "next/link";
import { REPO_URL } from "@/lib/site";
import { BrandMark } from "./brand-mark";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-col gap-1.5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-foreground"
          >
            <BrandMark className="h-5 w-5" />
            <span>PayloadPulse</span>
          </Link>
          <p className="text-xs text-muted">
            Webhook and AI agent contract drift linter
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-6 text-xs text-zinc-400"
        >
          <Link href="/#demo" className="hover:text-foreground transition-colors">
            Diff bench
          </Link>
          <Link href="/docs" className="hover:text-foreground transition-colors">
            Docs
          </Link>
          <Link
            href="/tools/zod-generator"
            className="hover:text-foreground transition-colors"
          >
            Zod generator
          </Link>
          <Link href="/dashboard" className="hover:text-foreground transition-colors">
            Dashboard
          </Link>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-foreground transition-colors"
          >
            GitHub
          </a>
        </nav>
      </div>
    </footer>
  );
}
