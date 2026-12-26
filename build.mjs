#!/usr/bin/env node
/** Bundles src/main.ts into the main.js Obsidian loads. */
import { build } from "esbuild";

await build({
  entryPoints: ["src/main.ts"],
  bundle: true,
  format: "cjs",
  platform: "browser",
  target: "es2020",
  charset: "utf8",
  external: ["obsidian", "electron", "@codemirror/*", "@lezer/*"],
  legalComments: "none",
  outfile: "main.js",
});
