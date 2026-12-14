"use client";

import { useState } from "react";
import { Loader2, Send, Sparkles, X } from "lucide-react";
import { getSavedGeminiKey, setSavedGeminiKey } from "@/lib/ai-model";
import type {
  BodyReport,
  DayScore,
  MealLog,
  UserProfile,
  WorkoutLog,
} from "@/types/tracker";

interface ChatMsg {
  role: "user" | "assistant";
  content: string;
}

interface AiCoachModalProps {
  open: boolean;
  selectedDate: string;
  profile: UserProfile;
  latestReport: BodyReport | null;
  dayMeals: MealLog[];
  dayWorkouts: WorkoutLog[];
  consumedCalories: number;
  burnedCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  waterMl: number;
  weightKg: number | null;
  dayScore: DayScore;
  onClose: () => void;
}

const STARTER_PROMPTS = [
  "Am I on track today?",
  "What should I eat next to hit my protein?",
  "How are my calories & burn looking?",
  "Can I have a light snack tonight?",
];

export function AiCoachModal({
  open,
  selectedDate,
  profile,
  latestReport,
  dayMeals,
  dayWorkouts,
  consumedCalories,
  burnedCalories,
  proteinG,
  carbsG,
  fatG,
  waterMl,
  weightKg,
  dayScore,
  onClose,
}: AiCoachModalProps) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inlineKey, setInlineKey] = useState(() => getSavedGeminiKey());
  const [showKeyBox, setShowKeyBox] = useState(false);

  if (!open) return null;

  const netCalories = Math.max(0, Math.round(consumedCalories - burnedCalories));

  async function askCoach(questionText: string) {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    const nextMessages: ChatMsg[] = [
      ...messages,
      { role: "user", content: trimmed },
    ];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);
    setError(null);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      const key = inlineKey.trim() || getSavedGeminiKey();
      if (key) {
        headers["x-gemini-api-key"] = key;
      }

      const res = await fetch("/api/ai/coach", {
        method: "POST",
        headers,
        body: JSON.stringify({
          messages: nextMessages,
          context: {
            selectedDate,
            calorieTarget: profile.calorie_target,
            proteinTarget: profile.protein_g,
            carbsTarget: profile.carbs_g,
            fatTarget: profile.fat_g,
            waterTargetMl: profile.water_target_ml,
            goalWeightKg: profile.goal_weight_kg,
            consumedCalories: Math.round(consumedCalories),
            burnedCalories: Math.round(burnedCalories),
            netCalories,
            proteinG,
            carbsG,
            fatG,
            waterMl,
            weightKg,
            dayScore: {
              score: dayScore.score,
              status: dayScore.status,
              tip: dayScore.tip,
            },
            latestReport: latestReport
              ? {
                  measured_at: latestReport.measured_at,
                  weight_kg: latestReport.weight_kg,
                  body_fat_pct: latestReport.body_fat_pct,
                  lean_body_mass_kg: latestReport.lean_body_mass_kg,
                  skeletal_muscle_mass_kg: latestReport.skeletal_muscle_mass_kg,
                  bmr_kcal: latestReport.bmr_kcal,
                }
              : null,
            meals: dayMeals.map((m) => ({
              slot: m.meal_slot,
              name: m.name,
              calories: m.calories,
              protein_g: m.protein_g,
              carbs_g: m.carbs_g,
              fat_g: m.fat_g,
            })),
            workouts: dayWorkouts.map((w) => ({
              activity_name: w.activity_name,
              duration_min: w.duration_min,
              calories_burned: w.calories_burned,
            })),
          },
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        setError(data.error ?? "Could not get an answer.");
        if (res.status === 403 || res.status === 401 || res.status === 503) {
          setShowKeyBox(true);
        }
        return;
      }

      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.reply! },
      ]);
    } catch {
      setError("Network error contacting AI Coach.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs">
      <div className="w-full sm:max-w-md h-[82dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-[var(--surface)] text-[var(--text)] shadow-2xl overflow-hidden pb-safe">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <span className="h-7 w-7 rounded-full bg-[#d7f58c] flex items-center justify-center">
              <Sparkles className="h-3.5 w-3.5 text-[#3f522a]" />
            </span>
            <div>
              <h2 className="text-sm font-semibold leading-tight">
                AI Day Coach
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {selectedDate} · Net {netCalories}/{profile.calorie_target} kcal
                {" · "}
                {Math.round(proteinG)}/{profile.protein_g}g P
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-[var(--surface-muted)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {messages.length === 0 ? (
            <div className="space-y-3">
              <p className="text-xs text-[var(--text-muted)]">
                Ask anything about your calories, protein, workouts, or what to
                eat next based on today&apos;s numbers:
              </p>
              <div className="flex flex-wrap gap-2">
                {STARTER_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => askCoach(q)}
                    className="rounded-2xl bg-[var(--surface-muted)] hover:bg-[var(--surface-tint)] px-3.5 py-2 text-xs font-medium text-[var(--text)] text-left transition cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                    msg.role === "user"
                      ? "bg-[#d7f58c] text-[#141a12] font-medium"
                      : "bg-[var(--surface-muted)] text-[var(--text)]"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs text-[var(--text-muted)] inline-flex items-center gap-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Checking today&apos;s stats...
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-2xl bg-rose-500/10 p-3 text-xs text-rose-500 space-y-2">
              <div>{error}</div>
              {showKeyBox && (
                <div className="pt-1.5 border-t border-rose-500/20 space-y-1.5">
                  <div className="text-[11px] font-medium text-[var(--text)]">
                    Paste your Gemini API key (aistudio.google.com):
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="password"
                      value={inlineKey}
                      onChange={(e) => setInlineKey(e.target.value)}
                      placeholder="AIzaSy..."
                      className="flex-1 min-w-0 rounded-xl bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text)]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSavedGeminiKey(inlineKey);
                        setShowKeyBox(false);
                        setError(null);
                      }}
                      className="rounded-xl bg-[#9ee836] text-[#141a12] font-semibold px-3 py-1.5 text-xs cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askCoach(input);
          }}
          className="px-4 py-3 border-t border-[var(--border-subtle)] flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about today's diet or workout..."
            className="flex-1 min-w-0 rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="h-10 w-10 rounded-full bg-[#9ee836] hover:bg-[#8ed828] disabled:opacity-50 text-[#141a12] flex items-center justify-center shrink-0 transition cursor-pointer"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
