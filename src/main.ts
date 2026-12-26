import { MarkdownView, Notice, Platform, Plugin, PluginSettingTab, debounce, getLanguage, type App, type SettingDefinitionItem, type WorkspaceLeaf } from "obsidian";
import { FASTEST, LINK_LIMIT, SLOWEST, browserLink, clock, linesOf, scriptMarkdown, secondsAloud, wordsToSay } from "./core";
import { PhoneModal, ScriptPicker } from "./modals";
import { TeleprompterView, VIEW_TYPE } from "./view";
import { LANGUAGES, SCRIPTS, fill, languageFor, wordsIn, type Language, type Script, type Words } from "./words";

export interface Settings {
  /** Empty until chosen: Obsidian's own language, or English. */
  language: Language | "";
  wpm: number;
  size: number;
  width: number;
  mirror: boolean;
  window: boolean;
  headings: boolean;
  notes: boolean;
  time: boolean;
  countdown: boolean;
}

const DEFAULTS: Settings = {
  language: "",
  wpm: 150,
  size: 40,
  width: 70,
  mirror: false,
  window: false,
  headings: true,
  notes: false,
  time: true,
  countdown: true,
};

export default class YapCamTeleprompter extends Plugin {
  settings: Settings = DEFAULTS;
  /** The plugin speaks Obsidian's language, where it has it. */
  words: Words = wordsIn("en");
  private status: HTMLElement | null = null;

  async onload(): Promise<void> {
    this.words = wordsIn(languageFor(getLanguage()));
    this.settings = { ...DEFAULTS, ...((await this.loadData()) as Partial<Settings> | null) };
    const { words } = this;

    this.registerView(VIEW_TYPE, (leaf) => new TeleprompterView(leaf, this));
    this.addSettingTab(new Tab(this.app, this));
    this.addRibbonIcon("scroll-text", words.read, () => void this.readNote());
    this.addCommand({ id: "read-note", name: words.read, callback: () => void this.readNote() });
    this.addCommand({
      id: "read-selection",
      name: words.readSelection,
      editorCheckCallback: (checking, editor, context) => {
        const selection = editor.getSelection();
        if (!selection.trim()) return false;
        if (!checking) void this.open(context.file?.path ?? null, selection);
        return true;
      },
    });
    this.addCommand({ id: "insert-script", name: words.insert, callback: () => this.pickScript() });
    this.addCommand({ id: "follow-voice", name: words.browser, callback: () => void this.withNote((text) => void this.openInBrowser(text)) });
    this.addCommand({ id: "send-to-phone", name: words.phone, callback: () => void this.withNote((text, title) => this.sendToPhone(text, title)) });
    this.registerEvent(this.app.workspace.on("editor-menu", (menu, editor, context) => {
      const selection = editor.getSelection();
      menu.addItem((item) => item.setTitle(words.readSelection).setIcon("scroll-text").onClick(() => void this.open(context.file?.path ?? null, selection.trim() ? selection : null)));
    }));

    this.status = this.addStatusBarItem();
    const time = debounce(() => void this.showTime(), 400, true);
    this.registerEvent(this.app.workspace.on("active-leaf-change", time));
    this.registerEvent(this.app.workspace.on("editor-change", time));
    this.app.workspace.onLayoutReady(time);
  }

  get language(): Language {
    return this.settings.language || languageFor(getLanguage());
  }

  /** Saves a setting and shows it in every open teleprompter. */
  async change(some: Partial<Settings>): Promise<void> {
    this.settings = { ...this.settings, ...some };
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof TeleprompterView) leaf.view.look();
    void this.showTime();
    await this.saveData(this.settings);
  }

  async openInBrowser(script: string): Promise<void> {
    if (!script.trim()) return void new Notice(this.words.empty);
    const link = browserLink(script, this.language);
    if (link.length <= (Platform.isWin ? LINK_LIMIT.windows : LINK_LIMIT.others)) return void window.open(link);
    await navigator.clipboard.writeText(script);
    window.open(browserLink("", this.language));
    new Notice(this.words.tooLong, 12000);
  }

  sendToPhone(script: string, title: string): void {
    if (script.trim()) new PhoneModal(this.app, this.words, script, title, this.language).open();
    else new Notice(this.words.empty);
  }

  private async readNote(): Promise<void> {
    const file = this.app.workspace.getActiveFile();
    if (file?.extension === "md") await this.open(file.path, null);
    else new Notice(this.words.noNote);
  }

  private async withNote(act: (text: string, title: string) => void): Promise<void> {
    const file = this.app.workspace.getActiveFile();
    if (file?.extension !== "md") return void new Notice(this.words.noNote);
    act(wordsToSay(linesOf(await this.app.vault.cachedRead(file))), file.basename);
  }

  /** Opens a note, or a part of it, in the teleprompter already open or a new one. */
  private async open(path: string | null, part: string | null): Promise<void> {
    const { workspace } = this.app;
    const leaf: WorkspaceLeaf = workspace.getLeavesOfType(VIEW_TYPE)[0]
      ?? (this.settings.window && Platform.isDesktopApp ? workspace.openPopoutLeaf() : workspace.getLeaf("tab"));
    await leaf.setViewState({ type: VIEW_TYPE, active: true, state: { path, part } });
    await workspace.revealLeaf(leaf);
    if (leaf.view instanceof TeleprompterView) leaf.view.focus();
  }

  private pickScript(): void {
    new ScriptPicker(this.app, this.words, SCRIPTS[this.language], this.settings.wpm, (script) => void this.insert(script)).open();
  }

  /** Into the note at the cursor, or a new note when none is open for writing. */
  private async insert(script: Script): Promise<void> {
    const text = scriptMarkdown(script, this.settings.notes);
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (view && view.getMode() === "source") {
      view.editor.replaceSelection(text);
      return;
    }
    const folder = this.app.fileManager.getNewFileParent(this.app.workspace.getActiveFile()?.path ?? "");
    const name = script.name.replace(/[\\/:*?"<>|#^[\]]/g, " ").trim();
    const at = (number: number) => `${folder.isRoot() ? "" : `${folder.path}/`}${name}${number ? ` ${number}` : ""}.md`;
    let number = 0;
    while (this.app.vault.getAbstractFileByPath(at(number))) number += 1;
    const file = await this.app.vault.create(at(number), text);
    await this.app.workspace.getLeaf(false).openFile(file);
  }

  private async showTime(): Promise<void> {
    if (!this.status) return;
    const file = this.app.workspace.getActiveFile();
    const open = this.app.workspace.getActiveViewOfType(MarkdownView);
    let seconds = 0;
    if (this.settings.time && file?.extension === "md") {
      const text = open?.file === file ? open.getViewData() : await this.app.vault.cachedRead(file);
      seconds = secondsAloud(wordsToSay(linesOf(text)), this.settings.wpm);
    }
    this.status.setText(seconds > 0 ? fill(this.words.aloud, { time: clock(seconds) }) : "");
    this.status.toggle(seconds > 0);
  }
}

class Tab extends PluginSettingTab {
  constructor(app: App, private yapcam: YapCamTeleprompter) {
    super(app, yapcam);
  }

  getControlValue(key: string): unknown {
    return key === "language" ? this.yapcam.language : this.yapcam.settings[key as keyof Settings];
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    await this.yapcam.change({ [key]: value });
  }

  getSettingDefinitions(): SettingDefinitionItem<keyof Settings>[] {
    const { words } = this.yapcam;
    return [
      { name: words.setLanguage, desc: words.setLanguageDesc, control: { type: "dropdown", key: "language", options: { ...LANGUAGES } } },
      { name: words.setPace, desc: words.setPaceDesc, control: { type: "slider", key: "wpm", min: SLOWEST, max: FASTEST, step: 5 } },
      { name: words.setSize, control: { type: "slider", key: "size", min: 20, max: 96, step: 2 } },
      { name: words.setWidth, desc: words.setWidthDesc, control: { type: "slider", key: "width", min: 30, max: 100, step: 5 } },
      { name: words.mirror, control: { type: "toggle", key: "mirror" } },
      { name: words.countdown, control: { type: "toggle", key: "countdown" } },
      { name: words.setHeadings, desc: words.setHeadingsDesc, control: { type: "toggle", key: "headings" } },
      { name: words.setWindow, desc: words.setWindowDesc, visible: Platform.isDesktopApp, control: { type: "toggle", key: "window" } },
      { name: words.setNotes, desc: words.setNotesDesc, control: { type: "toggle", key: "notes" } },
      { name: words.setTime, desc: words.setTimeDesc, visible: Platform.isDesktop, control: { type: "toggle", key: "time" } },
    ];
  }
}
