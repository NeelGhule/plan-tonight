import { NextResponse } from "next/server";
import { z } from "zod";
import { fail } from "@/lib/api";
import { DEMO_DETECTION, detectIngredients } from "@/lib/ai/detectIngredients";
import { parseTypedIngredients } from "@/lib/ai/normalize";
import { config } from "@/lib/config";

const Body = z.object({
  image: z.object({ mediaType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]), base64: z.string().max(8_000_000) }).optional(),
  text: z.string().max(500).optional(),
  demo: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const body = Body.parse(await req.json());
    const typed = body.text?.trim() ? parseTypedIngredients(body.text) : [];
    if (body.demo) {
      // "Try the demo" photo: fixed detection so the recording is repeatable.
      return NextResponse.json({ items: DEMO_DETECTION, source: "mock" });
    }
    if (!body.image) {
      return NextResponse.json({ items: typed, source: "typed" });
    }
    const res = await detectIngredients(body.image, config.useMockAi);
    if (!res.ok) return NextResponse.json({ items: typed, error: res.error, source: "typed" });
    // Merge photo + typed (typed wins on duplicates since the student said so).
    const names = new Set(typed.map((t) => t.name.toLowerCase()));
    return NextResponse.json({ items: [...typed, ...res.items.filter((i) => !names.has(i.name.toLowerCase()))], source: res.source });
  } catch (e) {
    return fail(e, "We couldn't read that photo. Type what you have instead.");
  }
}
