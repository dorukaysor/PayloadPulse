import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
  title: "Create account",
};

export default function SignupPage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-background px-4 py-12">
      <AuthForm mode="signup" />
    </main>
  );
}
