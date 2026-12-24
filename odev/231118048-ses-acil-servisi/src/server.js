import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";

const env = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(env)) process.loadEnvFile(env);
const { POST } = await import("../api/ask.js");
const { GET } = await import("../api/catalog.js");

const DOSYA = {
  "/": ["index.html", "text/html"],
  "/app.js": ["app.js", "text/javascript"],
  "/style.css": ["style.css", "text/css"],
};

const sunucu = createServer(async (req, res) => {
  const yol = req.url.split("?")[0];
  try {
    if (yol === "/api/ask" && req.method === "POST") {
      const parcalar = [];
      for await (const p of req) parcalar.push(p);
      return await gonder(res, await POST(new Request("http://yerel/api/ask", { method: "POST", body: Buffer.concat(parcalar) })));
    }
    if (yol === "/api/catalog") return await gonder(res, GET());
    if (!DOSYA[yol]) return res.writeHead(404).end();
    const [ad, tur] = DOSYA[yol];
    res.writeHead(200, { "Content-Type": `${tur}; charset=utf-8` });
    res.end(await readFile(new URL(`../public/${ad}`, import.meta.url)));
  } catch (e) {
    console.error(e);
    res.writeHead(500).end();
  }
});

async function gonder(res, yanit) {
  res.writeHead(yanit.status, Object.fromEntries(yanit.headers));
  res.end(await yanit.text());
}

const port = Number(process.env.PORT) || 3000;
sunucu.listen(port, () => {
  const model = process.env.OPENROUTER_API_KEY || process.env.GEMINI_API_KEY;
  console.log(`http://localhost:${port}  (model katmanı ${model ? "açık" : "kapalı: .env içinde anahtar yok"})`);
});
