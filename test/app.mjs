/**
 * The plugin in the real Obsidian app, on Linux under a virtual screen: node test/app.mjs <folder of the unpacked AppImage>.
 * Reads a note in the teleprompter, watches the text move at the set pace, inserts a script, and leaves pictures in shots/.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium } from "playwright-core";

const app = resolve(process.argv[2]);
const root = mkdtempSync(join(tmpdir(), "vault-"));
const vault = join(root, "Videos");
const home = join(root, "home");
const plugin = join(vault, ".obsidian/plugins/yapcam-teleprompter");
mkdirSync(plugin, { recursive: true });
mkdirSync(home);
mkdirSync("shots", { recursive: true });
for (const file of ["main.js", "manifest.json", "styles.css"]) copyFileSync(file, join(plugin, file));
writeFileSync(join(vault, ".obsidian/community-plugins.json"), '["yapcam-teleprompter"]');
const scripts = (await import("../src/scripts.json", { with: { type: "json" } })).default;
const note = "# Video of the week\n\n" + scripts.en[0].script.replace(/\[|\]/g, "") + "\n\n%% a comment nobody reads %%\n";
writeFileSync(join(vault, "Weekly video.md"), note);
writeFileSync(join(home, "obsidian.json"), JSON.stringify({ vaults: { a1b2c3d4e5f60718: { path: vault, ts: Date.now(), open: true } } }));

const obsidian = spawn(join(app, "obsidian"), ["--no-sandbox", "--remote-debugging-port=9333", `--user-data-dir=${home}`], { stdio: "ignore" });
let page;
const until = async (what, check, seconds = 40) => {
  for (let tries = 0; tries < seconds * 4; tries += 1) {
    const value = await Promise.resolve().then(check).catch(() => null);
    if (value) return value;
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error(`Never saw ${what}`);
};

try {
  const browser = await until("the debugger", () => chromium.connectOverCDP("http://127.0.0.1:9333"));
  page = await until("the vault", async () => {
    for (const one of browser.contexts().flatMap((context) => context.pages())) if (await one.evaluate(() => Boolean(window.app?.workspace?.layoutReady))) return one;
    return null;
  });
  page.on("console", (message) => { if (message.type() === "error") console.error("console:", message.text().slice(0, 400)); });
  page.on("pageerror", (error) => { console.error("page error:", error.message); process.exitCode = 1; });
  const trust = page.getByRole("button", { name: /trust author/i });
  await trust.click({ timeout: 8000 }).catch(() => console.log("no trust question"));
  await page.keyboard.press("Escape");
  await until("the plugin", () => page.evaluate(() => Boolean(window.app.plugins.plugins["yapcam-teleprompter"])));
  const run = (id) => page.evaluate((command) => window.app.commands.executeCommandById(`yapcam-teleprompter:${command}`), id);

  await page.evaluate(() => window.app.workspace.openLinkText("Weekly video", "", false));
  await until("the speaking time", () => page.locator(".status-bar", { hasText: "aloud" }).count());
  console.log("status bar:", (await page.locator(".status-bar-item", { hasText: "aloud" }).innerText()).trim());

  await run("read-note");
  const stage = page.locator(".yapcam-stage");
  await stage.waitFor();
  const text = await stage.innerText();
  assert.match(text, /Video of the week/);
  assert.doesNotMatch(text, /nobody reads/);
  assert.equal(await stage.locator("p").count(), 9);
  await page.screenshot({ path: "shots/teleprompter.png" });

  const top = () => stage.evaluate((el) => el.scrollTop);
  assert.equal(await top(), 0);
  await page.keyboard.press("Space");
  await page.waitForTimeout(1200);
  assert.match(await page.locator(".yapcam-count").innerText(), /[12]/);
  await page.waitForTimeout(3300);
  const early = await top();
  await page.waitForTimeout(4000);
  const later = await top();
  const expected = await stage.evaluate((el) => {
    const { settings } = window.app.plugins.plugins["yapcam-teleprompter"];
    const words = [...el.querySelectorAll("p:not(.yapcam-heading)")].map((p) => p.textContent).join(" ").split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
    return ((el.scrollHeight - el.clientHeight) / ((words / settings.wpm) * 60)) * 4;
  });
  console.log(`moved ${Math.round(later - early)} px in 4 s, the set pace is ${Math.round(expected)}`);
  assert.ok(Math.abs(later - early - expected) < expected * 0.25);
  await page.screenshot({ path: "shots/reading.png" });

  await stage.press("Space");
  await page.waitForTimeout(300);
  const held = await top();
  await page.waitForTimeout(700);
  assert.equal(await top(), held, "a pause holds the place");
  await stage.press("ArrowUp");
  assert.equal(await page.locator(".yapcam-pace").innerText(), "160");
  await stage.press("Home");
  assert.equal(await top(), 0);

  await run("insert-script");
  await page.locator(".yapcam-pick").first().waitFor({ timeout: 8000 });
  assert.equal(await page.locator(".yapcam-pick").count(), 11);
  await page.screenshot({ path: "shots/scripts.png" });
  await page.keyboard.type("listing");
  await page.keyboard.press("Enter");
  await until("the new note", () => page.evaluate(() => window.app.workspace.getActiveFile()?.basename === "Real estate listing tour"));

  await page.evaluate(() => { window.app.setting.open(); window.app.setting.openTabById("yapcam-teleprompter"); });
  await page.getByText("Reading speed").waitFor();
  await page.screenshot({ path: "shots/settings.png" });
  await page.keyboard.press("Escape");
  await run("send-to-phone");
  await page.getByRole("button", { name: "Make the link" }).waitFor();
  await page.screenshot({ path: "shots/phone.png" });
  console.log("the plugin works in Obsidian", await page.evaluate(() => navigator.userAgent.match(/obsidian\/[\d.]+/i)?.[0] ?? ""));
} catch (error) {
  await page?.screenshot({ path: "shots/failure.png" }).catch(() => {});
  console.error(await page?.evaluate(() => document.querySelector(".modal-container")?.outerHTML.slice(0, 1500) ?? "no dialog").catch(String));
  console.error(error);
  process.exitCode = 1;
} finally {
  obsidian.kill("SIGKILL");
}
process.exit(process.exitCode ?? 0);
