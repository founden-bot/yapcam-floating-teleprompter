/**
 * The words to say from a file: a Word document, a PowerPoint deck's speaker notes, an OpenDocument text, rich text or
 * plain text. Everything happens on the person's own computer: a file is never uploaded.
 *
 * Word and PowerPoint files are zip archives of XML, so this reads the archive with the browser's own decompression and
 * walks the XML once. What is not meant to be said is left out: deleted and moved-away text, crossed-out and hidden
 * words, comments, footnotes, page headers, a table of contents, and slides that are hidden in the show.
 */
import { MAX_FRAGMENT_CHARS } from "./script-timing";

export type ScriptFileKind = "word" | "slides" | "text";

/** One way to read the file. The first is what a person most likely means. */
export type ScriptPart = { id: string; label: string; text: string; cut: boolean };

export type ScriptFile = {
  kind: ScriptFileKind;
  /** The file's name without its ending. */
  title: string;
  /** The language most of the words are marked with (a BCP 47 tag), when the file says so. */
  lang: string | null;
  parts: ScriptPart[];
  slides?: { shown: number; withNotes: number };
};

export type ScriptFileProblem = "type" | "old-word" | "old-slides" | "pages" | "keynote" | "pdf" | "locked" | "big" | "empty" | "broken" | "browser";

export const SCRIPT_FILE_PROBLEMS: Record<ScriptFileProblem, string> = {
  type: "That file type does not open here. Choose a Word, PowerPoint, OpenDocument, rich text or plain text file.",
  "old-word": "This is a Word file from before 2007 (.doc). Open it in Word and save it as .docx, then choose that file.",
  "old-slides": "This is a PowerPoint file from before 2007 (.ppt). Open it in PowerPoint and save it as .pptx, then choose that file.",
  pages: "Pages files open only in Pages. Choose File, Export To, Word there, then choose that file.",
  keynote: "Keynote files open only in Keynote. Choose File, Export To, PowerPoint there, then choose that file.",
  pdf: "A PDF does not open here. Copy its text and paste it into the script.",
  locked: "This file is protected with a password. Save a copy without the password, then choose that one.",
  big: "This file is too large to open here. Copy the part you want to read and paste it into the script.",
  empty: "There are no words to read in this file.",
  broken: "This file could not be read. Open it, save it again and try once more, or paste the text.",
  browser: "This browser is too old to open the file. Update it, or paste the text.",
};

export class ScriptFileError extends Error {
  constructor(readonly problem: ScriptFileProblem) {
    super(SCRIPT_FILE_PROBLEMS[problem]);
    this.name = "ScriptFileError";
  }
}

/** For a file field's `accept`. The old and foreign formats stay choosable, so the person is told what to do with them. */
export const SCRIPT_FILE_ACCEPT =
  ".docx,.docm,.dotx,.pptx,.pptm,.ppsx,.odt,.rtf,.txt,.md,.markdown,.text,.doc,.ppt,.pages,.key," +
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.oasis.opendocument.text,application/rtf,text/rtf,text/plain,text/markdown";

const MAX_FILE_BYTES = 200_000_000;
/** One part of an archive, unpacked. A long book's text is about 10 MB of XML. */
const MAX_PART_BYTES = 60_000_000;
const MAX_TEXT_BYTES = 5_000_000;

export async function readScriptFile(file: Blob & { name: string }): Promise<ScriptFile> {
  const ending = /\.([a-z0-9]+)$/i.exec(file.name)?.[1].toLowerCase() ?? "";
  const title = file.name.replace(/\.[a-z0-9]+$/i, "").trim() || "Script";
  if (!file.size) throw new ScriptFileError("empty");
  const start = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const starts = (...bytes: number[]) => bytes.every((byte, i) => start[i] === byte);

  if (starts(0x50, 0x4b)) {
    if (ending === "pages") throw new ScriptFileError("pages");
    if (ending === "key") throw new ScriptFileError("keynote");
    if (file.size > MAX_FILE_BYTES) throw new ScriptFileError("big");
    return readOffice(await openArchive(file), title);
  }
  // Word and PowerPoint keep a file with a password, and every file from before 2007, in the same older container.
  if (starts(0xd0, 0xcf, 0x11, 0xe0)) throw new ScriptFileError(ending === "doc" || ending === "dot" ? "old-word" : ending === "ppt" || ending === "pps" ? "old-slides" : "locked");
  if (starts(0x25, 0x50, 0x44, 0x46)) throw new ScriptFileError("pdf");
  if (file.size > MAX_TEXT_BYTES) throw new ScriptFileError("big");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const text = starts(0x7b, 0x5c, 0x72, 0x74, 0x66) ? rtfText(latin1(bytes)) : plainText(bytes);
  return result("text", title, null, [{ id: "all", label: "Everything", blocks: [text] }]);
}

type Found = { id: string; label: string; blocks: string[] };

function result(kind: ScriptFileKind, title: string, lang: string | null, found: Found[], slides?: ScriptFile["slides"]): ScriptFile {
  const parts = found
    .map(({ id, label, blocks }) => {
      const text = blocks.map(tidy).filter(Boolean).join("\n\n");
      return { id, label, text: text.slice(0, MAX_FRAGMENT_CHARS).trimEnd(), cut: text.length > MAX_FRAGMENT_CHARS };
    })
    .filter((part) => /[\p{L}\p{N}]/u.test(part.text.replace(/\[SLIDE \d+\]/g, "")));
  if (!parts.length) throw new ScriptFileError("empty");
  return { kind, title, lang, parts, slides };
}

function tidy(text: string): string {
  return text.replace(/\u0000/g, "").replace(/\u00ad/g, "").replace(/[ \t\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/^ ?[•◦▪‣○■●·] ?/gm, "").replace(/\n{3,}/g, "\n\n").trim();
}

// ---- The archive ----

type Archive = { names: string[]; read(name: string): Promise<string | null> };

async function openArchive(file: Blob): Promise<Archive> {
  if (typeof DecompressionStream === "undefined") throw new ScriptFileError("browser");
  // The list of what is inside sits at the end, before a comment of at most 65,535 bytes.
  const tailStart = Math.max(0, file.size - 65_557);
  const tail = new DataView(await file.slice(tailStart).arrayBuffer());
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new ScriptFileError("broken");
  const count = tail.getUint16(end + 10, true);
  const listSize = tail.getUint32(end + 12, true);
  const listStart = tail.getUint32(end + 16, true);
  if (listStart + listSize > file.size) throw new ScriptFileError("broken");
  const list = new DataView(await file.slice(listStart, listStart + listSize).arrayBuffer());

  const entries = new Map<string, { method: number; packed: number; size: number; at: number; locked: boolean }>();
  for (let i = 0, at = 0; i < count && at + 46 <= list.byteLength && list.getUint32(at, true) === 0x02014b50; i++) {
    const nameLength = list.getUint16(at + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(list.buffer, at + 46, nameLength)).replace(/\\/g, "/");
    entries.set(name, {
      locked: (list.getUint16(at + 8, true) & 1) === 1,
      method: list.getUint16(at + 10, true),
      packed: list.getUint32(at + 20, true),
      size: list.getUint32(at + 24, true),
      at: list.getUint32(at + 42, true),
    });
    at += 46 + nameLength + list.getUint16(at + 30, true) + list.getUint16(at + 32, true);
  }

  return {
    names: [...entries.keys()],
    async read(name) {
      const entry = entries.get(name.replace(/^\//, ""));
      if (!entry) return null;
      if (entry.locked) throw new ScriptFileError("locked");
      if (entry.size > MAX_PART_BYTES) throw new ScriptFileError("big");
      const head = new DataView(await file.slice(entry.at, entry.at + 30).arrayBuffer());
      if (head.byteLength < 30 || head.getUint32(0, true) !== 0x04034b50) throw new ScriptFileError("broken");
      const from = entry.at + 30 + head.getUint16(26, true) + head.getUint16(28, true);
      const packed = file.slice(from, from + entry.packed);
      if (entry.method === 0) return decode(new Uint8Array(await packed.arrayBuffer()));
      if (entry.method !== 8) throw new ScriptFileError("broken");
      try {
        return decode(await unpack(packed, entry.size));
      } catch (error) {
        throw error instanceof ScriptFileError ? error : new ScriptFileError("broken");
      }
    },
  };
}

/** Never unpacks more than the archive says a part holds, so a crafted file cannot fill the computer's memory. */
async function unpack(packed: Blob, size: number): Promise<Uint8Array> {
  const reader = packed.stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const out = new Uint8Array(size);
  let at = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return out.subarray(0, at);
    if (at + value.length > size) {
      await reader.cancel();
      throw new ScriptFileError("broken");
    }
    out.set(value, at);
    at += value.length;
  }
}

/** Office writes UTF-8, and a few other writers UTF-16 with a mark in front. */
function decode(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  return new TextDecoder().decode(bytes);
}

// ---- XML ----

type Walk = {
  /** An empty element (`<w:p/>`) opens and never closes. */
  open(name: string, attribute: (name: string) => string | null, empty: boolean): void;
  close(name: string): void;
  text(words: string): void;
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function unescape(text: string): string {
  if (!text.includes("&")) return text;
  return text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (whole, hex: string | undefined, decimal: string | undefined, name: string | undefined) => {
    if (name) return ENTITIES[name] ?? whole;
    const code = hex ? parseInt(hex, 16) : Number(decimal);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });
}

/** Names come without their prefix: which one a writer uses for Word's or PowerPoint's own elements is its choice. */
function walk(xml: string, on: Walk) {
  const token = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<[?!][^>]*>|<(\/?)([^\s/>]+)((?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>|([^<]+)/g;
  for (let found = token.exec(xml); found; found = token.exec(xml)) {
    const [, cdata, closing, tag, attributes, single, words] = found;
    if (words !== undefined) on.text(unescape(words));
    else if (cdata !== undefined) on.text(cdata);
    else if (tag !== undefined) {
      const name = tag.slice(tag.indexOf(":") + 1);
      if (closing) {
        on.close(name);
        continue;
      }
      on.open(name, (wanted) => {
        const value = new RegExp(`(?:^|\\s)(?:[\\w-]+:)?${wanted}\\s*=\\s*("[^"]*"|'[^']*')`).exec(attributes);
        return value ? unescape(value[1].slice(1, -1)) : null;
      }, !!single);
    }
  }
}

/** Where a part points to: relationship id to the archive's own path. */
async function relations(archive: Archive, part: string): Promise<Map<string, { type: string; path: string }>> {
  const folder = part.slice(0, part.lastIndexOf("/") + 1);
  const xml = await archive.read(`${folder}_rels/${part.slice(folder.length)}.rels`);
  const found = new Map<string, { type: string; path: string }>();
  if (xml) {
    walk(xml, {
      open(name, attribute) {
        const id = attribute("Id");
        const target = attribute("Target");
        if (name !== "Relationship" || !id || !target || attribute("TargetMode") === "External") return;
        const steps: string[] = [];
        for (const step of (target.startsWith("/") ? target.slice(1) : folder + target).split("/")) {
          if (step === "..") steps.pop();
          else if (step && step !== ".") steps.push(step);
        }
        found.set(id, { type: (attribute("Type") ?? "").split("/").pop() ?? "", path: steps.join("/") });
      },
      close() {},
      text() {},
    });
  }
  return found;
}

function readOffice(archive: Archive, title: string): Promise<ScriptFile> {
  if (archive.names.includes("content.xml")) return readOpenDocument(archive, title);
  if (archive.names.some((name) => /^ppt\//i.test(name))) return readDeck(archive, title);
  if (archive.names.some((name) => /^word\//i.test(name))) return readWord(archive, title);
  throw new ScriptFileError("type");
}

async function mainPart(archive: Archive, usual: string): Promise<string> {
  const start = [...(await relations(archive, "")).values()].find((link) => link.type === "officeDocument");
  return start && archive.names.includes(start.path) ? start.path : usual;
}

/** An on or off setting: present means on, unless its value says otherwise. */
function isOn(value: string | null): boolean {
  return value === null || !/^(?:0|false|off|none|noStrike)$/i.test(value);
}

class LanguageCount {
  private readonly letters = new Map<string, number>();
  add(lang: string | null, count: number) {
    if (lang && /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(lang)) this.letters.set(lang, (this.letters.get(lang) ?? 0) + count);
  }
  most(): string | null {
    return [...this.letters].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }
}

// ---- Word ----

type Table = { rows: string[][][]; row: string[][] | null; cell: string[] | null };

async function readWord(archive: Archive, title: string): Promise<ScriptFile> {
  const xml = await archive.read(await mainPart(archive, "word/document.xml"));
  if (!xml) throw new ScriptFileError("broken");
  const languages = new LanguageCount();
  const usual = await wordLanguage(archive);

  const body: string[] = [];
  const tables: Table[] = [];
  const kept: string[][][][] = [];
  /** Paragraphs can hold paragraphs (a text box is anchored inside one), so each keeps its own words. */
  const paragraphs: { words: string; contents: boolean }[] = [];
  let run: { hidden: boolean; lang: string | null } | null = null;
  let inRunSettings = false;
  let inText = false;
  let skipped = 0;

  const add = (words: string) => {
    const paragraph = paragraphs[paragraphs.length - 1];
    if (!paragraph || skipped || run?.hidden) return;
    paragraph.words += words;
    languages.add(run?.lang ?? usual, words.length);
  };

  walk(xml, {
    open(name, attribute, empty) {
      if (skipped) {
        if (!empty && WORD_SKIPS.has(name)) skipped++;
        return;
      }
      if (WORD_SKIPS.has(name)) {
        if (!empty) skipped++;
      } else if (name === "p") {
        if (!empty) paragraphs.push({ words: "", contents: false });
      } else if (name === "pStyle") {
        if (paragraphs.length && /^(?:TOC|Inhopg|Verzeichnis|TM|TDC|Sumrio|Sommario)\d$/i.test(attribute("val") ?? "")) paragraphs[paragraphs.length - 1].contents = true;
      } else if (name === "r") run = empty ? null : { hidden: false, lang: null };
      else if (name === "rPr") inRunSettings = run !== null && !empty;
      else if (inRunSettings && run && (name === "strike" || name === "dstrike" || name === "vanish")) {
        if (isOn(attribute("val"))) run.hidden = true;
      } else if (inRunSettings && run && name === "lang") run.lang = attribute("val") ?? run.lang;
      else if (name === "t") inText = !empty;
      else if (name === "tab" && run && !inRunSettings) add(" ");
      else if (name === "br" && attribute("type") !== "page") add("\n");
      else if (name === "cr") add("\n");
      else if (name === "noBreakHyphen") add("-");
      else if (name === "tbl" && !empty) tables.push({ rows: [], row: null, cell: null });
      else if (name === "tr" && tables.length && !empty) tables[tables.length - 1].row = [];
      else if (name === "tc" && tables.length && !empty) tables[tables.length - 1].cell = [];
    },
    close(name) {
      if (WORD_SKIPS.has(name)) {
        if (skipped) skipped--;
        return;
      }
      if (skipped) return;
      if (name === "t") inText = false;
      else if (name === "rPr") inRunSettings = false;
      else if (name === "r") run = null;
      else if (name === "p") {
        const paragraph = paragraphs.pop();
        if (paragraph && !paragraph.contents && paragraph.words.trim()) (tables[tables.length - 1]?.cell ?? body).push(paragraph.words);
      } else if (name === "tc" || name === "tr" || name === "tbl") {
        const table = tables[tables.length - 1];
        if (!table) return;
        if (name === "tc" && table.cell) {
          table.row?.push(table.cell);
          table.cell = null;
        } else if (name === "tr" && table.row) {
          table.rows.push(table.row);
          table.row = null;
        } else if (name === "tbl") {
          tables.pop();
          const outer = tables[tables.length - 1]?.cell;
          (outer ?? body).push(...table.rows.flat(2));
          if (!outer) kept.push(table.rows);
        }
      }
    },
    text(words) {
      if (inText) add(words);
    },
  });

  return result("word", title, languages.most(), [{ id: "all", label: "Everything", blocks: body }, ...columns(kept)]);
}

/** Text that moved away, the older copy of a drawing's words, and marks that are not part of the sentence. */
const WORD_SKIPS = new Set(["moveFrom", "Fallback", "del", "rPrChange", "pPrChange", "footnotePr", "endnotePr"]);

/**
 * A two-column video script keeps the picture in one column and the words in another. The largest such table offers
 * each of its columns on its own, named by its first row, so only the words to say go on the teleprompter.
 */
function columns(tables: string[][][][]): Found[] {
  const size = (rows: string[][][]) => rows.flat(2).join("").length;
  const table = tables.filter((rows) => rows.length >= 3).sort((a, b) => size(b) - size(a))[0];
  if (!table) return [];
  const width = table[0].length;
  if (width < 2 || width > 6 || table.filter((row) => row.length === width).length < table.length * 0.6) return [];
  const names = table[0].map((cell) => tidy(cell.join(" ")));
  if (names.some((name) => name.length > 40) || !names.some(Boolean)) return [];
  return names
    .map((name, i) => ({ id: `column-${i + 1}`, label: name ? `Column: ${name}` : `Column ${i + 1}`, blocks: table.slice(1).flatMap((row) => row[i] ?? []) }))
    .filter((column) => column.blocks.join(" ").trim().split(/\s+/).length >= table.length);
}

async function wordLanguage(archive: Archive): Promise<string | null> {
  const styles = await archive.read("word/styles.xml");
  let found: string | null = null;
  if (styles) {
    let defaults = false;
    walk(styles, {
      open(name, attribute) {
        if (name === "docDefaults") defaults = true;
        else if (name === "lang" && defaults && !found) found = attribute("val");
      },
      close(name) {
        if (name === "docDefaults") defaults = false;
      },
      text() {},
    });
  }
  return found;
}

// ---- PowerPoint ----

async function readDeck(archive: Archive, title: string): Promise<ScriptFile> {
  const main = await mainPart(archive, "ppt/presentation.xml");
  const xml = await archive.read(main);
  if (!xml) throw new ScriptFileError("broken");
  const links = await relations(archive, main);
  const order: string[] = [];
  walk(xml, {
    open(name, attribute) {
      if (name !== "sldId") return;
      // Both `id` and `r:id` are written on a slide's line; only the second one names a relationship.
      const path = links.get(attribute("r:id") ?? "")?.path ?? [attribute("id")].map((id) => links.get(id ?? "")?.path)[0];
      if (path) order.push(path);
    },
    close() {},
    text() {},
  });

  const languages = new LanguageCount();
  const slides = await Promise.all(
    order.map(async (path) => {
      const [slide, slideLinks] = await Promise.all([archive.read(path), relations(archive, path)]);
      if (!slide) return null;
      const notesPath = [...slideLinks.values()].find((link) => link.type === "notesSlide")?.path;
      const notes = notesPath ? await archive.read(notesPath) : null;
      return { ...shapes(slide, null), notes: notes ? shapes(notes, languages).boxes.filter((box) => box.kind === "body").map((box) => box.words).join("\n") : "" };
    }),
  );

  const spoken: string[] = [];
  const onSlides: string[] = [];
  let shown = 0;
  let withNotes = 0;
  slides.forEach((slide, i) => {
    if (!slide || slide.hidden) return;
    shown++;
    const cue = `[SLIDE ${i + 1}]\n`;
    const notes = tidy(slide.notes);
    if (notes) {
      withNotes++;
      spoken.push(cue + notes);
    }
    const words = slide.boxes
      .filter((box) => !DECK_FURNITURE.has(box.kind))
      .sort((a, b) => a.top - b.top || a.left - b.left)
      .map((box) => tidy(box.words))
      .filter(Boolean)
      .join("\n");
    if (words) onSlides.push(cue + words);
  });
  return result(
    "slides",
    title,
    languages.most(),
    [
      { id: "notes", label: "Speaker notes", blocks: spoken },
      { id: "slides", label: "Text on the slides", blocks: onSlides },
    ],
    { shown, withNotes },
  );
}

const DECK_FURNITURE = new Set(["sldNum", "dt", "ftr", "hdr", "sldImg"]);

type Box = { kind: string; words: string; top: number; left: number };

function shapes(xml: string, languages: LanguageCount | null): { hidden: boolean; boxes: Box[] } {
  const boxes: Box[] = [];
  let hidden = false;
  let box: Box | null = null;
  let run: { hidden: boolean; lang: string | null } | null = null;
  let inText = false;
  let inField = false;
  let lines = 0;
  let skipped = 0;
  walk(xml, {
    open(name, attribute, empty) {
      if (name === "Fallback") {
        if (!empty) skipped++;
        return;
      }
      if (skipped) return;
      if (name === "sld" && attribute("show") !== null) hidden = !isOn(attribute("show"));
      else if ((name === "sp" || name === "graphicFrame") && !empty) {
        box = { kind: "", words: "", top: boxes.length, left: 0 };
        lines = 0;
      } else if (!box) return;
      else if (name === "ph") box.kind = attribute("type") ?? "content";
      else if (name === "off") {
        box.top = Number(attribute("y")) || 0;
        box.left = Number(attribute("x")) || 0;
      } else if (name === "p") {
        if (!empty && lines++) box.words += "\n";
      } else if (name === "br") box.words += "\n";
      else if (name === "fld") inField = !empty;
      else if (name === "r") run = empty ? null : { hidden: false, lang: null };
      else if (name === "rPr" && run) {
        const strike = attribute("strike");
        run.hidden = strike !== null && isOn(strike);
        run.lang = attribute("lang");
      } else if (name === "t") inText = !empty;
    },
    close(name) {
      if (name === "Fallback") {
        if (skipped) skipped--;
        return;
      }
      if (skipped) return;
      if (name === "t") inText = false;
      else if (name === "fld") inField = false;
      else if (name === "r") run = null;
      else if ((name === "sp" || name === "graphicFrame") && box) {
        boxes.push(box);
        box = null;
      }
    },
    text(words) {
      if (!inText || inField || !box || skipped || run?.hidden) return;
      box.words += words.replace(/\u000b/g, "\n");
      languages?.add(run?.lang ?? null, words.length);
    },
  });
  return { hidden, boxes };
}

// ---- OpenDocument (LibreOffice, Google Docs) ----

async function readOpenDocument(archive: Archive, title: string): Promise<ScriptFile> {
  const kind = await archive.read("mimetype");
  if (kind && !kind.includes("opendocument.text")) throw new ScriptFileError("type");
  const xml = await archive.read("content.xml");
  if (!xml) throw new ScriptFileError("broken");
  const blocks: string[] = [];
  /** Here a look is named once, at the top, and the words refer to it by that name. */
  const crossedOut = new Set<string>();
  let look = "";
  const spans: boolean[] = [];
  let words: string | null = null;
  let skipped = 0;
  walk(xml, {
    open(name, attribute, empty) {
      if (OPEN_SKIPS.has(name)) {
        if (!empty) skipped++;
      } else if (skipped) return;
      else if (name === "style") look = attribute("name") ?? "";
      else if (name === "text-properties") {
        const line = attribute("text-line-through-style") ?? attribute("text-line-through-type");
        if ((line && line !== "none") || attribute("display") === "none") crossedOut.add(look);
      } else if (name === "span") {
        if (!empty) spans.push(crossedOut.has(attribute("style-name") ?? ""));
      }
      else if (name === "p" || name === "h") {
        if (!empty) words = "";
      } else if (words === null) return;
      else if (name === "s") words += " ".repeat(Math.min(20, Number(attribute("c")) || 1));
      else if (name === "tab") words += " ";
      else if (name === "line-break") words += "\n";
    },
    close(name) {
      if (OPEN_SKIPS.has(name)) {
        if (skipped) skipped--;
      } else if (skipped) return;
      else if (name === "span") spans.pop();
      else if ((name === "p" || name === "h") && words !== null) {
        blocks.push(words);
        words = null;
      }
    },
    text(found) {
      if (!skipped && words !== null && !spans.includes(true)) words += found.replace(/\s+/g, " ");
    },
  });
  return result("word", title, null, [{ id: "all", label: "Everything", blocks }]);
}

const OPEN_SKIPS = new Set(["note", "annotation", "tracked-changes", "table-of-content", "ruby-text"]);

// ---- Rich text and plain text ----

function latin1(bytes: Uint8Array): string {
  return new TextDecoder("windows-1252").decode(bytes);
}

function plainText(bytes: Uint8Array): string {
  if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) return decode(bytes);
  if (bytes.subarray(0, 4000).includes(0)) throw new ScriptFileError("type");
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/\r\n?/g, "\n");
  } catch {
    return latin1(bytes).replace(/\r\n?/g, "\n");
  }
}

const RTF_SKIPS = new Set(["fonttbl", "colortbl", "stylesheet", "info", "pict", "object", "header", "headerl", "headerr", "headerf", "footer", "footerl", "footerr", "footerf", "footnote", "annotation", "listtable", "listoverridetable", "generator", "xmlnstbl", "themedata", "colorschememapping", "latentstyles", "datastore", "fldinst", "pntext", "listtext"]);
const RTF_SIGNS: Record<string, string> = { par: "\n\n", sect: "\n\n", line: "\n", tab: " ", cell: "\n\n", row: "\n\n", emdash: "\u2014", endash: "\u2013", lquote: "\u2018", rquote: "\u2019", ldblquote: "\u201c", rdblquote: "\u201d", bullet: "", emspace: " ", enspace: " " };

/** What TextEdit and WordPad save. Words crossed out or hidden are left out, as in a Word document. */
function rtfText(rtf: string): string {
  type Group = { skip: boolean; hidden: boolean; after: number };
  const token = /\\([a-z]+)(-?\d+)? ?|\\'([0-9a-f]{2})|\\([^a-z])|([{}])|[\r\n]+|([^\\{}\r\n]+)/gi;
  const page = Number(/\\ansicpg(\d+)/.exec(rtf)?.[1] ?? 1252);
  const decoder = (() => {
    try {
      return new TextDecoder(page === 932 ? "shift_jis" : page === 936 ? "gbk" : page === 949 ? "euc-kr" : page === 950 ? "big5" : `windows-${page}`);
    } catch {
      return new TextDecoder("windows-1252");
    }
  })();
  const stack: Group[] = [];
  let group: Group = { skip: false, hidden: false, after: 1 };
  let out = "";
  let codes: number[] = [];
  let ignore = 0;
  const flush = () => {
    if (codes.length) out += decoder.decode(new Uint8Array(codes));
    codes = [];
  };
  const add = (words: string) => {
    flush();
    if (!group.skip && !group.hidden) out += words;
  };
  for (let found = token.exec(rtf); found; found = token.exec(rtf)) {
    const [, word, value, hex, symbol, brace, words] = found;
    if (hex) {
      if (ignore) ignore--;
      else if (!group.skip && !group.hidden) codes.push(parseInt(hex, 16));
      continue;
    }
    if (brace === "{") {
      flush();
      stack.push(group);
      group = { ...group };
    } else if (brace === "}") {
      flush();
      group = stack.pop() ?? group;
    } else if (word) {
      const name = word.toLowerCase();
      if (name === "u" && value) {
        const code = Number(value);
        add(String.fromCharCode(code < 0 ? code + 65_536 : code));
        ignore = group.after;
      } else if (name === "uc") group.after = Number(value ?? 1);
      else if (RTF_SKIPS.has(name)) group.skip = true;
      else if (name === "strike" || name === "striked" || name === "v") group.hidden = value !== "0";
      else if (name === "plain") group.hidden = false;
      else if (name in RTF_SIGNS) add(RTF_SIGNS[name]);
    } else if (symbol) {
      if (symbol === "*") group.skip = true;
      else if (symbol === "~") add(" ");
      else if (symbol === "_") add("-");
      else if (symbol === "\n" || symbol === "\r") add("\n\n");
      else if (symbol === "\\" || symbol === "{" || symbol === "}") {
        if (ignore) ignore--;
        else add(symbol);
      }
    } else if (words) {
      const from = Math.min(ignore, words.length);
      ignore -= from;
      add(words.slice(from));
    }
  }
  flush();
  return out;
}
