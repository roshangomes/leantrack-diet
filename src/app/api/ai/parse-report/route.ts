import { NextResponse, type NextRequest } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { resolveVisionModel } from "@/lib/ai-model";
import { createClient, getServerSupabaseEnv } from "@/lib/supabase/server";

const BodyReportExtractSchema = z.object({
  source_type: z.enum(["inbody", "dexa", "smart_scale", "manual"]),
  measured_at: z
    .string()
    .nullable()
    .describe("Date of scan in YYYY-MM-DD format if visible, else null"),
  weight_kg: z.number().describe("Total body weight in kg"),
  body_fat_pct: z.number().nullable().describe("Body fat percentage (0-70)"),
  fat_mass_kg: z.number().nullable().describe("Total body fat mass in kg"),
  lean_body_mass_kg: z
    .number()
    .nullable()
    .describe("Fat-free mass / lean body mass in kg"),
  skeletal_muscle_mass_kg: z
    .number()
    .nullable()
    .describe("Skeletal muscle mass (SMM) in kg"),
  total_body_water_kg: z
    .number()
    .nullable()
    .describe("Total body water (TBW) in kg or L"),
  visceral_fat_level: z
    .number()
    .nullable()
    .describe("Visceral fat level / area / index"),
  bmr_kcal: z.number().nullable().describe("Basal Metabolic Rate in kcal"),
  bmi: z.number().nullable().describe("Body Mass Index"),
  notes: z
    .string()
    .nullable()
    .describe("Key observations from the report (e.g. segmental balance, target recommendation)"),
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
      reportText?: string;
      fileDataUrl?: string;
    };

    const reportText = body.reportText?.trim() ?? "";
    const fileDataUrl = body.fileDataUrl?.trim() ?? "";

    if (!reportText && !fileDataUrl) {
      return NextResponse.json(
        { error: "Paste report text or attach a report image/PDF." },
        { status: 400 }
      );
    }

    const content: Array<
      | { type: "text"; text: string }
      | { type: "file"; data: string; mediaType: string }
    > = [
      {
        type: "text",
        text: `Extract body composition metrics from this report (InBody, DEXA, Tanita, smart scale, or health lab printout).
Convert any lbs values to kg (1 lb = 0.453592 kg) if the report is in pounds.
Return null for fields not present in the report.${reportText ? `\n\nReport text:\n${reportText}` : ""}`,
      },
    ];

    if (fileDataUrl) {
      const match = fileDataUrl.match(/^data:([^;]+);base64,(.+)$/);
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
      output: Output.object({ schema: BodyReportExtractSchema }),
      messages: [{ role: "user", content }],
    });

    return NextResponse.json({ report: output });
  } catch (err) {
    console.error("AI parse-report error:", err);
    const message =
      err instanceof Error && err.message
        ? err.message
        : "Could not parse the report automatically. Please enter the numbers manually.";
    const status =
      typeof (err as { statusCode?: number })?.statusCode === "number"
        ? (err as { statusCode: number }).statusCode
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
