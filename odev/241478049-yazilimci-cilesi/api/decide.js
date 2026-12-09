import { decideClip } from "../src/decisionEngine.js";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  try {
    const query = req.method === "POST"
      ? (req.body?.query ?? "")
      : (req.query?.q ?? "");

    const decision = await decideClip(String(query));
    return res.status(200).json(decision);
  } catch (err) {
    return res.status(500).json({ error: "Karar motoru hatasi", detail: err.message });
  }
}