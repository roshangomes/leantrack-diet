"use client";

import { useState } from "react";
import { Check, Dumbbell, Flame, X } from "lucide-react";
import { estimateWorkoutCalories, WORKOUT_PRESETS } from "@/lib/workouts";

export interface NewWorkoutPayload {
  activity_name: string;
  duration_min: number | null;
  calories_burned: number;
  source: "manual" | "preset";
}

interface WorkoutLoggerModalProps {
  open: boolean;
  weightKg: number;
  onClose: () => void;
  onSaveWorkout: (payload: NewWorkoutPayload) => Promise<void>;
}

export function WorkoutLoggerModal({
  open,
  weightKg,
  onClose,
  onSaveWorkout,
}: WorkoutLoggerModalProps) {
  const [activityName, setActivityName] = useState("Brisk Walking");
  const [durationMin, setDurationMin] = useState("30");
  const [calories, setCalories] = useState(() =>
    String(estimateWorkoutCalories(3.8, 30, weightKg))
  );
  const [source, setSource] = useState<"manual" | "preset">("preset");
  const [selectedMet, setSelectedMet] = useState<number>(3.8);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  function selectPreset(preset: (typeof WORKOUT_PRESETS)[number]) {
    setActivityName(preset.name);
    setSelectedMet(preset.met);
    setDurationMin(String(preset.defaultMinutes));
    setCalories(
      String(estimateWorkoutCalories(preset.met, preset.defaultMinutes, weightKg))
    );
    setSource("preset");
  }

  function applyDuration(mins: number) {
    setDurationMin(String(mins));
    setCalories(String(estimateWorkoutCalories(selectedMet, mins, weightKg)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activityName.trim() || !calories) return;
    setSaving(true);
    try {
      await onSaveWorkout({
        activity_name: activityName.trim(),
        duration_min: durationMin ? Math.max(0, Math.round(Number(durationMin))) : null,
        calories_burned: Math.max(0, Math.round(Number(calories) || 0)),
        source,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs">
      <div className="w-full sm:max-w-md max-h-[90dvh] flex flex-col rounded-t-[28px] sm:rounded-[28px] bg-[var(--surface)] text-[var(--text)] shadow-2xl overflow-hidden pb-safe">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <Dumbbell className="h-4 w-4 text-[#5ea310]" />
            <h2 className="text-base font-semibold">Log Calories Burned</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-[var(--surface-muted)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div className="space-y-2">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Quick Presets (calibrated to {weightKg} kg)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {WORKOUT_PRESETS.map((preset) => {
                const active = activityName === preset.name && source === "preset";
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => selectPreset(preset)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                      active
                        ? "bg-[#d7f58c] text-[#141a12] font-semibold"
                        : "bg-[var(--surface-muted)] text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    {preset.name}
                  </button>
                );
              })}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="text-[11px] font-medium text-[var(--text-muted)]">
                Activity *
              </label>
              <input
                required
                value={activityName}
                onChange={(e) => {
                  setActivityName(e.target.value);
                  setSource("manual");
                }}
                placeholder="e.g. Evening Walk, Gym, Badminton"
                className="mt-1 w-full rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-medium text-[var(--text-muted)]">
                  Duration (min)
                </label>
                <input
                  type="number"
                  min={0}
                  value={durationMin}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDurationMin(val);
                    if (source === "preset" && val) {
                      setCalories(
                        String(
                          estimateWorkoutCalories(
                            selectedMet,
                            Number(val),
                            weightKg
                          )
                        )
                      );
                    }
                  }}
                  placeholder="30"
                  className="mt-1 w-full rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-sm text-[var(--text)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-[var(--text-muted)]">
                  Calories Burned *
                </label>
                <div className="relative mt-1">
                  <Flame className="h-3.5 w-3.5 text-amber-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    required
                    type="number"
                    min={0}
                    value={calories}
                    onChange={(e) => {
                      setCalories(e.target.value);
                      setSource("manual");
                    }}
                    placeholder="200"
                    className="w-full rounded-xl bg-[var(--surface-muted)] pl-8 pr-3 py-2 text-sm text-[var(--text)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
                  />
                </div>
              </div>
            </div>

            {source === "preset" && (
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <span>Duration:</span>
                {[15, 30, 45, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => applyDuration(m)}
                    className={`px-2.5 py-1 rounded-full tabular-nums cursor-pointer ${
                      Number(durationMin) === m
                        ? "bg-[var(--text)] text-[var(--bg)]"
                        : "bg-[var(--surface-muted)] text-[var(--text-muted)]"
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-2xl bg-[#9ee836] hover:bg-[#8ed828] disabled:opacity-60 text-[#141a12] font-semibold py-3 text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Check className="h-4 w-4" />
              {saving ? "Saving..." : "Add Workout Burn"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
