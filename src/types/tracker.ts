export type Sex = "male" | "female";

export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "athlete";

export type BmrSource = "katch_mcardle" | "report" | "mifflin";

export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";

export type MealSource =
  | "manual"
  | "ai_text"
  | "ai_photo"
  | "food_search"
  | "favorite";

export type ReportSourceType = "inbody" | "dexa" | "smart_scale" | "manual";

export interface UserProfile {
  id: string;
  display_name: string | null;
  sex: Sex;
  birth_year: number | null;
  height_cm: number | null;
  activity_level: ActivityLevel;
  goal_weight_kg: number | null;
  goal_body_fat_pct: number | null;
  weekly_loss_kg: number;
  protein_per_kg_lbm: number;
  bmr_source: BmrSource;
  calorie_target: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  water_target_ml: number;
  created_at?: string;
  updated_at?: string;
}

export interface BodyReport {
  id: string;
  user_id: string;
  measured_at: string;
  source_type: ReportSourceType;
  weight_kg: number;
  body_fat_pct: number | null;
  fat_mass_kg: number | null;
  lean_body_mass_kg: number | null;
  skeletal_muscle_mass_kg: number | null;
  total_body_water_kg: number | null;
  visceral_fat_level: number | null;
  bmr_kcal: number | null;
  bmi: number | null;
  notes: string | null;
  raw_report_text: string | null;
  created_at?: string;
}

export interface MealLog {
  id: string;
  user_id: string;
  logged_date: string;
  meal_slot: MealSlot;
  name: string;
  serving_desc: string | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  source: MealSource;
  logged_at: string;
}

export interface FavoriteMeal {
  id: string;
  user_id: string;
  name: string;
  serving_desc: string | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  default_slot: MealSlot | null;
  use_count: number;
  created_at?: string;
}

export interface DailyCheckin {
  id?: string;
  user_id: string;
  checkin_date: string;
  weight_kg: number | null;
  water_ml: number;
  steps: number | null;
  notes: string | null;
  updated_at?: string;
}

export interface WorkoutLog {
  id: string;
  user_id: string;
  logged_date: string;
  activity_name: string;
  duration_min: number | null;
  calories_burned: number;
  source: "manual" | "preset";
  logged_at: string;
}

export interface DayScore {
  score: number | null;
  status: "Ready" | "On Track" | "Okay" | "Low Protein" | "Too Low" | "Over Target";
  tone: "good" | "info" | "warn" | "neutral";
  netCalories: number;
  tip: string;
}

export interface FoodSearchResult {
  id: string;
  name: string;
  brand?: string;
  serving_desc: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  source: "common" | "openfoodfacts";
}

export interface CalibrationPlan {
  weightKg: number;
  bodyFatPct: number | null;
  leanBodyMassKg: number;
  fatMassKg: number | null;
  katchBmr: number;
  mifflinBmr: number | null;
  reportBmr: number | null;
  bmrUsed: number;
  bmrMethodUsed: BmrSource;
  tdee: number;
  dailyDeficit: number;
  calorieTarget: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  waterTargetMl: number;
  weeklyLossKg: number;
  weeksToGoal: number | null;
  projectedGoalDate: string | null;
  fatToLoseKg: number | null;
  safetyWarning: string | null;
}
