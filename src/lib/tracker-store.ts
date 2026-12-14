import { createClient } from "@/lib/supabase/client";
import type {
  BodyReport,
  DailyCheckin,
  FavoriteMeal,
  MealLog,
  UserProfile,
  WorkoutLog,
} from "@/types/tracker";

export interface TrackerBundle {
  profile: UserProfile;
  reports: BodyReport[];
  meals: MealLog[];
  favorites: FavoriteMeal[];
  checkins: DailyCheckin[];
  workouts: WorkoutLog[];
}

const LOCAL_KEY = "leantrack_local_bundle_v2";

export function createDefaultProfile(userId: string): UserProfile {
  return {
    id: userId,
    display_name: null,
    sex: "male",
    birth_year: 1995,
    height_cm: 170,
    activity_level: "moderate",
    goal_weight_kg: null,
    goal_body_fat_pct: 15,
    weekly_loss_kg: 0.5,
    protein_per_kg_lbm: 2.0,
    bmr_source: "katch_mcardle",
    calorie_target: 2000,
    protein_g: 140,
    carbs_g: 210,
    fat_g: 65,
    fiber_g: 28,
    water_target_ml: 2500,
  };
}

export function createInitialLocalBundle(): TrackerBundle {
  const userId = "local-user";
  return {
    profile: createDefaultProfile(userId),
    reports: [],
    meals: [],
    favorites: [],
    checkins: [],
    workouts: [],
  };
}

export function loadLocalBundle(): TrackerBundle {
  if (typeof window === "undefined") {
    return createInitialLocalBundle();
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TrackerBundle>;
      return {
        ...createInitialLocalBundle(),
        ...parsed,
        workouts: parsed.workouts ?? [],
      };
    }
  } catch {
    // ignore storage errors
  }
  const initial = createInitialLocalBundle();
  saveLocalBundle(initial);
  return initial;
}

export function saveLocalBundle(bundle: TrackerBundle) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_KEY, JSON.stringify(bundle));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchSupabaseBundle(userId: string): Promise<TrackerBundle> {
  const supabase = createClient();

  const [profileRes, reportsRes, mealsRes, favRes, checkinsRes, workoutsRes] =
    await Promise.all([
      supabase.from("user_profiles").select("*").eq("id", userId).maybeSingle(),
      supabase
        .from("body_reports")
        .select("*")
        .eq("user_id", userId)
        .order("measured_at", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("meal_logs")
        .select("*")
        .eq("user_id", userId)
        .order("logged_date", { ascending: false })
        .order("logged_at", { ascending: true })
        .limit(400),
      supabase
        .from("favorite_meals")
        .select("*")
        .eq("user_id", userId)
        .order("use_count", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("daily_checkins")
        .select("*")
        .eq("user_id", userId)
        .order("checkin_date", { ascending: false })
        .limit(90),
      supabase
        .from("workout_logs")
        .select("*")
        .eq("user_id", userId)
        .order("logged_date", { ascending: false })
        .order("logged_at", { ascending: true })
        .limit(200),
    ]);

  let profile = profileRes.data as UserProfile | null;
  const reports = (reportsRes.data ?? []) as BodyReport[];

  if (!profile) {
    const fallback = createDefaultProfile(userId);
    const { data: inserted } = await supabase
      .from("user_profiles")
      .upsert(fallback)
      .select()
      .single();
    profile = (inserted as UserProfile) ?? fallback;
  }

  return {
    profile,
    reports,
    meals: (mealsRes.data ?? []) as MealLog[],
    favorites: (favRes.data ?? []) as FavoriteMeal[],
    checkins: (checkinsRes.data ?? []) as DailyCheckin[],
    workouts: (workoutsRes.data ?? []) as WorkoutLog[],
  };
}
