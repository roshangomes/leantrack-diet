import { NextResponse, type NextRequest } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { resolveVisionModel } from "@/lib/ai-model";
import { createClient, getServerSupabaseEnv } from "@/lib/supabase/server";

const MealEstimateSchema = z.object({
  meal_name: z
    .string()
    .describe("Short clean title summarizing the meal, e.g. 'Chicken Rice Bowl'"),
  serving_desc: z
    .string()
    .describe("Concise portion summary, e.g. '1 bowl (~420g)'"),
  calories: z.number().describe("Total estimated calories in kcal"),
  protein_g: z.number().describe("Total protein in grams"),
  carbs_g: z.number().describe("Total carbohydrates in grams"),
  fat_g: z.number().describe("Total fat in grams"),
  fiber_g: z.number().describe("Total dietary fiber in grams"),
  confidence: z.enum(["high", "medium", "low"]),
  notes: z
    .string()
    .describe("Brief breakdown of assumed portions or items"),
});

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
            "No AI key configured. Add your Gemini API key in the Sync tab (or configure AI Gateway on Vercel).",
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as {
      description?: string;
      imageDataUrl?: string;
    };

    const description = body.description?.trim() ?? "";
    const imageDataUrl = body.imageDataUrl?.trim() ?? "";

    if (!description && !imageDataUrl) {
      return NextResponse.json(
        { error: "Provide a meal description or photo." },
        { status: 400 }
      );
    }

    const content: Array<
      | { type: "text"; text: string }
      | { type: "file"; data: string; mediaType: string }
    > = [
      {
        type: "text",
        text: `You are a precision sports nutritionist estimating calories and macronutrients for fat loss.
Analyze the meal ${description ? `described as: "${description}"` : "shown in the photo"}.
Be realistic about cooking oils, sauces, and typical portion sizes. Round calories to whole numbers and macros to 1 decimal place.`,
      },
    ];

    if (imageDataUrl) {
      const match = imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        content.push({
          type: "file",
          mediaType: match[1],
          data: match[2],
        });
      }
    }

    const { output } = await generateText({
      model: resolved.model,
      output: Output.object({ schema: MealEstimateSchema }),
      messages: [{ role: "user", content }],
    });

    return NextResponse.json({ estimate: output });
  } catch (err) {
    console.error("AI parse-meal error:", err);
    const message =
      err instanceof Error && err.message
        ? err.message
        : "Could not estimate meal macros. Please try again or enter manually.";
    const status =
      typeof (err as { statusCode?: number })?.statusCode === "number"
        ? (err as { statusCode: number }).statusCode
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
