/* YapCam Floating Voice Teleprompter — Shadow-DOM Tab Overlay */
(() => {
  const HOST_ID = "yapcam-floating-teleprompter-host";
  const STORE_MEDIUM = "__STORE__";
  const ext = globalThis.browser || globalThis.chrome;
  // The website's own code (voice listener, follow logic, file reader, script links), packed by build-packages.mjs.
  const lib = globalThis.YapCamLib;

  const DEFAULT_SCRIPT =
    "Welcome back to the channel.\n\n" +
    "Place this window right underneath your webcam lens so your eyes stay locked on the viewer while you read.\n\n" +
    "Click Follow Voice and the script moves as you speak, or click Play to scroll at a steady speed.\n\n" +
    "Click Edit to paste your own script or open a Word, PowerPoint or text file. Your script stays in your browser.";

  // The popup and the right-click menu ask for the overlay; the keyboard shortcut shows or hides it.
  const asked = globalThis.__yapcamShow === true;
  globalThis.__yapcamShow = false;
  const existing = document.getElementById(HOST_ID);
  if (existing) {
    const show = asked || existing.style.display === "none";
    existing.style.display = show ? "block" : "none";
    if (show && ext && ext.storage && ext.storage.local) {
      ext.storage.local.get(["yapcam_script"]).then((data) => {
        if (data && typeof data.yapcam_script === "string" && existing.__yapcamSetScript) {
          existing.__yapcamSetScript(data.yapcam_script);
        }
      }).catch(() => {});
    }
    return;
  }

  const host = document.createElement("div");
  host.id = HOST_ID;
  host.style.cssText =
    "position:fixed;inset:auto;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;margin:0;border:0;padding:0;background:transparent;overflow:visible;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;";

  const shadow = host.attachShadow({ mode: "open" });

  const state = {
    script: DEFAULT_SCRIPT,
    playing: false,
    voiceActive: false,
    wpm: 145,
    fontSize: 24,
    opacity: 0.9,
    mirror: false,
    editing: false,
    lang: "auto",
    wordIndex: 0,
  };

  let words = [];
  let rafId = null;
  let lastFrame = 0;
  // After a scroll by hand the reader may be some way before or after the word the voice last reached.
  let loose = false;
  let scrollAccum = 0;

  const style = document.createElement("style");
  style.textContent = `
    * { box-sizing: border-box; }
    .panel {
      width: 580px;
      max-width: calc(100vw - 24px);
      /* A height of its own: without one the panel grows as long as the script and nothing is left to scroll. */
      height: 320px;
      max-height: calc(100vh - 24px);
      border-radius: 14px;
      background: rgba(15, 18, 25, 0.9);
      color: #f8fafc;
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.45);
      overflow: hidden;
      display: flex;
      flex-direction: column;
      backdrop-filter: blur(10px);
      resize: both;
      min-width: 340px;
      min-height: 210px;
    }
    .bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 7px 10px;
      background: rgba(255, 255, 255, 0.05);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      cursor: grab;
      user-select: none;
      flex-wrap: wrap;
    }
    .bar:active { cursor: grabbing; }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: #ffffff;
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 99px;
      background: #438CFF;
      display: inline-block;
    }
    .dot.live {
      background: #22c55e;
      box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.25);
    }
    .controls {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
    }
    button {
      appearance: none;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.08);
      color: #f8fafc;
      font-size: 11.5px;
      font-weight: 600;
      border-radius: 7px;
      padding: 4px 8px;
      cursor: pointer;
      line-height: 1.3;
      transition: background 0.12s ease, border-color 0.12s ease;
    }
    button:hover { background: rgba(255, 255, 255, 0.16); }
    button.primary {
      background: #438CFF;
      border-color: #438CFF;
      color: #ffffff;
    }
    button.primary:hover { background: #2d7bf7; }
    button.active {
      background: rgba(34, 197, 94, 0.24);
      border-color: rgba(34, 197, 94, 0.7);
      color: #dcfce7;
    }
    button.icon-btn { padding: 4px 7px; }
    .meta {
      font-size: 11px;
      color: rgba(248, 250, 252, 0.72);
      padding: 0 4px;
      font-variant-numeric: tabular-nums;
    }
    .stage-wrap {
      position: relative;
      flex: 1 1 0;
      min-height: 0;
      overflow: hidden;
    }
    .cue { color: rgba(139, 184, 255, 0.75); font-size: 0.6em; font-weight: 700; letter-spacing: 0.04em; }
    .stage .word { cursor: pointer; }
    .file-row {
      display: none;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      padding: 6px 10px;
      border-top: 1px solid rgba(255, 255, 255, 0.09);
      font-size: 11.5px;
      color: rgba(248, 250, 252, 0.8);
    }
    .file-row.open { display: flex; }
    .panel.drop { border-color: #438CFF; }
    select {
      max-width: 118px;
      font: 11px/1.3 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;
      color: #f8fafc;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 6px;
      padding: 2px 4px;
    }
    select option { color: #0f1219; }
    button:focus-visible, select:focus-visible, input:focus-visible, a:focus-visible { outline: 2px solid #8bb8ff; outline-offset: 1px; }
    .eyeline {
      position: absolute;
      top: 34%;
      left: 0;
      right: 0;
      height: 2px;
      background: linear-gradient(90deg, rgba(67, 140, 255, 0.85), rgba(67, 140, 255, 0.15) 18%, rgba(67, 140, 255, 0.15) 82%, rgba(67, 140, 255, 0.85));
      pointer-events: none;
      z-index: 2;
    }
    .stage {
      height: 100%;
      overflow-y: auto;
      padding: 44px 20px 0 20px;
      line-height: 1.48;
      font-weight: 500;
      letter-spacing: -0.01em;
      scroll-behavior: auto;
    }
    /* Room for the last line to reach the reading line, so a steady scroll takes as long as the words do. */
    .stage::after { content: ""; display: block; height: 66%; }
    .stage::-webkit-scrollbar { width: 6px; }
    .stage::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.22); border-radius: 99px; }
    .stage.mirrored { transform: scaleX(-1); }
    .word {
      display: inline;
      transition: color 0.12s ease;
    }
    .word.spoken { color: rgba(248, 250, 252, 0.42); }
    .word.current {
      color: #ffffff;
      background: rgba(67, 140, 255, 0.35);
      border-radius: 4px;
      padding: 0 2px;
    }
    .editor {
      display: none;
      width: 100%;
      height: 100%;
      border: 0;
      outline: 0;
      resize: none;
      background: rgba(8, 10, 15, 0.96);
      color: #f8fafc;
      padding: 12px 14px;
      font: 14px/1.55 -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;
    }
    .editor.open { display: block; }
    .stage.hidden { display: none; }
    .status-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 10px;
      background: rgba(255, 255, 255, 0.04);
      border-top: 1px solid rgba(255, 255, 255, 0.09);
      font-size: 11px;
      color: rgba(248, 250, 252, 0.72);
      flex-wrap: wrap;
    }
    .links {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .links a {
      color: #8bb8ff;
      text-decoration: none;
      font-weight: 600;
    }
    .links a:hover { text-decoration: underline; color: #ffffff; }
    .sliders {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    label.mini {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 11px;
      color: rgba(248, 250, 252, 0.75);
    }
    input[type="range"] {
      width: 58px;
      accent-color: #438CFF;
      cursor: pointer;
    }
  `;

  const panel = document.createElement("div");
  panel.className = "panel";

  const utm = `utm_source=browser-extension&utm_medium=${STORE_MEDIUM}&utm_campaign=overlay`;
  panel.innerHTML = `
    <div class="bar" id="dragBar">
      <div class="brand"><span class="dot" id="liveDot"></span>YapCam</div>
      <div class="controls">
        <button class="primary" id="playBtn" title="Play or pause (Alt+Shift+P)">Play</button>
        <button id="voiceBtn" title="Auto-scroll as you speak">Follow Voice</button>
        <button class="icon-btn" id="slowerBtn" title="Slower (Alt+Down)" aria-label="Slower">-</button>
        <span class="meta" id="wpmLabel">145 wpm</span>
        <button class="icon-btn" id="fasterBtn" title="Faster (Alt+Up)" aria-label="Faster">+</button>
        <button id="mirrorBtn" title="Mirror horizontally for glass rigs">Mirror</button>
        <button id="editBtn">Edit</button>
        <button id="resetBtn" title="Back to top">Reset</button>
        <button class="icon-btn" id="closeBtn" title="Hide (Esc)" aria-label="Hide">&times;</button>
      </div>
    </div>
    <div class="stage-wrap">
      <div class="eyeline" id="eyeline"></div>
      <div class="stage" id="stage" tabindex="0" role="region" aria-label="Script"></div>
      <textarea class="editor" id="editor" aria-label="Your script" placeholder="Paste or type your script here, or drop a Word, PowerPoint or text file..."></textarea>
    </div>
    <div class="file-row" id="fileRow">
      <button id="fileBtn">Open a Word, PowerPoint or text file</button>
      <input type="file" id="fileInput" hidden />
      <span id="fileParts"></span>
      <span id="fileMeta" role="status"></span>
    </div>
    <div class="status-strip">
      <div class="sliders">
        <label class="mini">Size <input type="range" id="sizeRange" min="16" max="42" value="24" /></label>
        <label class="mini">Bg <input type="range" id="opacityRange" min="45" max="98" value="90" /></label>
        <select id="langSelect" aria-label="Language Follow Voice listens in"></select>
        <span id="readMeta" role="status"></span>
      </div>
      <div class="links">
        <a id="recordLink" href="https://yapcam.cc/teleprompter?mode=record&${utm}" target="_blank" rel="noopener" title="Record yourself with this script on yapcam.cc">Record yourself</a>
        <a id="floatLink" href="https://yapcam.cc/teleprompter?mode=float&${utm}" target="_blank" rel="noopener" title="Read this script on yapcam.cc in a window that stays above Zoom and other apps">Float over any app</a>
        <a href="https://apps.apple.com/app/id6809358324" target="_blank" rel="noopener">iPhone App</a>
      </div>
    </div>
  `;

  shadow.appendChild(style);
  shadow.appendChild(panel);
  document.documentElement.appendChild(host);

  // The browser's top layer keeps the script above a full-screen call or video and above the page's own pop-ups. While
  // a part of the page is full screen only what is inside that part can be clicked, so the overlay moves in with it; a
  // bare video or an embedded player takes nothing in, and the script is then shown above it.
  function toTop() {
    const full = document.fullscreenElement;
    const home = full && !full.shadowRoot && !/^(VIDEO|IFRAME|CANVAS|IMG|EMBED|OBJECT)$/.test(full.tagName) ? full : document.documentElement;
    if (host.parentNode !== home) {
      const stage = shadow.getElementById("stage");
      const at = stage.scrollTop;
      home.appendChild(host);
      stage.scrollTop = at;
    }
    if (typeof host.showPopover !== "function" || !host.isConnected) return;
    try {
      host.popover = "manual";
      if (host.matches(":popover-open")) host.hidePopover();
      host.showPopover();
    } catch {
      host.removeAttribute("popover"); // Stays a fixed panel.
    }
  }
  toTop();
  document.addEventListener("fullscreenchange", toTop);

  const $ = (id) => shadow.getElementById(id);
  const dragBar = $("dragBar");
  const liveDot = $("liveDot");
  const playBtn = $("playBtn");
  const voiceBtn = $("voiceBtn");
  const slowerBtn = $("slowerBtn");
  const fasterBtn = $("fasterBtn");
  const wpmLabel = $("wpmLabel");
  const mirrorBtn = $("mirrorBtn");
  const editBtn = $("editBtn");
  const resetBtn = $("resetBtn");
  const closeBtn = $("closeBtn");
  const stage = $("stage");
  const eyeline = $("eyeline");
  const editor = $("editor");
  const sizeRange = $("sizeRange");
  const opacityRange = $("opacityRange");
  const readMeta = $("readMeta");
  const langSelect = $("langSelect");
  const fileRow = $("fileRow");
  const fileInput = $("fileInput");
  const fileParts = $("fileParts");
  const fileMeta = $("fileMeta");

  for (const { value, label } of [{ value: "auto", label: "Script's language" }, ...lib.SPEECH_LANGUAGES]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    langSelect.appendChild(option);
  }
  fileInput.accept = lib.SCRIPT_FILE_ACCEPT;

  function updateReadMeta() {
    const count = words.length;
    const secs = Math.max(1, Math.round((count / Math.max(60, state.wpm)) * 60));
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    const dur = mins > 0 ? `${mins}m ${String(rem).padStart(2, "0")}s` : `${rem}s`;
    readMeta.textContent = `${count} words (${dur})`;
  }

  function renderScript() {
    stage.innerHTML = "";
    words = [];
    for (const line of state.script.split(/\n+/)) {
      const p = document.createElement("p");
      p.dir = "auto";
      p.style.margin = "0 0 0.85em 0";
      if (/^\s*\[[^\]]*\]\s*$/.test(line)) {
        // A mark such as [SLIDE 2] is shown and never waited for.
        p.className = "cue";
        p.textContent = line.trim().slice(1, -1);
      } else {
        for (const { text, space } of lib.splitWords(line)) {
          const span = document.createElement("span");
          span.className = "word";
          span.dataset.idx = String(words.length);
          span.textContent = text;
          p.appendChild(span);
          if (space) p.appendChild(document.createTextNode(" "));
          words.push({ text, key: lib.normalizeWord(text), el: span });
        }
      }
      if (p.textContent.trim()) stage.appendChild(p);
    }
    stage.style.fontSize = `${state.fontSize}px`;
    stage.classList.toggle("mirrored", state.mirror);
    updateReadMeta();
    highlightWord(state.wordIndex, false);
  }

  function highlightWord(newIdx, shouldScroll) {
    state.wordIndex = Math.max(0, Math.min(newIdx, words.length));
    for (let i = 0; i < words.length; i++) {
      const el = words[i].el;
      if (i < state.wordIndex) {
        el.className = "word spoken";
      } else if (i === state.wordIndex && state.voiceActive) {
        el.className = "word current";
      } else {
        el.className = "word";
      }
    }
    const word = words[Math.min(state.wordIndex, words.length - 1)];
    if (shouldScroll && word) {
      const el = word.el;
      const targetTop = Math.max(0, el.offsetTop - stage.clientHeight * 0.32);
      stage.scrollTo({ top: targetTop, behavior: "smooth" });
    }
  }

  function applySettings() {
    wpmLabel.textContent = `${state.wpm} wpm`;
    stage.style.fontSize = `${state.fontSize}px`;
    panel.style.background = `rgba(15, 18, 25, ${state.opacity})`;
    stage.classList.toggle("mirrored", state.mirror);
    mirrorBtn.classList.toggle("active", state.mirror);
    sizeRange.value = String(state.fontSize);
    opacityRange.value = String(Math.round(state.opacity * 100));
    langSelect.value = state.lang;
    updateReadMeta();
  }

  function saveState() {
    if (!ext || !ext.storage || !ext.storage.local) return;
    ext.storage.local
      .set({
        yapcam_script: state.script,
        yapcam_prefs: {
          wpm: state.wpm,
          fontSize: state.fontSize,
          opacity: state.opacity,
          mirror: state.mirror,
          lang: state.lang,
        },
      })
      .catch(() => {});
  }

  function stopAutoScroll() {
    state.playing = false;
    playBtn.textContent = "Play";
    liveDot.classList.toggle("live", state.voiceActive);
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function tickScroll(now) {
    if (!state.playing) return;
    if (!lastFrame) lastFrame = now;
    const dt = Math.min(100, now - lastFrame) / 1000;
    lastFrame = now;
    const totalScrollable = Math.max(1, stage.scrollHeight - stage.clientHeight);
    const totalSeconds = Math.max(4, (Math.max(10, words.length) / Math.max(60, state.wpm)) * 60);
    const pxPerSec = totalScrollable / totalSeconds;
    scrollAccum += pxPerSec * dt;
    if (scrollAccum >= 1) {
      const step = Math.floor(scrollAccum);
      stage.scrollTop += step;
      scrollAccum -= step;
    }
    if (stage.scrollTop >= totalScrollable - 1) {
      stopAutoScroll();
      return;
    }
    rafId = requestAnimationFrame(tickScroll);
  }

  function togglePlay() {
    if (state.editing) toggleEdit(false);
    if (state.playing) {
      stopAutoScroll();
      return;
    }
    stopVoice();
    state.playing = true;
    lastFrame = 0;
    scrollAccum = 0;
    playBtn.textContent = "Pause";
    liveDot.classList.add("live");
    rafId = requestAnimationFrame(tickScroll);
  }

  const PROBLEMS = {
    unsupported: "This browser cannot listen. Use Play for a steady scroll.",
    blocked: "The microphone is blocked on this page. Allow it in the address bar, or use Play.",
    "no-mic": "No microphone was found. Use Play for a steady scroll.",
    failed: "The browser's speech service did not answer. Use Play for a steady scroll.",
  };

  const listener = new lib.SpeechListener({
    heard(text) {
      const next = lib.followVoice(lib.spokenWords(text), words, state.wordIndex, loose ? 60 : undefined);
      if (next === null || next === state.wordIndex) return;
      loose = false;
      highlightWord(next, true);
      if (next >= words.length) stopVoice();
    },
    listening(onDevice) {
      readMeta.textContent = onDevice ? "Listening on this computer" : "Listening through your browser's speech service";
    },
    problem(problem) {
      stopVoice();
      readMeta.textContent = PROBLEMS[problem];
    },
  });

  function stopVoice() {
    const was = state.voiceActive;
    state.voiceActive = false;
    listener.stop();
    voiceBtn.classList.remove("active");
    voiceBtn.textContent = "Follow Voice";
    voiceBtn.setAttribute("aria-pressed", "false");
    liveDot.classList.toggle("live", state.playing);
    if (was) updateReadMeta();
    highlightWord(state.wordIndex, false);
  }

  /** The language asked for, or the one the script is written in, in the reader's own region where the browser names it. */
  async function scriptLanguage() {
    if (state.lang !== "auto") return state.lang;
    let found = "";
    try {
      const guess = await ext.i18n.detectLanguage(state.script.slice(0, 4000));
      const top = guess.languages && guess.languages[0];
      if (top && top.language !== "und" && (guess.isReliable || top.percentage >= 70)) found = top.language;
    } catch {
      // No detector in this browser: its own language it is.
    }
    const own = navigator.languages || [navigator.language || "en-US"];
    if (!found) return own[0];
    return own.find((tag) => tag.includes("-") && tag.slice(0, 2).toLowerCase() === found.slice(0, 2).toLowerCase()) || lib.languageFor(found);
  }

  async function toggleVoice() {
    if (state.editing) toggleEdit(false);
    if (state.voiceActive) {
      stopVoice();
      return;
    }
    stopAutoScroll();
    if (state.wordIndex >= words.length) state.wordIndex = 0;
    state.voiceActive = true;
    voiceBtn.classList.add("active");
    voiceBtn.textContent = "Listening";
    voiceBtn.setAttribute("aria-pressed", "true");
    liveDot.classList.add("live");
    readMeta.textContent = "Allow the microphone to begin";
    highlightWord(state.wordIndex, true);
    const language = await scriptLanguage();
    if (state.voiceActive) listener.start(language);
  }

  function toggleEdit(force) {
    const next = typeof force === "boolean" ? force : !state.editing;
    state.editing = next;
    if (next) {
      stopAutoScroll();
      stopVoice();
      editor.value = state.script;
      editor.classList.add("open");
      fileRow.classList.add("open");
      fileParts.textContent = "";
      fileMeta.textContent = "";
      stage.classList.add("hidden");
      eyeline.style.display = "none";
      editBtn.textContent = "Done";
      editBtn.classList.add("active");
      editor.focus();
    } else {
      const cleaned = editor.value.trim();
      if (cleaned) state.script = cleaned;
      editor.classList.remove("open");
      fileRow.classList.remove("open");
      stage.classList.remove("hidden");
      eyeline.style.display = "block";
      editBtn.textContent = "Edit";
      editBtn.classList.remove("active");
      state.wordIndex = 0;
      renderScript();
      saveState();
    }
  }

  // ---- A script from a file ----

  async function openFile(file) {
    if (!file) return;
    if (!state.editing) toggleEdit(true);
    fileParts.textContent = "";
    fileMeta.textContent = "Reading the file...";
    try {
      const { title, parts } = await lib.readScriptFile(file);
      const use = (part) => {
        editor.value = part.text;
        editor.scrollTop = 0;
        for (const button of fileParts.children) button.classList.toggle("active", button.textContent === part.label);
        fileMeta.textContent = part.cut ? `${title}: too long, the first part is here` : title;
      };
      if (parts.length > 1) {
        for (const part of parts) {
          const button = document.createElement("button");
          button.textContent = part.label;
          button.style.marginRight = "4px";
          button.addEventListener("click", () => use(part));
          fileParts.appendChild(button);
        }
      }
      use(parts[0]);
    } catch (error) {
      fileMeta.textContent = error && error.name === "ScriptFileError" ? error.message : lib.SCRIPT_FILE_PROBLEMS.broken;
    }
  }

  $("fileBtn").addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    void openFile(fileInput.files && fileInput.files[0]);
    fileInput.value = "";
  });
  const carriesFile = (e) => Boolean(e.dataTransfer && [...e.dataTransfer.types].includes("Files"));
  panel.addEventListener("dragover", (e) => {
    if (!carriesFile(e)) return;
    e.preventDefault();
    e.stopPropagation();
    panel.classList.add("drop");
  });
  panel.addEventListener("dragleave", () => panel.classList.remove("drop"));
  panel.addEventListener("drop", (e) => {
    if (!carriesFile(e)) return;
    e.preventDefault();
    e.stopPropagation();
    panel.classList.remove("drop");
    void openFile(e.dataTransfer.files[0]);
  });

  // ---- The same script on yapcam.cc ----

  /** The script travels behind the # of the address, which a browser never sends to a server. */
  for (const link of [$("recordLink"), $("floatLink")]) {
    const plain = link.href;
    const carry = () => {
      const script = (state.editing ? editor.value : state.script).trim();
      link.href = script && script !== DEFAULT_SCRIPT && script.length <= lib.MAX_FRAGMENT_CHARS ? `${plain}#s=${lib.scriptToFragment(script)}` : plain;
    };
    for (const event of ["pointerdown", "focus", "mouseenter"]) link.addEventListener(event, carry);
    link.addEventListener("click", () => {
      carry();
      stopAutoScroll();
      stopVoice();
    });
  }

  // ---- Reading on from another place ----

  stage.addEventListener("click", (e) => {
    const word = e.target.closest && e.target.closest(".word");
    if (!word) return;
    loose = false;
    highlightWord(Number(word.dataset.idx), true);
  });
  let settled = null;
  const scrolledByHand = () => {
    if (!state.voiceActive) return;
    clearTimeout(settled);
    settled = setTimeout(() => {
      const line = stage.scrollTop + stage.clientHeight * 0.3;
      const at = words.findIndex((word) => word.el.offsetTop + word.el.offsetHeight > line);
      if (at < 0) return;
      loose = true;
      highlightWord(at, false);
    }, 250);
  };
  stage.addEventListener("wheel", scrolledByHand, { passive: true });
  stage.addEventListener("touchmove", scrolledByHand, { passive: true });
  langSelect.addEventListener("change", async () => {
    state.lang = langSelect.value;
    saveState();
    if (state.voiceActive) listener.start(await scriptLanguage());
  });

  playBtn.addEventListener("click", togglePlay);
  voiceBtn.addEventListener("click", toggleVoice);
  slowerBtn.addEventListener("click", () => {
    state.wpm = Math.max(60, state.wpm - 10);
    applySettings();
    saveState();
  });
  fasterBtn.addEventListener("click", () => {
    state.wpm = Math.min(260, state.wpm + 10);
    applySettings();
    saveState();
  });
  mirrorBtn.addEventListener("click", () => {
    state.mirror = !state.mirror;
    applySettings();
    saveState();
  });
  editBtn.addEventListener("click", () => toggleEdit());
  resetBtn.addEventListener("click", () => {
    stopAutoScroll();
    state.wordIndex = 0;
    stage.scrollTop = 0;
    loose = false;
    highlightWord(0, false);
  });
  closeBtn.addEventListener("click", () => {
    stopAutoScroll();
    stopVoice();
    host.style.display = "none";
  });
  sizeRange.addEventListener("input", () => {
    state.fontSize = Number(sizeRange.value) || 24;
    applySettings();
    saveState();
  });
  opacityRange.addEventListener("input", () => {
    state.opacity = (Number(opacityRange.value) || 90) / 100;
    applySettings();
    saveState();
  });

  // Dragging by header bar
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let origLeft = 0;
  let origTop = 0;
  dragBar.addEventListener("mousedown", (e) => {
    if (e.target.closest("button")) return;
    dragging = true;
    const rect = host.getBoundingClientRect();
    host.style.transform = "none";
    host.style.left = `${rect.left}px`;
    host.style.top = `${rect.top}px`;
    startX = e.clientX;
    startY = e.clientY;
    origLeft = rect.left;
    origTop = rect.top;
    e.preventDefault();
  });
  window.addEventListener("mousemove", (e) => {
    if (!dragging) return;
    const nextLeft = Math.max(0, Math.min(window.innerWidth - 160, origLeft + (e.clientX - startX)));
    const nextTop = Math.max(0, Math.min(window.innerHeight - 60, origTop + (e.clientY - startY)));
    host.style.left = `${nextLeft}px`;
    host.style.top = `${nextTop}px`;
  });
  window.addEventListener("mouseup", () => {
    dragging = false;
  });

  // Keyboard shortcuts when the overlay is visible and nobody is typing. Play has a shortcut of its own in the manifest.
  function onKey(e) {
    if (host.style.display === "none") return;
    if (e.code === "Escape" && !state.editing) {
      stopAutoScroll();
      stopVoice();
      host.style.display = "none";
    } else if (e.altKey && !state.editing && (e.code === "ArrowUp" || e.code === "ArrowDown")) {
      e.preventDefault();
      state.wpm = Math.max(60, Math.min(260, state.wpm + (e.code === "ArrowUp" ? 10 : -10)));
      applySettings();
      saveState();
    }
  }
  window.addEventListener("keydown", (e) => {
    const active = document.activeElement;
    if (active && active !== host && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable)) return;
    onKey(e);
  });
  // What is typed in the overlay is the overlay's: the page's own shortcuts (a video's, a call's) never see it.
  for (const event of ["keydown", "keyup", "keypress"]) {
    shadow.addEventListener(event, (e) => {
      if (event === "keydown") onKey(e);
      e.stopPropagation();
    });
  }

  host.__yapcamSetScript = (text) => {
    if (typeof text === "string" && text.trim() && text.trim() !== state.script) {
      if (state.editing) toggleEdit(false);
      stopAutoScroll();
      stopVoice();
      state.script = text.trim();
      state.wordIndex = 0;
      renderScript();
      stage.scrollTop = 0;
    }
  };

  host.__yapcamPlay = () => {
    if (host.style.display === "none") host.style.display = "block";
    togglePlay();
  };

  // Load saved script and prefs
  if (ext && ext.storage && ext.storage.local) {
    ext.storage.local
      .get(["yapcam_script", "yapcam_prefs"])
      .then((data) => {
        if (data && typeof data.yapcam_script === "string" && data.yapcam_script.trim()) {
          state.script = data.yapcam_script.trim();
        }
        if (data && data.yapcam_prefs) {
          if (typeof data.yapcam_prefs.wpm === "number") state.wpm = data.yapcam_prefs.wpm;
          if (typeof data.yapcam_prefs.fontSize === "number") state.fontSize = data.yapcam_prefs.fontSize;
          if (typeof data.yapcam_prefs.opacity === "number") state.opacity = data.yapcam_prefs.opacity;
          if (typeof data.yapcam_prefs.mirror === "boolean") state.mirror = data.yapcam_prefs.mirror;
          if (typeof data.yapcam_prefs.lang === "string") state.lang = data.yapcam_prefs.lang;
        }
        renderScript();
        applySettings();
      })
      .catch(() => {
        renderScript();
        applySettings();
      });
  } else {
    renderScript();
    applySettings();
  }
})();
