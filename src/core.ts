/** What the plugin knows about scripts, with no Obsidian in it: turning a note into words to say, timing them, and links. */

export const SITE = "https://yapcam.cc";
export const SLOWEST = 60;
export const FASTEST = 260;
/** The longest address every system opens from an app: Windows takes 2,081 characters, the others far more. */
export const LINK_LIMIT = { windows: 2000, others: 32000 };

/** One paragraph of the teleprompter: words to say, or a heading that only shows where you are. */
export interface Line {
  text: string;
  heading: boolean;
}

/** The words of a Markdown note as they are said, without what nobody reads aloud: properties, comments, code, images, links' addresses. */
export function linesOf(markdown: string): Line[] {
  const text = markdown
    .replace(/\r\n?/g, "\n")
    .replace(/^---\n[\s\S]*?\n---(?:\n|$)/, "")
    .replace(/%%[\s\S]*?%%/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, "")
    .replace(/!\[\[[^\]\n]*\]\]/g, "")
    .replace(/!\[[^\]\n]*\]\([^)\n]*\)/g, "");
  return text
    .split(/\n[ \t]*\n/)
    .flatMap((block) => {
      const lines: Line[] = [];
      let open = false;
      for (const raw of block.split("\n")) {
        const heading = /^\s{0,3}#{1,6}\s+(.*?)\s*#*\s*$/.exec(raw);
        const item = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[^\]]\]\s+)?(.*)$/.exec(raw);
        const rule = /^\s*(?:[-*_]\s*){3,}$/.test(raw);
        if (rule) {
          open = false;
          continue;
        }
        const said = spoken(heading?.[1] ?? item?.[1] ?? raw.replace(/^\s*(?:>\s*)+(?:\[![\w-]+\][+-]?\s*)?/, ""));
        if (!said) continue;
        const last = lines[lines.length - 1];
        if (heading) lines.push({ text: said, heading: true });
        else if (open && !item && last) last.text += "\n" + said;
        else lines.push({ text: said, heading: false });
        open = !heading;
      }
      return lines;
    });
}

/** One line of Markdown without its marks. A word in brackets stays: it is a place to fill in. */
function spoken(line: string): string {
  return line
    .replace(/\[\[(?:[^\]|\n]*\|)?([^\]\n]+)\]\]/g, "$1")
    .replace(/\[([^\]\n]+)\]\([^)\n]*\)/g, "$1")
    .replace(/\[\^[^\]\n]+\]/g, "")
    .replace(/<[^>\n]+>/g, "")
    .replace(/(\*\*|__|~~|==)(?=\S)([\s\S]*?\S)\1/g, "$2")
    .replace(/(^|[^\w*])[*_](?=\S)([^*_\n]*\S)[*_](?!\w)/g, "$1$2")
    .replace(/`([^`\n]*)`/g, "$1")
    .replace(/\\([\\`*_{}[\]()#+\-.!~>|])/g, "$1")
    .replace(/\s\^[\w-]+$/, "")
    .trim();
}

export const wordsToSay = (lines: Line[]): string =>
  lines.filter((line) => !line.heading).map((line) => line.text).join("\n\n");

/** Japanese, Chinese and Thai have no spaces: about 2.5 of their characters take as long as one word. */
export function countWords(text: string): number {
  const words = text.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
  const unspaced = (text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/gu) ?? []).length;
  return unspaced > words * 4 ? Math.round(unspaced / 2.5) : words;
}

export const secondsAloud = (text: string, wpm: number): number => Math.round((countWords(text) / wpm) * 60);

export function clock(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** The free browser teleprompter with this script in it. The words travel behind the #, which a browser never sends to a server. */
export function browserLink(script: string, language: string): string {
  let binary = "";
  for (const byte of new TextEncoder().encode(script)) binary += String.fromCharCode(byte);
  const encoded = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${SITE}/teleprompter#${encoded ? `s=${encoded}&` : ""}l=${encodeURIComponent(language)}&via=obsidian`;
}

/** A ready-made script as Markdown, with what each part is for in Obsidian comments when asked. */
export function scriptMarkdown(script: { script: string; parts: string[] }, notes: boolean): string {
  if (!notes) return script.script;
  return script.script
    .split(/\n\s*\n/)
    .map((part, at) => (script.parts[at] ? `${part}\n%% ${script.parts[at]} %%` : part))
    .join("\n\n");
}
