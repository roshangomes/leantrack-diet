import { toLocalDateIso } from "./date.ts";
import type {
  ActivityLevel,
  BmrSource,
  BodyReport,
  CalibrationPlan,
  DayScore,
  Sex,
} from "@/types/tracker";

export const ACTIVITY_MULTIPLIERS: Record<
  ActivityLevel,
  { label: string; factor: number; desc: string }
> = {
  sedentary: {
    label: "Sedentary",
    factor: 1.2,
    desc: "Desk job, < 4,000 steps/day",
  },
  light: {
    label: "Lightly Active",
    factor: 1.375,
    desc: "1–3 workouts/week or 5–7k steps",
  },
  moderate: {
    label: "Moderately Active",
    factor: 1.55,
    desc: "3–5 workouts/week or 7–10k steps",
  },
  active: {
    label: "Very Active",
    factor: 1.725,
    desc: "5–6 intense workouts/week",
  },
  athlete: {
    label: "Athlete",
    factor: 1.9,
    desc: "2x/day training or physical job",
  },
};

export interface CalibrationInput {
  weightKg: number;
  bodyFatPct?: number | null;
  leanBodyMassKg?: number | null;
  reportBmrKcal?: number | null;
  heightCm?: number | null;
  birthYear?: number | null;
  sex: Sex;
  activityLevel: ActivityLevel;
  weeklyLossKg: number;
  proteinPerKgLbm?: number;
  bmrSource?: BmrSource;
  goalWeightKg?: number | null;
  goalBodyFatPct?: number | null;
}

export function deriveComposition(report: Partial<BodyReport>) {
  const weight = Number(report.weight_kg ?? 0);
  let bodyFatPct =
    report.body_fat_pct != null ? Number(report.body_fat_pct) : null;
  let fatMassKg =
    report.fat_mass_kg != null ? Number(report.fat_mass_kg) : null;
  let leanMassKg =
    report.lean_body_mass_kg != null ? Number(report.lean_body_mass_kg) : null;

  if (weight > 0) {
    if (bodyFatPct != null && fatMassKg == null) {
      fatMassKg = round1(weight * (bodyFatPct / 100));
    }
    if (fatMassKg != null && bodyFatPct == null) {
      bodyFatPct = round1((fatMassKg / weight) * 100);
    }
    if (leanMassKg == null && fatMassKg != null) {
      leanMassKg = round1(weight - fatMassKg);
    }
    if (leanMassKg != null && fatMassKg == null) {
      fatMassKg = round1(Math.max(0, weight - leanMassKg));
      if (bodyFatPct == null) {
        bodyFatPct = round1((fatMassKg / weight) * 100);
      }
    }
  }

  return {
    weightKg: weight,
    bodyFatPct,
    fatMassKg,
    leanBodyMassKg: leanMassKg,
  };
}

export function calculateCalibrationPlan(
  input: CalibrationInput
): CalibrationPlan {
  const weightKg = Math.max(30, Number(input.weightKg) || 75);
  const bodyFatPct =
    input.bodyFatPct != null && input.bodyFatPct > 2 && input.bodyFatPct < 70
      ? Number(input.bodyFatPct)
      : null;

  const fatMassKg =
    bodyFatPct != null ? round1(weightKg * (bodyFatPct / 100)) : null;

  const estimatedLbm =
    input.leanBodyMassKg != null && input.leanBodyMassKg > 20
      ? Number(input.leanBodyMassKg)
      : fatMassKg != null
        ? round1(weightKg - fatMassKg)
        : round1(weightKg * (input.sex === "female" ? 0.72 : 0.78));

  // Katch-McArdle uses Lean Body Mass — ideal when body composition report is available
  const katchBmr = Math.round(370 + 21.6 * estimatedLbm);

  // Mifflin-St Jeor fallback
  let mifflinBmr: number | null = null;
  if (input.heightCm && input.birthYear) {
    const age = Math.max(15, new Date().getFullYear() - input.birthYear);
    const base = 10 * weightKg + 6.25 * input.heightCm - 5 * age;
    mifflinBmr = Math.round(input.sex === "male" ? base + 5 : base - 161);
  }

  const reportBmr =
    input.reportBmrKcal && input.reportBmrKcal > 800
      ? Math.round(input.reportBmrKcal)
      : null;

  let bmrMethodUsed: BmrSource = input.bmrSource ?? "katch_mcardle";
  let bmrUsed = katchBmr;

  if (bmrMethodUsed === "report") {
    if (reportBmr) {
      bmrUsed = reportBmr;
    } else {
      bmrMethodUsed = "katch_mcardle";
    }
  } else if (bmrMethodUsed === "mifflin") {
    if (mifflinBmr) {
      bmrUsed = mifflinBmr;
    } else {
      bmrMethodUsed = "katch_mcardle";
    }
  }

  const multiplier = ACTIVITY_MULTIPLIERS[input.activityLevel]?.factor ?? 1.55;
  const tdee = Math.round(bmrUsed * multiplier);

  const weeklyLossKg = Math.min(1.25, Math.max(0, Number(input.weeklyLossKg) || 0.5));
  const rawDeficit = Math.round((weeklyLossKg * 7700) / 7);

  const minSafeCalories = input.sex === "female" ? 1200 : 1450;
  const rawTarget = tdee - rawDeficit;
  const calorieTarget = Math.max(minSafeCalories, Math.round(rawTarget / 10) * 10);
  const actualDeficit = Math.max(0, tdee - calorieTarget);
  const effectiveWeeklyLossKg = round2((actualDeficit * 7) / 7700);

  let safetyWarning: string | null = null;
  if (rawTarget < minSafeCalories) {
    safetyWarning = `Your requested pace (${weeklyLossKg} kg/wk) would push calories below ${minSafeCalories} kcal. Clamped to ${minSafeCalories} kcal to protect muscle mass.`;
  } else if (actualDeficit > tdee * 0.3) {
    safetyWarning =
      "Deficit exceeds 30% of TDEE — consider slowing pace slightly or keeping protein high to preserve lean muscle.";
  }

  // Protein anchored to Lean Body Mass (default 2.2 g/kg LBM)
  const proteinPerKg = Math.min(2.8, Math.max(1.4, input.proteinPerKgLbm ?? 2.2));
  const proteinG = Math.round(estimatedLbm * proteinPerKg);
  const proteinCal = proteinG * 4;

  // Fat floor ~25% of target calories (minimum 45g for hormone health)
  const fatG = Math.max(45, Math.round((calorieTarget * 0.25) / 9));
  const fatCal = fatG * 9;

  // Remaining calories to carbohydrates
  const remainingCal = Math.max(200, calorieTarget - proteinCal - fatCal);
  const carbsG = Math.round(remainingCal / 4);

  const fiberG = Math.max(25, Math.round((calorieTarget / 1000) * 14));
  const waterTargetMl = Math.round((weightKg * 35) / 50) * 50;

  // Goal projection
  let weightToLose: number | null = null;
  if (input.goalWeightKg != null && input.goalWeightKg < weightKg) {
    weightToLose = round1(weightKg - input.goalWeightKg);
  } else if (
    input.goalBodyFatPct != null &&
    bodyFatPct != null &&
    input.goalBodyFatPct < bodyFatPct
  ) {
    // Target weight assuming 100% LBM retention: LBM / (1 - goalBF%)
    const projectedTargetWeight = estimatedLbm / (1 - input.goalBodyFatPct / 100);
    if (projectedTargetWeight < weightKg) {
      weightToLose = round1(weightKg - projectedTargetWeight);
    }
  }

  let weeksToGoal: number | null = null;
  let projectedGoalDate: string | null = null;
  if (weightToLose != null && weightToLose > 0 && effectiveWeeklyLossKg > 0) {
    weeksToGoal = Math.ceil(weightToLose / effectiveWeeklyLossKg);
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + weeksToGoal * 7);
    projectedGoalDate = toLocalDateIso(targetDate);
  }

  return {
    weightKg: round1(weightKg),
    bodyFatPct,
    leanBodyMassKg: round1(estimatedLbm),
    fatMassKg,
    katchBmr,
    mifflinBmr,
    reportBmr,
    bmrUsed,
    bmrMethodUsed,
    tdee,
    dailyDeficit: actualDeficit,
    calorieTarget,
    proteinG,
    carbsG,
    fatG,
    fiberG,
    waterTargetMl,
    weeklyLossKg: effectiveWeeklyLossKg,
    weeksToGoal,
    projectedGoalDate,
    fatToLoseKg: weightToLose,
    safetyWarning,
  };
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function calculateDayScore({
  consumedCalories,
  burnedCalories,
  proteinG,
  calorieTarget,
  proteinTarget,
}: {
  consumedCalories: number;
  burnedCalories: number;
  proteinG: number;
  calorieTarget: number;
  proteinTarget: number;
}): DayScore {
  const netCalories = Math.round(consumedCalories - burnedCalories);

  if (consumedCalories <= 0 && burnedCalories <= 0) {
    return {
      score: null,
      status: "Ready",
      tone: "neutral",
      netCalories: 0,
      tip: "Log meals or workouts to score your day",
    };
  }

  if (consumedCalories <= 0 && burnedCalories > 0) {
    return {
      score: null,
      status: "Ready",
      tone: "info",
      netCalories,
      tip: `${burnedCalories} kcal burned — log your meals to score`,
    };
  }

  const safeTarget = Math.max(1200, calorieTarget);
  const diff = netCalories - safeTarget;

  let caloriePts = 60;
  if (diff > 100) {
    // Above target: drop smoothly as surplus grows
    caloriePts = Math.max(10, Math.round(60 - (diff - 100) / 12));
  } else if (diff < -250) {
    // Very low net calories can risk fatigue / muscle loss
    caloriePts = Math.max(25, Math.round(60 - (-250 - diff) / 15));
  }

  const proteinPts = Math.min(
    40,
    Math.round((proteinG / Math.max(1, proteinTarget)) * 40)
  );
  const score = Math.max(0, Math.min(100, caloriePts + proteinPts));

  if (diff > 350) {
    return {
      score,
      status: "Over Target",
      tone: "warn",
      netCalories,
      tip: `Net ${netCalories} kcal is ${diff} above your cut target`,
    };
  }

  if (netCalories < Math.max(1150, safeTarget - 450)) {
    return {
      score,
      status: "Too Low",
      tone: "warn",
      netCalories,
      tip: "Net intake is very low — eat enough protein to protect muscle",
    };
  }

  if (score >= 82) {
    return {
      score,
      status: "On Track",
      tone: "good",
      netCalories,
      tip: "Great deficit and protein balance for fat loss",
    };
  }

  if (proteinG < proteinTarget * 0.7) {
    return {
      score,
      status: "Low Protein",
      tone: "info",
      netCalories,
      tip: `Add ${Math.max(0, Math.round(proteinTarget - proteinG))}g more protein today`,
    };
  }

  return {
    score,
    status: "Okay",
    tone: "info",
    netCalories,
    tip: "Close to target — keep protein steady",
  };
}
