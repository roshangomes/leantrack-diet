import { redirect } from "next/navigation";
import { DietDashboard } from "@/components/diet-dashboard";
import { createClient, getServerSupabaseEnv } from "@/lib/supabase/server";
import { createDefaultProfile, type TrackerBundle } from "@/lib/tracker-store";
import type {
  BodyReport,
  DailyCheckin,
  FavoriteMeal,
  MealLog,
  UserProfile,
  WorkoutLog,
} from "@/types/tracker";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const env = getServerSupabaseEnv();

  if (!env.isConfigured) {
    return (
      <DietDashboard
        mode="local"
        userId="local-user"
        userEmail={null}
      />
    );
  }

  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims as
    | { sub?: string; email?: string }
    | undefined;

  if (!claims?.sub) {
    redirect("/login");
  }

  const userId = claims.sub;
  const userEmail = claims.email ?? null;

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

  const initialBundle: TrackerBundle = {
    profile,
    reports,
    meals: (mealsRes.data ?? []) as MealLog[],
    favorites: (favRes.data ?? []) as FavoriteMeal[],
    checkins: (checkinsRes.data ?? []) as DailyCheckin[],
    workouts: (workoutsRes.data ?? []) as WorkoutLog[],
  };

  return (
    <DietDashboard
      mode="supabase"
      userId={userId}
      userEmail={userEmail}
      initialBundle={initialBundle}
    />
  );
}
