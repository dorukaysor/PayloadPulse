"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-background px-4 text-center">
      <p className="font-mono text-xs text-muted">Runtime error</p>
      <h1 className="mt-2 text-2xl font-medium tracking-tight text-foreground">
        Something went wrong
      </h1>
      <p className="mt-2 max-w-sm text-sm text-text-secondary">
        Try reloading this view or return to the PayloadPulse home page.
      </p>
      <div className="mt-6 flex items-center gap-3">
        <Button size="sm" variant="default" onClick={() => reset()}>
          Try again
        </Button>
        <Button size="sm" variant="secondary" render={<Link href="/" />}>
          Home
        </Button>
      </div>
    </main>
  );
}
