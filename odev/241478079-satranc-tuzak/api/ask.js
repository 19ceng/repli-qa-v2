import { routeQuery } from "../src/router/index.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const result = await routeQuery(String(body?.query ?? ""));
    return res.status(200).json(result);
  } catch (err) {
    return res.status(400).json({ error: err?.message || "Bad Request" });
  }
}
