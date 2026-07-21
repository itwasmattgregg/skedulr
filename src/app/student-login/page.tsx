"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { DEMO_SCHOOL_CODE, DEMO_STUDENTS } from "@/lib/demo-accounts";

export default function StudentLoginPage() {
  const router = useRouter();
  const [schoolCode, setSchoolCode] = useState(DEMO_SCHOOL_CODE);
  const [loginCode, setLoginCode] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function fillDemo(account: (typeof DEMO_STUDENTS)[number]) {
    setSchoolCode(account.schoolCode);
    setLoginCode(account.loginCode);
    setPin(account.pin);
    setError(null);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/auth/student-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ schoolCode, loginCode, pin }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Login failed");
      setLoading(false);
      return;
    }
    router.push("/app/schedule");
    router.refresh();
  }

  return (
    <main className="flex min-h-full flex-1 flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <p className="font-display text-4xl tracking-tight text-[var(--brand)]">
          Skedulr
        </p>
        <h1 className="mt-3 text-2xl font-semibold text-[var(--ink)]">
          Student sign in
        </h1>
        <p className="mt-2 text-[var(--muted)]">
          Enter your school code, student code, and PIN.
        </p>

        <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">School code</span>
            <input
              required
              value={schoolCode}
              onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
              className="rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-base tracking-widest outline-none ring-[var(--brand)] focus:ring-2"
              autoCapitalize="characters"
              autoCorrect="off"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">Student code</span>
            <input
              required
              value={loginCode}
              onChange={(e) => setLoginCode(e.target.value.toUpperCase())}
              className="rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-base tracking-widest outline-none ring-[var(--brand)] focus:ring-2"
              autoCapitalize="characters"
              autoCorrect="off"
              placeholder="e.g. AVA1"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-[var(--ink)]">PIN</span>
            <input
              required
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              className="rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-base tracking-[0.4em] outline-none ring-[var(--brand)] focus:ring-2"
              autoComplete="off"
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
            className="mt-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-base font-semibold text-[var(--ink)] transition hover:brightness-95 disabled:opacity-60"
          >
            {loading ? "Signing in…" : "Start scheduling"}
          </button>
        </form>

        <div className="mt-8 border-t border-[var(--line)] pt-6">
          <p className="text-sm font-medium text-[var(--ink)]">
            Try a demo student
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Click a name to fill the form, then sign in.
          </p>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
            {DEMO_STUDENTS.map((account) => (
              <li key={account.loginCode}>
                <button
                  type="button"
                  onClick={() => fillDemo(account)}
                  className="text-sm font-medium text-[var(--brand)] underline-offset-2 hover:underline"
                >
                  {account.label} ({account.loginCode})
                </button>
              </li>
            ))}
          </ul>
        </div>

        <p className="mt-8 text-center text-sm text-[var(--muted)]">
          Staff?{" "}
          <Link
            href="/login"
            className="font-medium text-[var(--brand)] underline-offset-2 hover:underline"
          >
            Email sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
