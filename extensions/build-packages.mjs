#!/usr/bin/env node
/**
 * Builds store-specific MV3 packages for YapCam Floating Voice Teleprompter:
 *   - .attachments/extension/yapcam-teleprompter-1.0.0-firefox.zip
 *   - .attachments/extension/yapcam-teleprompter-1.0.0-chrome.zip
 *   - .attachments/extension/yapcam-teleprompter-1.0.0-edge.zip
 *   - .attachments/extension/yapcam-teleprompter-1.0.0-opera.zip
 *
 * Also generates PNG icons (16, 32, 48, 64, 128, 300) from apps/app/public/brand/icon.svg.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const root = path.resolve(import.meta.dirname, "..");
const requireFromApp = createRequire(path.join(root, "apps/app/package.json"));
const sharp = requireFromApp("sharp");

const srcDir = path.join(root, "extensions/yapcam-teleprompter");
const outDir = path.join(root, ".attachments/extension");
const stageRoot = path.join(outDir, "stage");
const version = "1.0.0";

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(path.join(srcDir, "icons"), { recursive: true });

// 1. Render crisp PNG icons from brand/icon.svg (opaque white rounded square + YapCam blue mark)
const svgRaw = fs.readFileSync(path.join(root, "apps/app/public/brand/icon.svg"), "utf8");
const storeIconSvg = svgRaw.replace(
  '<rect width="64" height="64" rx="18" fill="#438CFF" fill-opacity="0.1"/>',
  '<rect width="64" height="64" rx="16" fill="#FFFFFF"/><rect width="64" height="64" rx="16" fill="#438CFF" fill-opacity="0.12"/>',
);

const sizes = [16, 32, 48, 64, 128, 300];
for (const size of sizes) {
  const buf = await sharp(Buffer.from(storeIconSvg))
    .resize(size, size)
    .png()
    .toBuffer();
  fs.writeFileSync(path.join(srcDir, "icons", `icon-${size}.png`), buf);
  fs.writeFileSync(path.join(outDir, `icon-${size}.png`), buf);
}

// 2. Build per-store manifests & zip archives
const baseManifest = {
  manifest_version: 3,
  name: "YapCam: Floating Voice Teleprompter",
  short_name: "YapCam",
  version,
  description:
    "Float a clean teleprompter overlay under your webcam on any browser tab, with voice-following scroll and speed controls.",
  homepage_url: "https://yapcam.cc/extension",
  icons: {
    "16": "icons/icon-16.png",
    "32": "icons/icon-32.png",
    "48": "icons/icon-48.png",
    "64": "icons/icon-64.png",
    "128": "icons/icon-128.png",
  },
  action: {
    default_title: "YapCam Floating Teleprompter",
    default_popup: "popup.html",
    default_icon: {
      "16": "icons/icon-16.png",
      "32": "icons/icon-32.png",
      "48": "icons/icon-48.png",
    },
  },
  permissions: ["activeTab", "scripting", "storage", "contextMenus"],
  commands: {
    "toggle-prompter": {
      suggested_key: { default: "Alt+Shift+Y" },
      description: "Toggle the floating teleprompter overlay",
    },
  },
};

const stores = ["firefox", "chrome", "edge", "opera"];
const filesToCopy = ["background.js", "overlay.js", "popup.html", "popup.css", "popup.js"];

for (const store of stores) {
  const dir = path.join(stageRoot, store);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, "icons"), { recursive: true });

  const manifest = structuredClone(baseManifest);
  if (store === "firefox") {
    manifest.background = { scripts: ["background.js"] };
    manifest.browser_specific_settings = {
      gecko: {
        id: "teleprompter@yapcam.cc",
        strict_min_version: "142.0",
        data_collection_permissions: {
          required: ["none"],
        },
      },
    };
  } else {
    manifest.background = { service_worker: "background.js" };
  }

  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");

  for (const file of filesToCopy) {
    let text = fs.readFileSync(path.join(srcDir, file), "utf8");
    text = text.replaceAll("__STORE__", store);
    fs.writeFileSync(path.join(dir, file), text);
  }
  for (const size of [16, 32, 48, 64, 128]) {
    fs.copyFileSync(
      path.join(srcDir, "icons", `icon-${size}.png`),
      path.join(dir, "icons", `icon-${size}.png`),
    );
  }

  const zipPath = path.join(outDir, `yapcam-teleprompter-${version}-${store}.zip`);
  fs.rmSync(zipPath, { force: true });
  execFileSync("zip", ["-rq", zipPath, "."], { cwd: dir });
  const stat = fs.statSync(zipPath);
  console.log(`Built ${path.basename(zipPath)} (${stat.size} bytes)`);
}

fs.rmSync(stageRoot, { recursive: true, force: true });
console.log("Done.");
