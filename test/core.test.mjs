/** What a note becomes in the teleprompter, how long it takes, and that every ready-made script is whole. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { build } from "esbuild";

const { outputFiles } = await build({ entryPoints: ["src/core.ts"], bundle: true, format: "esm", write: false });
const core = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString("base64")}`);
const scripts = JSON.parse(readFileSync("src/scripts.json", "utf8"));
const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
const say = (markdown) => core.wordsToSay(core.linesOf(markdown));

test("reads what is said and leaves out what is not", () => {
  const note = [
    "---", "tags: [video]", "---", "# My video", "",
    "Welcome **back**, and see [[Notes/Garden|my garden]] or [the site](https://example.com/a_b).", "",
    "%% breathe %%", "- first *point*", "- [ ] second point", "",
    "```js", "const x = 1;", "```", "", "> [!note] Quoted words", "> go on here", "", "![[photo.png]]", "", "I am [your name], a_b_c stays. ^block1", "", "---", "", "The end.[^1]",
  ].join("\n");
  assert.equal(say(note), [
    "Welcome back, and see my garden or the site.", "first point", "second point", "Quoted words\ngo on here", "I am [your name], a_b_c stays.", "The end.",
  ].join("\n\n"));
  assert.deepEqual(core.linesOf(note)[0], { text: "My video", heading: true });
});

test("keeps the order of headings and words", () => {
  assert.deepEqual(core.linesOf("Hello\n# Part two\nthere\nyou").map((line) => line.text), ["Hello", "Part two", "there\nyou"]);
});

test("nothing to say in an empty note or one with only properties", () => {
  assert.equal(say(""), "");
  assert.equal(say("---\na: b\n---\n"), "");
});

test("times a script by its words, and Japanese by its characters", () => {
  assert.equal(core.secondsAloud(Array(150).fill("word").join(" "), 150), 60);
  assert.equal(core.secondsAloud("あ".repeat(375), 150), 60);
  assert.equal(core.clock(125.4), "2:05");
});

test("hands the script to the browser behind the #, whole", () => {
  const text = "¿Qué tal? 動画の台本 [nombre] ".repeat(20).trim();
  const link = new URL(core.browserLink(text, "es"));
  assert.equal(link.origin + link.pathname + link.search, "https://yapcam.cc/teleprompter");
  const fragment = new URLSearchParams(link.hash.slice(1));
  assert.equal(Buffer.from(fragment.get("s"), "base64url").toString("utf8"), text);
  assert.equal(fragment.get("l"), "es");
  assert.equal(new URL(core.browserLink("", "ja")).hash, "#l=ja&via=obsidian");
});

test("every ready-made script is whole in all six languages", () => {
  assert.deepEqual(Object.keys(scripts), ["en", "es", "de", "fr", "pt", "ja"]);
  for (const [language, list] of Object.entries(scripts)) {
    assert.deepEqual(list.map(({ id }) => id), scripts.en.map(({ id }) => id), language);
    for (const script of list) {
      const parts = script.script.split(/\n\s*\n/);
      assert.equal(parts.length, script.parts.length, `${language} ${script.id}`);
      // A script read back from its Markdown is the script, with or without the notes on its parts.
      assert.equal(say(core.scriptMarkdown(script, true)), say(script.script), `${language} ${script.id}`);
      assert.equal(say(script.script).replace(/\s+/g, " "), script.script.replace(/\s+/g, " ").trim(), `${language} ${script.id}`);
    }
  }
});

test("the manifest is one the directory takes", () => {
  assert.equal(manifest.version, JSON.parse(readFileSync("package.json", "utf8")).version);
  assert.equal(JSON.parse(readFileSync("versions.json", "utf8"))[manifest.version], manifest.minAppVersion);
  assert.ok(manifest.description.length <= 250 && manifest.description.endsWith("."));
  assert.ok(![manifest.id, manifest.name, manifest.description].some((text) => /obsidian/i.test(text)));
});
