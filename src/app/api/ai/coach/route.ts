import { NextResponse, type NextRequest } from "next/server";
import { generateText } from "ai";
import { resolveVisionModel } from "@/lib/ai-model";
import { createClient, getServerSupabaseEnv } from "@/lib/supabase/server";

interface CoachContext {
  selectedDate: string;
  calorieTarget: number;
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
  waterTargetMl: number;
  goalWeightKg: number | null;
  consumedCalories: number;
  burnedCalories: number;
  netCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  weightKg: number | null;
  dayScore: {
    score: number | null;
    status: string;
    tip: string;
  };
  latestReport: {
    measured_at: string;
    weight_kg: number;
    body_fat_pct: number | null;
    lean_body_mass_kg: number | null;
    skeletal_muscle_mass_kg: number | null;
    bmr_kcal: number | null;
  } | null;
  meals: Array<{
    slot: string;
    name: string;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
  }>;
  workouts: Array<{
    activity_name: string;
    duration_min: number | null;
    calories_burned: number;
  }>;
}

export async function POST(request: NextRequest) {
  try {
    const env = getServerSupabaseEnv();
    if (env.isConfigured) {
      const supabase = await createClient();
      const { data: claimsData } = await supabase.auth.getClaims();
      if (!claimsData?.claims) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const resolved = resolveVisionModel(request.headers.get("x-gemini-api-key"));
    if (!resolved) {
      return NextResponse.json(
        {
          error:
            "No AI key configured. Paste your Gemini API key below or in the Sync tab.",
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      messages?: Array<{ role: "user" | "assistant"; content: string }>;
      context?: CoachContext;
    };

    const messages = (body.messages ?? []).filter(
      (m) =>
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0
    );

    if (messages.length === 0 || !body.context) {
      return NextResponse.json(
        { error: "Provide a question and day context." },
        { status: 400 }
      );
    }

    const c = body.context;
    const remainingCal = Math.round(c.calorieTarget - c.netCalories);
    const remainingProtein = Math.max(0, Math.round(c.proteinTarget - c.proteinG));

    const systemPrompt = `You are LeanTrack AI, a concise, practical nutrition and body-recomposition coach.
Always base your answers strictly on the user's real numbers for ${c.selectedDate}:

DAILY TARGETS:
- Daily Net Calorie Target: ${c.calorieTarget} kcal
- Macro Targets: Protein ${c.proteinTarget}g, Carbs ${c.carbsTarget}g, Fat ${c.fatTarget}g
- Water Target: ${(c.waterTargetMl / 1000).toFixed(1)} L
- Goal Weight: ${c.goalWeightKg ?? "not set"} kg

TODAY'S PROGRESS (${c.selectedDate}):
- Food Eaten: ${c.consumedCalories} kcal
- Exercise Burned: ${c.burnedCalories} kcal
- Net Calories: ${c.netCalories} kcal (${remainingCal >= 0 ? `${remainingCal} kcal remaining` : `${Math.abs(remainingCal)} kcal over target`})
- Macros Logged: Protein ${Math.round(c.proteinG)}g (${remainingProtein}g left), Carbs ${Math.round(c.carbsG)}g, Fat ${Math.round(c.fatG)}g
- Water Logged: ${(c.waterMl / 1000).toFixed(1)} L
- Today's Weight Check-in: ${c.weightKg != null ? `${c.weightKg} kg` : "not logged"}
- Day Score: ${c.dayScore.score != null ? `${c.dayScore.score}/100 (${c.dayScore.status})` : c.dayScore.status}

MEALS LOGGED TODAY:
${
  c.meals.length > 0
    ? c.meals
        .map(
          (m) =>
            `- [${m.slot}] ${m.name}: ${m.calories} kcal (P ${m.protein_g}g, C ${m.carbs_g}g, F ${m.fat_g}g)`
        )
        .join("\n")
    : "- None yet"
}

WORKOUTS LOGGED TODAY:
${
  c.workouts.length > 0
    ? c.workouts
        .map(
          (w) =>
            `- ${w.activity_name}${w.duration_min ? ` (${w.duration_min} min)` : ""}: −${w.calories_burned} kcal`
        )
        .join("\n")
    : "- None yet"
}

LATEST BODY SCAN:
${
  c.latestReport
    ? `- Date ${c.latestReport.measured_at}: Weight ${c.latestReport.weight_kg} kg, Body Fat ${c.latestReport.body_fat_pct ?? "?"}%, Lean Mass ${c.latestReport.lean_body_mass_kg ?? "?"} kg, Skeletal Muscle ${c.latestReport.skeletal_muscle_mass_kg ?? "?"} kg, BMR ${c.latestReport.bmr_kcal ?? "?"} kcal`
    : "- None saved"
}

Guidelines:
- Keep replies concise, scannable, and mobile-friendly (3–6 short sentences or bullet points).
- When suggesting meals/snacks, give concrete food options with approximate kcal & protein that fit the remaining budget (${remainingCal} kcal, ${remainingProtein}g protein).
- Never invent logged items that are not listed above.`;

    const { text } = await generateText({
      model: resolved.model,
      system: systemPrompt,
      messages: messages.slice(-10),
    });

    return NextResponse.json({ reply: text });
  } catch (err) {
    console.error("AI coach error:", err);
    const message =
      err instanceof Error && err.message
        ? err.message
        : "Could not reach AI Coach right now.";
    const status =
      typeof (err as { statusCode?: number })?.statusCode === "number"
        ? (err as { statusCode: number }).statusCode
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
