import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  build: { target: "es2023" },
  plugins: [
    {
      name: "precache-round-journal",
      apply: "build",
      writeBundle({ dir }) {
        if (!dir) throw new Error("Missing output directory");
        const assets = readdirSync(join(dir, "assets")).map((name) => "/assets/" + name);
        const files = [
          "/index.html",
          "/manifest.webmanifest",
          "/icon.svg",
          "/apple-touch-icon.png",
          "/links.webp",
          ...assets,
        ];
        const hash = createHash("sha256");
        for (const file of [...files, "/sw.js"]) hash.update(readFileSync(join(dir, file)));
        const path = join(dir, "sw.js");
        const worker = readFileSync(path, "utf8")
          .replace("__VERSION__", hash.digest("hex").slice(0, 12))
          .replace('"__FILES__"', JSON.stringify(files));
        writeFileSync(path, worker);
      },
    },
  ],
});
