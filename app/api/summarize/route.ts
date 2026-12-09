import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/summarize
 *
 * Server-side proxy for the Z.ai GLM API. The API key lives only in
 * environment variables on the server (never shipped to the browser).
 *
 * Env vars:
 *   ZAI_API_KEY  (required - GLM_API_KEY also accepted)
 *                Get a FREE key at https://z.ai/manage-apikey/apikey-list
 *   ZAI_MODEL    (optional, default: glm-4.5-flash - Z.ai's FREE tier model.
 *                 Paid upgrades: glm-4.6, glm-4.7, glm-5.x, ...)
 *   ZAI_BASE_URL (optional, default: https://api.z.ai/api/paas/v4)
 */

export const runtime = "nodejs";
export const maxDuration = 60;

const BASE_URL = process.env.ZAI_BASE_URL ?? "https://api.z.ai/api/paas/v4";
// glm-4.5-flash is Z.ai's free tier model - the default setup costs nothing.
const MODEL = process.env.ZAI_MODEL ?? "glm-4.5-flash";
const MAX_CHARS = 24_000;

interface SummarizeBody {
  text?: unknown;
  docName?: unknown;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.ZAI_API_KEY ?? process.env.GLM_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "AI is not configured on this deployment. Add ZAI_API_KEY to .env.local (local) or Vercel Environment Variables (production). Get a FREE key at https://z.ai/manage-apikey/apikey-list - the default model glm-4.5-flash is free.",
      },
      { status: 503 },
    );
  }

  let body: SummarizeBody;
  try {
    body = (await req.json()) as SummarizeBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (text.length < 40) {
    return NextResponse.json(
      { error: "Provide at least 40 characters of text to summarize." },
      { status: 400 },
    );
  }
  const docName =
    typeof body.docName === "string" && body.docName.trim()
      ? body.docName.trim().slice(0, 120)
      : "Pasted text";

  const payload =
    text.length > MAX_CHARS
      ? `${text.slice(0, MAX_CHARS)}\n\n[Document truncated - showing the first ${MAX_CHARS} characters]`
      : text;

  const prompt = [
    "You are a precise reading assistant. Summarize the document content below.",
    `Document: ${docName}`,
    "",
    'Respond with valid JSON only, exactly matching: {"summary": string, "keyPoints": string[]}',
    "The summary should be 3-5 sentences. keyPoints should contain 3-6 short strings.",
    "",
    "DOCUMENT CONTENT:",
    payload,
  ].join("\n");

  try {
    const res = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
      }),
      signal: AbortSignal.timeout(50_000),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return NextResponse.json(
        {
          error: `AI provider error (HTTP ${res.status}).`,
          detail: detail.slice(0, 300),
        },
        { status: 502 },
      );
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data.choices?.[0]?.message?.content ?? "";
    const parsed = extractJson(content);
    if (!parsed) {
      return NextResponse.json(
        { error: "AI returned an unexpected format.", raw: content.slice(0, 500) },
        { status: 502 },
      );
    }

    return NextResponse.json({
      summary: parsed.summary,
      keyPoints: parsed.keyPoints,
      model: MODEL,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI request failed." },
      { status: 502 },
    );
  }
}

function extractJson(content: string): { summary: string; keyPoints: string[] } | null {
  const match = content.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]) as {
      summary?: unknown;
      keyPoints?: unknown;
    };
    if (typeof parsed.summary !== "string" || !Array.isArray(parsed.keyPoints)) {
      return null;
    }
    return {
      summary: parsed.summary,
      keyPoints: parsed.keyPoints.map((point) => String(point)).slice(0, 8),
    };
  } catch {
    return null;
  }
}
