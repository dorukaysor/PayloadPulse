import Link from "next/link";
import { SiteHeader } from "@/components/shared/site-header";
import { SiteFooter } from "@/components/shared/site-footer";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-start justify-center px-4 py-24 sm:px-6">
        <p className="font-mono text-xs text-muted">404</p>
        <h1 className="mt-2 text-3xl font-medium tracking-[-0.025em] text-foreground">
          Page not found
        </h1>
        <p className="mt-2 max-w-md text-sm text-text-secondary">
          The route you requested does not exist or may have moved.
        </p>
        <div className="mt-6 flex items-center gap-3">
          <Button variant="default" size="sm" render={<Link href="/" />}>
            Back home
          </Button>
          <Button
            variant="secondary"
            size="sm"
            render={<Link href="/tools/zod-generator" />}
          >
            Zod generator
          </Button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
