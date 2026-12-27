"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon } from "@animateicons/react/lucide";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface CopyButtonProps {
  text: string;
  label?: string;
  className?: string;
}

export function CopyButton({ text, label = "Copy", className }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Button
      type="button"
      variant="secondary"
      size="xs"
      onClick={handleCopy}
      className={cn(
        "h-7 gap-1.5 rounded-md border-border bg-surface text-zinc-300 hover:text-foreground",
        copied && "border-emerald-500/35 text-emerald-300",
        className
      )}
    >
      {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
      <span>{copied ? "Copied" : label}</span>
    </Button>
  );
}
