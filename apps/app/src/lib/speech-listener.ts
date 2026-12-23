/**
 * Hearing a reader through the browser's own speech recognition: the languages it is asked to listen in, and one
 * listener that keeps going through pauses and says plainly why it cannot when it cannot.
 *
 * The web teleprompter (WebPrompterClient) and the page that listens for the OBS dock (/listen) read the languages and
 * the recognizer's types from here. Where the reader is in the script is a separate question (src/lib/voice-follow.ts).
 */

/** All 33 Follow voice languages matching the iOS app (src/lib/follow-voice.ts), with BCP-47 tags for Web Speech API. */
export const SPEECH_LANGUAGES = [
  { value: "en-US", label: "English" },
  { value: "es-ES", label: "Spanish (Español)" },
  { value: "pt-BR", label: "Portuguese (Português)" },
  { value: "fr-FR", label: "French (Français)" },
  { value: "de-DE", label: "German (Deutsch)" },
  { value: "it-IT", label: "Italian (Italiano)" },
  { value: "nl-NL", label: "Dutch (Nederlands)" },
  { value: "ja-JP", label: "Japanese (日本語)" },
  { value: "ko-KR", label: "Korean (한국어)" },
  { value: "zh-CN", label: "Chinese Simplified (简体中文)" },
  { value: "zh-TW", label: "Chinese Traditional (繁體中文)" },
  { value: "zh-HK", label: "Cantonese (廣東話)" },
  { value: "ru-RU", label: "Russian (Русский)" },
  { value: "uk-UA", label: "Ukrainian (Українська)" },
  { value: "pl-PL", label: "Polish (Polski)" },
  { value: "cs-CZ", label: "Czech (Čeština)" },
  { value: "sk-SK", label: "Slovak (Slovenčina)" },
  { value: "hu-HU", label: "Hungarian (Magyar)" },
  { value: "ro-RO", label: "Romanian (Română)" },
  { value: "hr-HR", label: "Croatian (Hrvatski)" },
  { value: "el-GR", label: "Greek (Ελληνικά)" },
  { value: "tr-TR", label: "Turkish (Türkçe)" },
  { value: "sv-SE", label: "Swedish (Svenska)" },
  { value: "da-DK", label: "Danish (Dansk)" },
  { value: "nb-NO", label: "Norwegian (Norsk)" },
  { value: "fi-FI", label: "Finnish (Suomi)" },
  { value: "ca-ES", label: "Catalan (Català)" },
  { value: "id-ID", label: "Indonesian (Bahasa Indonesia)" },
  { value: "ms-MY", label: "Malay (Bahasa Melayu)" },
  { value: "vi-VN", label: "Vietnamese (Tiếng Việt)" },
  { value: "th-TH", label: "Thai (ไทย)" },
  { value: "ar-SA", label: "Arabic (العربية)" },
  { value: "he-IL", label: "Hebrew (עברית)" },
  { value: "hi-IN", label: "Hindi (हिन्दी)" },
];

interface RecognitionResult { readonly isFinal: boolean; readonly length: number; readonly [index: number]: { readonly transcript: string } }
interface RecognitionEvent { readonly resultIndex: number; readonly results: { readonly length: number; readonly [index: number]: RecognitionResult } }
export interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  processLocally?: boolean;
  onstart?: (() => void) | null;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { readonly error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
export interface RecognitionConstructor {
  new (): Recognition;
  available?: (options: { langs: string[]; processLocally: boolean }) => Promise<string>;
}

export function recognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function languageFor(browserLanguage: string): string {
  const norm = browserLanguage.replace("_", "-").toLowerCase();
  const exact = SPEECH_LANGUAGES.find((l) => l.value.toLowerCase() === norm);
  if (exact) return exact.value;
  if (norm === "zh-hant" || norm === "zh-tw") return "zh-TW";
  if (norm === "zh-hk" || norm === "yue") return "zh-HK";
  if (norm === "zh-hans" || norm === "zh") return "zh-CN";
  if (norm === "no" || norm.startsWith("no-")) return "nb-NO";
  if (norm === "iw" || norm.startsWith("iw-")) return "he-IL";
  const prefix = norm.slice(0, 2);
  return SPEECH_LANGUAGES.find((l) => l.value.toLowerCase().startsWith(`${prefix}-`))?.value ?? "en-US";
}

export type SpeechProblem = "unsupported" | "blocked" | "no-mic" | "failed";

/** The end of what was heard, enough to place a reader: the last dozen words, or characters where words are not spaced. */
function newest(transcript: string): string {
  return transcript.trim().split(/\s+/).slice(-12).join(" ").slice(-160);
}

/**
 * Listens until told to stop. A recognizer ends by itself after a silence, so it is started again each time; one that
 * keeps ending at once cannot listen here and is reported instead of being restarted for ever.
 * Call `start` straight from a press: Safari only opens the microphone from one.
 */
export class SpeechListener {
  private recognition: Recognition | null = null;
  private startedAt = 0;
  private quickEnds = 0;

  constructor(
    private readonly on: {
      heard(text: string): void;
      listening(onDevice: boolean): void;
      problem(problem: SpeechProblem): void;
    },
  ) {}

  get running(): boolean {
    return this.recognition !== null;
  }

  start(language: string): void {
    this.stop();
    const Constructor = recognitionConstructor();
    if (!Constructor) {
      this.on.problem("unsupported");
      return;
    }
    let recognition: Recognition;
    try {
      recognition = new Constructor();
      recognition.lang = language;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
    } catch {
      this.on.problem("failed");
      return;
    }
    this.recognition = recognition;
    this.quickEnds = 0;
    if (Constructor.available) void this.preferOnDevice(Constructor, recognition, language);
    else this.begin(recognition, false);
  }

  /** Listens on the device itself where the browser has the language installed; otherwise with its usual service. */
  private async preferOnDevice(Constructor: RecognitionConstructor, recognition: Recognition, language: string): Promise<void> {
    let local = false;
    try {
      const availability = await Promise.race([
        Constructor.available?.({ langs: [language], processLocally: true }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      local = availability === "available";
      if (local) recognition.processLocally = true;
    } catch {
      local = false;
    }
    if (this.recognition === recognition) this.begin(recognition, local);
  }

  private begin(recognition: Recognition, onDevice: boolean): void {
    let told = false;
    // The recognizer starts only once the person has allowed the microphone.
    recognition.onstart = () => {
      if (told || this.recognition !== recognition) return;
      told = true;
      this.on.listening(onDevice);
    };
    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = Math.max(0, event.results.length - 3); i < event.results.length; i++) transcript += ` ${event.results[i][0]?.transcript ?? ""}`;
      this.quickEnds = 0;
      const text = newest(transcript);
      if (text) this.on.heard(text);
    };
    recognition.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      if (this.recognition !== recognition) return;
      this.stop();
      this.on.problem(
        event.error === "not-allowed" || event.error === "service-not-allowed" ? "blocked" : event.error === "audio-capture" ? "no-mic" : "failed",
      );
    };
    recognition.onend = () => {
      if (this.recognition !== recognition) return;
      this.quickEnds = Date.now() - this.startedAt < 1000 ? this.quickEnds + 1 : 0;
      if (this.quickEnds >= 6) {
        this.stop();
        this.on.problem("failed");
        return;
      }
      if (this.quickEnds) setTimeout(() => this.run(recognition), 250 * this.quickEnds);
      else this.run(recognition);
    };
    this.run(recognition);
  }

  private run(recognition: Recognition): void {
    if (this.recognition !== recognition) return;
    try {
      this.startedAt = Date.now();
      recognition.start();
    } catch {
      this.stop();
      this.on.problem("failed");
    }
  }

  stop(): void {
    const recognition = this.recognition;
    this.recognition = null;
    if (!recognition) return;
    recognition.onstart = recognition.onend = recognition.onerror = recognition.onresult = null;
    try {
      recognition.abort();
    } catch {
      // Already stopped.
    }
  }
}
