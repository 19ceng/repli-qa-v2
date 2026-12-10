import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

function localDecideApiPlugin(env: Record<string, string>): Plugin {
  return {
    name: "local-api-decide-middleware",
    configureServer(server) {
      if (env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY) {
        process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
      }

      server.middlewares.use("/api/decide", async (req, res, next) => {
        if (req.url && req.url !== "/" && req.url !== "") {
          next();
          return;
        }
        try {
          const mod = await server.ssrLoadModule("/api/decide.ts");
          await mod.default(req, res);
        } catch (err) {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(
            JSON.stringify({
              error: err instanceof Error ? err.message : "Internal Server Error",
            })
          );
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  return {
    plugins: [react(), localDecideApiPlugin(env)],
  };
});
