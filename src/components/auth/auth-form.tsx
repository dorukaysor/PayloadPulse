"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, CheckCircle2 } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/ui/button";
import {
  createSupabaseBrowserClient,
  isSupabaseBrowserConfigured,
} from "@/lib/supabase/client";

interface AuthFormProps {
  mode: "login" | "signup";
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const supabaseReady = isSupabaseBrowserConfigured();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    if (!supabaseReady) {
      router.push("/dashboard");
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      if (mode === "signup") {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (signUpError) {
          setError(signUpError.message);
        } else {
          setMessage("Check your email to confirm your account.");
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) {
          setError(signInError.message);
        } else {
          router.push("/dashboard");
          router.refresh();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-xl border border-border bg-surface p-6">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm font-medium text-foreground"
      >
        <BrandMark className="h-5 w-5" />
        <span>PayloadPulse</span>
      </Link>

      <h1 className="mt-6 text-xl font-medium tracking-tight text-foreground">
        {mode === "login" ? "Sign in" : "Create your workspace"}
      </h1>
      <p className="mt-1 text-xs leading-5 text-text-secondary">
        {mode === "login"
          ? "Monitor live webhook and AI agent contracts."
          : "Start with 1 project, 50,000 events/month, and automatic PII redaction."}
      </p>

      {!supabaseReady && (
        <div className="mt-4 rounded-lg border border-amber-500/25 bg-amber-500/[0.06] p-3 text-xs leading-5 text-[var(--status-warn)]">
          Supabase env vars are not set. Running in local demo mode — continue directly to the dashboard.
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-xs text-text-secondary">
            Email
          </label>
          <input
            id="email"
            type="email"
            required={supabaseReady}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@company.com"
            className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted/70 focus:border-emerald-500/50 focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="block text-xs text-text-secondary">
            Password
          </label>
          <input
            id="password"
            type="password"
            required={supabaseReady}
            minLength={supabaseReady ? 6 : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted/70 focus:border-emerald-500/50 focus:outline-none"
          />
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-500/25 bg-rose-500/[0.06] p-2.5 text-xs text-[var(--status-break)]">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] p-2.5 text-xs text-[var(--status-ok)]">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            <span>{message}</span>
          </div>
        )}

        <Button type="submit" disabled={loading} className="w-full">
          {!supabaseReady ? (
            <>
              <span>Open local demo dashboard</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
            </>
          ) : loading ? (
            "Working..."
          ) : mode === "login" ? (
            "Sign in"
          ) : (
            "Create account"
          )}
        </Button>
      </form>

      <p className="mt-5 text-center text-xs text-text-secondary">
        {mode === "login" ? (
          <>
            No account yet?{" "}
            <Link href="/signup" className="text-foreground hover:underline">
              Create one
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href="/login" className="text-foreground hover:underline">
              Sign in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
