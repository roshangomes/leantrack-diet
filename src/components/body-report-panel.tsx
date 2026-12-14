"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  FileUp,
  Loader2,
  Sparkles,
} from "lucide-react";
import { getSavedGeminiKey } from "@/lib/ai-model";
import { toLocalDateIso } from "@/lib/date";
import { fileToCompressedDataUrl } from "@/lib/image-compress";
import {
  ACTIVITY_MULTIPLIERS,
  calculateCalibrationPlan,
  deriveComposition,
} from "@/lib/nutrition";
import type {
  ActivityLevel,
  BmrSource,
  BodyReport,
  ReportSourceType,
  Sex,
  UserProfile,
} from "@/types/tracker";

interface BodyReportPanelProps {
  profile: UserProfile;
  latestReport: BodyReport | null;
  onSaveReport: (
    report: Omit<BodyReport, "id" | "user_id" | "created_at">
  ) => Promise<void>;
  onSaveProfileTargets: (updates: Partial<UserProfile>) => Promise<void>;
}

export function BodyReportPanel({
  profile,
  latestReport,
  onSaveReport,
  onSaveProfileTargets,
}: BodyReportPanelProps) {
  const [importOpen, setImportOpen] = useState(latestReport === null);
  const [rawText, setRawText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parseMsg, setParseMsg] = useState<string | null>(null);
  const [savingReport, setSavingReport] = useState(false);

  const [sourceType, setSourceType] = useState<ReportSourceType>(
    latestReport?.source_type ?? "inbody"
  );
  const [measuredAt, setMeasuredAt] = useState(() => toLocalDateIso());
  const [weightKg, setWeightKg] = useState(
    latestReport ? String(latestReport.weight_kg) : ""
  );
  const [bodyFatPct, setBodyFatPct] = useState(
    latestReport?.body_fat_pct != null ? String(latestReport.body_fat_pct) : ""
  );
  const [fatMassKg, setFatMassKg] = useState(
    latestReport?.fat_mass_kg != null ? String(latestReport.fat_mass_kg) : ""
  );
  const [leanMassKg, setLeanMassKg] = useState(
    latestReport?.lean_body_mass_kg != null
      ? String(latestReport.lean_body_mass_kg)
      : ""
  );
  const [smmKg, setSmmKg] = useState(
    latestReport?.skeletal_muscle_mass_kg != null
      ? String(latestReport.skeletal_muscle_mass_kg)
      : ""
  );
  const [bmrKcal, setBmrKcal] = useState(
    latestReport?.bmr_kcal != null ? String(latestReport.bmr_kcal) : ""
  );
  const [notes, setNotes] = useState("");

  // Calibrator state
  const [sex, setSex] = useState<Sex>(profile.sex);
  const [heightCm, setHeightCm] = useState(
    profile.height_cm != null ? String(profile.height_cm) : "170"
  );
  const [birthYear, setBirthYear] = useState(
    profile.birth_year != null ? String(profile.birth_year) : "1995"
  );
  const [activity, setActivity] = useState<ActivityLevel>(
    profile.activity_level
  );
  const [weeklyLoss, setWeeklyLoss] = useState(
    String(profile.weekly_loss_kg || 0.5)
  );
  const [proteinRatio, setProteinRatio] = useState(
    String(profile.protein_per_kg_lbm || 2.0)
  );
  const [bmrSource, setBmrSource] = useState<BmrSource>(profile.bmr_source);
  const [goalWeight, setGoalWeight] = useState(
    profile.goal_weight_kg != null ? String(profile.goal_weight_kg) : ""
  );
  const [goalBf, setGoalBf] = useState(
    profile.goal_body_fat_pct != null ? String(profile.goal_body_fat_pct) : "15"
  );
  const [savingPlan, setSavingPlan] = useState(false);
  const [planSavedToast, setPlanSavedToast] = useState(false);

  const activeComp = useMemo(() => {
    const w = Number(weightKg) || latestReport?.weight_kg || 70;
    const bf =
      bodyFatPct !== ""
        ? Number(bodyFatPct)
        : latestReport?.body_fat_pct ?? null;
    const lbm =
      leanMassKg !== ""
        ? Number(leanMassKg)
        : latestReport?.lean_body_mass_kg ?? null;
    const fm =
      fatMassKg !== ""
        ? Number(fatMassKg)
        : latestReport?.fat_mass_kg ?? null;

    return deriveComposition({
      weight_kg: w,
      body_fat_pct: bf,
      lean_body_mass_kg: lbm,
      fat_mass_kg: fm,
    });
  }, [weightKg, bodyFatPct, leanMassKg, fatMassKg, latestReport]);

  const plan = useMemo(() => {
    return calculateCalibrationPlan({
      weightKg: activeComp.weightKg,
      bodyFatPct: activeComp.bodyFatPct,
      leanBodyMassKg: activeComp.leanBodyMassKg,
      reportBmrKcal:
        bmrKcal !== "" ? Number(bmrKcal) : latestReport?.bmr_kcal ?? null,
      heightCm: heightCm ? Number(heightCm) : null,
      birthYear: birthYear ? Number(birthYear) : null,
      sex,
      activityLevel: activity,
      weeklyLossKg: Number(weeklyLoss) || 0.5,
      proteinPerKgLbm: Number(proteinRatio) || 2.2,
      bmrSource,
      goalWeightKg: goalWeight !== "" ? Number(goalWeight) : null,
      goalBodyFatPct: goalBf !== "" ? Number(goalBf) : null,
    });
  }, [
    activeComp,
    bmrKcal,
    latestReport,
    heightCm,
    birthYear,
    sex,
    activity,
    weeklyLoss,
    proteinRatio,
    bmrSource,
    goalWeight,
    goalBf,
  ]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToCompressedDataUrl(file, 1400, 0.85);
    await runAiReportParse({ fileDataUrl: dataUrl });
  }

  async function runAiReportParse(payload: {
    reportText?: string;
    fileDataUrl?: string;
  }) {
    setParsing(true);
    setParseMsg(null);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      const key = getSavedGeminiKey();
      if (key) {
        headers["x-gemini-api-key"] = key;
      }

      const res = await fetch("/api/ai/parse-report", {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        error?: string;
        report?: {
          source_type: ReportSourceType;
          measured_at: string | null;
          weight_kg: number;
          body_fat_pct: number | null;
          fat_mass_kg: number | null;
          lean_body_mass_kg: number | null;
          skeletal_muscle_mass_kg: number | null;
          bmr_kcal: number | null;
          notes: string | null;
        };
      };
      if (!res.ok || !data.report) {
        setParseMsg(data.error ?? "Could not extract report fields.");
        return;
      }
      const r = data.report;
      setSourceType(r.source_type);
      if (r.measured_at) setMeasuredAt(r.measured_at);
      setWeightKg(String(r.weight_kg));
      if (r.body_fat_pct != null) setBodyFatPct(String(r.body_fat_pct));
      if (r.fat_mass_kg != null) setFatMassKg(String(r.fat_mass_kg));
      if (r.lean_body_mass_kg != null)
        setLeanMassKg(String(r.lean_body_mass_kg));
      if (r.skeletal_muscle_mass_kg != null)
        setSmmKg(String(r.skeletal_muscle_mass_kg));
      if (r.bmr_kcal != null) setBmrKcal(String(r.bmr_kcal));
      if (r.notes) setNotes(r.notes);
      setParseMsg("Parsed. Review values below and tap Save Scan.");
    } catch {
      setParseMsg("Network error parsing report.");
    } finally {
      setParsing(false);
    }
  }

  async function handleSaveReportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!weightKg) return;
    setSavingReport(true);
    try {
      const derived = deriveComposition({
        weight_kg: Number(weightKg),
        body_fat_pct: bodyFatPct !== "" ? Number(bodyFatPct) : null,
        fat_mass_kg: fatMassKg !== "" ? Number(fatMassKg) : null,
        lean_body_mass_kg: leanMassKg !== "" ? Number(leanMassKg) : null,
      });

      const hM = heightCm ? Number(heightCm) / 100 : null;
      const bmi =
        hM && hM > 0
          ? Math.round((derived.weightKg / (hM * hM)) * 10) / 10
          : null;

      await onSaveReport({
        measured_at: measuredAt,
        source_type: sourceType,
        weight_kg: derived.weightKg,
        body_fat_pct: derived.bodyFatPct,
        fat_mass_kg: derived.fatMassKg,
        lean_body_mass_kg: derived.leanBodyMassKg,
        skeletal_muscle_mass_kg: smmKg !== "" ? Number(smmKg) : null,
        total_body_water_kg: null,
        visceral_fat_level: null,
        bmr_kcal: bmrKcal !== "" ? Math.round(Number(bmrKcal)) : null,
        bmi,
        notes: notes.trim() || null,
        raw_report_text: rawText.trim() || null,
      });
      setParseMsg("Scan saved.");
      setImportOpen(false);
    } finally {
      setSavingReport(false);
    }
  }

  async function handleApplyPlan() {
    setSavingPlan(true);
    setPlanSavedToast(false);
    try {
      await onSaveProfileTargets({
        sex,
        height_cm: heightCm ? Number(heightCm) : null,
        birth_year: birthYear ? Number(birthYear) : null,
        activity_level: activity,
        weekly_loss_kg: Number(weeklyLoss) || 0.5,
        protein_per_kg_lbm: Number(proteinRatio) || 2.2,
        bmr_source: plan.bmrMethodUsed,
        goal_weight_kg: goalWeight !== "" ? Number(goalWeight) : null,
        goal_body_fat_pct: goalBf !== "" ? Number(goalBf) : null,
        calorie_target: plan.calorieTarget,
        protein_g: plan.proteinG,
        carbs_g: plan.carbsG,
        fat_g: plan.fatG,
        fiber_g: plan.fiberG,
        water_target_ml: plan.waterTargetMl,
      });
      setPlanSavedToast(true);
      setTimeout(() => setPlanSavedToast(false), 3000);
    } finally {
      setSavingPlan(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Lime Body Snapshot */}
      <div className="rounded-[26px] bg-[#d7f58c] p-5 text-[#141a12] space-y-4 shadow-[0_6px_24px_rgba(142,216,40,0.22)]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#374725]">
            Body Composition
          </span>
          <span className="text-[11px] text-[#3f522a]">
            {latestReport ? latestReport.measured_at : "Baseline"}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white/75 p-3">
            <div className="text-[11px] text-[#5c6655]">Weight</div>
            <div className="text-lg font-bold tabular-nums">
              {plan.weightKg} kg
            </div>
          </div>
          <div className="rounded-2xl bg-white/75 p-3">
            <div className="text-[11px] text-[#5c6655]">Body Fat</div>
            <div className="text-lg font-bold tabular-nums">
              {plan.bodyFatPct != null ? `${plan.bodyFatPct}%` : "—"}
            </div>
          </div>
          <div className="rounded-2xl bg-white/75 p-3">
            <div className="text-[11px] text-[#5c6655]">Lean Mass</div>
            <div className="text-lg font-bold tabular-nums">
              {plan.leanBodyMassKg} kg
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible New Scan Card */}
      <div className="soft-card overflow-hidden">
        <button
          type="button"
          onClick={() => setImportOpen((o) => !o)}
          className="w-full p-4 flex items-center justify-between text-left cursor-pointer"
        >
          <div>
            <h3 className="text-sm font-semibold text-[var(--text)]">
              Log New Body Scan
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Upload InBody / DEXA photo or enter updated numbers
            </p>
          </div>
          {importOpen ? (
            <ChevronUp className="h-4 w-4 text-[var(--text-muted)]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
          )}
        </button>

        {importOpen && (
          <div className="px-4 pb-5 pt-1 space-y-3 border-t border-[var(--border-subtle)]">
            <div className="flex items-center justify-between gap-2 pt-2">
              <label className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)] px-3 py-2 text-xs font-medium text-[var(--text)] cursor-pointer">
                <FileUp className="h-3.5 w-3.5 text-[#5ea310]" />
                Scan Report Photo / PDF
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <textarea
              rows={2}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Or paste report text..."
              className="w-full rounded-2xl bg-[var(--surface-muted)] p-3 text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
            />

            {rawText.trim() && (
              <button
                type="button"
                disabled={parsing}
                onClick={() => runAiReportParse({ reportText: rawText })}
                className="rounded-xl bg-[#d7f58c] text-[#141a12] text-xs font-semibold px-3 py-1.5 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {parsing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Parse Text
              </button>
            )}

            {parseMsg && (
              <div className="rounded-xl bg-[var(--surface-tint)] px-3 py-2 text-xs text-[#5ea310]">
                {parseMsg}
              </div>
            )}

            <form onSubmit={handleSaveReportSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Source
                  </label>
                  <select
                    value={sourceType}
                    onChange={(e) =>
                      setSourceType(e.target.value as ReportSourceType)
                    }
                    className="mt-1 w-full rounded-xl bg-[var(--surface-muted)] px-2.5 py-2 text-xs text-[var(--text)]"
                  >
                    <option value="inbody">InBody</option>
                    <option value="dexa">DEXA</option>
                    <option value="smart_scale">Smart Scale</option>
                    <option value="manual">Manual</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    Date
                  </label>
                  <input
                    type="date"
                    value={measuredAt}
                    onChange={(e) => setMeasuredAt(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-[var(--surface-muted)] px-2.5 py-2 text-xs text-[var(--text)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <InputBox
                  label="Weight kg"
                  value={weightKg}
                  onChange={setWeightKg}
                  placeholder="70.0"
                  required
                />
                <InputBox
                  label="Body Fat %"
                  value={bodyFatPct}
                  onChange={setBodyFatPct}
                  placeholder="20.0"
                />
                <InputBox
                  label="Lean kg"
                  value={leanMassKg}
                  onChange={setLeanMassKg}
                  placeholder="56.0"
                />
                <InputBox
                  label="Fat kg"
                  value={fatMassKg}
                  onChange={setFatMassKg}
                  placeholder="14.0"
                />
                <InputBox
                  label="Muscle kg"
                  value={smmKg}
                  onChange={setSmmKg}
                  placeholder="31.0"
                />
                <InputBox
                  label="BMR kcal"
                  value={bmrKcal}
                  onChange={setBmrKcal}
                  placeholder="1580"
                />
              </div>

              <button
                type="submit"
                disabled={savingReport}
                className="w-full rounded-2xl bg-[var(--text)] text-[var(--bg)] font-semibold py-2.5 text-sm transition cursor-pointer"
              >
                {savingReport ? "Saving..." : "Save Scan"}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Minimal Calorie & Deficit Planner */}
      <div className="soft-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text)]">
              Daily Calorie &amp; Macro Plan
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              BMR {plan.bmrUsed} · TDEE {plan.tdee} · Deficit −{plan.dailyDeficit}
            </p>
          </div>
          <div className="text-right">
            <span className="text-xl font-bold tabular-nums text-[#5ea310]">
              {plan.calorieTarget}
            </span>
            <span className="text-[11px] text-[var(--text-muted)] block">kcal/day</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Activity
            </label>
            <select
              value={activity}
              onChange={(e) => setActivity(e.target.value as ActivityLevel)}
              className="mt-1 w-full rounded-xl bg-[var(--surface-muted)] px-2.5 py-2 text-xs text-[var(--text)]"
            >
              {Object.entries(ACTIVITY_MULTIPLIERS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Fat-Loss Pace
            </label>
            <select
              value={weeklyLoss}
              onChange={(e) => setWeeklyLoss(e.target.value)}
              className="mt-1 w-full rounded-xl bg-[var(--surface-muted)] px-2.5 py-2 text-xs text-[var(--text)]"
            >
              <option value="0.25">0.25 kg / wk</option>
              <option value="0.5">0.50 kg / wk</option>
              <option value="0.75">0.75 kg / wk</option>
              <option value="1">1.00 kg / wk</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Sex
            </label>
            <select
              value={sex}
              onChange={(e) => setSex(e.target.value as Sex)}
              className="mt-1 w-full rounded-xl bg-[var(--surface-muted)] px-2.5 py-2 text-xs text-[var(--text)]"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>
          <InputBox
            label="Goal kg"
            value={goalWeight}
            onChange={setGoalWeight}
            placeholder="65.0"
          />
          <div>
            <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              BMR Source
            </label>
            <select
              value={bmrSource}
              onChange={(e) => setBmrSource(e.target.value as BmrSource)}
              className="mt-1 w-full rounded-xl bg-[var(--surface-muted)] px-2 py-2 text-xs text-[var(--text)]"
            >
              <option value="report">Scan BMR</option>
              <option value="katch_mcardle">Lean Mass</option>
              <option value="mifflin">Mifflin</option>
            </select>
          </div>
        </div>

        {/* Hidden advanced fields kept synced seamlessly */}
        <input type="hidden" value={heightCm} onChange={(e) => setHeightCm(e.target.value)} />
        <input type="hidden" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} />
        <input type="hidden" value={goalBf} onChange={(e) => setGoalBf(e.target.value)} />

        <div>
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-1">
            <span>Protein (Muscle Sparing)</span>
            <span className="font-semibold text-[var(--text)] tabular-nums">
              {plan.proteinG}g ({proteinRatio} g/kg LBM)
            </span>
          </div>
          <input
            type="range"
            min="1.6"
            max="2.6"
            step="0.1"
            value={proteinRatio}
            onChange={(e) => setProteinRatio(e.target.value)}
            className="w-full accent-[#7ccf1e]"
          />
        </div>

        {plan.weeksToGoal != null && plan.projectedGoalDate && (
          <div className="rounded-2xl bg-[var(--surface-muted)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)] flex items-center justify-between">
            <span>Est. {plan.fatToLoseKg} kg to goal</span>
            <span className="font-semibold text-[var(--text)]">
              ~{plan.weeksToGoal} wks ({plan.projectedGoalDate})
            </span>
          </div>
        )}

        {plan.safetyWarning && (
          <div className="flex items-start gap-2 rounded-2xl bg-amber-500/15 p-3 text-xs text-amber-500">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{plan.safetyWarning}</span>
          </div>
        )}

        <button
          type="button"
          disabled={savingPlan}
          onClick={handleApplyPlan}
          className="w-full rounded-2xl bg-[#9ee836] hover:bg-[#8ed828] text-[#141a12] font-semibold py-3 text-sm flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <Check className="h-4 w-4" />
          {savingPlan
            ? "Saving..."
            : planSavedToast
              ? "Targets Updated"
              : "Apply Targets"}
        </button>
      </div>
    </div>
  );
}

function InputBox({
  label,
  value,
  onChange,
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
        {label}
      </label>
      <input
        type="number"
        step="0.1"
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1 w-full rounded-xl bg-[var(--surface-muted)] px-2.5 py-2 text-xs text-[var(--text)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
      />
    </div>
  );
}
