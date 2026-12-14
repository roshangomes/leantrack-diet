"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  Camera,
  Check,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { getSavedGeminiKey, setSavedGeminiKey } from "@/lib/ai-model";
import { COMMON_FOODS } from "@/lib/common-foods";
import { fileToCompressedDataUrl } from "@/lib/image-compress";
import type {
  FavoriteMeal,
  FoodSearchResult,
  MealSlot,
  MealSource,
} from "@/types/tracker";

type LoggerTab = "ai" | "search" | "favorites" | "manual";

export interface NewMealPayload {
  meal_slot: MealSlot;
  name: string;
  serving_desc: string | null;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  source: MealSource;
  saveAsFavorite?: boolean;
}

interface MealLoggerModalProps {
  open: boolean;
  initialSlot: MealSlot;
  favorites: FavoriteMeal[];
  onClose: () => void;
  onSaveMeal: (payload: NewMealPayload) => Promise<void>;
  onLogFavorite: (fav: FavoriteMeal, slot: MealSlot) => Promise<void>;
  onDeleteFavorite: (id: string) => Promise<void>;
}

const SLOTS: Array<{ id: MealSlot; label: string }> = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snack", label: "Snack" },
];

export function MealLoggerModal({
  open,
  initialSlot,
  favorites,
  onClose,
  onSaveMeal,
  onLogFavorite,
  onDeleteFavorite,
}: MealLoggerModalProps) {
  const [tab, setTab] = useState<LoggerTab>("ai");
  const [slot, setSlot] = useState<MealSlot>(initialSlot);
  const [saving, setSaving] = useState(false);
  const [saveAsFavorite, setSaveAsFavorite] = useState(false);

  const [aiPrompt, setAiPrompt] = useState("");
  const [aiImageUrl, setAiImageUrl] = useState<string>("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiNotes, setAiNotes] = useState<string | null>(null);
  const [inlineGeminiKey, setInlineGeminiKey] = useState(() =>
    getSavedGeminiKey()
  );
  const [showKeyBox, setShowKeyBox] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FoodSearchResult[]>(
    COMMON_FOODS.slice(0, 10)
  );
  const [searching, setSearching] = useState(false);
  const [multiplier, setMultiplier] = useState(1);

  const [name, setName] = useState("");
  const [servingDesc, setServingDesc] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [fiber, setFiber] = useState("");
  const [source, setSource] = useState<MealSource>("manual");

  useEffect(() => {
    if (!open || tab !== "search") return;
    const handle = setTimeout(async () => {
      const q = searchQuery.trim();
      if (!q) {
        setSearchResults(COMMON_FOODS.slice(0, 10));
        return;
      }
      setSearching(true);
      try {
        const res = await fetch(
          `/api/foods/search?q=${encodeURIComponent(q)}`
        );
        if (res.ok) {
          const data = (await res.json()) as { results: FoodSearchResult[] };
          setSearchResults(data.results);
        }
      } catch {
        // ignore network errors
      } finally {
        setSearching(false);
      }
    }, 280);
    return () => clearTimeout(handle);
  }, [searchQuery, open, tab]);

  if (!open) return null;

  async function handleImagePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await fileToCompressedDataUrl(file);
    setAiImageUrl(compressed);
  }

  async function handleAiEstimate() {
    if (!aiPrompt.trim() && !aiImageUrl) {
      setAiError("Describe your meal or upload a photo first.");
      return;
    }
    setAiLoading(true);
    setAiError(null);
    setAiNotes(null);
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      const key = inlineGeminiKey.trim() || getSavedGeminiKey();
      if (key) {
        headers["x-gemini-api-key"] = key;
      }

      const res = await fetch("/api/ai/parse-meal", {
        method: "POST",
        headers,
        body: JSON.stringify({
          description: aiPrompt.trim(),
          imageDataUrl: aiImageUrl || undefined,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        estimate?: {
          meal_name: string;
          serving_desc: string;
          calories: number;
          protein_g: number;
          carbs_g: number;
          fat_g: number;
          fiber_g: number;
          confidence: string;
          notes: string;
        };
      };
      if (!res.ok || !data.estimate) {
        setAiError(data.error ?? "Failed to estimate meal.");
        if (res.status === 403 || res.status === 401 || res.status === 503) {
          setShowKeyBox(true);
        }
        return;
      }
      const est = data.estimate;
      setName(est.meal_name);
      setServingDesc(est.serving_desc);
      setCalories(String(Math.round(est.calories)));
      setProtein(String(est.protein_g));
      setCarbs(String(est.carbs_g));
      setFat(String(est.fat_g));
      setFiber(String(est.fiber_g));
      setSource(aiImageUrl ? "ai_photo" : "ai_text");
      setAiNotes(`${est.notes} (${est.confidence} confidence)`);
      setTab("manual");
    } catch {
      setAiError("Network error while estimating meal.");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSelectFood(item: FoodSearchResult) {
    setSaving(true);
    try {
      await onSaveMeal({
        meal_slot: slot,
        name: item.brand ? `${item.name} (${item.brand})` : item.name,
        serving_desc:
          multiplier === 1
            ? item.serving_desc
            : `${multiplier}× ${item.serving_desc}`,
        calories: Math.round(item.calories * multiplier),
        protein_g: round1(item.protein_g * multiplier),
        carbs_g: round1(item.carbs_g * multiplier),
        fat_g: round1(item.fat_g * multiplier),
        fiber_g: round1(item.fiber_g * multiplier),
        source: "food_search",
        saveAsFavorite,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !calories) return;
    setSaving(true);
    try {
      await onSaveMeal({
        meal_slot: slot,
        name: name.trim(),
        serving_desc: servingDesc.trim() || null,
        calories: Math.max(0, Math.round(Number(calories) || 0)),
        protein_g: Math.max(0, round1(Number(protein) || 0)),
        carbs_g: Math.max(0, round1(Number(carbs) || 0)),
        fat_g: Math.max(0, round1(Number(fat) || 0)),
        fiber_g: Math.max(0, round1(Number(fiber) || 0)),
        source,
        saveAsFavorite,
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
          <h2 className="text-base font-semibold">Log Meal</h2>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full bg-[var(--surface-muted)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Meal slot pills */}
        <div className="px-5 pt-3 pb-1 flex gap-1.5 overflow-x-auto">
          {SLOTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSlot(s.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                slot === s.id
                  ? "bg-[#d7f58c] text-[#141a12] font-semibold"
                  : "bg-[var(--surface-muted)] text-[var(--text-muted)]"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Mode tabs */}
        <div className="px-5 py-2 grid grid-cols-4 gap-1.5">
          {[
            { id: "ai", label: "AI Photo", icon: Sparkles },
            { id: "search", label: "Search", icon: Search },
            { id: "favorites", label: "Saved", icon: Star },
            { id: "manual", label: "Manual", icon: Plus },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as LoggerTab)}
                className={`flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
                  tab === item.id
                    ? "bg-[var(--text)] text-[var(--bg)]"
                    : "bg-[var(--surface-muted)] text-[var(--text-muted)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-4">
          {tab === "ai" && (
            <div className="space-y-3">
              <textarea
                rows={3}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Describe what you ate (or just snap a photo below)..."
                className="w-full rounded-2xl bg-[var(--surface-muted)] p-3.5 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
              />

              <div className="flex items-center gap-3">
                <label className="flex-1 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--text-subtle)] bg-[var(--surface-muted)] py-3 px-3 text-xs font-medium text-[var(--text-secondary)] hover:border-[#7ccf1e] cursor-pointer">
                  <Camera className="h-4 w-4 text-[#5ea310]" />
                  {aiImageUrl ? "Change Meal Photo" : "Take / Upload Photo"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImagePick}
                    className="hidden"
                  />
                </label>
                {aiImageUrl && (
                  <button
                    type="button"
                    onClick={() => setAiImageUrl("")}
                    className="text-xs text-rose-500 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>

              {aiImageUrl && (
                <Image
                  src={aiImageUrl}
                  alt="Meal preview"
                  width={480}
                  height={160}
                  unoptimized
                  className="w-full h-36 object-cover rounded-2xl"
                />
              )}

              {aiError && (
                <div className="rounded-2xl bg-rose-500/10 p-3 text-xs text-rose-500 space-y-2">
                  <div>{aiError}</div>
                  {showKeyBox && (
                    <div className="pt-1.5 border-t border-rose-500/20 space-y-1.5">
                      <div className="text-[11px] font-medium text-[var(--text)]">
                        Paste your free Gemini API key (aistudio.google.com):
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="password"
                          value={inlineGeminiKey}
                          onChange={(e) => setInlineGeminiKey(e.target.value)}
                          placeholder="AIzaSy..."
                          className="flex-1 min-w-0 rounded-xl bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text)]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setSavedGeminiKey(inlineGeminiKey);
                            setShowKeyBox(false);
                            setAiError(null);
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

              <button
                type="button"
                disabled={aiLoading}
                onClick={handleAiEstimate}
                className="w-full rounded-2xl bg-[#9ee836] hover:bg-[#8ed828] disabled:opacity-60 text-[#141a12] font-semibold py-3 text-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Estimating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Estimate Calories &amp; Macros
                  </>
                )}
              </button>
            </div>
          )}

          {tab === "search" && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="h-4 w-4 text-[var(--text-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search chicken, oats, dal, whey..."
                  className="w-full rounded-2xl bg-[var(--surface-muted)] pl-10 pr-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
                />
              </div>

              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Serving:</span>
                <div className="flex gap-1">
                  {[0.5, 1, 1.5, 2].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMultiplier(m)}
                      className={`px-2.5 py-1 rounded-full tabular-nums cursor-pointer ${
                        multiplier === m
                          ? "bg-[#d7f58c] text-[#141a12] font-semibold"
                          : "bg-[var(--surface-muted)] text-[var(--text-muted)]"
                      }`}
                    >
                      {m}×
                    </button>
                  ))}
                </div>
              </div>

              {searching ? (
                <div className="flex items-center justify-center py-8 text-[var(--text-muted)] text-xs gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Searching...
                </div>
              ) : (
                <div className="space-y-2">
                  {searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={saving}
                      onClick={() => handleSelectFood(item)}
                      className="w-full text-left rounded-2xl bg-[var(--surface-muted)] hover:bg-[var(--surface-tint)] p-3 transition flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text)] truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] truncate">
                          {item.serving_desc} · P{" "}
                          {round1(item.protein_g * multiplier)}g
                        </p>
                      </div>
                      <span className="text-sm font-bold text-[var(--text)] tabular-nums shrink-0">
                        {Math.round(item.calories * multiplier)} kcal
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "favorites" && (
            <div className="space-y-2">
              {favorites.length === 0 ? (
                <div className="rounded-2xl bg-[var(--surface-muted)] p-6 text-center text-xs text-[var(--text-muted)]">
                  No saved meals yet. Star any meal in your log for 1-tap reuse.
                </div>
              ) : (
                favorites.map((fav) => (
                  <div
                    key={fav.id}
                    className="rounded-2xl bg-[var(--surface-muted)] p-3 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={async () => {
                        await onLogFavorite(fav, slot);
                        onClose();
                      }}
                      className="flex-1 text-left min-w-0 cursor-pointer"
                    >
                      <p className="text-sm font-medium text-[var(--text)] truncate">
                        {fav.name}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] tabular-nums">
                        {fav.calories} kcal · {fav.protein_g}g P
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteFavorite(fav.id)}
                      className="text-xs text-[var(--text-subtle)] hover:text-rose-500 p-1.5 cursor-pointer"
                      aria-label="Delete favorite"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "manual" && (
            <form onSubmit={handleManualSubmit} className="space-y-3">
              {aiNotes && (
                <div className="rounded-2xl bg-[var(--surface-tint)] p-3 text-xs text-[#5ea310]">
                  {aiNotes}
                </div>
              )}

              <div>
                <label className="text-[11px] font-medium text-[var(--text-muted)]">
                  Meal Name *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Grilled Chicken Bowl"
                  className="mt-1 w-full rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-medium text-[var(--text-muted)]">
                    Calories (kcal) *
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={calories}
                    onChange={(e) => setCalories(e.target.value)}
                    placeholder="450"
                    className="mt-1 w-full rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-sm text-[var(--text)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-[var(--text-muted)]">
                    Serving
                  </label>
                  <input
                    value={servingDesc}
                    onChange={(e) => setServingDesc(e.target.value)}
                    placeholder="1 bowl"
                    className="mt-1 w-full rounded-xl bg-[var(--surface-muted)] px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <NumberField label="Protein" value={protein} onChange={setProtein} />
                <NumberField label="Carbs" value={carbs} onChange={setCarbs} />
                <NumberField label="Fat" value={fat} onChange={setFat} />
                <NumberField label="Fiber" value={fiber} onChange={setFiber} />
              </div>

              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveAsFavorite}
                  onChange={(e) => setSaveAsFavorite(e.target.checked)}
                  className="rounded accent-[#7ccf1e]"
                />
                Save to Favorites
              </label>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-2xl bg-[#9ee836] hover:bg-[#8ed828] disabled:opacity-60 text-[#141a12] font-semibold py-3 text-sm flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Check className="h-4 w-4" />
                {saving ? "Saving..." : "Add Meal"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label className="text-[10px] font-medium text-[var(--text-muted)]">
        {label} (g)
      </label>
      <input
        type="number"
        min={0}
        step="0.1"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="0"
        className="mt-1 w-full rounded-xl bg-[var(--surface-muted)] px-2.5 py-2 text-sm text-[var(--text)] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#8ed828]"
      />
    </div>
  );
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}
