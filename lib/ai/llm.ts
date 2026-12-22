import { config } from "../config";

export interface LlmImage {
  mediaType: string; // e.g. image/jpeg
  base64: string;
}

/** Minimal provider-agnostic call. Returns the model's raw text. */
export async function callLLM(args: { system: string; prompt: string; image?: LlmImage; maxTokens?: number }): Promise<string> {
  const maxTokens = args.maxTokens ?? 1200;
  if (config.llmProvider === "openai") {
    const content: unknown[] = [{ type: "text", text: args.prompt }];
    if (args.image) {
      content.unshift({ type: "image_url", image_url: { url: `data:${args.image.mediaType};base64,${args.image.base64}` } });
    }
    const res = await fetch(`${config.openaiBaseUrl}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${config.openaiKey}` },
      body: JSON.stringify({
        model: config.openaiModel,
        max_tokens: maxTokens,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: args.system },
          { role: "user", content },
        ],
      }),
    });
    if (!res.ok) throw new Error(`LLM error ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const json = await res.json();
    return json.choices?.[0]?.message?.content ?? "";
  }

  const content: unknown[] = [{ type: "text", text: args.prompt }];
  if (args.image) {
    content.unshift({ type: "image", source: { type: "base64", media_type: args.image.mediaType, data: args.image.base64 } });
  }
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": config.anthropicKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: config.anthropicModel,
      max_tokens: maxTokens,
      system: args.system,
      messages: [{ role: "user", content }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic error ${res.status}`);
  const json = await res.json();
  return (json.content ?? []).filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("");
}

/** Pull the first JSON value out of a model reply (tolerates ```json fences). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = (fenced ? fenced[1] : text).trim();
  const start = body.search(/[[{]/);
  if (start < 0) throw new Error("no JSON in reply");
  const open = body[start];
  const close = open === "[" ? "]" : "}";
  const end = body.lastIndexOf(close);
  return JSON.parse(body.slice(start, end + 1));
}
