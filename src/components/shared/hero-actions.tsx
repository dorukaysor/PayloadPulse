"use client";

import Link from "next/link";
import { ArrowRightIcon } from "@animateicons/react/lucide";
import { GlassButton } from "@/components/liquid-glass";

export function HeroActions() {
  return (
    <div className="mt-8 flex flex-wrap items-center gap-3">
      <GlassButton
        size="lg"
        material="tinted"
        asChild
        icon={<ArrowRightIcon size={16} />}
        className="rounded-full bg-accent text-accent-foreground font-medium hover:bg-accent-hover"
      >
        <Link href="/dashboard">Open dashboard</Link>
      </GlassButton>

      <GlassButton
        size="lg"
        asChild
        className="rounded-full font-medium"
      >
        <Link href="/tools/zod-generator">Try Zod generator</Link>
      </GlassButton>
    </div>
  );
}

export function CtaGlassLink({
  href,
  label,
}: {
  href: string;
  label: string;
}) {
  return (
    <GlassButton
      size="lg"
      material="tinted"
      asChild
      icon={<ArrowRightIcon size={16} />}
      className="shrink-0 rounded-full bg-accent text-accent-foreground font-medium hover:bg-accent-hover"
    >
      <Link href={href}>{label}</Link>
    </GlassButton>
  );
}
