import { FuzzySuggestModal, Modal, Notice, Setting, requestUrl, type App, type FuzzyMatch } from "obsidian";
import { SITE, clock, secondsAloud } from "./core";
import type { Script, Words } from "./words";

/** The ready-made scripts, each with how long it takes out loud. */
export class ScriptPicker extends FuzzySuggestModal<Script> {
  constructor(app: App, words: Words, private scripts: Script[], private wpm: number, private chosen: (script: Script) => void) {
    super(app);
    this.setPlaceholder(words.pick);
  }

  getItems(): Script[] {
    return this.scripts;
  }

  getItemText(script: Script): string {
    return script.name;
  }

  renderSuggestion(match: FuzzyMatch<Script>, el: HTMLElement): void {
    el.addClass("yapcam-pick");
    const text = el.createDiv();
    super.renderSuggestion(match, text);
    text.createEl("small", { text: match.item.script.split("\n")[0] ?? "" });
    el.createSpan({ text: clock(secondsAloud(match.item.script, this.wpm)) });
  }

  onChooseItem(script: Script): void {
    this.chosen(script);
  }
}

interface Handed {
  url: string;
  /** The code's squares as one path from 0,0, and how wide it is with its white margin. */
  qr: { path: string; size: number; margin: number } | null;
}

/** Only what the answer is checked to hold is used. */
function handed(answer: unknown): Handed | null {
  if (typeof answer !== "object" || answer === null) return null;
  const { url, qr } = answer as { url?: unknown; qr?: { path?: unknown; size?: unknown; margin?: unknown } | null };
  if (typeof url !== "string" || !url.startsWith(`${SITE}/`)) return null;
  const code = qr && typeof qr.path === "string" && typeof qr.size === "number" && typeof qr.margin === "number" ? { path: qr.path, size: qr.size, margin: qr.margin } : null;
  return { url, qr: code };
}

/** Makes a 30-day link to the script on yapcam.cc, after the reader asks for it here, and shows it as a QR code. */
export class PhoneModal extends Modal {
  constructor(app: App, private words: Words, private script: string, private noteTitle: string, private language: string) {
    super(app);
  }

  onOpen(): void {
    this.setTitle(this.words.phone);
    this.contentEl.createEl("p", { text: this.words.phoneText });
    new Setting(this.contentEl).addButton((button) =>
      button.setButtonText(this.words.phoneButton).setCta().onClick(async () => {
        button.setDisabled(true);
        const link = await this.make();
        if (link) this.show(link);
        else {
          button.setDisabled(false);
          new Notice(this.words.failed);
        }
      }),
    );
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private async make(): Promise<Handed | null> {
    try {
      const answer = await requestUrl({
        url: `${SITE}/api/scripts`,
        method: "POST",
        contentType: "application/json",
        body: JSON.stringify({ script: this.script, title: this.noteTitle, language: this.language, source: "web" }),
        throw: false,
      });
      return answer.status === 201 ? handed(answer.json) : null;
    } catch {
      return null;
    }
  }

  private show(link: Handed): void {
    this.contentEl.empty();
    this.contentEl.createEl("p", { text: this.words.phoneScan });
    if (link.qr) {
      const { path, size, margin } = link.qr;
      const svg = this.contentEl.createSvg("svg", { cls: "yapcam-qr", attr: { viewBox: `${-margin} ${-margin} ${size} ${size}`, role: "img", "aria-label": link.url } });
      svg.createSvg("rect", { attr: { x: -margin, y: -margin, width: size, height: size } });
      svg.createSvg("path", { attr: { d: path } });
    }
    this.contentEl.createEl("p").createEl("a", { text: link.url, href: link.url });
    new Setting(this.contentEl).addButton((button) =>
      button.setButtonText(this.words.copy).setCta().onClick(async () => {
        await navigator.clipboard.writeText(link.url);
        new Notice(this.words.copied);
      }),
    );
  }
}
