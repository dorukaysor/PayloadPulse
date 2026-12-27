import type { Metadata } from "next";
import { SiteHeader } from "@/components/shared/site-header";
import { SiteFooter } from "@/components/shared/site-footer";
import { ZodGeneratorClient } from "@/components/ui/zod-generator-client";

export const metadata: Metadata = {
  title: "Free cURL, JSON & HAR to Zod schema generator",
  description:
    "Convert raw JSON payloads, cURL commands, or HAR archives into hardened Zod schemas and TypeScript interfaces directly in your browser. Zero signup, zero data uploaded.",
};

export default function ZodGeneratorPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <div className="mb-8 max-w-2xl">
          <p className="font-mono text-xs text-muted">
            Free utility · Local browser execution
          </p>
          <h1 className="mt-2.5 text-3xl font-medium tracking-[-0.025em] text-foreground sm:text-4xl">
            cURL, JSON, or HAR to Zod schema
          </h1>
          <p className="mt-2.5 text-sm leading-6 text-zinc-400">
            Paste a sample webhook payload, a copied cURL request, or a browser HAR archive to emit a typed Zod validator, TypeScript interface, and canonical structural AST. Nothing leaves your browser.
          </p>
        </div>

        <ZodGeneratorClient />
      </main>

      <SiteFooter />
    </div>
  );
}
