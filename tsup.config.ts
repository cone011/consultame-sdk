import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],

  format: ["cjs", "esm"],

  dts: false,

  target: "node22",
  platform: "node",

  outDir: "dist",
  sourcemap: true,
  clean: true,

  minify: false,
  splitting: false,
  treeshake: true,
  skipNodeModulesBundle: true,
});
