/* YapCam Floating Voice Teleprompter — Shadow-DOM Tab Overlay */
(() => {
  const HOST_ID = "yapcam-floating-teleprompter-host";
  const STORE_MEDIUM = "__STORE__";
  const ext = globalThis.browser || globalThis.chrome;

  const DEFAULT_SCRIPT =
    "Welcome back to the channel.\n\n" +
    "Place this window right underneath your webcam lens so your eyes stay locked on the viewer while you read.\n\n" +
    "Press Space to start or pause scrolling, use the Up and Down arrows to adjust speed, or click Follow Voice to let the script move automatically as you speak.\n\n" +
    "Click Edit anytime to paste your own script. Your script stays private in your browser.";

  const existing = document.getElementById(HOST_ID);
  if (existing) {
    const currentlyHidden = existing.style.display === "none";
    existing.style.display = currentlyHidden ? "block" : "none";
    if (currentlyHidden && ext && ext.storage && ext.storage.local) {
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
    "position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:2147483647;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;";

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
    width: 580,
    height: 220,
    wordIndex: 0,
  };

  let words = [];
  let rafId = null;
  let lastFrame = 0;
  let recognition = null;
  let scrollAccum = 0;

  const style = document.createElement("style");
  style.textContent = `
    * { box-sizing: border-box; }
    .panel {
      width: 580px;
      max-width: calc(100vw - 24px);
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
      min-height: 170px;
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
      flex: 1;
      height: 190px;
      overflow: hidden;
    }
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
      padding: 44px 20px 120px 20px;
      line-height: 1.48;
      font-weight: 500;
      letter-spacing: -0.01em;
      scroll-behavior: auto;
    }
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
        <button class="primary" id="playBtn" title="Space">Play</button>
        <button id="voiceBtn" title="Auto-scroll as you speak">Follow Voice</button>
        <button class="icon-btn" id="slowerBtn" title="Slower (Down Arrow)">-</button>
        <span class="meta" id="wpmLabel">145 wpm</span>
        <button class="icon-btn" id="fasterBtn" title="Faster (Up Arrow)">+</button>
        <button id="mirrorBtn" title="Mirror horizontally for glass rigs">Mirror</button>
        <button id="editBtn">Edit</button>
        <button id="resetBtn" title="Back to top">Reset</button>
        <button class="icon-btn" id="closeBtn" title="Hide (Esc)">&times;</button>
      </div>
    </div>
    <div class="stage-wrap">
      <div class="eyeline" id="eyeline"></div>
      <div class="stage" id="stage"></div>
      <textarea class="editor" id="editor" placeholder="Paste or type your video script here..."></textarea>
    </div>
    <div class="status-strip">
      <div class="sliders">
        <label class="mini">Size <input type="range" id="sizeRange" min="16" max="42" value="24" /></label>
        <label class="mini">Bg <input type="range" id="opacityRange" min="45" max="98" value="90" /></label>
        <span id="readMeta"></span>
      </div>
      <div class="links">
        <a href="https://yapcam.cc/teleprompter?${utm}" target="_blank" rel="noopener">Webcam Recorder</a>
        <a href="https://yapcam.cc/pricing?${utm}" target="_blank" rel="noopener">Web Pro</a>
        <a href="https://apps.apple.com/app/id6809358324" target="_blank" rel="noopener">iPhone App</a>
      </div>
    </div>
  `;

  shadow.appendChild(style);
  shadow.appendChild(panel);
  document.documentElement.appendChild(host);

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

  function normalizeWord(w) {
    return w.toLowerCase().replace(/[^a-z0-9\u00c0-\u024f]/g, "");
  }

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
    const paragraphs = state.script.split(/\n+/);
    let idx = 0;
    paragraphs.forEach((para, pIndex) => {
      const p = document.createElement("p");
      p.style.margin = pIndex === 0 ? "0 0 0.85em 0" : "0 0 0.85em 0";
      const tokens = para.trim().split(/\s+/).filter(Boolean);
      tokens.forEach((tok, tIndex) => {
        const span = document.createElement("span");
        span.className = "word";
        span.dataset.idx = String(idx);
        span.textContent = tok + (tIndex < tokens.length - 1 ? " " : "");
        p.appendChild(span);
        words.push({ norm: normalizeWord(tok), el: span });
        idx += 1;
      });
      stage.appendChild(p);
    });
    stage.style.fontSize = `${state.fontSize}px`;
    stage.classList.toggle("mirrored", state.mirror);
    updateReadMeta();
    highlightWord(state.wordIndex, false);
  }

  function highlightWord(newIdx, shouldScroll) {
    state.wordIndex = Math.max(0, Math.min(newIdx, Math.max(0, words.length - 1)));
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
    if (shouldScroll && words[state.wordIndex]) {
      const el = words[state.wordIndex].el;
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

  function stopVoice() {
    state.voiceActive = false;
    voiceBtn.classList.remove("active");
    voiceBtn.textContent = "Follow Voice";
    liveDot.classList.toggle("live", state.playing);
    if (recognition) {
      try {
        recognition.onend = null;
        recognition.stop();
      } catch {}
      recognition = null;
    }
    highlightWord(state.wordIndex, false);
  }

  function toggleVoice() {
    if (state.editing) toggleEdit(false);
    if (state.voiceActive) {
      stopVoice();
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      readMeta.textContent = "Voice follow works in Chrome/Edge; using smooth scroll";
      togglePlay();
      return;
    }
    stopAutoScroll();
    try {
      const rec = new SR();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = navigator.language || "en-US";
      rec.onresult = (event) => {
        let spokenText = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          spokenText += " " + event.results[i][0].transcript;
        }
        const spokenWords = spokenText
          .trim()
          .split(/\s+/)
          .map(normalizeWord)
          .filter((w) => w.length >= 2);
        if (!spokenWords.length) return;
        const tail = spokenWords.slice(-3);
        const searchEnd = Math.min(words.length, state.wordIndex + 22);
        for (let w = tail.length - 1; w >= 0; w--) {
          const target = tail[w];
          for (let j = state.wordIndex; j < searchEnd; j++) {
            if (words[j].norm && words[j].norm === target) {
              highlightWord(j + 1, true);
              return;
            }
          }
        }
      };
      rec.onerror = (e) => {
        if (e && (e.error === "not-allowed" || e.error === "service-not-allowed")) {
          readMeta.textContent = "Mic permission blocked on this tab; use Play for timed scroll";
          stopVoice();
        }
      };
      rec.onend = () => {
        if (state.voiceActive) {
          try {
            rec.start();
          } catch {
            stopVoice();
          }
        }
      };
      rec.start();
      recognition = rec;
      state.voiceActive = true;
      voiceBtn.classList.add("active");
      voiceBtn.textContent = "Listening";
      liveDot.classList.add("live");
      highlightWord(state.wordIndex, true);
    } catch {
      readMeta.textContent = "Could not start mic; use Play for smooth scroll";
      stopVoice();
    }
  }

  function toggleEdit(force) {
    const next = typeof force === "boolean" ? force : !state.editing;
    state.editing = next;
    if (next) {
      stopAutoScroll();
      stopVoice();
      editor.value = state.script;
      editor.classList.add("open");
      stage.classList.add("hidden");
      eyeline.style.display = "none";
      editBtn.textContent = "Done";
      editBtn.classList.add("active");
      editor.focus();
    } else {
      const cleaned = editor.value.trim();
      if (cleaned) state.script = cleaned;
      editor.classList.remove("open");
      stage.classList.remove("hidden");
      eyeline.style.display = "block";
      editBtn.textContent = "Edit";
      editBtn.classList.remove("active");
      state.wordIndex = 0;
      renderScript();
      saveState();
    }
  }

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

  // Keyboard shortcuts when overlay is visible and not typing in an input
  window.addEventListener("keydown", (e) => {
    if (host.style.display === "none") return;
    if (state.editing) return;
    const active = document.activeElement;
    if (
      active &&
      active !== host &&
      (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable)
    ) {
      return;
    }
    if (e.code === "Escape") {
      stopAutoScroll();
      stopVoice();
      host.style.display = "none";
    } else if (e.code === "Space" && e.altKey) {
      e.preventDefault();
      togglePlay();
    } else if (e.code === "ArrowUp" && e.altKey) {
      e.preventDefault();
      state.wpm = Math.min(260, state.wpm + 10);
      applySettings();
      saveState();
    } else if (e.code === "ArrowDown" && e.altKey) {
      e.preventDefault();
      state.wpm = Math.max(60, state.wpm - 10);
      applySettings();
      saveState();
    }
  });

  host.__yapcamSetScript = (text) => {
    if (typeof text === "string" && text.trim()) {
      state.script = text.trim();
      state.wordIndex = 0;
      renderScript();
      stage.scrollTop = 0;
    }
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
