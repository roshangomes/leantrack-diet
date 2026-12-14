export interface WorkoutPreset {
  id: string;
  name: string;
  defaultMinutes: number;
  met: number;
}

/**
 * Standard MET values aligned with the user's InBody 260S calorie expenditure table.
 */
export const WORKOUT_PRESETS: WorkoutPreset[] = [
  { id: "walking", name: "Brisk Walking", defaultMinutes: 30, met: 3.8 },
  { id: "weights", name: "Strength / Gym", defaultMinutes: 45, met: 5.0 },
  { id: "badminton", name: "Badminton", defaultMinutes: 30, met: 4.5 },
  { id: "jogging", name: "Jogging", defaultMinutes: 30, met: 7.0 },
  { id: "cycling", name: "Cycling", defaultMinutes: 30, met: 6.0 },
  { id: "jumprope", name: "Jumping Rope", defaultMinutes: 20, met: 9.8 },
  { id: "swimming", name: "Swimming", defaultMinutes: 30, met: 7.0 },
  { id: "yoga", name: "Yoga / Mobility", defaultMinutes: 30, met: 3.8 },
];

export function estimateWorkoutCalories(
  met: number,
  durationMin: number,
  weightKg = 70
): number {
  const safeWeight = Math.max(30, weightKg || 70);
  const hours = Math.max(0, durationMin) / 60;
  return Math.round(met * safeWeight * hours);
}
