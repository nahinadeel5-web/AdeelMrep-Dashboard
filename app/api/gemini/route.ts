import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

type PlannerInput = {
  brief?: string;
  columns?: string[];
  numericColumns?: string[];
  categoricalColumns?: string[];
  rowCount?: number;
};

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "AI is not configured yet. Add GEMINI_API_KEY in Vercel." }, { status: 503 });
  }

  let input: PlannerInput;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const brief = typeof input.brief === "string" ? input.brief.slice(0, 1800) : "";
  const columns = Array.isArray(input.columns) ? input.columns.filter((x): x is string => typeof x === "string").slice(0, 100) : [];
  const numericColumns = Array.isArray(input.numericColumns) ? input.numericColumns.filter((x): x is string => typeof x === "string" && columns.includes(x)).slice(0, 60) : [];
  const categoricalColumns = Array.isArray(input.categoricalColumns) ? input.categoricalColumns.filter((x): x is string => typeof x === "string" && columns.includes(x)).slice(0, 60) : [];

  if (!brief || !columns.length) {
    return NextResponse.json({ error: "Upload a workbook and describe the dashboard first." }, { status: 400 });
  }

  const prompt = `You are a business intelligence dashboard planner. Based only on the supplied field names and types, design a useful dashboard. Do not invent data, values, findings, or metrics. Return JSON only with this exact shape:
{"title":"short dashboard title","dimensions":["exact field names"],"measures":["exact numeric field names"],"sections":[{"title":"section title","dimension":"exact categorical field name","measure":"exact numeric field name or empty string","chart":"bar|horizontal_bar|line|area|pie|table","reason":"short explanation"}],"insights":["short analysis ideas, not claims about results"]}
Rules: use only supplied exact field names; choose at most 8 dimensions, 6 measures, and 8 sections; use line/area only if a date-like field exists; use pie only for low-cardinality categorical fields; prefer comparisons and rankings when appropriate. Do not assume a field exists unless listed. User brief: ${brief}
Rows: ${Number.isFinite(input.rowCount) ? Math.max(0, Math.min(10000000, Number(input.rowCount))) : 0}
All fields: ${columns.join(" | ")}
Numeric fields: ${numericColumns.join(" | ")}
Categorical fields: ${categoricalColumns.join(" | ")}`;

  try {
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 1400, responseMimeType: "application/json" }
      }),
      signal: AbortSignal.timeout(25000)
    });

    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      const status = response.status;
      const message = status === 429 ? "Gemini's current free-tier limit has been reached. Try again later." :
        status >= 500 ? "Gemini is temporarily unavailable. Your local dashboard still works." :
        status === 400 || status === 404 ? "The selected Gemini model is unavailable for this API key. Check AI Studio model access." :
        "Gemini could not complete the dashboard plan. Check the API key and project settings.";
      console.error("Gemini planner error", status, detail?.error?.status || "");
      return NextResponse.json({ error: message }, { status: status === 429 ? 429 : 502 });
    }

    const payload = await response.json();
    const raw = payload?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text || "").join("") || "";
    const plan = JSON.parse(raw);
    const allowed = new Set(columns);
    const validDimensions = Array.isArray(plan.dimensions) ? plan.dimensions.filter((x: unknown) => typeof x === "string" && allowed.has(x) && categoricalColumns.includes(x)).slice(0, 8) : [];
    const validMeasures = Array.isArray(plan.measures) ? plan.measures.filter((x: unknown) => typeof x === "string" && numericColumns.includes(x)).slice(0, 6) : [];
    const sections = Array.isArray(plan.sections) ? plan.sections.slice(0, 8).map((section: Record<string, unknown>) => ({
      title: typeof section.title === "string" ? section.title.slice(0, 90) : "Analysis",
      dimension: typeof section.dimension === "string" && categoricalColumns.includes(section.dimension) ? section.dimension : "",
      measure: typeof section.measure === "string" && numericColumns.includes(section.measure) ? section.measure : "",
      chart: ["bar", "horizontal_bar", "line", "area", "pie", "table"].includes(String(section.chart)) ? section.chart : "bar",
      reason: typeof section.reason === "string" ? section.reason.slice(0, 180) : ""
    })) : [];
    const insights = Array.isArray(plan.insights) ? plan.insights.filter((x: unknown) => typeof x === "string").slice(0, 6).map((x: string) => x.slice(0, 180)) : [];

    return NextResponse.json({
      title: typeof plan.title === "string" ? plan.title.slice(0, 100) : "AI dashboard plan",
      dimensions: validDimensions,
      measures: validMeasures,
      sections,
      insights
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Gemini planner request failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "Could not reach Gemini. Your existing dashboard remains available; please try again." }, { status: 502 });
  }
}
