"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { DEMO_STAFF } from "@/lib/demo-accounts";

export default function StaffLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function fillDemo(account: (typeof DEMO_STAFF)[number]) {
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const { error: signError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (signError) {
      setError(signError.message);
      setLoading(false);
      return;
    }
    router.push("/app");
    router.refresh();
  }

  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <p className="font-display text-4xl tracking-tight text-[var(--brand)]">
          Skedulr
        </p>
        <h1 className="mt-3 text-2xl font-semibold text-[var(--ink)]">
          Staff sign in
        </h1>
        <p className="mt-2 text-[var(--muted)]">
          Admins and teachers use email and password.
        </p>

        <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-base outline-none ring-[var(--brand)] focus:ring-2"
              autoComplete="email"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">Password</span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-base outline-none ring-[var(--brand)] focus:ring-2"
              autoComplete="current-password"
            />
          </label>
          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="mt-2 rounded-xl bg-[var(--brand)] px-4 py-3 text-base font-semibold text-white transition hover:bg-[var(--brand-deep)] disabled:opacity-60"
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className="mt-8 border-t border-[var(--line)] pt-6">
          <p className="text-sm font-medium text-[var(--ink)]">
            Try a demo account
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Click a role to fill the form, then sign in.
          </p>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
            {DEMO_STAFF.map((account) => (
              <li key={account.email}>
                <button
                  type="button"
                  onClick={() => fillDemo(account)}
                  className="text-sm font-medium text-[var(--brand)] underline-offset-2 hover:underline"
                >
                  {account.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-8 text-center text-sm text-[var(--muted)]">
          Student?{" "}
          <Link
            href="/student-login"
            className="font-medium text-[var(--brand)] underline-offset-2 hover:underline"
          >
            Use school code &amp; PIN
          </Link>
        </p>
      </div>
    </main>
  );
}
