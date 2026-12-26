import { ItemView, TFile, setIcon, type ViewStateResult, type WorkspaceLeaf } from "obsidian";
import { FASTEST, SLOWEST, clock, countWords, linesOf, wordsToSay, type Line } from "./core";
import type YapCamTeleprompter from "./main";
import { fill } from "./words";

export const VIEW_TYPE = "yapcam-teleprompter";
const COUNTDOWN = 3;

/** The teleprompter: a note, or a part of one, that scrolls at the speed you speak. */
export class TeleprompterView extends ItemView {
  private path: string | null = null;
  /** The words handed over from a selection; null for a whole note, which stays in step with its edits. */
  private part: string | null = null;
  private lines: Line[] = [];
  private stage!: HTMLElement;
  private column!: HTMLElement;
  private count!: HTMLElement;
  private left!: HTMLElement;
  private pace!: HTMLElement;
  private play!: HTMLElement;
  private running = false;
  private position = 0;
  private lastFrame = 0;
  private frame = 0;
  private timer = 0;

  constructor(leaf: WorkspaceLeaf, private plugin: YapCamTeleprompter) {
    super(leaf);
    this.icon = "scroll-text";
    this.navigation = false;
  }

  getViewType(): string {
    return VIEW_TYPE;
  }

  getDisplayText(): string {
    return this.plugin.words.view;
  }

  getState(): Record<string, unknown> {
    return { path: this.path, part: this.part };
  }

  async setState(state: unknown, result: ViewStateResult): Promise<void> {
    const { path, part } = (state ?? {}) as { path?: unknown; part?: unknown };
    this.path = typeof path === "string" ? path : null;
    this.part = typeof part === "string" ? part : null;
    await super.setState(state, result);
    this.position = 0;
    this.stop();
    await this.showNote();
  }

  /** The words now in the teleprompter, for the browser and the phone. */
  get script(): string {
    return wordsToSay(this.lines);
  }

  async onOpen(): Promise<void> {
    const { words } = this.plugin;
    this.contentEl.empty();
    this.contentEl.addClass("yapcam-teleprompter");
    this.stage = this.contentEl.createDiv({ cls: "yapcam-stage", attr: { tabindex: "0" } });
    this.column = this.stage.createDiv({ cls: "yapcam-column" });
    this.count = this.contentEl.createDiv({ cls: "yapcam-count" });
    this.registerDomEvent(this.stage, "scroll", () => {
      // The reader's own scroll: carry on from there.
      if (Math.abs(this.stage.scrollTop - this.position) > 2) this.position = this.stage.scrollTop;
      this.showTime();
    });
    this.registerDomEvent(this.stage, "click", () => this.toggle());
    this.registerDomEvent(this.contentEl, "keydown", (event) => this.key(event));

    const bar = this.contentEl.createDiv({ cls: "yapcam-bar" });
    const button = (icon: string, label: string, act: () => void) => {
      const el = bar.createEl("button", { cls: "clickable-icon", attr: { "aria-label": label, type: "button" } });
      setIcon(el, icon);
      this.registerDomEvent(el, "click", act);
      return el;
    };
    this.play = button("play", words.start, () => this.toggle());
    button("rotate-ccw", words.again, () => this.restart());
    button("minus", words.slower, () => this.changePace(-10));
    this.pace = bar.createSpan({ cls: "yapcam-pace" });
    button("plus", words.faster, () => this.changePace(10));
    button("a-arrow-down", words.smaller, () => this.changeSize(-4));
    button("a-arrow-up", words.larger, () => this.changeSize(4));
    button("flip-horizontal-2", words.mirror, () => void this.plugin.change({ mirror: !this.plugin.settings.mirror }));
    button("mic", words.browser, () => void this.plugin.openInBrowser(this.script));
    button("smartphone", words.phone, () => this.plugin.sendToPhone(this.script, this.title));
    this.left = bar.createSpan({ cls: "yapcam-left" });

    this.registerEvent(this.app.vault.on("modify", (file) => {
      if (this.part === null && file.path === this.path) void this.showNote();
    }));
    this.registerEvent(this.app.vault.on("rename", (file, before) => {
      if (before === this.path) this.path = file.path;
    }));
    this.look();
    await this.showNote();
  }

  async onClose(): Promise<void> {
    this.stop();
  }

  /** Puts the keyboard on the text, so Space starts it. */
  focus(): void {
    this.stage.focus({ preventScroll: true });
  }

  private key(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // Space on a button presses that button.
    if (event.key === " " && event.target !== this.stage) return;
    const act = {
      " ": () => this.toggle(),
      ArrowUp: () => this.changePace(10),
      ArrowDown: () => this.changePace(-10),
      Home: () => this.restart(),
      "+": () => this.changeSize(4),
      "=": () => this.changeSize(4),
      "-": () => this.changeSize(-4),
    }[event.key];
    if (!act) return;
    event.preventDefault();
    event.stopPropagation();
    act();
  }

  /** Settings changed: show them at once, holding the place in the text. */
  look(): void {
    if (!this.column) return;
    const { size, width, mirror, headings, wpm } = this.plugin.settings;
    const range = this.range();
    const share = range > 0 ? this.position / range : 0;
    this.contentEl.setCssProps({ "--yapcam-size": `${size}px`, "--yapcam-width": `${width}%` });
    this.stage.toggleClass("is-mirrored", mirror);
    this.stage.toggleClass("hides-headings", !headings);
    this.pace.setText(String(wpm));
    this.pace.setAttr("aria-label", fill(this.plugin.words.pace, { wpm }));
    this.moveTo(share * this.range());
    this.showTime();
  }

  private get title(): string {
    return this.path?.split("/").pop()?.replace(/\.md$/, "") ?? "";
  }

  private async showNote(): Promise<void> {
    if (!this.column) return;
    let markdown = this.part ?? "";
    if (this.part === null && this.path) {
      const file = this.app.vault.getAbstractFileByPath(this.path);
      if (file instanceof TFile) markdown = await this.app.vault.cachedRead(file);
    }
    this.lines = linesOf(markdown);
    this.column.empty();
    for (const line of this.lines) this.column.createEl("p", { text: line.text, cls: line.heading ? "yapcam-heading" : "" });
    if (!this.script) this.column.createEl("p", { text: this.plugin.words.empty, cls: "yapcam-heading is-empty" });
    this.moveTo(Math.min(this.position, this.range()));
    this.showTime();
  }

  /** How far the text scrolls, from its first line at the reading line to its last. */
  private range(): number {
    return Math.max(0, this.stage.scrollHeight - this.stage.clientHeight);
  }

  private moveTo(position: number): void {
    this.position = position;
    this.stage.scrollTop = position;
  }

  private get seconds(): number {
    return (countWords(this.script) / this.plugin.settings.wpm) * 60;
  }

  private showTime(): void {
    const range = this.range();
    const rest = range > 0 ? 1 - this.position / range : 1;
    this.left.setText(fill(this.plugin.words.left, { time: clock(this.seconds * Math.max(0, rest)) }));
  }

  toggle(): void {
    if (this.running || this.timer) this.stop();
    else if (this.script) this.begin();
  }

  private begin(): void {
    if (this.position >= this.range() - 1) this.moveTo(0);
    this.showPlay(true);
    if (!this.plugin.settings.countdown) return this.run();
    const { win } = this.contentEl;
    let at = COUNTDOWN;
    this.count.setText(String(at));
    this.timer = win.setInterval(() => {
      at -= 1;
      this.count.setText(at > 0 ? String(at) : "");
      if (at > 0) return;
      win.clearInterval(this.timer);
      this.timer = 0;
      this.run();
    }, 1000);
  }

  private run(): void {
    this.running = true;
    this.lastFrame = 0;
    const { win } = this.contentEl;
    const step = (now: number) => {
      if (!this.running) return;
      const range = this.range();
      if (this.lastFrame && this.seconds > 0) this.moveTo(Math.min(range, this.position + ((now - this.lastFrame) / 1000) * (range / this.seconds)));
      this.lastFrame = now;
      this.showTime();
      if (this.position >= range) this.stop();
      else this.frame = win.requestAnimationFrame(step);
    };
    this.frame = win.requestAnimationFrame(step);
  }

  private stop(): void {
    const { win } = this.contentEl;
    if (this.timer) win.clearInterval(this.timer);
    if (this.frame) win.cancelAnimationFrame(this.frame);
    this.timer = this.frame = 0;
    this.running = false;
    this.count?.setText("");
    if (this.play) this.showPlay(false);
  }

  private showPlay(going: boolean): void {
    setIcon(this.play, going ? "pause" : "play");
    this.play.setAttr("aria-label", going ? this.plugin.words.pause : this.plugin.words.start);
  }

  restart(): void {
    this.stop();
    this.moveTo(0);
    this.showTime();
  }

  private changePace(by: number): void {
    void this.plugin.change({ wpm: Math.min(FASTEST, Math.max(SLOWEST, this.plugin.settings.wpm + by)) });
  }

  private changeSize(by: number): void {
    void this.plugin.change({ size: Math.min(96, Math.max(20, this.plugin.settings.size + by)) });
  }
}
