import { resolveLlmConfig } from "../src/llm/index.js";

export default function handler(req, res) {
  const cfg = resolveLlmConfig();
  return res.status(200).json({
    ok: true,
    llm_configured: Boolean(cfg.provider),
    provider: cfg.provider,
    model: cfg.model,
  });
}
