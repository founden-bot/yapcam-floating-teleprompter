/**
 * Single source of truth for video script timing, speaking pace presets, camera-readiness metrics, and client-side
 * share-link encoding (#s=<base64url>).
 *
 * Pure browser-safe functions (no Node-only imports), shared across:
 *   - src/lib/assistant-scripts.ts (MCP time_script & send_script_to_teleprompter)
 *   - src/components/WebPrompterClient.tsx (web teleprompter #s= fragment decoding/encoding)
 *   - src/components/ScriptTimerClient.tsx and /script-timer (public calculator and reference tables)
 */

/** A natural speaking pace to camera, in words a minute; the default across the teleprompters and MCP tools. */
export const SPEAKING_WPM = 150;

/** One-page printable pre-shoot teleprompter checklist and speaking-speed desk card (static PDF under public/). */
export const CHECKLIST_PDF_PATH = "/downloads/teleprompter-setup-checklist.pdf";

export const MIN_WPM = 60;
export const MAX_WPM = 260;

export type PacePreset = {
  id: string;
  label: string;
  wpm: number;
  note: string;
};

export const PACE_PRESETS: readonly PacePreset[] = [
  { id: "slow", label: "Thoughtful", wpm: 115, note: "Speeches, wedding toasts, measured delivery" },
  { id: "natural", label: "Natural", wpm: 135, note: "Course lessons, explainers, steady to camera" },
  { id: "conversational", label: "Conversational", wpm: 150, note: "YouTube videos, demos, everyday speaking" },
  { id: "energetic", label: "Short-form", wpm: 170, note: "TikTok, Reels, YouTube Shorts, punchy hooks" },
] as const;

export const TARGET_PRESETS: readonly { label: string; seconds: number; note: string }[] = [
  { label: "30 sec", seconds: 30, note: "Short hook or ad" },
  { label: "60 sec", seconds: 60, note: "Reel, Short or TikTok" },
  { label: "90 sec", seconds: 90, note: "Product demo" },
  { label: "3 min", seconds: 180, note: "Wedding toast or pitch" },
  { label: "5 min", seconds: 300, note: "YouTube or course lesson" },
  { label: "10 min", seconds: 600, note: "Deep-dive video" },
] as const;

/** The words a person will say: whitespace-separated tokens that hold a letter or a digit. */
export function countWords(script: string): number {
  return script.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

/** Scripts in languages written without spaces (Chinese, Japanese, Thai) are counted by characters instead: about
 *  this many characters make one spoken word's time. */
const CHARS_PER_WORD_UNSPACED = 2.5;

/** Effective spoken word count, accounting for unspaced CJK/Thai scripts. */
export function effectiveWordCount(script: string): number {
  const words = countWords(script);
  const unspaced = (script.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/gu) ?? []).length;
  return unspaced > words * 4 ? Math.round(unspaced / CHARS_PER_WORD_UNSPACED) : words;
}

/** Seconds to speak `wordCount` words at `wpm` words a minute. */
export function secondsForWordCount(wordCount: number, wpm = SPEAKING_WPM): number {
  const safeWpm = Math.max(MIN_WPM, Math.min(MAX_WPM, wpm));
  return Math.round((Math.max(0, wordCount) / safeWpm) * 60);
}

/** How long a script takes to say at `wpm` words a minute, in seconds. */
export function speakingSeconds(script: string, wpm = SPEAKING_WPM): number {
  const words = countWords(script);
  const unspaced = (script.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/gu) ?? []).length;
  const effective = unspaced > words * 4 ? unspaced / CHARS_PER_WORD_UNSPACED : words;
  return Math.round((effective / Math.max(MIN_WPM, Math.min(MAX_WPM, wpm))) * 60);
}

/** Target word capacity for `targetSeconds` at `wpm`. */
export function wordsForSeconds(targetSeconds: number, wpm = SPEAKING_WPM): number {
  const safeWpm = Math.max(MIN_WPM, Math.min(MAX_WPM, wpm));
  return Math.round((Math.max(0, targetSeconds) / 60) * safeWpm);
}

/** "45 seconds", "1 minute 30 seconds", "12 minutes". */
export function durationWords(seconds: number): string {
  if (seconds < 60) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const head = `${minutes} minute${minutes === 1 ? "" : "s"}`;
  if (minutes >= 10 || rest < 5) return head;
  return `${head} ${rest} second${rest === 1 ? "" : "s"}`;
}

/** "0:45", "1:30", "12:05". */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

/** Sentences longer than this force extra mid-sentence breaths on a teleprompter. */
export const LONG_SENTENCE_WORDS = 22;

export type ScriptAnalysis = {
  words: number;
  sentences: number;
  paragraphs: number;
  avgWordsPerSentence: number;
  longSentences: { text: string; words: number }[];
};

/** Camera-readiness breakdown for a written script. */
export function analyzeScript(script: string): ScriptAnalysis {
  const trimmed = script.trim();
  if (!trimmed) {
    return { words: 0, sentences: 0, paragraphs: 0, avgWordsPerSentence: 0, longSentences: [] };
  }
  const words = effectiveWordCount(trimmed);
  const paragraphs = trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length;
  const rawSentences = trimmed
    .replace(/\n+/g, " ")
    .split(/(?<=[.!?。！？])\s+/)
    .map((s) => s.trim())
    .filter((s) => countWords(s) > 0);
  const sentences = rawSentences.length || (words > 0 ? 1 : 0);
  const longSentences = rawSentences
    .map((text) => ({ text, words: effectiveWordCount(text) }))
    .filter((s) => s.words > LONG_SENTENCE_WORDS)
    .sort((a, b) => b.words - a.words);

  return {
    words,
    sentences,
    paragraphs,
    avgWordsPerSentence: sentences > 0 ? Math.round((words / sentences) * 10) / 10 : 0,
    longSentences,
  };
}

/** A script as the fragment of a share link: base64url of its UTF-8 text. Never sent to a server. */
export function scriptToFragment(script: string): string {
  let binary = "";
  new TextEncoder().encode(script).forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const MAX_FRAGMENT_CHARS = 50_000;

/** The script a share link carries, or null when it carries none or cannot be read. */
export function scriptFromFragment(value: string | null, maxChars = MAX_FRAGMENT_CHARS): string | null {
  if (!value) return null;
  try {
    const binary = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
    const text = new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
    return text.trim() ? text.slice(0, maxChars) : null;
  } catch {
    return null;
  }
}
