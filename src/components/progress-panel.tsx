"use client";

import { useMemo } from "react";
import { Dumbbell, Scale, Trash2 } from "lucide-react";
import { toLocalDateIso } from "@/lib/date";
import type {
  BodyReport,
  DailyCheckin,
  MealLog,
  UserProfile,
  WorkoutLog,
} from "@/types/tracker";

interface ProgressPanelProps {
  profile: UserProfile;
  reports: BodyReport[];
  meals: MealLog[];
  checkins: DailyCheckin[];
  workouts: WorkoutLog[];
  onDeleteReport: (id: string) => Promise<void>;
}

export function ProgressPanel({
  profile,
  reports,
  meals,
  workouts,
  onDeleteReport,
}: ProgressPanelProps) {
  const last7Days = useMemo(() => {
    const days: Array<{
      date: string;
      label: string;
      calories: number;
      burned: number;
      netCalories: number;
      pct: number;
    }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = toLocalDateIso(d);
      const dayMeals = meals.filter((m) => m.logged_date === iso);
      const dayWorkouts = workouts.filter((w) => w.logged_date === iso);
      const calories = dayMeals.reduce((sum, m) => sum + m.calories, 0);
      const burned = dayWorkouts.reduce(
        (sum, w) => sum + Number(w.calories_burned),
        0
      );
      const netCalories = Math.max(0, calories - burned);
      const pct = Math.round(
        (netCalories / Math.max(1, profile.calorie_target)) * 100
      );
      days.push({
        date: iso,
        label: d.toLocaleDateString("en-US", { weekday: "short" }),
        calories,
        burned,
        netCalories,
        pct,
      });
    }
    return days;
  }, [meals, workouts, profile.calorie_target]);

  const sortedReports = useMemo(
    () =>
      [...reports].sort((a, b) =>
        b.measured_at.localeCompare(a.measured_at)
      ),
    [reports]
  );

  const latestReport = sortedReports[0] ?? null;
  const loggedDays = last7Days.filter((d) => d.calories > 0);
  const avgCalories =
    loggedDays.length > 0
      ? Math.round(
          loggedDays.reduce((s, d) => s + d.calories, 0) / loggedDays.length
        )
      : 0;

  const todayIso = toLocalDateIso();
  const burned7d = last7Days.reduce((s, d) => s + d.burned, 0);

  const maxPct = Math.max(110, ...last7Days.map((d) => d.pct));

  return (
    <div className="space-y-4">
      <div className="soft-card p-5 space-y-4">
        <div>
          <span className="text-xs font-medium text-[var(--text-muted)]">
            7-Day Avg Net Calories
          </span>
          <div className="flex items-baseline justify-between gap-2 mt-1">
            <div>
              <span className="text-3xl font-bold tracking-tight tabular-nums text-[var(--text)]">
                {loggedDays.length > 0
                  ? Math.round(
                      loggedDays.reduce((s, d) => s + d.netCalories, 0) /
                        loggedDays.length
                    )
                  : avgCalories}
              </span>
              <span className="text-xs text-[var(--text-muted)] ml-1">kcal</span>
            </div>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              Target: {profile.calorie_target} kcal
            </span>
          </div>
        </div>

        <div className="h-44 flex items-end justify-between gap-2.5 pt-4">
          {last7Days.map((day) => {
            const barHeight = Math.min(
              100,
              Math.round((day.pct / maxPct) * 100)
            );
            const isToday = day.date === todayIso;
            const over = day.pct > 108;

            return (
              <div
                key={day.date}
                className="flex-1 h-full flex flex-col items-center justify-end gap-1.5"
              >
                <span className="text-[10px] font-medium text-[var(--text-muted)] tabular-nums">
                  {day.pct > 0 ? `${day.pct}%` : "0%"}
                </span>
                <div className="w-full max-w-[26px] flex-1 flex items-end rounded-full bg-[var(--surface-muted)] overflow-hidden">
                  <div
                    className={`w-full rounded-full transition-all duration-300 ${
                      day.calories === 0
                        ? "bg-transparent"
                        : over
                          ? "bg-rose-400"
                          : isToday
                            ? "bg-[#7ccf1e]"
                            : "bg-[#c8ef7a]"
                    }`}
                    style={{ height: `${barHeight}%` }}
                  />
                </div>
                <span
                  className={`text-[11px] ${
                    isToday
                      ? "font-semibold text-[var(--text)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="soft-card p-4 space-y-2">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Body Fat
          </span>
          <div className="text-2xl font-bold tabular-nums text-[var(--text)]">
            {latestReport?.body_fat_pct != null
              ? `${latestReport.body_fat_pct}%`
              : "—"}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            Goal: {profile.goal_body_fat_pct ?? 15}%
          </div>
        </div>

        <div className="soft-card p-4 space-y-2">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Lean Mass
          </span>
          <div className="text-2xl font-bold tabular-nums text-[var(--text)]">
            {latestReport?.lean_body_mass_kg != null
              ? `${latestReport.lean_body_mass_kg} kg`
              : "—"}
          </div>
          <div className="text-[11px] text-[#5ea310] font-medium">
            {latestReport?.skeletal_muscle_mass_kg != null
              ? `SMM ${latestReport.skeletal_muscle_mass_kg} kg`
              : "Muscle preserved"}
          </div>
        </div>

        <div className="soft-card p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Weight
            </span>
            <Scale className="h-3.5 w-3.5 text-amber-500" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-[var(--text)]">
            {latestReport ? `${latestReport.weight_kg} kg` : "—"}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            Goal: {profile.goal_weight_kg ?? "—"} kg
          </div>
        </div>

        <div className="soft-card p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              7d Burned
            </span>
            <Dumbbell className="h-3.5 w-3.5 text-[#5ea310]" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-[var(--text)]">
            {burned7d}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            kcal from exercise
          </div>
        </div>
      </div>

      <div className="soft-card p-5 space-y-3">
        <h3 className="text-sm font-semibold text-[var(--text)]">
          Body Scan History
        </h3>

        {sortedReports.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            No body reports logged yet. Add one in the Body tab.
          </p>
        ) : (
          <div className="space-y-2.5">
            {sortedReports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-2xl bg-[var(--surface-muted)] p-3.5 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--text)]">
                      {rep.measured_at}
                    </span>
                    <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      {rep.source_type.replace("_", " ")}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] mt-1 tabular-nums">
                    {rep.weight_kg} kg
                    {rep.body_fat_pct != null ? ` · ${rep.body_fat_pct}% BF` : ""}
                    {rep.lean_body_mass_kg != null
                      ? ` · ${rep.lean_body_mass_kg} kg LBM`
                      : ""}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteReport(rep.id)}
                  className="text-[var(--text-subtle)] hover:text-rose-500 p-1.5 cursor-pointer"
                  aria-label="Delete report"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
