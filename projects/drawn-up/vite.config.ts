import { readdirSync, readFileSync } from "node:fs";
import { defineConfig } from "vite";

const DIAGRAMS = "src/diagrams";

export default defineConfig({
  build: { target: "es2023" },
  plugins: [
    {
      // Ship each diagram's standalone HTML and Mermaid source next to the page.
      name: "standalone-diagrams",
      generateBundle() {
        for (const file of readdirSync(DIAGRAMS)) {
          this.emitFile({ type: "asset", fileName: `diagrams/${file}`, source: readFileSync(`${DIAGRAMS}/${file}`, "utf8") });
        }
      },
    },
  ],
});
