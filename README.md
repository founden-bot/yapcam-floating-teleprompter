# YapCam Teleprompter

Write your video script in Obsidian and read it to the camera from there. The plugin turns the note you are in into a teleprompter, tells you how long it takes out loud, and gives you 11 ready-made video scripts in English, Spanish, German, French, Portuguese and Japanese.

![A note being read in the teleprompter](./preview.png)

## What it does

- **Reads your note.** The text scrolls at the speed you speak, set in words a minute. Properties, comments, code and images are left out. Headings show where you are and are not counted.
- **Stays in step.** Edit the note while the teleprompter is open and the text follows. Click or press Space to pause, scroll to where you want to go on.
- **Sits under your camera.** On a computer it can open in its own window. Text size, column width and mirrored text for a glass teleprompter are one click away.
- **Times the script.** The status bar shows how long the note takes to say.
- **Starts you off.** "Insert a ready-made video script" adds a script to the note: a YouTube video, a channel trailer, a Reel or Short, a LinkedIn video, a course lesson, a course promo, a property tour, a real estate agent's introduction, a sales video, a follow-up after a call, an introduction of yourself. Replace the words in brackets.

It works on computers, phones and tablets, and speaks the language Obsidian is set to when that is one of the six.

## Commands

| Command | What happens |
| --- | --- |
| Read this note in the teleprompter | Opens the note in the teleprompter |
| Read in the teleprompter | The same for the text you selected (also in the editor's menu) |
| Insert a ready-made video script | Pick one of 11 scripts in your language |
| Follow my voice (opens the browser teleprompter) | Opens the script on yapcam.cc, where the text follows your voice and you can film with your webcam |
| Film with this script on a phone | Makes a link and a QR code to open the script on your phone |

In the teleprompter: Space starts and pauses, the up and down arrows change the speed, plus and minus change the text size, Home goes back to the top.

## What leaves your vault

Nothing, unless you use one of these two commands:

- **Follow my voice** opens `yapcam.cc/teleprompter` in your browser with the script after the `#` of the address. A browser does not send that part to a server, so the text stays on your computer. A script too long for an address is copied to your clipboard for you to paste.
- **Film with this script on a phone** sends the script and the note's name to `yapcam.cc` after you press the button in its dialog. They are kept there for 30 days behind a private link and then deleted.

The plugin has no telemetry and needs no account. [Privacy policy](https://yapcam.cc/legal/privacy).

## What it costs

The plugin is free. So is reading in the browser teleprompter. YapCam, the company that makes this plugin, sells optional paid plans for its [iPhone app](https://yapcam.cc) and for unlimited webcam recording in the browser. The plugin never asks you to buy them.

## Scripts and guides

The scripts are free to use, change and publish. Each has a page that explains its parts and shows it filled in: [English](https://yapcam.cc/script-templates), [Español](https://yapcam.cc/teleprompter/es/guiones), [Deutsch](https://yapcam.cc/teleprompter/de/skripte), [Français](https://yapcam.cc/teleprompter/fr/scripts-video), [Português](https://yapcam.cc/teleprompter/pt/roteiros), [日本語](https://yapcam.cc/teleprompter/ja/daihon).

## Build it yourself

```sh
npm ci
npm run build
npm test
```

`test/app.mjs` runs the plugin in the real Obsidian app; the workflow in `.github/workflows` shows how. Every release is built there and carries a [build attestation](https://docs.github.com/en/actions/security-for-github-actions/using-artifact-attestations).

Found a problem? [Open an issue](https://github.com/founden-bot/yapcam-obsidian/issues).

## License

[MIT](LICENSE)
