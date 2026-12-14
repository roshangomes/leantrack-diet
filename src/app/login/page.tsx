import Link from "next/link";
import { Flame, Lock, Mail } from "lucide-react";
import { loginWithPassword, signupWithPassword } from "./actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const params = await searchParams;

  return (
    <main className="min-h-dvh bg-[var(--bg)] text-[var(--text)] flex items-center justify-center p-6 pt-safe pb-safe">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-[var(--surface)] px-3 py-1.5 shadow-sm">
            <span className="h-6 w-6 rounded-full bg-[#d7f58c] flex items-center justify-center">
              <Flame className="h-3.5 w-3.5 text-[#4d7c0f] fill-[#65a30d]" />
            </span>
            <span className="text-xs font-semibold">LeanTrack</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight leading-tight">
            Your Daily Guide to Smarter Eating.
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Sign in or create an account to sync meals &amp; body scans across
            iPhone and Mac.
          </p>
        </div>

        {params.error && (
          <div className="rounded-2xl bg-rose-500/15 px-4 py-3 text-xs text-rose-500">
            {params.error}
          </div>
        )}

        {params.message && (
          <div className="rounded-2xl bg-[var(--surface-tint)] px-4 py-3 text-xs text-[#5ea310]">
            {params.message}
          </div>
        )}

        <form className="soft-card p-6 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="text-xs font-medium text-[var(--text-muted)]"
            >
              Email
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-[var(--text-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                className="w-full rounded-2xl bg-[var(--surface-muted)] pl-10 pr-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="text-xs font-medium text-[var(--text-muted)]"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-[var(--text-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={6}
                autoComplete="current-password"
                placeholder="Min 6 characters"
                className="w-full rounded-2xl bg-[var(--surface-muted)] pl-10 pr-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              formAction={loginWithPassword}
              className="rounded-2xl bg-[#9ee836] hover:bg-[#8ed828] text-[#141a12] font-semibold py-2.5 text-sm transition cursor-pointer"
            >
              Sign In
            </button>
            <button
              formAction={signupWithPassword}
              className="rounded-2xl bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] text-[var(--text)] font-medium py-2.5 text-sm transition cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </form>

        <p className="text-center text-xs text-[var(--text-muted)]">
          <Link href="/" className="hover:underline">
            Back to LeanTrack
          </Link>
        </p>
      </div>
    </main>
  );
}
