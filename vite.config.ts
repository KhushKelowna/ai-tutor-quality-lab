import preact from "@preact/preset-vite";
import { defineConfig, type Plugin } from "vite";
import { parse } from "yaml";

/** Turns data/*.yaml into plain modules at build time, so no YAML parser is sent to the browser. */
const yaml: Plugin = {
  name: "yaml",
  enforce: "pre",
  transform: (code, id) => (id.endsWith(".yaml") ? { code: `export default ${JSON.stringify(parse(code))}`, map: null } : undefined),
};

export default defineConfig({
  root: "site",
  base: "./",
  plugins: [yaml, preact()],
  build: { outDir: "../dist", emptyOutDir: true },
});
