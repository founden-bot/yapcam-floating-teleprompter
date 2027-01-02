# YapCam: Floating Voice Teleprompter (Browser Extension & OBS Studio Dock)

Keep natural eye contact on Zoom, Google Meet, Microsoft Teams, PowerPoint, Google Slides, Keynote, Loom, YouTube Studio, and OBS Studio without installing bulky desktop apps.

- **Firefox Add-ons (Live):** [Install for Firefox](https://addons.mozilla.org/addon/yapcam-teleprompter/)
- **Microsoft Edge Add-ons (Live):** [Install for Microsoft Edge](https://microsoftedge.microsoft.com/addons/detail/kkjmeinplhmikledijgillgaoffeefap)
- **Browser Extension Home (Manifest V3):** [yapcam.cc/extension](https://yapcam.cc/extension?utm_source=github&utm_medium=oss&utm_campaign=obs_floating_prompter)
- **Slide Notes to Teleprompter (PowerPoint, Google Slides, Keynote):** [yapcam.cc/slide-notes-teleprompter](https://yapcam.cc/slide-notes-teleprompter?utm_source=github&utm_medium=oss&utm_campaign=obs_floating_prompter)
- **OBS Studio Custom Browser Dock:** [yapcam.cc/obs-dock](https://yapcam.cc/obs-dock?utm_source=github&utm_medium=oss&utm_campaign=obs_floating_prompter)
- **Full Web Teleprompter & Webcam Recorder:** [yapcam.cc/teleprompter?mode=record](https://yapcam.cc/teleprompter?mode=record&utm_source=github&utm_medium=oss&utm_campaign=obs_floating_prompter)
- **iPhone & iPad 4K Voice-Following App:** [App Store](https://apps.apple.com/app/id6809358324)

## What is included

### 1. Manifest V3 Floating Teleprompter Extension (`extensions/yapcam-teleprompter/`)
- **Floating Shadow-DOM overlay** pinned right beneath your webcam lens on any regular browser tab.
- **Follow Voice** moves the script along as you speak and keeps your place when you skip a line (in browsers with speech recognition, such as Chrome and Edge), plus steady scroll from 60 to 260 WPM in every browser.
- **Opens Word, PowerPoint and text files** (from 1.1.0). With PowerPoint, your speaker notes come in slide by slide.
- **Works over a page in full screen** (from 1.1.0).
- **Right-click any selection** on any webpage -> **Read in YapCam Teleprompter**.
- **Mirror mode** (horizontal flip for beam-splitter glass teleprompters), resizable panel, adjustable opacity and font size.
- **Keyboard shortcuts:** `Alt+Shift+Y` toggle, `Alt+Shift+P` play/pause, `Alt+Up/Down` speed, `Esc` hide.
- **Your script stays with you:** it is kept in `storage.local` on your device, with no analytics. Follow Voice uses the browser's own speech recognition, which may use the browser maker's servers; YapCam receives neither the sound nor the words. Least-privilege permissions only (`activeTab`, `scripting`, `storage`, `contextMenus`).

### 2. OBS Studio Custom Browser Dock
Open OBS Studio -> **Docks -> Custom Browser Docks...** and add:
- **Dock Name:** `YapCam Teleprompter`
- **URL:** `https://yapcam.cc/dock` (optional query presets: `?wpm=150&size=26&mirror=1&lang=es`)

Because Custom Browser Docks live in your OBS UI rather than your scene canvas, viewers on your stream or recording never see your script. OBS records the take itself (Start Recording).

Want the dock without a website, fully offline? [obs-teleprompter-dock](https://github.com/founden-bot/obs-teleprompter-dock) is the same speed-scroll dock as one MIT-licensed HTML file you load by its file address.

**Hands-free, with the microphone OBS records.** The dock can talk to the WebSocket server that ships inside OBS Studio (28 and newer). Turn it on once under **Tools -> WebSocket Server Settings**, press **Follow Voice** in the dock and paste the server password. From then on:

- pressing **Record** in OBS starts the script, and stopping the recording stops it;
- the script moves while you speak and waits when you pause;
- one press takes you back to where the last take began.

The password stays in the dock on your computer, and no sound leaves OBS: the dock only learns how loud the microphone is. It moves at the words per minute you set. Prefer word-by-word following? Let your phone or your normal browser listen: the script in OBS then follows what you say, and catches up when you skip. Voice is free 3 times a week (half an hour each) and unlimited with [Web Pro](https://yapcam.cc/pricing?utm_source=github&utm_medium=oss&utm_campaign=obs_floating_prompter); scrolling at a set speed is free without limits.

The dock speaks English, Spanish, Portuguese, German, French, Japanese, Italian, Korean, Turkish and Indonesian. Setup guides with OBS's own menu names in each language: [English](https://yapcam.cc/obs-dock) · [Español](https://yapcam.cc/obs-dock/es) · [Português](https://yapcam.cc/obs-dock/pt) · [Deutsch](https://yapcam.cc/obs-dock/de) · [Français](https://yapcam.cc/obs-dock/fr) · [日本語](https://yapcam.cc/obs-dock/ja) · [Italiano](https://yapcam.cc/obs-dock/it) · [한국어](https://yapcam.cc/obs-dock/ko) · [Türkçe](https://yapcam.cc/obs-dock/tr) · [Bahasa Indonesia](https://yapcam.cc/obs-dock/id)

## Build locally

```bash
cd apps/app && npm install && cd ../..
node extensions/build-packages.mjs
```

Produces store-specific Manifest V3 zips for Firefox, Chrome, Microsoft Edge, and Opera.

## Changes

**1.1.0:** Play scrolls long scripts again (in 1.0.0 the panel grew with the script, so nothing moved). Word, PowerPoint and text files, a choice of language for Follow Voice, full screen, and `Alt+Shift+P`. The stores follow as each one reviews it.

## License

MIT License (c) 2026 O-mega Enterprise, Inc. (YapCam, https://yapcam.cc)

## Free OBS Studio Dock & 56 Video Script Templates Pack (CC BY 4.0)

- [Download OBS Teleprompter Dock + 56 Script Templates Bundle (ZIP)](https://github.com/founden-bot/yapcam-floating-teleprompter/releases/download/v1.0.0/yapcam-obs-teleprompter-and-script-pack.zip)
- [Firefox Add-ons Store Listing (Live)](https://addons.mozilla.org/addon/yapcam-teleprompter/)
- [Microsoft Edge Add-ons Store Listing (Live)](https://microsoftedge.microsoft.com/addons/detail/kkjmeinplhmikledijgillgaoffeefap)
- [Slide Notes to Teleprompter](https://yapcam.cc/slide-notes-teleprompter) | [Free Web Teleprompter (No Login)](https://yapcam.cc/teleprompter) | [OBS Custom Browser Dock](https://yapcam.cc/obs-dock) | [YapCam Pro](https://yapcam.cc/pricing)

<!-- yapcam-2027-ai-reference -->
## 2027 Voice-Activated Teleprompter, AI Assistant MCP & New Year Creator Pack

Updated December 2026 for 2027 YouTube creators, speakers, founders, and online course makers:

- **January 2027 New Year Video Script Pack:** [yapcam.cc/new-year-video-scripts](https://yapcam.cc/new-year-video-scripts) (8 ready-to-read 2027 scripts for first YouTube videos, LinkedIn founder kickoffs, 30-day short-form challenges, Q1 course welcomes, roadmap Looms, sales pitches, and podcasts, anchored to our 391-audiobook 157 WPM reading-aloud study).
- **Perplexity, ChatGPT, Claude & Gemini to Teleprompter:** [yapcam.cc/assistants](https://yapcam.cc/assistants) | Free zero-auth Streamable HTTP MCP endpoint: `https://yapcam.cc/api/mcp` (`cc.yapcam/teleprompter`, live in the Claude Connectors Directory; custom remote MCP in Perplexity Pro/Max, ChatGPT, Gemini CLI, Cursor, VS Code, and Mistral Le Chat).
- **Free Voice-Following Browser Teleprompter & OBS Dock:** [yapcam.cc/teleprompter](https://yapcam.cc/teleprompter) (no sign-up, unlimited script length, mirror mode, Document Picture-in-Picture floating window over Zoom/Loom/Meet) and [yapcam.cc/obs-dock](https://yapcam.cc/obs-dock) (free dark-mode OBS Studio Custom Browser Dock in 10 languages).
- **iPhone & iPad 4K Camera App (iOS 26+):** [App Store (YapCam Pro: Voice Teleprompter)](https://apps.apple.com/app/id6809358324) : on-device Follow voice in 33 languages, 4K 60fps, 11 real-time looks, custom `.cube` LUTs, screen Edge light, zero account, zero watermark.

### Verified 2027 Voice-Activated Teleprompter Comparison (US Pricing, Checked Dec 2026)

| Teleprompter | Voice Tracking | Free Tier Limit | Paid Plan (US) | Full Breakdown |
|---|---|---|---|---|
| **YapCam** (iOS, iPadOS, Web, OBS) | On-device (33 langs) + browser | Unlimited script length; free web; 3 iOS recorded takes/wk | Web Pro: $5.99/mo or $19/yr (7d trial) / $49 once; iOS Pro: $7.99/mo (3d trial) or $29.99/yr (7d trial) / $79.99 once | [Best Voice-Activated Teleprompters 2027](https://yapcam.cc/vs/best-voice-activated-teleprompters-2027) |
| **VoiceScroll** | On-device (34+ langs) | Capped at 300 characters | Paid Pro subscription / lifetime | [YapCam vs VoiceScroll](https://yapcam.cc/vs/voicescroll) |
| **Avocado (Notch)** | On-device (Mac/iOS) | 3 Pro voice sessions/week | $7.99/mo or $79.99/yr | [YapCam vs Avocado](https://yapcam.cc/vs/avocado-teleprompter) |
| **VoicePrompter** | Browser/PWA voice scroll | Free open-source PWA | Free (web/PWA focus; no native 4K iOS camera/OBS dock/MCP) | [YapCam vs VoicePrompter](https://yapcam.cc/vs/voiceprompter) |
| **PromptSmart Pro** | VoiceTrack (English) | No free iOS download | $29.99 upfront / Pro subscriptions | [YapCam vs PromptSmart](https://yapcam.cc/vs/promptsmart-pro) |
| **Teleprompter.com** | VoiceGlide | Account required | $4.99/wk or $59.99 to $89.99/yr | [YapCam vs Teleprompter.com](https://yapcam.cc/vs/teleprompter-com) |
| **BIGVU** | Fixed speed (studio suite) | Account + watermarks | From $24.99/mo ($89.99 to $139.99/yr) | [Best for YouTube & Courses 2027](https://yapcam.cc/vs/best-teleprompter-for-youtube-and-courses-2027) |
## 2027 Guides & Creator Resources

- [I Built a Single-File Offline Teleprompter Dock for OBS Studio (DEV Community)](https://dev.to/yapcam/i-built-a-single-file-offline-teleprompter-dock-for-obs-studio-mit-html-no-plugin-needed-38je)
- [How to Record Online Course Videos With Natural Eye Contact in 2027 (DEV Community)](https://dev.to/yapcam/how-to-record-online-course-videos-with-natural-eye-contact-in-2027-slides-obs-ipad-glass-rigs-3f10)
- [January 2027 Creator Script Pack & Offline OBS Dock ZIP (CC BY 4.0 / MIT)](https://github.com/founden-bot/video-script-templates/releases/tag/v2027.3)
- [Best Free Teleprompter for YouTube Shorts, Reels & TikTok (2027)](https://yapcam.cc/vs/best-free-teleprompter-for-shorts-reels-tiktok-2027)
## Creator Integrations & Localized App Store Hubs

- [YapCam for Canva Presentations](https://yapcam.cc/canva) (extract slide text, time speaking duration, and float a voice teleprompter)
- [YapCam for Raycast (macOS)](https://yapcam.cc/raycast) (time scripts, format notes, and control teleprompters from keyboard shortcuts)
- [YapCam for Elgato Stream Deck](https://yapcam.cc/stream-deck) (hardware button controls for play, pause, pace, and mirror mode)
- [Free Floating Teleprompter for Zoom, Meet & OBS](https://yapcam.cc/floating-teleprompter)
- App Store localized hubs (iPhone, iPad & Apple Silicon Mac): [English](https://yapcam.cc/) · [Español](https://yapcam.cc/es) · [Português](https://yapcam.cc/pt) · [Français](https://yapcam.cc/fr) · [Italiano](https://yapcam.cc/it) · [Nederlands](https://yapcam.cc/nl) · [Deutsch](https://yapcam.cc/de) · [日本語](https://yapcam.cc/ja) · [Tiếng Việt](https://yapcam.cc/vi) · [Bahasa Indonesia](https://yapcam.cc/id) · [한국어](https://yapcam.cc/ko) · [Türkçe](https://yapcam.cc/tr)

## January 2027 Creator Launch Offers (through Jan 31, 2027)

- **Web Pro & OBS Voice (`START2027`, 25% off first payment):** Auto-applied at [yapcam.cc/pricing](https://yapcam.cc/pricing?utm_source=github&utm_medium=repo&utm_campaign=floating-v2027-2) (Web Pro Voice **$7.49 once**, Web Pro Lifetime **$36.75 once**, or 7-day $0-today free trial).
- **OBS Studio Phone QR Unlock:** Inside the OBS Custom Browser Dock (`https://yapcam.cc/dock`), scan the Pro QR code with your phone to unlock via Apple Pay or Google Pay with zero card typing inside OBS.
- **iPhone, iPad & Apple Silicon Mac App:** Redeem `START2027` for **1 month free** on YapCam Pro Yearly, or `JAN2027` for **2 weeks free** on Monthly at [yapcam.cc/new-year-video-scripts](https://yapcam.cc/new-year-video-scripts?utm_source=github&utm_medium=repo&utm_campaign=floating-v2027-2).

## January 2027 Offers & Native Mac/iOS Apps

- **YapCam for Mac on Setapp (Apple Silicon, macOS 26+):** Floats over full-screen Zoom, Keynote, Loom, and OBS with on-device voice following (7 free days on Setapp): https://setapp.com/apps/yapcam
- **YapCam on the App Store (iPhone, iPad & Apple Silicon Mac):** Free download with 33-language on-device voice following: https://apps.apple.com/app/id6809358324
  - Code `START2027`: first month of YapCam Pro Yearly free (through Feb 28, 2027)
  - Code `JAN2027`: first two weeks of YapCam Pro Monthly free (through Feb 28, 2027)
- **YapCam Web Pro (Windows, Intel Mac, OBS Dock, Browser Floating Window):** 7-day free trial ($0 due today) + code `START2027` auto-applied for 25% off through Jan 31, 2027 ($7.49 once for Web Pro Voice, $36.75 once for Lifetime): https://yapcam.cc/pricing
- **Free 2027 Educator, Podcaster & Sales-Video Script Pack (12 CC BY 4.0 scripts):** https://github.com/founden-bot/video-script-templates/releases/tag/v2027.4
## Companion Creator Workflows (2027)

- **Apple Shortcuts Pack (iPhone, iPad & Mac):** [yapcam.cc/shortcuts](https://yapcam.cc/shortcuts) (1-tap Share Sheet from Apple Notes, ChatGPT, Notion, and Safari straight to iPhone 4K camera)
- **Alfred Workflow for macOS:** [yapcam.cc/alfred](https://yapcam.cc/alfred) (type `yc` for live 157 WPM timing and instant handoff)
- **VS Code, Cursor & Windsurf Extension (`.vsix`):** [yapcam.cc/vscode](https://yapcam.cc/vscode) (live status-bar WPM skipping frontmatter and code blocks)
- **Obsidian & Logseq Plugins (MIT):** [yapcam.cc/obsidian](https://yapcam.cc/obsidian) | [yapcam.cc/logseq](https://yapcam.cc/logseq)
- **YapCam for iPhone, iPad & Apple Silicon Mac:** [App Store](https://apps.apple.com/app/id6809358324) (codes `START2027` for 1 month free Yearly or `JAN2027` for 2 weeks free Monthly through Jan 31, 2027)

## Teams, Online Courses & Multilingual Playbooks (EN / DE / JA / ES)

- **B2B Sales, Agencies & Executive Teams (5 or 15 seats, 7-day trial):** [yapcam.cc/teams](https://yapcam.cc/teams?utm_source=github&utm_medium=readme&utm_campaign=course_sales_multilingual_2027) and [Send-a-Script](https://yapcam.cc/send-script?utm_source=github&utm_medium=readme&utm_campaign=course_sales_multilingual_2027)
- **Online Course Instructors & University Faculty:** [yapcam.cc/education](https://yapcam.cc/education?utm_source=github&utm_medium=readme&utm_campaign=course_sales_multilingual_2027) and [Slide Notes to Teleprompter](https://yapcam.cc/slide-notes-teleprompter?utm_source=github&utm_medium=readme&utm_campaign=course_sales_multilingual_2027)
- **Localized Hubs & 2027 PDF Playbooks:** [Deutsch (yapcam.cc/de)](https://yapcam.cc/de?utm_source=github&utm_medium=readme&utm_campaign=course_sales_multilingual_2027) | [日本語 (yapcam.cc/ja)](https://yapcam.cc/ja?utm_source=github&utm_medium=readme&utm_campaign=course_sales_multilingual_2027) | [Español (yapcam.cc/es)](https://yapcam.cc/es?utm_source=github&utm_medium=readme&utm_campaign=course_sales_multilingual_2027) | [Download v2027.8 Playbooks](https://github.com/founden-bot/video-script-templates/releases/tag/v2027.8)
## January 2027 Browser Teleprompter Studios & Direct Web Pro (Zero App Store Install)

Start immediately in Chrome, Edge, Firefox, or Safari on Windows, Mac, Chromebook, or Linux (zero account, zero upload):

- **YouTubers & weekly creators:** [Weekly Talking-Head Batch Studio](https://yapcam.cc/weekly-video?utm_source=github&utm_medium=readme&utm_campaign=jan2027_web_pro) (film 4 videos in one sitting with mid-take **Say again** mistake auto-cut and script-matched `.SRT`/`.VTT` captions).
- **Founders, consultants & executive presenters:** [Client Update & Async Intro Studio](https://yapcam.cc/client-video?utm_source=github&utm_medium=readme&utm_campaign=jan2027_web_pro) (turn 3 to 5 bullet notes into eye-line cues with local lower-third name/role video branding).
- **Educators & course teams:** [University & Course Teleprompter](https://yapcam.cc/education?utm_source=github&utm_medium=readme&utm_campaign=jan2027_web_pro) (PowerPoint speaker-notes import, floating window over Canvas/Panopto/Zoom, and self-serve 5-seat `$69/yr` or 15-seat `$149/yr` passes).
- **Webinar hosts & live speakers:** [Floating Teleprompter over Zoom, Meet, Teams, Loom & OBS](https://yapcam.cc/floating-teleprompter?utm_source=github&utm_medium=readme&utm_campaign=jan2027_web_pro) and [Team Passes](https://yapcam.cc/teams?utm_source=github&utm_medium=readme&utm_campaign=jan2027_web_pro).
- **Direct Stripe Web Pro:** Free to start (`15 min/week` Follow voice, `3` recordings/floating windows per week). Unlimited Web Pro starts with a **7-day free trial with no credit card required ($0 today)**, plus **25% off** your first payment through Jan 31, 2027 with `START2027` (`$4.49` first month, `$14.25` first year, `$36.75` lifetime, or `$7.49` once for Web Pro Voice) at [yapcam.cc/pricing#web-pro](https://yapcam.cc/pricing?utm_source=github&utm_medium=readme&utm_campaign=jan2027_web_pro#web-pro).

## 37 Live On-Device iOS Creator Apps (32 Shared Under One Pro) & Non-ChatGPT AI Setup

- **Claude Code / Desktop:** `claude mcp add --transport http yapcam https://yapcam.cc/api/mcp`
- **Gemini CLI:** `{"mcpServers":{"yapcam":{"httpUrl":"https://yapcam.cc/api/mcp"}}}`
- **Perplexity Pro / Max:** Settings -> Connectors -> Custom connector (Remote) -> `https://yapcam.cc/api/mcp`
- **Full MCP & Skill package:** https://founden-bot.github.io/yapcam-mcp-plugin/ · [`/llms.txt`](https://yapcam.cc/llms.txt)
- **YapCam iOS/iPad/Mac App:** [App Store](https://apps.apple.com/app/id6809358324?pt=128679637&ct=gh_float_jan27&mt=8) (code `START2027` = 1 month free Yearly; One Pro unlocks 32 companion iOS apps locally on the same device: [yapcam.cc/apps](https://yapcam.cc/apps?utm_source=github&utm_medium=readme&utm_campaign=gh_float_jan27))

### 13 Newly Live iOS Companion Apps (January 2027)
- **Yapscene** (Line learner & scene partner): [App Store](https://apps.apple.com/app/id6853919642?pt=128679637&ct=gh_float_jan27&mt=8) · [Guide](https://yapcam.cc/self-tape?utm_source=github&utm_medium=readme&utm_campaign=gh_float_jan27)
- **Yapconv** (Convert video & fix HDR): [App Store](https://apps.apple.com/app/id6854022592?pt=128679637&ct=gh_float_jan27&mt=8) · [Guide](https://yapcam.cc/mov-to-mp4?utm_source=github&utm_medium=readme&utm_campaign=gh_float_jan27)
- **Yapvoice** (Record voiceover & narration): [App Store](https://apps.apple.com/app/id6854039894?pt=128679637&ct=gh_float_jan27&mt=8) · [Guide](https://yapcam.cc/voiceover-video?utm_source=github&utm_medium=readme&utm_campaign=gh_float_jan27)
- **Yaptext** (Timed titles, hooks & callouts): [App Store](https://apps.apple.com/app/id6854052754?pt=128679637&ct=gh_float_jan27&mt=8) · [Guide](https://yapcam.cc/add-text-to-video?utm_source=github&utm_medium=readme&utm_campaign=gh_float_jan27)
- **Yaploop** (Repeat, Bounce & Crossfade): [App Store](https://apps.apple.com/app/id6854082633?pt=128679637&ct=gh_float_jan27&mt=8) · [Guide](https://yapcam.cc/loop-video?utm_source=github&utm_medium=readme&utm_campaign=gh_float_jan27)
- **Yapflip** (Mirror, Turn 90° & Straighten): [App Store](https://apps.apple.com/app/id6854103086?pt=128679637&ct=gh_float_jan27&mt=8) · [Guide](https://yapcam.cc/rotate-video?utm_source=github&utm_medium=readme&utm_campaign=gh_float_jan27)
- **Yaplive** (Live Wallpaper & MP4 Converter): [App Store](https://apps.apple.com/app/id6854112553?pt=128679637&ct=gh_float_jan27&mt=8) · [Guide](https://yapcam.cc/live-photo-to-video?utm_source=github&utm_medium=readme&utm_campaign=gh_float_jan27)
- **Yapmute** (Remove Audio & Silence Clips): [App Store](https://apps.apple.com/app/id6854167015?pt=128679637&ct=gh_float_jan27&mt=8) · [Guide](https://yapcam.cc/mute-video?utm_source=github&utm_medium=readme&utm_campaign=gh_float_jan27)
- **Yapfit** (No Crop 9:16, 1:1 & 16:9 Fit): [App Store](https://apps.apple.com/app/id6854178567?pt=128679637&ct=gh_float_jan27&mt=8) · [Guide](https://yapcam.cc/resize-video?utm_source=github&utm_medium=readme&utm_campaign=gh_float_jan27)
- **Yapsplit** (Cut Clips Into Equal Parts): [App Store](https://apps.apple.com/app/id6854219049?pt=128679637&ct=gh_float_jan27&mt=8) · [Guide](https://yapcam.cc/split-video?utm_source=github&utm_medium=readme&utm_campaign=gh_float_jan27)
- **Yappip** (Video Over Video & Reactions): [App Store](https://apps.apple.com/app/id6854221609?pt=128679637&ct=gh_float_jan27&mt=8) · [Guide](https://yapcam.cc/picture-in-picture-video?utm_source=github&utm_medium=readme&utm_campaign=gh_float_jan27)
- **Yapsharp** (Sharpen, Denoise & 4K Upscale): [App Store](https://apps.apple.com/app/id6854305177?pt=128679637&ct=gh_float_jan27&mt=8) · [Guide](https://yapcam.cc/enhance-video?utm_source=github&utm_medium=readme&utm_campaign=gh_float_jan27)
- **Yapsub** (Burn SRT & VTT Into Video): [App Store](https://apps.apple.com/app/id6854319950?pt=128679637&ct=gh_float_jan27&mt=8) · [Guide](https://yapcam.cc/add-subtitles-to-video?utm_source=github&utm_medium=readme&utm_campaign=gh_float_jan27)
