import { NextResponse, type NextRequest } from "next/server";
import { COMMON_FOODS } from "@/lib/common-foods";
import type { FoodSearchResult } from "@/types/tracker";

interface OffProduct {
  code?: string;
  product_name?: string;
  brands?: string;
  serving_size?: string;
  nutriments?: Record<string, number | undefined>;
}

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";

  if (!query) {
    return NextResponse.json({ results: COMMON_FOODS.slice(0, 10) });
  }

  const lower = query.toLowerCase();
  const localMatches = COMMON_FOODS.filter(
    (item) =>
      item.name.toLowerCase().includes(lower) ||
      item.serving_desc.toLowerCase().includes(lower)
  );

  let offMatches: FoodSearchResult[] = [];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = new URL("https://world.openfoodfacts.org/cgi/search.pl");
    url.searchParams.set("search_terms", query);
    url.searchParams.set("search_simple", "1");
    url.searchParams.set("action", "process");
    url.searchParams.set("json", "1");
    url.searchParams.set("page_size", "10");
    url.searchParams.set(
      "fields",
      "code,product_name,brands,serving_size,nutriments"
    );

    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { "User-Agent": "LeanTrack-PWA/1.0" },
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as { products?: OffProduct[] };
      offMatches = (data.products ?? [])
        .filter(
          (p) =>
            p.product_name &&
            (p.nutriments?.["energy-kcal_serving"] != null ||
              p.nutriments?.["energy-kcal_100g"] != null)
        )
        .slice(0, 8)
        .map((p, idx) => {
          const n = p.nutriments ?? {};
          const useServing = n["energy-kcal_serving"] != null;
          const calories = Math.round(
            Number(
              useServing ? n["energy-kcal_serving"] : n["energy-kcal_100g"] ?? 0
            )
          );
          const protein = round1(
            Number(useServing ? n.proteins_serving ?? 0 : n.proteins_100g ?? 0)
          );
          const carbs = round1(
            Number(
              useServing
                ? n.carbohydrates_serving ?? 0
                : n.carbohydrates_100g ?? 0
            )
          );
          const fat = round1(
            Number(useServing ? n.fat_serving ?? 0 : n.fat_100g ?? 0)
          );
          const fiber = round1(
            Number(useServing ? n.fiber_serving ?? 0 : n.fiber_100g ?? 0)
          );

          return {
            id: `off-${p.code ?? idx}`,
            name: p.product_name!.trim(),
            brand: p.brands?.split(",")[0]?.trim() || undefined,
            serving_desc: useServing
              ? p.serving_size?.trim() || "1 serving"
              : "100g",
            calories,
            protein_g: protein,
            carbs_g: carbs,
            fat_g: fat,
            fiber_g: fiber,
            source: "openfoodfacts" as const,
          };
        });
    }
  } catch {
    // Gracefully fall back to built-in common foods
  }

  return NextResponse.json({
    results: [...localMatches, ...offMatches],
  });
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
