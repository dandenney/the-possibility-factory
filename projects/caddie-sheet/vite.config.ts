import { defineConfig } from "vite";
import { handleGolfKitRequest } from "./src/golfkit-proxy.ts";

export default defineConfig({
  plugins: [
    {
      name: "golfkit-dev-api",
      configureServer(server) {
        server.middlewares.use("/api/golfkit", async (req, res) => {
          if (req.method !== "POST") {
            res.statusCode = 405;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Method not allowed" }));
            return;
          }
          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
          }
          let payload: Record<string, unknown> = {};
          try {
            payload = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") as Record<string, unknown>;
          } catch {
            res.statusCode = 400;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Invalid JSON body" }));
            return;
          }
          const out = await handleGolfKitRequest(payload, process.env.GOLFKIT_API_KEY);
          res.statusCode = out.status;
          res.setHeader("Content-Type", "application/json");
          res.setHeader("Cache-Control", "private, no-store");
          res.end(JSON.stringify(out.body));
        });
      },
    },
  ],
});
