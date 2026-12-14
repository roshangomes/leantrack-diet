"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Cloud,
  Download,
  KeyRound,
  LogOut,
  Monitor,
  Moon,
  Share,
  Smartphone,
  Sun,
} from "lucide-react";
import { getSavedGeminiKey, setSavedGeminiKey } from "@/lib/ai-model";
import { toLocalDateIso } from "@/lib/date";
import {
  applyThemeMode,
  getSavedThemeMode,
  resolveIsDark,
  type ThemeMode,
} from "@/lib/theme";
import type { TrackerBundle } from "@/lib/tracker-store";

interface SettingsPanelProps {
  mode: "supabase" | "local";
  userEmail: string | null;
  bundle: TrackerBundle;
}

export function SettingsPanel({
  mode,
  userEmail,
  bundle,
}: SettingsPanelProps) {
  const [geminiKey, setGeminiKey] = useState(() => getSavedGeminiKey());
  const [keySaved, setKeySaved] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>(() =>
    getSavedThemeMode()
  );
  const [systemDark, setSystemDark] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setSystemDark(mq.matches);
    const id = window.requestAnimationFrame(sync);
    mq.addEventListener("change", sync);
    return () => {
      window.cancelAnimationFrame(id);
      mq.removeEventListener("change", sync);
    };
  }, []);

  const isCurrentlyDark =
    themeMode === "dark" || (themeMode === "system" && systemDark);

  function selectTheme(next: ThemeMode) {
    setThemeMode(next);
    applyThemeMode(next);
  }

  function handleForceToggle() {
    const currentlyDark = resolveIsDark(themeMode);
    selectTheme(currentlyDark ? "light" : "dark");
  }

  function handleSaveGeminiKey(e: React.FormEvent) {
    e.preventDefault();
    setSavedGeminiKey(geminiKey);
    setKeySaved(true);
    setTimeout(() => setKeySaved(false), 2500);
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `leantrack-backup-${toLocalDateIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      {/* Account */}
      <div className="soft-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-[#5ea310]" />
            <h2 className="text-sm font-semibold text-[var(--text)]">
              Cloud Sync
            </h2>
          </div>
          {mode === "supabase" && (
            <span className="rounded-full bg-[#d7f58c] px-2.5 py-0.5 text-[11px] font-semibold text-[#141a12]">
              Active
            </span>
          )}
        </div>

        {mode === "supabase" ? (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[var(--surface-muted)] p-3.5 text-xs">
              <div className="text-[var(--text-muted)]">Signed in as</div>
              <div className="font-medium text-[var(--text)] mt-0.5">
                {userEmail ?? "Authenticated User"}
              </div>
            </div>

            <form action="/auth/signout" method="post">
              <button
                type="submit"
                className="w-full rounded-2xl bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] py-2.5 text-sm font-medium text-[var(--text)] flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </form>
          </div>
        ) : (
          <Link
            href="/login"
            className="block text-center w-full rounded-2xl bg-[#9ee836] text-[#141a12] font-semibold py-2.5 text-sm"
          >
            Sign In / Sync Account
          </Link>
        )}
      </div>

      {/* Gemini API Key */}
      <div className="soft-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-[#5ea310]" />
          <h3 className="text-sm font-semibold text-[var(--text)]">
            Gemini API Key
          </h3>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          Paste a free key from Google AI Studio (<code>aistudio.google.com</code>)
          for photo, report, &amp; AI coach responses. Stored on this device.
        </p>
        <form onSubmit={handleSaveGeminiKey} className="flex gap-2">
          <input
            type="password"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder="AIzaSy..."
            autoComplete="off"
            className="flex-1 min-w-0 rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#9ee836] hover:bg-[#8ed828] text-[#141a12] font-semibold px-3.5 py-2 text-xs inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            {keySaved ? "Saved" : "Save"}
          </button>
        </form>
      </div>

      {/* iPhone PWA Install Guide */}
      <div className="soft-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-sky-500" />
          <h3 className="text-sm font-semibold text-[var(--text)]">
            Add to iPhone Home Screen
          </h3>
        </div>
        <ol className="space-y-2 text-xs text-[var(--text-muted)]">
          <li>
            1. Open this URL in{" "}
            <strong className="text-[var(--text)]">Safari</strong> on iPhone.
          </li>
          <li className="flex items-center gap-1 flex-wrap">
            2. Tap <Share className="h-3.5 w-3.5 inline text-sky-500" />{" "}
            <strong className="text-[var(--text)]">Share</strong> →{" "}
            <strong className="text-[var(--text)]">Add to Home Screen</strong>.
          </li>
        </ol>
      </div>

      {/* Export */}
      <div className="soft-card p-5 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-[var(--text)]">
            Export Backup
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Download JSON log history
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportJson}
          className="rounded-xl bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] px-3.5 py-2 text-xs font-medium text-[var(--text)] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          Export
        </button>
      </div>

      {/* Appearance (System + Force Toggle) under Export */}
      <div className="soft-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text)]">
              Appearance
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {themeMode === "system"
                ? `Auto (${systemDark ? "Dark" : "Light"} from system)`
                : `Forced ${themeMode === "dark" ? "Dark" : "Light"} mode`}
            </p>
          </div>

          <button
            type="button"
            onClick={handleForceToggle}
            className="rounded-xl bg-[#d7f58c] hover:bg-[#c8ef6e] px-3.5 py-2 text-xs font-semibold text-[#141a12] inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition"
          >
            {isCurrentlyDark ? (
              <>
                <Sun className="h-3.5 w-3.5" />
                Force Light
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" />
                Force Dark
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5 pt-1">
          {(
            [
              { id: "system", label: "System", icon: Monitor },
              { id: "light", label: "Light", icon: Sun },
              { id: "dark", label: "Dark", icon: Moon },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const active = themeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => selectTheme(opt.id)}
                className={`py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  active
                    ? "bg-[var(--text)] text-[var(--bg)]"
                    : "bg-[var(--surface-muted)] text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
