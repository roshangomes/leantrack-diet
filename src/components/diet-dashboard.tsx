"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart2,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  Home,
  Plus,
  Scale,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { AiCoachModal } from "@/components/ai-coach-modal";
import { BodyReportPanel } from "@/components/body-report-panel";
import { CalorieRing } from "@/components/calorie-ring";
import {
  MealLoggerModal,
  type NewMealPayload,
} from "@/components/meal-logger-modal";
import { ProgressPanel } from "@/components/progress-panel";
import { SettingsPanel } from "@/components/settings-panel";
import {
  WorkoutLoggerModal,
  type NewWorkoutPayload,
} from "@/components/workout-logger-modal";
import { calculateDayScore } from "@/lib/nutrition";
import {
  addDaysLocal,
  getWeekDaysLocal,
  parseLocalDate,
  toLocalDateIso,
} from "@/lib/date";
import { createClient } from "@/lib/supabase/client";
import {
  createDefaultProfile,
  createInitialLocalBundle,
  fetchSupabaseBundle,
  loadLocalBundle,
  saveLocalBundle,
  type TrackerBundle,
} from "@/lib/tracker-store";
import type {
  BodyReport,
  DailyCheckin,
  FavoriteMeal,
  MealLog,
  MealSlot,
  UserProfile,
  WorkoutLog,
} from "@/types/tracker";

type AppTab = "today" | "progress" | "body" | "settings";

interface DietDashboardProps {
  mode: "supabase" | "local";
  userId: string;
  userEmail: string | null;
  initialBundle?: TrackerBundle;
}

const MEAL_SLOTS: Array<{ id: MealSlot; label: string }> = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snack", label: "Snacks" },
];

export function DietDashboard({
  mode,
  userId,
  userEmail,
  initialBundle,
}: DietDashboardProps) {
  const [bundle, setBundle] = useState<TrackerBundle>(
    () =>
      initialBundle ??
      (mode === "local"
        ? createInitialLocalBundle()
        : {
            profile: createDefaultProfile(userId),
            reports: [],
            meals: [],
            favorites: [],
            checkins: [],
            workouts: [],
          })
  );
  const [activeTab, setActiveTab] = useState<AppTab>("today");
  const [selectedDate, setSelectedDate] = useState(() => toLocalDateIso());
  const [loggerOpen, setLoggerOpen] = useState(false);
  const [loggerSlot, setLoggerSlot] = useState<MealSlot>("lunch");
  const [workoutModalOpen, setWorkoutModalOpen] = useState(false);
  const [coachOpen, setCoachOpen] = useState(false);
  const [editingWeight, setEditingWeight] = useState(false);
  const [weightDrafts, setWeightDrafts] = useState<Record<string, string>>({});
  const [savingWeight, setSavingWeight] = useState(false);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setSelectedDate(toLocalDateIso());
      if (mode === "local") {
        setBundle(loadLocalBundle());
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, [mode]);

  const updateBundle = useCallback(
    (updater: (prev: TrackerBundle) => TrackerBundle) => {
      setBundle((prev) => {
        const next = updater(prev);
        if (mode === "local") {
          saveLocalBundle(next);
        }
        return next;
      });
    },
    [mode]
  );

  const dayMeals = useMemo(
    () => bundle.meals.filter((m) => m.logged_date === selectedDate),
    [bundle.meals, selectedDate]
  );

  const dayWorkouts = useMemo(
    () => (bundle.workouts ?? []).filter((w) => w.logged_date === selectedDate),
    [bundle.workouts, selectedDate]
  );

  const burnedToday = useMemo(
    () => dayWorkouts.reduce((sum, w) => sum + Number(w.calories_burned), 0),
    [dayWorkouts]
  );

  const dayTotals = useMemo(() => {
    return dayMeals.reduce(
      (acc, m) => ({
        calories: acc.calories + Number(m.calories),
        protein: acc.protein + Number(m.protein_g),
        carbs: acc.carbs + Number(m.carbs_g),
        fat: acc.fat + Number(m.fat_g),
        fiber: acc.fiber + Number(m.fiber_g),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
    );
  }, [dayMeals]);

  const dayScore = useMemo(
    () =>
      calculateDayScore({
        consumedCalories: dayTotals.calories,
        burnedCalories: burnedToday,
        proteinG: dayTotals.protein,
        calorieTarget: bundle.profile.calorie_target,
        proteinTarget: bundle.profile.protein_g,
      }),
    [
      dayTotals.calories,
      dayTotals.protein,
      burnedToday,
      bundle.profile.calorie_target,
      bundle.profile.protein_g,
    ]
  );

  const todayCheckin = useMemo(
    () =>
      bundle.checkins.find((c) => c.checkin_date === selectedDate) ?? {
        user_id: userId,
        checkin_date: selectedDate,
        weight_kg: null,
        water_ml: 0,
        steps: null,
        notes: null,
      },
    [bundle.checkins, selectedDate, userId]
  );

  const weightInput =
    weightDrafts[selectedDate] ??
    (todayCheckin.weight_kg != null ? String(todayCheckin.weight_kg) : "");

  const latestReport = useMemo(() => {
    if (bundle.reports.length === 0) return null;
    return [...bundle.reports].sort((a, b) =>
      b.measured_at.localeCompare(a.measured_at)
    )[0];
  }, [bundle.reports]);

  const weekDays = useMemo(() => getWeekDaysLocal(selectedDate), [selectedDate]);

  const monthYearLabel = useMemo(() => {
    return parseLocalDate(selectedDate).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }, [selectedDate]);

  const displayHandle = useMemo(() => {
    if (bundle.profile.display_name) return bundle.profile.display_name;
    if (userEmail) return userEmail.split("@")[0];
    return "LeanTrack";
  }, [bundle.profile.display_name, userEmail]);

  function shiftDate(days: number) {
    setSelectedDate((prev) => addDaysLocal(prev, days));
  }

  async function handleSaveMeal(payload: NewMealPayload) {
    const row: Omit<MealLog, "id"> = {
      user_id: userId,
      logged_date: selectedDate,
      meal_slot: payload.meal_slot,
      name: payload.name,
      serving_desc: payload.serving_desc,
      calories: payload.calories,
      protein_g: payload.protein_g,
      carbs_g: payload.carbs_g,
      fat_g: payload.fat_g,
      fiber_g: payload.fiber_g,
      source: payload.source,
      logged_at: new Date().toISOString(),
    };

    if (mode === "supabase") {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("meal_logs")
        .insert(row)
        .select()
        .single();
      if (!error && data) {
        updateBundle((prev) => ({
          ...prev,
          meals: [...prev.meals, data as MealLog],
        }));
      }
      if (payload.saveAsFavorite) {
        const { data: favData } = await supabase
          .from("favorite_meals")
          .insert({
            user_id: userId,
            name: payload.name,
            serving_desc: payload.serving_desc,
            calories: payload.calories,
            protein_g: payload.protein_g,
            carbs_g: payload.carbs_g,
            fat_g: payload.fat_g,
            fiber_g: payload.fiber_g,
            default_slot: payload.meal_slot,
            use_count: 1,
          })
          .select()
          .single();
        if (favData) {
          updateBundle((prev) => ({
            ...prev,
            favorites: [favData as FavoriteMeal, ...prev.favorites],
          }));
        }
      }
      return;
    }

    const newMeal: MealLog = { ...row, id: crypto.randomUUID() };
    updateBundle((prev) => {
      const nextFavs = payload.saveAsFavorite
        ? [
            {
              id: crypto.randomUUID(),
              user_id: userId,
              name: payload.name,
              serving_desc: payload.serving_desc,
              calories: payload.calories,
              protein_g: payload.protein_g,
              carbs_g: payload.carbs_g,
              fat_g: payload.fat_g,
              fiber_g: payload.fiber_g,
              default_slot: payload.meal_slot,
              use_count: 1,
            },
            ...prev.favorites,
          ]
        : prev.favorites;
      return {
        ...prev,
        meals: [...prev.meals, newMeal],
        favorites: nextFavs,
      };
    });
  }

  async function handleDeleteMeal(id: string) {
    if (mode === "supabase") {
      const supabase = createClient();
      await supabase.from("meal_logs").delete().eq("id", id);
    }
    updateBundle((prev) => ({
      ...prev,
      meals: prev.meals.filter((m) => m.id !== id),
    }));
  }

  async function handleStarMeal(meal: MealLog) {
    const exists = bundle.favorites.some(
      (f) => f.name.toLowerCase() === meal.name.toLowerCase()
    );
    if (exists) return;

    const favRow = {
      user_id: userId,
      name: meal.name,
      serving_desc: meal.serving_desc,
      calories: meal.calories,
      protein_g: meal.protein_g,
      carbs_g: meal.carbs_g,
      fat_g: meal.fat_g,
      fiber_g: meal.fiber_g,
      default_slot: meal.meal_slot,
      use_count: 1,
    };

    if (mode === "supabase") {
      const supabase = createClient();
      const { data } = await supabase
        .from("favorite_meals")
        .insert(favRow)
        .select()
        .single();
      if (data) {
        updateBundle((prev) => ({
          ...prev,
          favorites: [data as FavoriteMeal, ...prev.favorites],
        }));
      }
      return;
    }

    updateBundle((prev) => ({
      ...prev,
      favorites: [{ ...favRow, id: crypto.randomUUID() }, ...prev.favorites],
    }));
  }

  async function handleLogFavorite(fav: FavoriteMeal, slot: MealSlot) {
    await handleSaveMeal({
      meal_slot: slot,
      name: fav.name,
      serving_desc: fav.serving_desc,
      calories: fav.calories,
      protein_g: fav.protein_g,
      carbs_g: fav.carbs_g,
      fat_g: fav.fat_g,
      fiber_g: fav.fiber_g,
      source: "favorite",
    });

    if (mode === "supabase") {
      const supabase = createClient();
      await supabase
        .from("favorite_meals")
        .update({ use_count: fav.use_count + 1 })
        .eq("id", fav.id);
    }
    updateBundle((prev) => ({
      ...prev,
      favorites: prev.favorites.map((f) =>
        f.id === fav.id ? { ...f, use_count: f.use_count + 1 } : f
      ),
    }));
  }

  async function handleDeleteFavorite(id: string) {
    if (mode === "supabase") {
      const supabase = createClient();
      await supabase.from("favorite_meals").delete().eq("id", id);
    }
    updateBundle((prev) => ({
      ...prev,
      favorites: prev.favorites.filter((f) => f.id !== id),
    }));
  }

  async function upsertDailyCheckin(partial: Partial<DailyCheckin>) {
    const nextCheckin: DailyCheckin = {
      ...todayCheckin,
      ...partial,
      user_id: userId,
      checkin_date: selectedDate,
      updated_at: new Date().toISOString(),
    };

    if (mode === "supabase") {
      const supabase = createClient();
      const { data } = await supabase
        .from("daily_checkins")
        .upsert(nextCheckin, { onConflict: "user_id,checkin_date" })
        .select()
        .single();
      if (data) {
        updateBundle((prev) => ({
          ...prev,
          checkins: [
            data as DailyCheckin,
            ...prev.checkins.filter((c) => c.checkin_date !== selectedDate),
          ],
        }));
      }
      return;
    }

    updateBundle((prev) => ({
      ...prev,
      checkins: [
        nextCheckin,
        ...prev.checkins.filter((c) => c.checkin_date !== selectedDate),
      ],
    }));
  }

  async function handleWeightSave() {
    if (!weightInput.trim()) {
      setEditingWeight(false);
      return;
    }
    const val = Number(weightInput);
    if (Number.isNaN(val) || val < 25 || val > 300) return;
    setSavingWeight(true);
    try {
      await upsertDailyCheckin({ weight_kg: Math.round(val * 10) / 10 });
      setEditingWeight(false);
    } finally {
      setSavingWeight(false);
    }
  }

  async function handleAddWater(deltaMl: number) {
    await upsertDailyCheckin({
      water_ml: Math.max(0, (todayCheckin.water_ml ?? 0) + deltaMl),
    });
  }

  async function handleSaveReport(
    report: Omit<BodyReport, "id" | "user_id" | "created_at">
  ) {
    if (mode === "supabase") {
      const supabase = createClient();
      const { data } = await supabase
        .from("body_reports")
        .insert({ ...report, user_id: userId })
        .select()
        .single();
      if (data) {
        updateBundle((prev) => ({
          ...prev,
          reports: [data as BodyReport, ...prev.reports],
        }));
      }
      return;
    }

    const newReport: BodyReport = {
      ...report,
      id: crypto.randomUUID(),
      user_id: userId,
      created_at: new Date().toISOString(),
    };
    updateBundle((prev) => ({
      ...prev,
      reports: [newReport, ...prev.reports],
    }));
  }

  async function handleDeleteReport(id: string) {
    if (mode === "supabase") {
      const supabase = createClient();
      await supabase.from("body_reports").delete().eq("id", id);
    }
    updateBundle((prev) => ({
      ...prev,
      reports: prev.reports.filter((r) => r.id !== id),
    }));
  }

  async function handleSaveProfileTargets(updates: Partial<UserProfile>) {
    const nextProfile: UserProfile = {
      ...bundle.profile,
      ...updates,
      id: userId,
      updated_at: new Date().toISOString(),
    };

    if (mode === "supabase") {
      const supabase = createClient();
      const { data } = await supabase
        .from("user_profiles")
        .upsert(nextProfile)
        .select()
        .single();
      if (data) {
        updateBundle((prev) => ({ ...prev, profile: data as UserProfile }));
        return;
      }
    }

    updateBundle((prev) => ({ ...prev, profile: nextProfile }));
  }

  async function handleRefreshSync() {
    if (mode !== "supabase") return;
    const fresh = await fetchSupabaseBundle(userId);
    setBundle(fresh);
  }

  async function handleSaveWorkout(payload: NewWorkoutPayload) {
    const row: Omit<WorkoutLog, "id"> = {
      user_id: userId,
      logged_date: selectedDate,
      activity_name: payload.activity_name,
      duration_min: payload.duration_min,
      calories_burned: payload.calories_burned,
      source: payload.source,
      logged_at: new Date().toISOString(),
    };

    if (mode === "supabase") {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("workout_logs")
        .insert(row)
        .select()
        .single();
      if (!error && data) {
        updateBundle((prev) => ({
          ...prev,
          workouts: [...(prev.workouts ?? []), data as WorkoutLog],
        }));
      }
      return;
    }

    const newWorkout: WorkoutLog = { ...row, id: crypto.randomUUID() };
    updateBundle((prev) => ({
      ...prev,
      workouts: [...(prev.workouts ?? []), newWorkout],
    }));
  }

  async function handleDeleteWorkout(id: string) {
    if (mode === "supabase") {
      const supabase = createClient();
      await supabase.from("workout_logs").delete().eq("id", id);
    }
    updateBundle((prev) => ({
      ...prev,
      workouts: (prev.workouts ?? []).filter((w) => w.id !== id),
    }));
  }

  const displayedWeight =
    todayCheckin.weight_kg ?? latestReport?.weight_kg ?? null;
  const waterLiters = ((todayCheckin.water_ml ?? 0) / 1000).toFixed(1);
  const waterGoalLiters = (
    (bundle.profile.water_target_ml ?? 2600) / 1000
  ).toFixed(1);

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--text)] flex flex-col">
      {/* Minimal Header */}
      <header className="sticky top-0 z-30 bg-[var(--header-bg)] backdrop-blur-md pt-safe">
        <div className="max-w-md mx-auto px-5 py-3 flex items-center justify-between">
          <button
            type="button"
            onClick={handleRefreshSync}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <div className="h-10 w-10 rounded-full bg-[#d7f58c] flex items-center justify-center text-sm font-bold text-[#141a12] shadow-sm">
              {displayHandle.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <span className="text-[11px] text-[var(--text-muted)] block leading-tight">
                {mode === "supabase" ? "Synced" : "Local mode"}
              </span>
              <span className="text-sm font-semibold text-[var(--text)] leading-tight">
                {activeTab === "today"
                  ? displayHandle
                  : activeTab === "progress"
                    ? "Statistics"
                    : activeTab === "body"
                      ? "Body & Plan"
                      : "Settings"}
              </span>
            </div>
          </button>

          <div className="flex items-center gap-2">
            {activeTab === "today" && (
              <button
                type="button"
                onClick={() => setSelectedDate(toLocalDateIso())}
                className="rounded-full bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] shadow-[var(--card-shadow)] cursor-pointer"
              >
                Today
              </button>
            )}
            <button
              type="button"
              onClick={() => setCoachOpen(true)}
              className="h-9 px-3 rounded-full bg-[#d7f58c] hover:bg-[#c8ef6e] flex items-center gap-1.5 text-xs font-semibold text-[#141a12] shadow-[0_2px_10px_rgba(142,216,40,0.28)] cursor-pointer transition"
              aria-label="Ask AI Coach"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#3f522a]" />
              <span>AI</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-md w-full mx-auto px-5 pt-2 pb-tabbar space-y-4">
        {activeTab === "today" && (
          <>
            {bundle.reports.length === 0 && (
              <button
                type="button"
                onClick={() => setActiveTab("body")}
                className="w-full soft-card p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div>
                  <div className="text-xs font-semibold text-[var(--text)]">
                    Calibrate with your Body Fat &amp; Mass Report
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Tap to upload or enter your scan so calorie &amp; protein
                    targets match your lean mass.
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-[#5ea310] shrink-0" />
              </button>
            )}

            <CalorieRing
              consumed={dayTotals.calories}
              burned={burnedToday}
              target={bundle.profile.calorie_target}
              protein={dayTotals.protein}
              proteinTarget={bundle.profile.protein_g}
              carbs={dayTotals.carbs}
              carbsTarget={bundle.profile.carbs_g}
              fat={dayTotals.fat}
              fatTarget={bundle.profile.fat_g}
              dayScore={dayScore}
            />

            {/* Two minimalist quick cards: Weight & Water */}
            <div className="grid grid-cols-2 gap-3">
              <div className="soft-card p-4 flex flex-col justify-between min-h-[106px]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    Weight
                  </span>
                  <span className="h-7 w-7 rounded-full bg-amber-500/15 flex items-center justify-center">
                    <Scale className="h-3.5 w-3.5 text-amber-500" />
                  </span>
                </div>

                {editingWeight ? (
                  <div className="flex items-center gap-1.5 pt-2">
                    <input
                      type="number"
                      step="0.1"
                      autoFocus
                      value={weightInput}
                      onChange={(e) =>
                        setWeightDrafts((prev) => ({
                          ...prev,
                          [selectedDate]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleWeightSave();
                      }}
                      placeholder="70.0"
                      className="w-full min-w-0 rounded-xl bg-[var(--surface-muted)] px-2.5 py-1.5 text-sm font-semibold text-[var(--text)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
                    />
                    <button
                      type="button"
                      disabled={savingWeight}
                      onClick={handleWeightSave}
                      className="rounded-xl bg-[var(--text)] text-[var(--bg)] px-2.5 py-1.5 text-xs font-medium shrink-0 cursor-pointer"
                    >
                      {savingWeight ? ".." : "OK"}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditingWeight(true)}
                    className="text-left pt-2 cursor-pointer"
                  >
                    <span className="text-xl font-bold tabular-nums text-[var(--text)]">
                      {displayedWeight != null ? displayedWeight : "—"}
                    </span>
                    <span className="text-xs text-[var(--text-muted)] ml-1">
                      kg
                      {latestReport?.body_fat_pct != null
                        ? ` · ${latestReport.body_fat_pct}%`
                        : ""}
                    </span>
                  </button>
                )}
              </div>

              <div className="soft-card p-4 flex flex-col justify-between min-h-[106px]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    Water
                  </span>
                  <span className="h-7 w-7 rounded-full bg-sky-500/15 flex items-center justify-center">
                    <Droplets className="h-3.5 w-3.5 text-sky-500" />
                  </span>
                </div>

                <div className="pt-1.5 space-y-2">
                  <div>
                    <span className="text-xl font-bold tabular-nums text-[var(--text)]">
                      {waterLiters}
                    </span>
                    <span className="text-xs text-[var(--text-muted)] ml-1 tabular-nums">
                      / {waterGoalLiters} L
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {(todayCheckin.water_ml ?? 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => handleAddWater(-500)}
                        title="Remove 0.5L"
                        className="h-6 px-2 rounded-full bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] text-[11px] font-medium text-[var(--text-muted)] transition cursor-pointer"
                      >
                        −
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleAddWater(500)}
                      className="h-6 px-2 rounded-full bg-[var(--surface-tint)] hover:bg-[#d7f58c] hover:text-[#141a12] text-[11px] font-semibold text-[#5ea310] transition cursor-pointer"
                    >
                      +0.5L
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddWater(1000)}
                      className="h-6 px-2 rounded-full bg-[#d7f58c] hover:bg-[#c6ef68] text-[11px] font-semibold text-[#141a12] transition cursor-pointer"
                    >
                      +1L
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Minimalist 7-Day Week Strip */}
            <div className="soft-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[var(--text)]">
                  {monthYearLabel}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => shiftDate(-7)}
                    className="h-7 w-7 rounded-full bg-[var(--surface-muted)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                    aria-label="Previous week"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => shiftDate(7)}
                    className="h-7 w-7 rounded-full bg-[var(--surface-muted)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                    aria-label="Next week"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center">
                {weekDays.map((day) => {
                  const active = day.iso === selectedDate;
                  return (
                    <button
                      key={day.iso}
                      type="button"
                      onClick={() => setSelectedDate(day.iso)}
                      className={`py-2 rounded-2xl flex flex-col items-center gap-1 transition cursor-pointer ${
                        active
                          ? "bg-[#d7f58c] text-[#141a12] font-semibold shadow-sm"
                          : "text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
                      }`}
                    >
                      <span className="text-[11px]">{day.letter}</span>
                      <span className="text-xs tabular-nums">{day.num}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Minimal Meal Slot Cards */}
            <div className="space-y-2.5">
              {MEAL_SLOTS.map((slotInfo) => {
                const slotMeals = dayMeals.filter(
                  (m) => m.meal_slot === slotInfo.id
                );
                const slotCals = slotMeals.reduce(
                  (s, m) => s + m.calories,
                  0
                );

                return (
                  <section key={slotInfo.id} className="soft-card p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-[var(--text)]">
                          {slotInfo.label}
                        </h3>
                        <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                          <Flame className="h-3.5 w-3.5 text-amber-500 fill-amber-400" />
                          <span>{slotCals} kcal</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setLoggerSlot(slotInfo.id);
                          setLoggerOpen(true);
                        }}
                        aria-label={`Add ${slotInfo.label}`}
                        className="h-9 w-9 rounded-full bg-[var(--surface-muted)] hover:bg-[#d7f58c] hover:text-[#141a12] text-[var(--text)] flex items-center justify-center transition cursor-pointer shrink-0"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    {slotMeals.length > 0 && (
                      <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                        {slotMeals.map((meal) => (
                          <div
                            key={meal.id}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[var(--text)] truncate">
                                {meal.name}
                              </p>
                              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                                {meal.protein_g}g P · {meal.carbs_g}g C ·{" "}
                                {meal.fat_g}g F
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="font-semibold text-[var(--text)] tabular-nums mr-1">
                                {meal.calories}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleStarMeal(meal)}
                                title="Save to favorites"
                                className="p-1 text-[var(--text-subtle)] hover:text-amber-500 cursor-pointer"
                              >
                                <Star className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMeal(meal.id)}
                                title="Remove entry"
                                className="p-1 text-[var(--text-subtle)] hover:text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}

              {/* Exercise / Calories Burned Card */}
              <section className="soft-card p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-[var(--text)]">
                      Exercise &amp; Burned
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                      <Dumbbell className="h-3.5 w-3.5 text-[#5ea310]" />
                      <span>{burnedToday} kcal burned</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setWorkoutModalOpen(true)}
                    aria-label="Add workout burn"
                    className="h-9 w-9 rounded-full bg-[var(--surface-muted)] hover:bg-[#d7f58c] hover:text-[#141a12] text-[var(--text)] flex items-center justify-center transition cursor-pointer shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {dayWorkouts.length > 0 && (
                  <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                    {dayWorkouts.map((w) => (
                      <div
                        key={w.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[var(--text)] truncate">
                            {w.activity_name}
                          </p>
                          {w.duration_min != null && (
                            <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                              {w.duration_min} min
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="font-semibold text-[#5ea310] tabular-nums mr-1">
                            −{w.calories_burned}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteWorkout(w.id)}
                            title="Remove workout"
                            className="p-1 text-[var(--text-subtle)] hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}

        {activeTab === "progress" && (
          <ProgressPanel
            profile={bundle.profile}
            reports={bundle.reports}
            meals={bundle.meals}
            checkins={bundle.checkins}
            workouts={bundle.workouts ?? []}
            onDeleteReport={handleDeleteReport}
          />
        )}

        {activeTab === "body" && (
          <BodyReportPanel
            profile={bundle.profile}
            latestReport={latestReport}
            onSaveReport={handleSaveReport}
            onSaveProfileTargets={handleSaveProfileTargets}
          />
        )}

        {activeTab === "settings" && (
          <SettingsPanel
            mode={mode}
            userEmail={userEmail}
            bundle={bundle}
          />
        )}
      </main>

      {/* Clean Bottom Tab Bar with Lime Center Action */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-[var(--nav-bg)] backdrop-blur-xl shadow-[0_-4px_24px_rgba(0,0,0,0.08)] pb-safe">
        <div className="max-w-md mx-auto px-3 pt-2 pb-1 grid grid-cols-5 items-center">
          <TabButton
            icon={Home}
            label="Home"
            active={activeTab === "today"}
            onClick={() => setActiveTab("today")}
          />
          <TabButton
            icon={BarChart2}
            label="Stats"
            active={activeTab === "progress"}
            onClick={() => setActiveTab("progress")}
          />

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => {
                setLoggerSlot("snack");
                setLoggerOpen(true);
              }}
              aria-label="Log meal"
              className="h-12 w-12 -mt-5 rounded-full bg-[#9ee836] hover:bg-[#8ed828] text-[#141a12] shadow-[0_6px_18px_rgba(142,216,40,0.45)] flex items-center justify-center active:scale-95 transition cursor-pointer"
            >
              <Plus className="h-6 w-6 stroke-[2.2]" />
            </button>
          </div>

          <TabButton
            icon={Activity}
            label="Body"
            active={activeTab === "body"}
            onClick={() => setActiveTab("body")}
          />
          <TabButton
            icon={SlidersHorizontal}
            label="Sync"
            active={activeTab === "settings"}
            onClick={() => setActiveTab("settings")}
          />
        </div>
      </nav>

      {loggerOpen && (
        <MealLoggerModal
          key={loggerSlot}
          open={loggerOpen}
          initialSlot={loggerSlot}
          favorites={bundle.favorites}
          onClose={() => setLoggerOpen(false)}
          onSaveMeal={handleSaveMeal}
          onLogFavorite={handleLogFavorite}
          onDeleteFavorite={handleDeleteFavorite}
        />
      )}

      {workoutModalOpen && (
        <WorkoutLoggerModal
          open={workoutModalOpen}
          weightKg={displayedWeight ?? 70}
          onClose={() => setWorkoutModalOpen(false)}
          onSaveWorkout={handleSaveWorkout}
        />
      )}

      {coachOpen && (
        <AiCoachModal
          open={coachOpen}
          selectedDate={selectedDate}
          profile={bundle.profile}
          latestReport={latestReport}
          dayMeals={dayMeals}
          dayWorkouts={dayWorkouts}
          consumedCalories={dayTotals.calories}
          burnedCalories={burnedToday}
          proteinG={dayTotals.protein}
          carbsG={dayTotals.carbs}
          fatG={dayTotals.fat}
          waterMl={todayCheckin.water_ml ?? 0}
          weightKg={todayCheckin.weight_kg}
          dayScore={dayScore}
          onClose={() => setCoachOpen(false)}
        />
      )}
    </div>
  );
}

function TabButton({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium transition cursor-pointer ${
        active
          ? "text-[var(--text)]"
          : "text-[var(--text-subtle)] hover:text-[var(--text-secondary)]"
      }`}
    >
      <Icon
        className={`h-5 w-5 ${active ? "text-[#5ea310]" : "text-[var(--text-subtle)]"}`}
      />
      <span>{label}</span>
    </button>
  );
}
