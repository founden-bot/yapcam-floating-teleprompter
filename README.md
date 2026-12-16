# YapCam: Floating Voice Teleprompter (Browser Extension & OBS Studio Dock)

Keep natural eye contact on Zoom, Google Meet, Microsoft Teams, PowerPoint, Google Slides, Keynote, Loom, YouTube Studio, and OBS Studio without installing bulky desktop apps.

- **Firefox Add-ons (Live):** [Install for Firefox](https://addons.mozilla.org/addon/yapcam-teleprompter/)
- **Microsoft Edge Add-ons (Live):** [Install for Microsoft Edge](https://microsoftedge.microsoft.com/addons/detail/kkjmeinplhmikledijgillgaoffeefap)
- **Browser Extension Home (Manifest V3):** [yapcam.cc/extension](https://yapcam.cc/extension)
- **Slide Notes to Teleprompter (PowerPoint, Google Slides, Keynote):** [yapcam.cc/slide-notes-teleprompter](https://yapcam.cc/slide-notes-teleprompter)
- **OBS Studio Custom Browser Dock:** [yapcam.cc/obs-dock](https://yapcam.cc/obs-dock)
- **Full Web Teleprompter & Webcam Recorder:** [yapcam.cc/teleprompter?mode=record](https://yapcam.cc/teleprompter?mode=record)
- **iPhone & iPad 4K Voice-Following App:** [App Store](https://apps.apple.com/app/id6809358324)

## What is included

### 1. Manifest V3 Floating Teleprompter Extension (`extensions/yapcam-teleprompter/`)
- **Floating Shadow-DOM overlay** pinned right beneath your webcam lens on any regular browser tab.
- **Follow Voice** (browser Web Speech API word-tracking) plus smooth **Fixed Speed** scroll (60 to 260 WPM).
- **Right-click any selection** on any webpage -> **Read in YapCam Teleprompter**.
- **Mirror mode** (horizontal flip for beam-splitter glass teleprompters), resizable panel, adjustable opacity and font size.
- **Keyboard shortcuts:** `Alt+Shift+Y` toggle, `Alt+Space` play/pause, `Alt+Up/Down` speed, `Esc` hide.
- **Zero data collection:** scripts stay in `storage.local` on your device. Least-privilege permissions only (`activeTab`, `scripting`, `storage`, `contextMenus`).

### 2. OBS Studio Custom Browser Dock
Open OBS Studio -> **Docks -> Custom Browser Docks...** and add:
- **Dock Name:** `YapCam Teleprompter`
- **URL:** `https://yapcam.cc/dock` (optional query presets: `?wpm=150&size=26&mirror=1&lang=es`)

Because Custom Browser Docks live in your OBS UI rather than your scene canvas, viewers on your stream or recording never see your script. OBS records the take itself (Start Recording).

OBS's built-in browser has no microphone, so inside OBS the dock scrolls at the speed you set. Press **Follow Voice** in the dock to copy a link with your script, open it in Chrome or Edge, and the teleprompter floats over OBS and follows your voice while OBS keeps capturing only your camera.

The dock speaks English, Spanish, Portuguese, German, French, Japanese, Italian, Korean, Turkish and Indonesian. Setup guides with OBS's own menu names in each language: [English](https://yapcam.cc/obs-dock) · [Español](https://yapcam.cc/obs-dock/es) · [Português](https://yapcam.cc/obs-dock/pt) · [Deutsch](https://yapcam.cc/obs-dock/de) · [Français](https://yapcam.cc/obs-dock/fr) · [日本語](https://yapcam.cc/obs-dock/ja) · [Italiano](https://yapcam.cc/obs-dock/it) · [한국어](https://yapcam.cc/obs-dock/ko) · [Türkçe](https://yapcam.cc/obs-dock/tr) · [Bahasa Indonesia](https://yapcam.cc/obs-dock/id)

## Build locally

```bash
node extensions/build-packages.mjs
```

Produces store-specific Manifest V3 zips for Firefox, Chrome, Microsoft Edge, and Opera.

## License

MIT License (c) 2026 O-mega Enterprise, Inc. (YapCam, https://yapcam.cc)

## Free OBS Studio Dock & 56 Video Script Templates Pack (CC BY 4.0)

- [Download OBS Teleprompter Dock + 56 Script Templates Bundle (ZIP)](https://github.com/founden-bot/yapcam-floating-teleprompter/releases/download/v1.0.0/yapcam-obs-teleprompter-and-script-pack.zip)
- [Firefox Add-ons Store Listing (Live)](https://addons.mozilla.org/addon/yapcam-teleprompter/)
- [Microsoft Edge Add-ons Store Listing (Live)](https://microsoftedge.microsoft.com/addons/detail/kkjmeinplhmikledijgillgaoffeefap)
- [Slide Notes to Teleprompter](https://yapcam.cc/slide-notes-teleprompter) | [Free Web Teleprompter (No Login)](https://yapcam.cc/teleprompter) | [OBS Custom Browser Dock](https://yapcam.cc/obs-dock) | [YapCam Pro](https://yapcam.cc/pricing)

