"use client";

import { Flame } from "lucide-react";
import type { DayScore } from "@/types/tracker";

interface CalorieRingProps {
  consumed: number;
  burned: number;
  target: number;
  protein: number;
  proteinTarget: number;
  carbs: number;
  carbsTarget: number;
  fat: number;
  fatTarget: number;
  dayScore: DayScore;
}

export function CalorieRing({
  consumed,
  burned,
  target,
  protein,
  proteinTarget,
  carbs,
  carbsTarget,
  fat,
  fatTarget,
  dayScore,
}: CalorieRingProps) {
  const safeTarget = Math.max(1, target);
  const netCalories = Math.max(0, consumed - burned);
  const remaining = target - netCalories;
  const overBudget = remaining < 0;
  const pct = Math.min(100, Math.round((netCalories / safeTarget) * 100));

  const size = 94;
  const stroke = 9;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset =
    circumference * (1 - Math.min(1, netCalories / safeTarget));

  const toneStyle =
    dayScore.tone === "good"
      ? "bg-[#141a12] text-[#d7f58c]"
      : dayScore.tone === "warn"
        ? "bg-rose-600 text-white"
        : "bg-white/80 text-[#2d3b1e]";

  return (
    <div className="rounded-[26px] bg-[#d7f58c] p-5 text-[#141a12] shadow-[0_6px_24px_rgba(142,216,40,0.22)] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2d3b1e]">
          <Flame className="h-3.5 w-3.5 fill-[#65a30d] text-[#4d7c0f]" />
          <span>Net Daily Intake</span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums ${toneStyle}`}
        >
          {dayScore.score != null ? `${dayScore.score}/100 · ` : ""}
          {dayScore.status}
        </span>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div>
            <div className="text-3xl font-bold tracking-tight tabular-nums leading-none">
              {Math.abs(Math.round(remaining))}
              <span className="text-sm font-medium text-[#374725] ml-1.5">
                {overBudget ? "kcal over" : "kcal left"}
              </span>
            </div>
            <p className="text-xs text-[#3f522a] mt-1 tabular-nums">
              {burned > 0
                ? `${Math.round(consumed)} eaten − ${Math.round(burned)} burned = ${Math.round(netCalories)} / ${target}`
                : `${Math.round(consumed)} eaten of ${target} kcal`}
            </p>
          </div>

          <div className="flex items-center gap-1.5 pt-1 flex-wrap">
            <MacroPill label="P" value={protein} target={proteinTarget} />
            <MacroPill label="C" value={carbs} target={carbsTarget} />
            <MacroPill label="F" value={fat} target={fatTarget} />
          </div>
        </div>

        <div
          className="relative shrink-0 rounded-full bg-white/75 p-1.5 shadow-sm"
          style={{ width: size + 12, height: size + 12 }}
        >
          <svg width={size} height={size} className="-rotate-90">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#e9f3d3"
              strokeWidth={stroke}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={overBudget ? "#e11d48" : "#7ccf1e"}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-500 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-base font-bold tabular-nums text-[#141a12]">
              {pct}%
            </span>
            <span className="text-[10px] font-medium text-[#5c6655]">net</span>
          </div>
        </div>
      </div>

      <p className="text-[11px] text-[#374725] bg-white/50 rounded-xl px-3 py-1.5">
        {dayScore.tip}
      </p>
    </div>
  );
}

function MacroPill({
  label,
  value,
  target,
}: {
  label: string;
  value: number;
  target: number;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2.5 py-1 text-[11px] font-medium text-[#1e2915] tabular-nums">
      <span className="font-semibold text-[#4d7c0f]">{label}</span>
      {Math.round(value)}/{target}g
    </span>
  );
}
