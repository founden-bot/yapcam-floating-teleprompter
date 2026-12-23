#!/usr/bin/env node
/**
 * Builds store-specific MV3 packages for YapCam Floating Voice Teleprompter:
 * .attachments/extension/yapcam-teleprompter-<version>-<firefox|chrome|edge|opera>.zip
 *
 * lib.js is made here from the website's own files (LIB below), so the extension listens, follows the voice, reads script
 * files and writes script links exactly as yapcam.cc does.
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
const version = "1.1.0";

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
      description: "Show or hide the floating teleprompter",
    },
    "play-pause": {
      suggested_key: { default: "Alt+Shift+P" },
      description: "Play or pause the scrolling",
    },
  },
};

const stores = ["firefox", "chrome", "edge", "opera"];
const ts = requireFromApp("typescript");
const LIB = ["script-timing", "voice-follow", "speech-listener", "script-file"];
const modules = LIB.map((name) => {
  const source = fs.readFileSync(path.join(root, "apps/app/src/lib", `${name}.ts`), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, removeComments: true },
  });
  return `"./${name}": (exports, require) => {\n${outputText}\n}`;
});
const lib = `/* YapCam: the teleprompter code of yapcam.cc (${LIB.join(", ")}), packed for the extension. */
globalThis.YapCamLib ??= (() => {
  const modules = {
${modules.join(",\n")}
  };
  const made = {};
  const require = (name) => {
    if (!made[name]) modules[name]((made[name] = {}), require);
    return made[name];
  };
  return Object.assign({}, ...Object.keys(modules).map(require));
})();
`;
if (/require\("(?!\.\/(?:script-timing|voice-follow|speech-listener|script-file)")/.test(lib)) throw new Error("lib.js needs a file that is not packed: add it to LIB.");

// Who turns the speech into words differs per browser, and the popup says it.
const SPEECH = {
  chrome: "Follow Voice listens through Chrome, which turns speech into words on Google's servers unless it has your language on this computer.",
  edge: "Follow Voice listens through Edge, which turns speech into words on Microsoft's servers unless it has your language on this computer.",
  firefox: "Firefox has no speech recognition, so Follow Voice works in Chrome and Edge; Play scrolls at a steady speed here.",
  opera: "Follow Voice listens through your browser's own speech service where it has one; Play always works.",
};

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
    text = text.replaceAll("__STORE__", store).replaceAll("__SPEECH__", SPEECH[store]);
    fs.writeFileSync(path.join(dir, file), text);
  }
  fs.writeFileSync(path.join(dir, "lib.js"), lib);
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

// With --keep-stage the unpacked folders stay, for a test in a real browser.
if (!process.argv.includes("--keep-stage")) fs.rmSync(stageRoot, { recursive: true, force: true });
console.log("Done.");
