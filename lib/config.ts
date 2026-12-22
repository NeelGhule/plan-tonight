// Server-side configuration. Never import this from a client component.

export const config = {
  /** Mock mode: full demo works offline with no Swiggy login and no LLM key. Default on. */
  useMock: (process.env.USE_MOCK ?? "true").toLowerCase() !== "false",
  /** Force rule-based ingredients/recipes even if an LLM key is set. */
  useMockAi: (process.env.USE_MOCK_AI ?? "false").toLowerCase() === "true",
  llmProvider: (process.env.LLM_PROVIDER ?? "anthropic").toLowerCase() as "anthropic" | "openai",
  anthropicKey: process.env.ANTHROPIC_API_KEY ?? "",
  anthropicModel: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5-5",
  openaiKey: process.env.OPENAI_API_KEY ?? "",
  openaiModel: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
  // Any OpenAI-compatible API: OpenAI (default), Google Gemini, Groq, OpenRouter.
  openaiBaseUrl: (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, ""),
  appUrl: process.env.APP_URL ?? "http://localhost:3000",
  swiggyRedirectUri: process.env.SWIGGY_REDIRECT_URI ?? "",
  swiggyBase: process.env.SWIGGY_MCP_BASE ?? "https://mcp.swiggy.com",
};

export function llmAvailable(): boolean {
  return config.llmProvider === "openai" ? !!config.openaiKey : !!config.anthropicKey;
}
